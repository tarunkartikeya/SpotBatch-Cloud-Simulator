import datetime
from sqlalchemy import Column, String, Integer, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.database.base import Base

class SimulationEvent(Base):
    __tablename__ = "simulation_events"

    event_id = Column(String(64), primary_key=True, index=True)
    simulation_id = Column(String(64), ForeignKey("simulations.simulation_id"), nullable=False, index=True)
    virtual_timestamp = Column(Float, nullable=False)
    
    event_type = Column(String(64), nullable=False) 
    # JOB_SUBMITTED, TASK_SCHEDULED, TASK_STARTED, CHECKPOINT_SAVED, VM_INTERRUPTED, 
    # TASK_RECOVERING, TASK_RETRYING, TASK_COMPLETED, TASK_FAILED, VM_RESTORED, SIMULATION_STATE_CHANGED
    
    severity = Column(String(16), default="INFO", nullable=False) # INFO, WARNING, ERROR, SUCCESS
    job_id = Column(String(64), nullable=True)
    task_id = Column(String(64), nullable=True)
    vm_id = Column(String(64), nullable=True)
    
    title = Column(String(128), nullable=False)
    details = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    simulation = relationship("Simulation", back_populates="events")
