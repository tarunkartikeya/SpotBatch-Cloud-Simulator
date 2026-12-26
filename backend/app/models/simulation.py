import datetime
from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.database.base import Base

class Simulation(Base):
    __tablename__ = "simulations"

    simulation_id = Column(String(64), primary_key=True, index=True)
    name = Column(String(128), nullable=False)
    description = Column(Text, nullable=True)
    
    status = Column(String(32), default="IDLE", nullable=False, index=True)
    # IDLE, RUNNING, PAUSED, STOPPED, COMPLETED, ERROR
    
    scheduling_strategy = Column(String(64), default="HYBRID", nullable=False)
    # FCFS, SJF, PRIORITY, COST_OPTIMIZED, HYBRID
    
    random_seed = Column(Integer, default=42, nullable=False)
    virtual_clock = Column(Float, default=0.0, nullable=False) # Virtual seconds elapsed
    speed_multiplier = Column(Float, default=1.0, nullable=False)
    auto_interruptions_enabled = Column(Boolean, default=True, nullable=False)
    
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)

    configuration = relationship("SimulationConfiguration", back_populates="simulation", uselist=False, cascade="all, delete-orphan")
    metrics = relationship("SimulationMetrics", back_populates="simulation", cascade="all, delete-orphan")
    events = relationship("SimulationEvent", back_populates="simulation", cascade="all, delete-orphan")
    cost_records = relationship("CostRecord", back_populates="simulation", cascade="all, delete-orphan")


class SimulationConfiguration(Base):
    __tablename__ = "simulation_configurations"

    id = Column(Integer, primary_key=True, autoincrement=True)
    simulation_id = Column(String(64), ForeignKey("simulations.simulation_id"), nullable=False, unique=True, index=True)
    
    spot_price_hourly = Column(Float, default=0.04, nullable=False) # e.g. $0.04/hr
    ondemand_price_hourly = Column(Float, default=0.17, nullable=False) # e.g. $0.17/hr
    billing_granularity_seconds = Column(Integer, default=1, nullable=False) # 1 sec billing (standard modern cloud)
    
    default_checkpoint_overhead_seconds = Column(Float, default=2.0, nullable=False)
    default_recovery_overhead_seconds = Column(Float, default=3.0, nullable=False)
    storage_cost_per_gb_hour = Column(Float, default=0.00003, nullable=False) # Simulated S3/EBS storage cost
    interruption_recovery_cooldown = Column(Float, default=15.0, nullable=False) # Virtual seconds before an interrupted VM can recover to IDLE

    simulation = relationship("Simulation", back_populates="configuration")
