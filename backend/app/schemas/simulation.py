from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List
import datetime

class SimulationConfigurationSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    spot_price_hourly: float = 0.04
    ondemand_price_hourly: float = 0.17
    billing_granularity_seconds: int = 1
    default_checkpoint_overhead_seconds: float = 2.0
    default_recovery_overhead_seconds: float = 3.0
    storage_cost_per_gb_hour: float = 0.00003
    interruption_recovery_cooldown: float = 15.0

class SimulationCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=128)
    description: Optional[str] = None
    scheduling_strategy: str = Field(default="HYBRID") # FCFS, SJF, PRIORITY, COST_OPTIMIZED, HYBRID
    random_seed: int = Field(default=42)
    speed_multiplier: float = Field(default=1.0, ge=0.1, le=50.0)
    auto_interruptions_enabled: bool = True
    config: Optional[SimulationConfigurationSchema] = None

class SimulationControlRequest(BaseModel):
    action: str # start, pause, resume, stop, reset, step
    speed_multiplier: Optional[float] = None
    step_seconds: Optional[float] = 5.0

class InterruptionTriggerRequest(BaseModel):
    vm_id: str
    trigger_type: str = "MANUAL" # MANUAL or AUTOMATIC

class SimulationEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    event_id: str
    simulation_id: str
    virtual_timestamp: float
    event_type: str
    severity: str
    job_id: Optional[str] = None
    task_id: Optional[str] = None
    vm_id: Optional[str] = None
    title: str
    details: Optional[str] = None
    created_at: Optional[datetime.datetime] = None

class SimulationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    simulation_id: str
    name: str
    description: Optional[str] = None
    status: str
    scheduling_strategy: str
    random_seed: int
    virtual_clock: float
    speed_multiplier: float
    auto_interruptions_enabled: bool
    created_at: Optional[datetime.datetime] = None
    started_at: Optional[datetime.datetime] = None
    completed_at: Optional[datetime.datetime] = None
    configuration: Optional[SimulationConfigurationSchema] = None
