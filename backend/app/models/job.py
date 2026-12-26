import datetime
from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, ForeignKey, Text, Enum
from sqlalchemy.orm import relationship
from app.database.base import Base

class BatchJob(Base):
    __tablename__ = "batch_jobs"

    job_id = Column(String(64), primary_key=True, index=True)
    simulation_id = Column(String(64), ForeignKey("simulations.simulation_id"), nullable=True, index=True)
    name = Column(String(128), nullable=False)
    description = Column(Text, nullable=True)
    workload_category = Column(String(64), default="CPU-intensive computation")
    tasks_count = Column(Integer, default=1, nullable=False)
    cpu_required = Column(Integer, default=2, nullable=False)
    memory_required = Column(Integer, default=4, nullable=False) # GB
    duration_per_task = Column(Float, default=60.0, nullable=False) # virtual seconds
    priority = Column(String(16), default="NORMAL", nullable=False) # HIGH, NORMAL, LOW
    max_retries = Column(Integer, default=3, nullable=False)
    checkpoint_enabled = Column(Boolean, default=True, nullable=False)
    checkpoint_interval = Column(Float, default=20.0, nullable=False) # seconds
    checkpoint_overhead = Column(Float, default=2.0, nullable=False) # seconds per checkpoint
    deadline = Column(Float, nullable=True) # maximum virtual time allowed
    flexibility = Column(String(32), default="FLEXIBLE", nullable=False) # FLEXIBLE, CRITICAL, SENSITIVE
    status = Column(String(32), default="QUEUED", nullable=False, index=True) # QUEUED, SCHEDULED, RUNNING, COMPLETED, FAILED, CANCELLED
    
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)

    tasks = relationship("BatchTask", back_populates="job", cascade="all, delete-orphan")


class BatchTask(Base):
    __tablename__ = "batch_tasks"

    task_id = Column(String(64), primary_key=True, index=True)
    job_id = Column(String(64), ForeignKey("batch_jobs.job_id"), nullable=False, index=True)
    simulation_id = Column(String(64), ForeignKey("simulations.simulation_id"), nullable=True, index=True)
    task_index = Column(Integer, nullable=False)
    
    cpu_required = Column(Integer, default=2, nullable=False)
    memory_required = Column(Integer, default=4, nullable=False)
    total_duration = Column(Float, default=60.0, nullable=False) # target processing time in seconds
    remaining_duration = Column(Float, default=60.0, nullable=False)
    elapsed_duration = Column(Float, default=0.0, nullable=False)
    progress_pct = Column(Float, default=0.0, nullable=False)
    
    status = Column(String(32), default="QUEUED", nullable=False, index=True) 
    # QUEUED, SCHEDULED, RUNNING, CHECKPOINTING, INTERRUPTED, RETRYING, COMPLETED, FAILED, CANCELLED

    current_vm_id = Column(String(64), ForeignKey("virtual_machines.vm_id"), nullable=True, index=True)
    attempts_count = Column(Integer, default=0, nullable=False)
    max_retries = Column(Integer, default=3, nullable=False)
    
    checkpoint_enabled = Column(Boolean, default=True, nullable=False)
    checkpoint_interval = Column(Float, default=20.0, nullable=False)
    checkpoint_overhead = Column(Float, default=2.0, nullable=False)
    last_checkpoint_virtual_time = Column(Float, default=0.0, nullable=False)
    last_checkpoint_progress = Column(Float, default=0.0, nullable=False)
    
    queue_entry_virtual_time = Column(Float, default=0.0, nullable=False)
    scheduled_virtual_time = Column(Float, nullable=True)
    started_virtual_time = Column(Float, nullable=True)
    completed_virtual_time = Column(Float, nullable=True)
    
    total_lost_work_seconds = Column(Float, default=0.0, nullable=False)
    total_checkpoint_overhead_seconds = Column(Float, default=0.0, nullable=False)
    
    scheduling_strategy = Column(String(32), nullable=True)
    scheduling_reason = Column(Text, nullable=True)

    job = relationship("BatchJob", back_populates="tasks")
    attempts = relationship("JobAttempt", back_populates="task", cascade="all, delete-orphan")
    checkpoints = relationship("Checkpoint", back_populates="task", cascade="all, delete-orphan")
