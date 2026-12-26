from typing import Dict, Any, List
from sqlalchemy.orm import Session
from app.models.vm import VirtualMachine
from app.models.job import BatchJob, BatchTask
from app.models.simulation import Simulation
from app.models.checkpoint import Checkpoint
from app.models.interruption import InterruptionEvent
from app.models.attempt import JobAttempt

class MetricsEngine:
    @staticmethod
    def compute_metrics(
        db: Session,
        simulation_id: str,
        virtual_time: float
    ) -> Dict[str, Any]:
        """
        Computes comprehensive execution, reliability, and utilization metrics.
        Guarantees no division by zero and strictly reconciles with database records.
        """
        jobs = db.query(BatchJob).filter(BatchJob.simulation_id == simulation_id).all()
        tasks = db.query(BatchTask).filter(BatchTask.simulation_id == simulation_id).all()
        vms = db.query(VirtualMachine).filter(VirtualMachine.simulation_id == simulation_id).all()
        checkpoints = db.query(Checkpoint).filter(Checkpoint.simulation_id == simulation_id).all()
        interruptions = db.query(InterruptionEvent).filter(InterruptionEvent.simulation_id == simulation_id).all()

        total_jobs = len(jobs)
        total_tasks = len(tasks)
        
        completed_tasks = sum(1 for t in tasks if t.status == "COMPLETED")
        running_tasks = sum(1 for t in tasks if t.status in ["RUNNING", "CHECKPOINTING"])
        queued_tasks = sum(1 for t in tasks if t.status in ["QUEUED", "SCHEDULED", "RETRYING"])
        failed_tasks = sum(1 for t in tasks if t.status == "FAILED")
        
        active_spot_vms = sum(1 for v in vms if v.category == "SPOT" and v.status in ["BUSY", "CHECKPOINTING"])
        active_ondemand_vms = sum(1 for v in vms if v.category == "ON_DEMAND" and v.status in ["BUSY", "CHECKPOINTING"])
        
        # Average VM Utilization across all active non-terminated VMs
        active_vms = [v for v in vms if v.status != "TERMINATED"]
        if active_vms:
            avg_cpu = sum(v.cpu_utilization for v in active_vms) / len(active_vms)
            avg_mem = sum(v.memory_utilization for v in active_vms) / len(active_vms)
            avg_utilization = (avg_cpu + avg_mem) / 2.0
        else:
            avg_cpu = 0.0
            avg_mem = 0.0
            avg_utilization = 0.0

        # Success rate = completed / (completed + failed) if finished work exists, else completed / total
        finished_tasks_count = completed_tasks + failed_tasks
        if finished_tasks_count > 0:
            success_rate = (completed_tasks / finished_tasks_count) * 100.0
        else:
            success_rate = 100.0 if total_tasks == 0 else 0.0

        # Throughput = completed tasks / virtual hours elapsed
        virtual_hours = max(virtual_time / 3600.0, 0.0001)
        throughput = completed_tasks / virtual_hours

        # Interruptions & Recoveries
        total_interruptions = len(interruptions)
        # Recovered tasks are tasks that experienced interruptions but successfully requeued or completed
        successful_recoveries = sum(1 for i in interruptions if i.recovery_status == "REQUEUED")

        # Lost processing time and checkpoint overhead
        total_lost_work = sum(t.total_lost_work_seconds for t in tasks)
        total_checkpoint_overhead = sum(t.total_checkpoint_overhead_seconds for t in tasks)

        # Average queue waiting time
        completed_or_running_tasks = [t for t in tasks if t.started_virtual_time is not None]
        if completed_or_running_tasks:
            avg_wait_time = sum(
                (t.started_virtual_time - t.queue_entry_virtual_time)
                for t in completed_or_running_tasks
            ) / len(completed_or_running_tasks)
        else:
            avg_wait_time = 0.0

        # Average execution turnaround time for completed tasks
        completed_task_list = [t for t in tasks if t.status == "COMPLETED" and t.completed_virtual_time is not None]
        if completed_task_list:
            avg_turnaround = sum(
                (t.completed_virtual_time - t.queue_entry_virtual_time)
                for t in completed_task_list
            ) / len(completed_task_list)
        else:
            avg_turnaround = 0.0

        return {
            "total_jobs": total_jobs,
            "total_tasks": total_tasks,
            "completed_tasks": completed_tasks,
            "running_tasks": running_tasks,
            "queued_tasks": queued_tasks,
            "failed_tasks": failed_tasks,
            "active_spot_vms": active_spot_vms,
            "active_ondemand_vms": active_ondemand_vms,
            "total_vms": len(vms),
            "average_vm_utilization": avg_utilization,
            "avg_cpu_utilization": avg_cpu,
            "avg_memory_utilization": avg_mem,
            "task_success_rate": success_rate,
            "task_throughput_per_hour": throughput,
            "total_interruptions": total_interruptions,
            "successful_recoveries": successful_recoveries,
            "total_lost_work_seconds": total_lost_work,
            "total_checkpoint_overhead_seconds": total_checkpoint_overhead,
            "avg_queue_wait_time": avg_wait_time,
            "avg_execution_time": avg_turnaround
        }

metrics_engine = MetricsEngine()
