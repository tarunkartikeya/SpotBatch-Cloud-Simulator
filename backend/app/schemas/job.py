from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List
import datetime

class TaskResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    
    task_id: str
    job_id: str
    task_index: int
    cpu_required: int
    memory_required: int
    total_duration: float
    remaining_duration: float
    elapsed_duration: float
    progress_pct: float
    status: str
    current_vm_id: Optional[str] = None
    attempts_count: int
    max_retries: int
    checkpoint_enabled: bool
    checkpoint_interval: float
    checkpoint_overhead: float
    total_lost_work_seconds: float
    total_checkpoint_overhead_seconds: float
    scheduling_strategy: Optional[str] = None
    scheduling_reason: Optional[str] = None

class JobCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=128)
    description: Optional[str] = None
    workload_category: str = Field(default="CPU-intensive computation")
    tasks_count: int = Field(default=3, ge=1, le=50)
    cpu_required: int = Field(default=2, ge=1, le=32)
    memory_required: int = Field(default=4, ge=1, le=128)
    duration_per_task: float = Field(default=45.0, ge=5.0, le=3600.0)
    priority: str = Field(default="NORMAL") # HIGH, NORMAL, LOW
    max_retries: int = Field(default=3, ge=0, le=10)
    checkpoint_enabled: bool = True
    checkpoint_interval: float = Field(default=15.0, ge=5.0, le=300.0)
    checkpoint_overhead: float = Field(default=2.0, ge=0.5, le=30.0)
    deadline: Optional[float] = None
    flexibility: str = Field(default="FLEXIBLE") # FLEXIBLE, CRITICAL, SENSITIVE

class BulkJobCreate(BaseModel):
    jobs: List[JobCreate]

class JobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    job_id: str
    simulation_id: Optional[str] = None
    name: str
    description: Optional[str] = None
    workload_category: str
    tasks_count: int
    cpu_required: int
    memory_required: int
    duration_per_task: float
    priority: str
    max_retries: int
    checkpoint_enabled: bool
    checkpoint_interval: float
    checkpoint_overhead: float
    deadline: Optional[float] = None
    flexibility: str
    status: str
    created_at: Optional[datetime.datetime] = None
    started_at: Optional[datetime.datetime] = None
    completed_at: Optional[datetime.datetime] = None
    tasks: Optional[List[TaskResponse]] = []
