from pydantic import BaseModel, ConfigDict
from typing import Optional
import datetime

class CheckpointResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    checkpoint_id: str
    simulation_id: Optional[str] = None
    job_id: str
    task_id: str
    source_vm_id: Optional[str] = None
    saved_progress_pct: float
    saved_duration_seconds: float
    simulation_timestamp: float
    checkpoint_size_mb: float
    checkpoint_overhead_seconds: float
    storage_cost: float
    is_valid: bool
    created_at: Optional[datetime.datetime] = None
