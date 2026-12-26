import datetime
from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.database.base import Base

class JobAttempt(Base):
    __tablename__ = "job_attempts"

    attempt_id = Column(String(64), primary_key=True, index=True)
    task_id = Column(String(64), ForeignKey("batch_tasks.task_id"), nullable=False, index=True)
    simulation_id = Column(String(64), ForeignKey("simulations.simulation_id"), nullable=True, index=True)
    vm_id = Column(String(64), ForeignKey("virtual_machines.vm_id"), nullable=True, index=True)
    
    attempt_number = Column(Integer, nullable=False)
    started_at_virtual = Column(Float, nullable=False)
    ended_at_virtual = Column(Float, nullable=True)
    
    progress_before = Column(Float, default=0.0, nullable=False)
    progress_after = Column(Float, default=0.0, nullable=False)
    
    was_interrupted = Column(Boolean, default=False, nullable=False)
    work_lost_seconds = Column(Float, default=0.0, nullable=False)
    checkpoint_overhead_seconds = Column(Float, default=0.0, nullable=False)
    recovery_overhead_seconds = Column(Float, default=0.0, nullable=False)
    
    outcome = Column(String(32), default="RUNNING", nullable=False) # RUNNING, COMPLETED, INTERRUPTED, FAILED
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    task = relationship("BatchTask", back_populates="attempts")
