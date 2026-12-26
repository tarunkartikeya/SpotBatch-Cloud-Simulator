from typing import List, Any
from app.scheduler.base import BaseScheduler, SchedulingDecision
from app.models.job import BatchTask
from app.models.vm import VirtualMachine

PRIORITY_RANKS = {
    "HIGH": 3,
    "NORMAL": 2,
    "LOW": 1
}

class PriorityScheduler(BaseScheduler):
    def __init__(self):
        super().__init__("PRIORITY")

    def schedule(
        self,
        queued_tasks: List[BatchTask],
        available_vms: List[VirtualMachine],
        virtual_time: float,
        config: Any = None
    ) -> List[SchedulingDecision]:
        decisions: List[SchedulingDecision] = []

        def get_priority_key(task: BatchTask):
            # Safe access to job priority if task.job is loaded, or task priority
            p_val = "NORMAL"
            if hasattr(task, "job") and task.job and hasattr(task.job, "priority"):
                p_val = task.job.priority.upper()
            rank = PRIORITY_RANKS.get(p_val, 2)
            # Higher rank comes first (negated), then arrival time ascending, then task_id
            return (-rank, task.queue_entry_virtual_time, task.task_id)

        sorted_tasks = sorted(queued_tasks, key=get_priority_key)
        busy_vm_ids = set()

        for task in sorted_tasks:
            eligible = [
                vm for vm in available_vms
                if vm.vm_id not in busy_vm_ids and self.is_vm_compatible(task, vm)
            ]

            p_val = "NORMAL"
            if hasattr(task, "job") and task.job and hasattr(task.job, "priority"):
                p_val = task.job.priority.upper()

            if not eligible:
                decisions.append(SchedulingDecision(
                    task=task,
                    vm=None,
                    reason=f"Priority [{p_val}]: No compatible idle VM currently available. Awaiting worker release.",
                    strategy=self.name
                ))
                continue

            # For High priority, prioritize reliable On-Demand VMs first if available, else best Spot VM
            if p_val == "HIGH":
                eligible.sort(key=lambda v: (0 if v.category == "ON_DEMAND" else 1, -v.cpu_capacity, v.vm_id))
            else:
                # Normal/Low priority: pick lowest cost VM
                eligible.sort(key=lambda v: (v.hourly_price, v.vm_id))

            selected_vm = eligible[0]
            busy_vm_ids.add(selected_vm.vm_id)

            est_duration = task.remaining_duration
            est_cost = (est_duration / 3600.0) * selected_vm.hourly_price

            reason = (
                f"Priority [{p_val}]: Task granted preferential dispatch to {selected_vm.name} "
                f"({selected_vm.category}, {selected_vm.hourly_price:.3f}/hr). "
                f"Rank {PRIORITY_RANKS.get(p_val, 2)} evaluated before lower priority workloads."
            )

            decisions.append(SchedulingDecision(
                task=task,
                vm=selected_vm,
                reason=reason,
                strategy=self.name,
                estimated_cost=est_cost,
                estimated_duration=est_duration
            ))

        return decisions
