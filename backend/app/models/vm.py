import datetime
from sqlalchemy import Column, String, Integer, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.database.base import Base

class VirtualMachine(Base):
    __tablename__ = "virtual_machines"

    vm_id = Column(String(64), primary_key=True, index=True)
    simulation_id = Column(String(64), ForeignKey("simulations.simulation_id"), nullable=True, index=True)
    name = Column(String(128), nullable=False)
    instance_type = Column(String(64), default="c6i.xlarge-spot", nullable=False) # e.g. c6i.xlarge-spot, c6i.xlarge-ondemand
    category = Column(String(32), nullable=False) # SPOT or ON_DEMAND
    
    cpu_capacity = Column(Integer, default=4, nullable=False)
    memory_capacity = Column(Integer, default=16, nullable=False) # GB
    hourly_price = Column(Float, nullable=False) # Configurable simulated $/hr
    interruption_rate = Column(Float, default=0.08, nullable=False) # Interruption probability per virtual hour
    
    status = Column(String(32), default="IDLE", nullable=False, index=True)
    # PROVISIONING, IDLE, BUSY, CHECKPOINTING, INTERRUPTED, RECOVERING, TERMINATED

    assigned_task_id = Column(String(64), nullable=True)
    cpu_utilization = Column(Float, default=0.0, nullable=False) # %
    memory_utilization = Column(Float, default=0.0, nullable=False) # %
    
    uptime_seconds = Column(Float, default=0.0, nullable=False)
    accumulated_cost = Column(Float, default=0.0, nullable=False)
    interruption_count = Column(Integer, default=0, nullable=False)
    completed_tasks_count = Column(Integer, default=0, nullable=False)
    
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
