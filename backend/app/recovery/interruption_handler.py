import uuid
from typing import Dict, Any, Optional, Tuple
from sqlalchemy.orm import Session
from app.models.vm import VirtualMachine
from app.models.job import BatchJob, BatchTask
from app.models.attempt import JobAttempt
from app.models.interruption import InterruptionEvent
from app.models.event import SimulationEvent
from app.recovery.checkpoint_manager import checkpoint_manager

class InterruptionHandler:
    @staticmethod
    def handle_interruption(
        db: Session,
        simulation_id: str,
        vm_id: str,
        virtual_time: float,
        trigger_type: str = "MANUAL",
        recovery_overhead_seconds: float = 3.0
    ) -> Dict[str, Any]:
        """
        Process VM preemption/interruption.
        Enforces state transitions, checkpoint restoration, lost work calculations, and retries.
        """
        vm = db.query(VirtualMachine).filter(VirtualMachine.vm_id == vm_id).first()
        if not vm:
            return {"success": False, "message": f"VM with ID {vm_id} not found."}

        if vm.category != "SPOT":
            return {
                "success": False,
                "message": f"VM {vm.name} is an On-Demand instance. On-Demand instances are SLA-guaranteed and immune to spot preemption."
            }

        if vm.status in ["INTERRUPTED", "TERMINATED"]:
            return {
                "success": False,
                "message": f"VM {vm.name} is already in {vm.status} state. Interruption cannot be reapplied."
            }

        active_task: Optional[BatchTask] = None
        if vm.assigned_task_id:
            active_task = db.query(BatchTask).filter(BatchTask.task_id == vm.assigned_task_id).first()

        event_id = f"int-{uuid.uuid4().hex[:8]}"
        lost_work = 0.0
        restored_pct = 0.0
        chk_id = None
        recovery_status = "NO_TASK"

        if active_task:
            task_progress_before = active_task.progress_pct
            elapsed_before = active_task.elapsed_duration

            # Check for valid checkpoint
            latest_chk = checkpoint_manager.get_latest_valid_checkpoint(db, active_task.task_id)

            if latest_chk and active_task.checkpoint_enabled:
                chk_id = latest_chk.checkpoint_id
                restored_duration = latest_chk.saved_duration_seconds
                lost_work = max(0.0, elapsed_before - restored_duration)
                restored_pct = latest_chk.saved_progress_pct
                active_task.elapsed_duration = restored_duration
                active_task.remaining_duration = max(0.0, active_task.total_duration - restored_duration)
                active_task.progress_pct = restored_pct
            else:
                # No checkpoint: all elapsed work in this run is lost, restart from scratch
                lost_work = elapsed_before
                restored_pct = 0.0
                active_task.elapsed_duration = 0.0
                active_task.remaining_duration = active_task.total_duration
                active_task.progress_pct = 0.0

            active_task.total_lost_work_seconds += lost_work
            active_task.attempts_count += 1

            # Check retry limit
            if active_task.attempts_count <= active_task.max_retries:
                active_task.status = "RETRYING"
                active_task.current_vm_id = None
                recovery_status = "REQUEUED"
            else:
                active_task.status = "FAILED"
                active_task.current_vm_id = None
                recovery_status = "FAILED_RETRY_LIMIT"

            # Record Attempt History
            attempt = JobAttempt(
                attempt_id=f"att-{uuid.uuid4().hex[:8]}",
                task_id=active_task.task_id,
                simulation_id=simulation_id,
                vm_id=vm.vm_id,
                attempt_number=active_task.attempts_count,
                started_at_virtual=active_task.started_virtual_time or virtual_time,
                ended_at_virtual=virtual_time,
                progress_before=task_progress_before,
                progress_after=restored_pct,
                was_interrupted=True,
                work_lost_seconds=lost_work,
                checkpoint_overhead_seconds=active_task.total_checkpoint_overhead_seconds,
                recovery_overhead_seconds=recovery_overhead_seconds,
                outcome="INTERRUPTED" if recovery_status == "REQUEUED" else "FAILED"
            )
            db.add(attempt)

        # Update VM State
        vm.status = "INTERRUPTED"
        vm.assigned_task_id = None
        vm.cpu_utilization = 0.0
        vm.memory_utilization = 0.0
        vm.interruption_count += 1

        # Record Interruption Event
        interruption_event = InterruptionEvent(
            event_id=event_id,
            simulation_id=simulation_id,
            vm_id=vm.vm_id,
            task_id=active_task.task_id if active_task else None,
            virtual_timestamp=virtual_time,
            trigger_type=trigger_type,
            task_progress_at_interruption=task_progress_before if active_task else 0.0,
            checkpoint_restored_id=chk_id,
            restored_progress_pct=restored_pct,
            lost_work_seconds=lost_work,
            recovery_overhead_seconds=recovery_overhead_seconds if active_task else 0.0,
            recovery_status=recovery_status,
            message=(
                f"Spot preemption on {vm.name} ({trigger_type}). "
                + (f"Task {active_task.task_id} recovered to checkpoint {chk_id} (lost {lost_work:.1f}s work)."
                   if chk_id else
                   (f"Task {active_task.task_id} had no checkpoint; lost {lost_work:.1f}s work." if active_task else "Worker was idle."))
            )
        )
        db.add(interruption_event)

        # Add general simulation event
        sim_event = SimulationEvent(
            event_id=f"evt-{uuid.uuid4().hex[:8]}",
            simulation_id=simulation_id,
            virtual_timestamp=virtual_time,
            event_type="VM_INTERRUPTED",
            severity="WARNING" if recovery_status == "REQUEUED" else "ERROR",
            job_id=active_task.job_id if active_task else None,
            task_id=active_task.task_id if active_task else None,
            vm_id=vm.vm_id,
            title=f"Spot VM Interrupted: {vm.name}",
            details=(
                f"Trigger: {trigger_type}. "
                + (f"Task {active_task.task_id} state saved at {restored_pct:.1f}%. Lost: {lost_work:.1f}s. Retries: {active_task.attempts_count}/{active_task.max_retries}."
                   if active_task else "Worker was idle with no running workload.")
            )
        )
        db.add(sim_event)
        db.commit()

        return {
            "success": True,
            "event_id": event_id,
            "vm_id": vm.vm_id,
            "task_id": active_task.task_id if active_task else None,
            "lost_work_seconds": lost_work,
            "restored_progress_pct": restored_pct,
            "checkpoint_id": chk_id,
            "recovery_status": recovery_status,
            "message": interruption_event.message
        }

    @staticmethod
    def recover_vm(db: Session, simulation_id: str, vm_id: str, virtual_time: float) -> bool:
        """Restores an interrupted VM back to IDLE state once cooldown or provider capacity returns."""
        vm = db.query(VirtualMachine).filter(VirtualMachine.vm_id == vm_id).first()
        if not vm or vm.status != "INTERRUPTED":
            return False

        vm.status = "IDLE"
        vm.assigned_task_id = None
        vm.cpu_utilization = 0.0
        vm.memory_utilization = 0.0

        event = SimulationEvent(
            event_id=f"evt-{uuid.uuid4().hex[:8]}",
            simulation_id=simulation_id,
            virtual_timestamp=virtual_time,
            event_type="VM_RESTORED",
            severity="SUCCESS",
            vm_id=vm.vm_id,
            title=f"Worker {vm.name} Restored to Fleet",
            details="Interruption recovery completed. Worker is IDLE and ready to accept new scheduled batch tasks."
        )
        db.add(event)
        db.commit()
        return True

interruption_handler = InterruptionHandler()
