export type TaskStatus = 
  | 'QUEUED'
  | 'SCHEDULED'
  | 'RUNNING'
  | 'CHECKPOINTING'
  | 'INTERRUPTED'
  | 'RETRYING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export type VMStatus = 
  | 'PROVISIONING'
  | 'IDLE'
  | 'BUSY'
  | 'CHECKPOINTING'
  | 'INTERRUPTED'
  | 'RECOVERING'
  | 'TERMINATED';

export type VMCategory = 'SPOT' | 'ON_DEMAND';

export type JobPriority = 'HIGH' | 'NORMAL' | 'LOW';

export type JobFlexibility = 'FLEXIBLE' | 'CRITICAL' | 'SENSITIVE';

export type SchedulingStrategy = 
  | 'FCFS'
  | 'SJF'
  | 'PRIORITY'
  | 'COST_OPTIMIZED'
  | 'HYBRID';

export interface BatchTask {
  task_id: string;
  job_id: string;
  task_index: number;
  cpu_required: number;
  memory_required: number;
  total_duration: number;
  remaining_duration: number;
  elapsed_duration: number;
  progress_pct: number;
  status: TaskStatus;
  current_vm_id: string | null;
  attempts_count: number;
  max_retries: number;
  checkpoint_enabled: boolean;
  checkpoint_interval: number;
  checkpoint_overhead: number;
  total_lost_work_seconds: number;
  total_checkpoint_overhead_seconds: number;
  scheduling_strategy: string | null;
  scheduling_reason: string | null;
}

export interface BatchJob {
  job_id: string;
  simulation_id?: string;
  name: string;
  description?: string;
  workload_category: string;
  tasks_count: number;
  cpu_required: number;
  memory_required: number;
  duration_per_task: number;
  priority: JobPriority;
  max_retries: number;
  checkpoint_enabled: boolean;
  checkpoint_interval: number;
  checkpoint_overhead: number;
  deadline?: number | null;
  flexibility: JobFlexibility;
  status: string;
  created_at?: string;
  started_at?: string;
  completed_at?: string;
  tasks?: BatchTask[];
}

export interface VirtualMachine {
  vm_id: string;
  simulation_id?: string;
  name: string;
  instance_type: string;
  category: VMCategory;
  cpu_capacity: number;
  memory_capacity: number;
  hourly_price: number;
  interruption_rate: number;
  status: VMStatus;
  assigned_task_id?: string | null;
  cpu_utilization: number;
  memory_utilization: number;
  uptime_seconds: number;
  accumulated_cost: number;
  interruption_count: number;
  completed_tasks_count: number;
  created_at?: string;
}

export interface SimulationEvent {
  event_id: string;
  simulation_id: string;
  virtual_timestamp: number;
  event_type: string;
  severity: 'INFO' | 'WARNING' | 'ERROR' | 'SUCCESS';
  job_id?: string | null;
  task_id?: string | null;
  vm_id?: string | null;
  title: string;
  details?: string | null;
  created_at?: string;
}

export interface Simulation {
  simulation_id: string;
  name: string;
  description?: string;
  status: 'IDLE' | 'RUNNING' | 'PAUSED' | 'STOPPED' | 'COMPLETED' | 'ERROR';
  scheduling_strategy: SchedulingStrategy;
  random_seed: number;
  virtual_clock: number;
  speed_multiplier: number;
  auto_interruptions_enabled: boolean;
  created_at?: string;
  started_at?: string;
  completed_at?: string;
}

export interface DashboardMetrics {
  total_jobs: number;
  total_tasks: number;
  completed_tasks: number;
  running_tasks: number;
  queued_tasks: number;
  failed_tasks: number;
  active_spot_vms: number;
  active_ondemand_vms: number;
  total_vms: number;
  simulated_compute_cost: number;
  equivalent_ondemand_cost: number;
  absolute_savings: number;
  percentage_savings: number;
  task_success_rate: number;
  average_vm_utilization: number;
  total_interruptions: number;
  successful_recoveries: number;
  lost_processing_time: number;
  checkpoint_overhead_time: number;
  virtual_time: number;
  simulation_status: string;
  active_strategy: string;
  recent_events: SimulationEvent[];
}

export interface Checkpoint {
  checkpoint_id: string;
  simulation_id?: string;
  job_id: string;
  task_id: string;
  source_vm_id?: string | null;
  saved_progress_pct: number;
  saved_duration_seconds: number;
  simulation_timestamp: number;
  checkpoint_size_mb: number;
  checkpoint_overhead_seconds: number;
  storage_cost: number;
  is_valid: boolean;
  created_at?: string;
}

export interface CostReport {
  simulation_id: string;
  virtual_time: number;
  spot_compute_cost: number;
  ondemand_compute_cost: number;
  checkpoint_storage_cost: number;
  checkpoint_overhead_cost: number;
  lost_work_cost: number;
  total_simulated_cost: number;
  baseline_ondemand_cost: number;
  absolute_savings: number;
  percentage_savings: number;
  cost_per_completed_task: number;
  cost_per_completed_job: number;
  by_worker: Array<{
    vm_id: string;
    name: string;
    category: string;
    instance_type: string;
    uptime_seconds: number;
    hourly_price: number;
    accumulated_cost: number;
    completed_tasks: number;
    interruptions: number;
  }>;
  by_job: Array<{
    job_id: string;
    name: string;
    category: string;
    tasks_count: number;
    completed_tasks: number;
    approx_cost: number;
    status: string;
  }>;
}

export interface StrategyComparisonItem {
  strategy: string;
  simulation_id?: string;
  completed_tasks: number;
  failed_tasks: number;
  completion_time: number;
  total_simulated_cost: number;
  baseline_cost: number;
  absolute_savings: number;
  percentage_savings: number;
  interruptions: number;
  lost_work_seconds: number;
  checkpoint_overhead_seconds: number;
  avg_vm_utilization: number;
  task_success_rate: number;
  throughput_per_hour: number;
}
