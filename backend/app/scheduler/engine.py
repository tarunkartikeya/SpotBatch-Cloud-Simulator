from typing import Dict, List, Optional, Any
from app.scheduler.base import BaseScheduler, SchedulingDecision
from app.scheduler.fcfs import FCFSScheduler
from app.scheduler.sjf import SJFScheduler
from app.scheduler.priority import PriorityScheduler
from app.scheduler.cost_optimized import CostOptimizedScheduler
from app.scheduler.hybrid import HybridScheduler
from app.models.job import BatchTask
from app.models.vm import VirtualMachine

class SchedulerEngine:
    def __init__(self):
        self._strategies: Dict[str, BaseScheduler] = {
            "FCFS": FCFSScheduler(),
            "SJF": SJFScheduler(),
            "PRIORITY": PriorityScheduler(),
            "COST_OPTIMIZED": CostOptimizedScheduler(),
            "HYBRID": HybridScheduler(),
        }

    def list_strategies(self) -> List[Dict[str, str]]:
        return [
            {
                "id": "FCFS",
                "name": "First Come, First Served",
                "description": "Standard arrival-order scheduling. Simple, predictable FIFO ordering with deterministic tie-breaking.",
                "best_for": "Even workloads with uniform priorities where submission ordering matters."
            },
            {
                "id": "SJF",
                "name": "Shortest Job First",
                "description": "Selects tasks with shortest remaining duration first to minimize average waiting time and maximize completion throughput.",
                "best_for": "High-volume batch pipelines with high job duration variance."
            },
            {
                "id": "PRIORITY",
                "name": "Priority-Based Scheduling",
                "description": "Strict priority hierarchy (High, Normal, Low) giving critical workloads preferential worker allocation and On-Demand instances.",
                "best_for": "Heterogeneous business workloads where business-critical tasks must preempt low-priority jobs."
            },
            {
                "id": "COST_OPTIMIZED",
                "name": "Cost-Optimized Scheduling",
                "description": "Evaluates expected execution cost factoring Spot hourly discount, preemption probability, and checkpoint recovery overhead.",
                "best_for": "Cost-sensitive batch processing with checkpoint-enabled tasks that tolerate preemption."
            },
            {
                "id": "HYBRID",
                "name": "Hybrid Spot and On-Demand Scheduling",
                "description": "Routes flexible and checkpointed tasks to cheap Spot VMs while routing retried or SLA-critical jobs to On-Demand VMs to guarantee completion.",
                "best_for": "Enterprise cloud batch workloads requiring maximum cost savings without risking catastrophic SLA failure."
            }
        ]

    def get_scheduler(self, strategy_name: str) -> BaseScheduler:
        clean_name = strategy_name.upper()
        if clean_name not in self._strategies:
            # Fallback to HYBRID if unknown
            return self._strategies["HYBRID"]
        return self._strategies[clean_name]

    def execute_scheduling(
        self,
        strategy_name: str,
        queued_tasks: List[BatchTask],
        available_vms: List[VirtualMachine],
        virtual_time: float,
        config: Any = None
    ) -> List[SchedulingDecision]:
        scheduler = self.get_scheduler(strategy_name)
        return scheduler.schedule(
            queued_tasks=queued_tasks,
            available_vms=available_vms,
            virtual_time=virtual_time,
            config=config
        )

scheduler_engine = SchedulerEngine()
