from typing import List, Any
from app.scheduler.base import BaseScheduler, SchedulingDecision
from app.models.job import BatchTask
from app.models.vm import VirtualMachine

class SJFScheduler(BaseScheduler):
    def __init__(self):
        super().__init__("SJF")

    def schedule(
        self,
        queued_tasks: List[BatchTask],
        available_vms: List[VirtualMachine],
        virtual_time: float,
        config: Any = None
    ) -> List[SchedulingDecision]:
        decisions: List[SchedulingDecision] = []
        # Sort queued tasks by remaining duration ascending, tie-breaking on arrival time, then task_id
        sorted_tasks = sorted(
            queued_tasks,
            key=lambda t: (t.remaining_duration, t.queue_entry_virtual_time, t.task_id)
        )

        busy_vm_ids = set()

        for task in sorted_tasks:
            eligible = [
                vm for vm in available_vms
                if vm.vm_id not in busy_vm_ids and self.is_vm_compatible(task, vm)
            ]

            if not eligible:
                decisions.append(SchedulingDecision(
                    task=task,
                    vm=None,
                    reason=f"SJF: No idle VM available with {task.cpu_required} vCPU / {task.memory_required}GB RAM. Task duration {task.remaining_duration:.1f}s waiting in queue.",
                    strategy=self.name
                ))
                continue

            # Pick worker with best fit (closest capacity match to avoid wasting huge nodes on tiny tasks)
            eligible.sort(key=lambda v: (v.cpu_capacity, v.memory_capacity, v.vm_id))
            selected_vm = eligible[0]
            busy_vm_ids.add(selected_vm.vm_id)

            est_duration = task.remaining_duration
            est_cost = (est_duration / 3600.0) * selected_vm.hourly_price

            reason = (
                f"SJF: Prioritized short task ({task.remaining_duration:.1f}s remaining) for rapid turnaround. "
                f"Allocated to {selected_vm.name} ({selected_vm.category}) with tightest resource fit."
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
