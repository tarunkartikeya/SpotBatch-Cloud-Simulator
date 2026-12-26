from pydantic import BaseModel, Field, ConfigDict
from typing import Optional
import datetime

class VMCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=128)
    instance_type: str = Field(default="c6i.xlarge-spot")
    category: str = Field(default="SPOT") # SPOT or ON_DEMAND
    cpu_capacity: int = Field(default=4, ge=1, le=64)
    memory_capacity: int = Field(default=16, ge=1, le=256)
    hourly_price: float = Field(default=0.04, ge=0.001, le=100.0)
    interruption_rate: float = Field(default=0.08, ge=0.0, le=1.0)

class VMResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    vm_id: str
    simulation_id: Optional[str] = None
    name: str
    instance_type: str
    category: str
    cpu_capacity: int
    memory_capacity: int
    hourly_price: float
    interruption_rate: float
    status: str
    assigned_task_id: Optional[str] = None
    cpu_utilization: float
    memory_utilization: float
    uptime_seconds: float
    accumulated_cost: float
    interruption_count: int
    completed_tasks_count: int
    created_at: Optional[datetime.datetime] = None
