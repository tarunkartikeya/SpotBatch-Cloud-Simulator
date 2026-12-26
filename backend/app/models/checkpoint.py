import datetime
from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.database.base import Base

class Checkpoint(Base):
    __tablename__ = "checkpoints"

    checkpoint_id = Column(String(64), primary_key=True, index=True)
    simulation_id = Column(String(64), ForeignKey("simulations.simulation_id"), nullable=True, index=True)
    job_id = Column(String(64), ForeignKey("batch_jobs.job_id"), nullable=False, index=True)
    task_id = Column(String(64), ForeignKey("batch_tasks.task_id"), nullable=False, index=True)
    source_vm_id = Column(String(64), ForeignKey("virtual_machines.vm_id"), nullable=True, index=True)
    
    saved_progress_pct = Column(Float, nullable=False) # e.g. 50.0
    saved_duration_seconds = Column(Float, nullable=False) # e.g. 30.0
    simulation_timestamp = Column(Float, nullable=False) # virtual clock time at checkpoint
    
    checkpoint_size_mb = Column(Float, default=128.0, nullable=False)
    checkpoint_overhead_seconds = Column(Float, default=2.0, nullable=False)
    storage_cost = Column(Float, default=0.0, nullable=False)
    is_valid = Column(Boolean, default=True, nullable=False)
    
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    task = relationship("BatchTask", back_populates="checkpoints")
