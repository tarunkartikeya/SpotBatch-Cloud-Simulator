from pydantic import BaseModel
from typing import Optional, List, Dict, Any
import datetime
from app.schemas.simulation import SimulationEventResponse

class DashboardMetricsResponse(BaseModel):
    total_jobs: int
    total_tasks: int
    completed_tasks: int
    running_tasks: int
    queued_tasks: int
    failed_tasks: int
    
    active_spot_vms: int
    active_ondemand_vms: int
    total_vms: int
    
    simulated_compute_cost: float
    equivalent_ondemand_cost: float
    absolute_savings: float
    percentage_savings: float
    
    task_success_rate: float
    average_vm_utilization: float
    total_interruptions: int
    successful_recoveries: int
    lost_processing_time: float
    checkpoint_overhead_time: float
    
    virtual_time: float
    simulation_status: str
    active_strategy: str
    recent_events: List[SimulationEventResponse] = []

class CostReportResponse(BaseModel):
    simulation_id: str
    virtual_time: float
    spot_compute_cost: float
    ondemand_compute_cost: float
    checkpoint_storage_cost: float
    checkpoint_overhead_cost: float
    lost_work_cost: float
    total_simulated_cost: float
    baseline_ondemand_cost: float
    absolute_savings: float
    percentage_savings: float
    cost_per_completed_task: float
    cost_per_completed_job: float
    
    by_worker: List[Dict[str, Any]] = []
    by_job: List[Dict[str, Any]] = []
    by_strategy: List[Dict[str, Any]] = []

class StrategyComparisonItem(BaseModel):
    strategy: str
    simulation_id: Optional[str] = None
    completed_tasks: int
    failed_tasks: int
    completion_time: float
    total_simulated_cost: float
    baseline_cost: float
    absolute_savings: float
    percentage_savings: float
    interruptions: int
    lost_work_seconds: float
    checkpoint_overhead_seconds: float
    avg_vm_utilization: float
    task_success_rate: float
    throughput_per_hour: float

class ExperimentComparisonResponse(BaseModel):
    items: List[StrategyComparisonItem]
    recommendation: Dict[str, Any]
