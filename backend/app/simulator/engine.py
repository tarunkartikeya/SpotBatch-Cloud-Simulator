import random
import uuid
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from app.models.simulation import Simulation
from app.models.job import BatchJob, BatchTask
from app.models.vm import VirtualMachine
from app.models.event import SimulationEvent
from app.models.attempt import JobAttempt
from app.models.metrics import SimulationMetrics
from app.models.cost import CostRecord
from app.models.checkpoint import Checkpoint
from app.scheduler.engine import scheduler_engine
from app.recovery.checkpoint_manager import checkpoint_manager
from app.recovery.interruption_handler import interruption_handler
from app.analytics.cost_engine import cost_engine
from app.analytics.metrics_engine import metrics_engine

class SimulationEngine:
    @staticmethod
    def step(db: Session, simulation_id: str, delta_seconds: float = 1.0) -> Dict[str, Any]:
        """
        Advance simulation by delta_seconds in virtual time.
        Deterministic and authoritative state machine for cloud simulation.
        """
        sim = db.query(Simulation).filter(Simulation.simulation_id == simulation_id).first()
        if not sim or sim.status in ["STOPPED", "COMPLETED", "ERROR"]:
            return {"status": sim.status if sim else "NOT_FOUND", "virtual_clock": 0.0}

        current_virtual_time = sim.virtual_clock
        next_virtual_time = current_virtual_time + delta_seconds
        sim.virtual_clock = next_virtual_time

        config = sim.configuration
        seed = sim.random_seed
        # Deterministic tick-based RNG
        rng = random.Random(seed + int(next_virtual_time * 100))

        # 1. Update Uptime and Cost for running VMs
        vms = db.query(VirtualMachine).filter(VirtualMachine.simulation_id == simulation_id).all()
        for vm in vms:
            if vm.status != "TERMINATED":
                vm.uptime_seconds += delta_seconds
                cost_increment = (delta_seconds / 3600.0) * vm.hourly_price
                vm.accumulated_cost += cost_increment

        # 2. Check Interrupted VMs for Cooldown Recovery
        cooldown = config.interruption_recovery_cooldown if config else 15.0
        for vm in vms:
            if vm.status == "INTERRUPTED":
                # Simulated probabilistic recovery after cooldown
                if rng.random() < 0.25: # 25% chance per tick to restore after cooldown
                    interruption_handler.recover_vm(db, simulation_id, vm.vm_id, next_virtual_time)

        # 3. Process Automatic Spot Preemptions (if enabled)
        if sim.auto_interruptions_enabled:
            busy_spot_vms = [v for v in vms if v.category == "SPOT" and v.status in ["BUSY", "CHECKPOINTING"]]
            for vm in busy_spot_vms:
                # Probability of interruption in this delta_seconds interval
                # e.g., if interruption_rate = 0.08 / hour, prob = 0.08 * (delta / 3600)
                # For educational demonstration visibility, scale by a responsive factor if rate > 0
                prob = vm.interruption_rate * (delta_seconds / 360.0)
                if rng.random() < prob:
                    interruption_handler.handle_interruption(
                        db=db,
                        simulation_id=simulation_id,
                        vm_id=vm.vm_id,
                        virtual_time=next_virtual_time,
                        trigger_type="AUTOMATIC",
                        recovery_overhead_seconds=config.default_recovery_overhead_seconds if config else 3.0
                    )

        # 4. Advance Active Tasks Running on VMs
        tasks = db.query(BatchTask).filter(BatchTask.simulation_id == simulation_id).all()
        busy_vms_by_id = {v.vm_id: v for v in vms if v.status in ["BUSY", "CHECKPOINTING"]}

        for task in tasks:
            if task.status in ["RUNNING", "CHECKPOINTING"] and task.current_vm_id in busy_vms_by_id:
                vm = busy_vms_by_id[task.current_vm_id]

                # Progress task
                progress_step = min(delta_seconds, task.remaining_duration)
                task.elapsed_duration += progress_step
                task.remaining_duration = max(0.0, task.remaining_duration - progress_step)
                task.progress_pct = min(100.0, (task.elapsed_duration / task.total_duration) * 100.0)

                # Check for Checkpoint Trigger
                if task.checkpoint_enabled and task.remaining_duration > 0:
                    time_since_chk = task.elapsed_duration - task.last_checkpoint_progress
                    if time_since_chk >= task.checkpoint_interval:
                        checkpoint_manager.create_checkpoint(
                            db=db,
                            simulation_id=simulation_id,
                            task=task,
                            vm=vm,
                            virtual_time=next_virtual_time,
                            overhead_seconds=task.checkpoint_overhead,
                            storage_rate_per_gb_hour=config.storage_cost_per_gb_hour if config else 0.00003
                        )

                # Check Task Completion
                if task.remaining_duration <= 0.0:
                    task.status = "COMPLETED"
                    task.completed_virtual_time = next_virtual_time
                    task.progress_pct = 100.0
                    
                    # Release VM
                    vm.status = "IDLE"
                    vm.assigned_task_id = None
                    vm.cpu_utilization = 0.0
                    vm.memory_utilization = 0.0
                    vm.completed_tasks_count += 1

                    # Log completion event
                    evt = SimulationEvent(
                        event_id=f"evt-{uuid.uuid4().hex[:8]}",
                        simulation_id=simulation_id,
                        virtual_timestamp=next_virtual_time,
                        event_type="TASK_COMPLETED",
                        severity="SUCCESS",
                        job_id=task.job_id,
                        task_id=task.task_id,
                        vm_id=vm.vm_id,
                        title=f"Task Completed: {task.task_id}",
                        details=f"Task {task.task_id} completed successfully on worker {vm.name} ({vm.category}) in {task.elapsed_duration:.1f}s."
                    )
                    db.add(evt)

        # 5. Check Batch Jobs Status
        jobs = db.query(BatchJob).filter(BatchJob.simulation_id == simulation_id).all()
        for job in jobs:
            job_tasks = [t for t in tasks if t.job_id == job.job_id]
            if not job_tasks:
                continue

            all_completed = all(t.status == "COMPLETED" for t in job_tasks)
            any_failed = any(t.status == "FAILED" for t in job_tasks)
            all_finished = all(t.status in ["COMPLETED", "FAILED", "CANCELLED"] for t in job_tasks)

            if all_completed and job.status != "COMPLETED":
                job.status = "COMPLETED"
                job.completed_at = db.query(Simulation).filter_by(simulation_id=simulation_id).first().completed_at
            elif any_failed and all_finished and job.status != "FAILED":
                job.status = "FAILED"

        # 6. Execute Scheduler for Queued / Retrying Tasks
        ready_tasks = [t for t in tasks if t.status in ["QUEUED", "RETRYING"]]
        idle_vms = [v for v in vms if v.status == "IDLE" and v.assigned_task_id is None]

        if ready_tasks and idle_vms:
            decisions = scheduler_engine.execute_scheduling(
                strategy_name=sim.scheduling_strategy,
                queued_tasks=ready_tasks,
                available_vms=idle_vms,
                virtual_time=next_virtual_time,
                config=config
            )

            for dec in decisions:
                if dec.vm:
                    # Assign task to VM
                    t = dec.task
                    vm = dec.vm
                    t.status = "RUNNING"
                    t.current_vm_id = vm.vm_id
                    t.scheduled_virtual_time = next_virtual_time
                    if t.started_virtual_time is None:
                        t.started_virtual_time = next_virtual_time
                    t.scheduling_strategy = dec.strategy
                    t.scheduling_reason = dec.reason

                    vm.status = "BUSY"
                    vm.assigned_task_id = t.task_id
                    vm.cpu_utilization = min(100.0, (t.cpu_required / vm.cpu_capacity) * 100.0)
                    vm.memory_utilization = min(100.0, (t.memory_required / vm.memory_capacity) * 100.0)

                    # Create JobAttempt record for this run
                    attempt = JobAttempt(
                        attempt_id=f"att-{uuid.uuid4().hex[:8]}",
                        task_id=t.task_id,
                        simulation_id=simulation_id,
                        vm_id=vm.vm_id,
                        attempt_number=t.attempts_count + 1,
                        started_at_virtual=next_virtual_time,
                        progress_before=t.progress_pct,
                        progress_after=t.progress_pct,
                        was_interrupted=False,
                        outcome="RUNNING"
                    )
                    db.add(attempt)

                    # Log Scheduling Event
                    evt = SimulationEvent(
                        event_id=f"evt-{uuid.uuid4().hex[:8]}",
                        simulation_id=simulation_id,
                        virtual_timestamp=next_virtual_time,
                        event_type="TASK_SCHEDULED",
                        severity="INFO",
                        job_id=t.job_id,
                        task_id=t.task_id,
                        vm_id=vm.vm_id,
                        title=f"Task {t.task_id} Scheduled to {vm.name}",
                        details=dec.reason
                    )
                    db.add(evt)

        # 7. Check if Simulation is completely finished
        all_tasks_finished = len(tasks) > 0 and all(t.status in ["COMPLETED", "FAILED", "CANCELLED"] for t in tasks)
        if all_tasks_finished and sim.status == "RUNNING":
            sim.status = "COMPLETED"
            evt = SimulationEvent(
                event_id=f"evt-{uuid.uuid4().hex[:8]}",
                simulation_id=simulation_id,
                virtual_timestamp=next_virtual_time,
                event_type="SIMULATION_COMPLETED",
                severity="SUCCESS",
                title="Simulation Workload Completed",
                details=f"All batch tasks reached completion state at virtual time t={next_virtual_time:.1f}s."
            )
            db.add(evt)

        db.commit()

        # Compute and persist snapshot metrics
        metrics_data = metrics_engine.compute_metrics(db, simulation_id, next_virtual_time)
        cost_data = cost_engine.calculate_simulation_cost(db, simulation_id, next_virtual_time)

        # Create/Update SimulationMetrics
        sim_metrics = SimulationMetrics(
            metric_id=f"met-{uuid.uuid4().hex[:8]}",
            simulation_id=simulation_id,
            virtual_time=next_virtual_time,
            total_jobs=metrics_data["total_jobs"],
            total_tasks=metrics_data["total_tasks"],
            completed_tasks=metrics_data["completed_tasks"],
            failed_tasks=metrics_data["failed_tasks"],
            running_tasks=metrics_data["running_tasks"],
            queued_tasks=metrics_data["queued_tasks"],
            total_attempts=sum(t.attempts_count for t in tasks),
            active_spot_vms=metrics_data["active_spot_vms"],
            active_ondemand_vms=metrics_data["active_ondemand_vms"],
            avg_cpu_utilization=metrics_data["avg_cpu_utilization"],
            avg_memory_utilization=metrics_data["avg_memory_utilization"],
            total_interruptions=metrics_data["total_interruptions"],
            successful_recoveries=metrics_data["successful_recoveries"],
            total_checkpoints=db.query(Checkpoint).filter_by(simulation_id=simulation_id).count(),
            total_lost_work_seconds=metrics_data["total_lost_work_seconds"],
            total_checkpoint_overhead_seconds=metrics_data["total_checkpoint_overhead_seconds"],
            total_recovery_overhead_seconds=metrics_data["successful_recoveries"] * (config.default_recovery_overhead_seconds if config else 3.0),
            task_success_rate=metrics_data["task_success_rate"],
            task_throughput_per_hour=metrics_data["task_throughput_per_hour"],
            avg_queue_wait_time=metrics_data["avg_queue_wait_time"],
            avg_execution_time=metrics_data["avg_execution_time"]
        )
        db.add(sim_metrics)

        # Create CostRecord
        cost_rec = CostRecord(
            record_id=f"cst-{uuid.uuid4().hex[:8]}",
            simulation_id=simulation_id,
            virtual_timestamp=next_virtual_time,
            spot_compute_cost=cost_data["spot_compute_cost"],
            ondemand_compute_cost=cost_data["ondemand_compute_cost"],
            checkpoint_storage_cost=cost_data["checkpoint_storage_cost"],
            checkpoint_overhead_cost=cost_data["checkpoint_overhead_cost"],
            lost_work_cost=cost_data["lost_work_cost"],
            total_simulated_cost=cost_data["total_simulated_cost"],
            baseline_ondemand_cost=cost_data["baseline_ondemand_cost"],
            absolute_savings=cost_data["absolute_savings"],
            percentage_savings=cost_data["percentage_savings"],
            cost_per_completed_task=cost_data["cost_per_completed_task"],
            cost_per_completed_job=cost_data["cost_per_completed_job"]
        )
        db.add(cost_rec)
        db.commit()

        return {
            "status": sim.status,
            "virtual_clock": next_virtual_time,
            "metrics": metrics_data,
            "cost": cost_data
        }

simulation_engine = SimulationEngine()
