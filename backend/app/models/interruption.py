import datetime
from sqlalchemy import Column, String, Integer, Float, DateTime, ForeignKey, Text
from app.database.base import Base

class InterruptionEvent(Base):
    __tablename__ = "interruption_events"

    event_id = Column(String(64), primary_key=True, index=True)
    simulation_id = Column(String(64), ForeignKey("simulations.simulation_id"), nullable=True, index=True)
    vm_id = Column(String(64), ForeignKey("virtual_machines.vm_id"), nullable=False, index=True)
    task_id = Column(String(64), ForeignKey("batch_tasks.task_id"), nullable=True, index=True)
    
    virtual_timestamp = Column(Float, nullable=False)
    trigger_type = Column(String(32), default="MANUAL", nullable=False) # MANUAL or AUTOMATIC
    
    task_progress_at_interruption = Column(Float, default=0.0, nullable=False)
    checkpoint_restored_id = Column(String(64), nullable=True)
    restored_progress_pct = Column(Float, default=0.0, nullable=False)
    lost_work_seconds = Column(Float, default=0.0, nullable=False)
    recovery_overhead_seconds = Column(Float, default=0.0, nullable=False)
    
    recovery_status = Column(String(32), default="REQUEUED", nullable=False) # REQUEUED, FAILED_RETRY_LIMIT, NO_WORKER
    message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
