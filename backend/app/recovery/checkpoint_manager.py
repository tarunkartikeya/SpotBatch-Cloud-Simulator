import uuid
import datetime
from typing import Optional, Tuple
from sqlalchemy.orm import Session
from app.models.job import BatchTask
from app.models.vm import VirtualMachine
from app.models.checkpoint import Checkpoint
from app.models.event import SimulationEvent

class CheckpointManager:
    @staticmethod
    def create_checkpoint(
        db: Session,
        simulation_id: str,
        task: BatchTask,
        vm: VirtualMachine,
        virtual_time: float,
        checkpoint_size_mb: float = 128.0,
        overhead_seconds: float = 2.0,
        storage_rate_per_gb_hour: float = 0.00003
    ) -> Checkpoint:
        """
        Creates a snapshot checkpoint of the current task's state.
        Billed overhead is accumulated and saved progress is stored.
        """
        checkpoint_id = f"chk-{uuid.uuid4().hex[:8]}"
        
        # Calculate storage cost for this checkpoint in virtual time (illustrative)
        size_gb = checkpoint_size_mb / 1024.0
        storage_cost = size_gb * storage_rate_per_gb_hour

        checkpoint = Checkpoint(
            checkpoint_id=checkpoint_id,
            simulation_id=simulation_id,
            job_id=task.job_id,
            task_id=task.task_id,
            source_vm_id=vm.vm_id,
            saved_progress_pct=task.progress_pct,
            saved_duration_seconds=task.elapsed_duration,
            simulation_timestamp=virtual_time,
            checkpoint_size_mb=checkpoint_size_mb,
            checkpoint_overhead_seconds=overhead_seconds,
            storage_cost=storage_cost,
            is_valid=True
        )

        # Update task's tracking
        task.last_checkpoint_virtual_time = virtual_time
        task.last_checkpoint_progress = task.elapsed_duration
        task.total_checkpoint_overhead_seconds += overhead_seconds

        db.add(checkpoint)

        # Record simulation event
        event = SimulationEvent(
            event_id=f"evt-{uuid.uuid4().hex[:8]}",
            simulation_id=simulation_id,
            virtual_timestamp=virtual_time,
            event_type="CHECKPOINT_SAVED",
            severity="INFO",
            job_id=task.job_id,
            task_id=task.task_id,
            vm_id=vm.vm_id,
            title=f"Checkpoint Created for {task.task_id}",
            details=f"Saved progress: {task.progress_pct:.1f}% ({task.elapsed_duration:.1f}s / {task.total_duration:.1f}s). Incurred {overhead_seconds:.1f}s snapshot overhead."
        )
        db.add(event)
        db.commit()

        return checkpoint

    @staticmethod
    def get_latest_valid_checkpoint(db: Session, task_id: str) -> Optional[Checkpoint]:
        """Retrieve most recent valid checkpoint for task."""
        return db.query(Checkpoint).filter(
            Checkpoint.task_id == task_id,
            Checkpoint.is_valid == True
        ).order_by(Checkpoint.simulation_timestamp.desc()).first()

checkpoint_manager = CheckpointManager()
