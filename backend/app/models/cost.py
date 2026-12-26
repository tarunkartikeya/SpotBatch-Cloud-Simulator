import datetime
from sqlalchemy import Column, String, Integer, Float, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.database.base import Base

class CostRecord(Base):
    __tablename__ = "cost_records"

    record_id = Column(String(64), primary_key=True, index=True)
    simulation_id = Column(String(64), ForeignKey("simulations.simulation_id"), nullable=False, index=True)
    virtual_timestamp = Column(Float, nullable=False)
    
    spot_compute_cost = Column(Float, default=0.0, nullable=False)
    ondemand_compute_cost = Column(Float, default=0.0, nullable=False)
    checkpoint_storage_cost = Column(Float, default=0.0, nullable=False)
    checkpoint_overhead_cost = Column(Float, default=0.0, nullable=False)
    lost_work_cost = Column(Float, default=0.0, nullable=False)
    
    total_simulated_cost = Column(Float, default=0.0, nullable=False)
    baseline_ondemand_cost = Column(Float, default=0.0, nullable=False)
    absolute_savings = Column(Float, default=0.0, nullable=False)
    percentage_savings = Column(Float, default=0.0, nullable=False)
    
    cost_per_completed_task = Column(Float, default=0.0, nullable=False)
    cost_per_completed_job = Column(Float, default=0.0, nullable=False)
    
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    simulation = relationship("Simulation", back_populates="cost_records")
