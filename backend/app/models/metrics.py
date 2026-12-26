import datetime
from sqlalchemy import Column, String, Integer, Float, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.database.base import Base

class SimulationMetrics(Base):
    __tablename__ = "simulation_metrics"

    metric_id = Column(String(64), primary_key=True, index=True)
    simulation_id = Column(String(64), ForeignKey("simulations.simulation_id"), nullable=False, index=True)
    virtual_time = Column(Float, nullable=False)
    
    total_jobs = Column(Integer, default=0, nullable=False)
    total_tasks = Column(Integer, default=0, nullable=False)
    completed_tasks = Column(Integer, default=0, nullable=False)
    failed_tasks = Column(Integer, default=0, nullable=False)
    running_tasks = Column(Integer, default=0, nullable=False)
    queued_tasks = Column(Integer, default=0, nullable=False)
    
    total_attempts = Column(Integer, default=0, nullable=False)
    active_spot_vms = Column(Integer, default=0, nullable=False)
    active_ondemand_vms = Column(Integer, default=0, nullable=False)
    
    avg_cpu_utilization = Column(Float, default=0.0, nullable=False)
    avg_memory_utilization = Column(Float, default=0.0, nullable=False)
    
    total_interruptions = Column(Integer, default=0, nullable=False)
    successful_recoveries = Column(Integer, default=0, nullable=False)
    total_checkpoints = Column(Integer, default=0, nullable=False)
    
    total_lost_work_seconds = Column(Float, default=0.0, nullable=False)
    total_checkpoint_overhead_seconds = Column(Float, default=0.0, nullable=False)
    total_recovery_overhead_seconds = Column(Float, default=0.0, nullable=False)
    
    task_success_rate = Column(Float, default=0.0, nullable=False) # %
    task_throughput_per_hour = Column(Float, default=0.0, nullable=False) # tasks / virtual hour
    avg_queue_wait_time = Column(Float, default=0.0, nullable=False) # seconds
    avg_execution_time = Column(Float, default=0.0, nullable=False) # seconds
    
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    simulation = relationship("Simulation", back_populates="metrics")
