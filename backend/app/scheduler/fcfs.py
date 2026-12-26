from typing import List, Any
from app.scheduler.base import BaseScheduler, SchedulingDecision
from app.models.job import BatchTask
from app.models.vm import VirtualMachine

class FCFSScheduler(BaseScheduler):
    def __init__(self):
        super().__init__("FCFS")

    def schedule(
        self,
        queued_tasks: List[BatchTask],
        available_vms: List[VirtualMachine],
        virtual_time: float,
        config: Any = None
    ) -> List[SchedulingDecision]:
        decisions: List[SchedulingDecision] = []
        # Sort queued tasks by queue entry time, deterministic tie-break by task_id
        sorted_tasks = sorted(
            queued_tasks,
            key=lambda t: (t.queue_entry_virtual_time, t.task_id)
        )

        busy_vm_ids = set()

        for task in sorted_tasks:
            # Find eligible idle VMs not yet assigned in this pass
            eligible = [
                vm for vm in available_vms
                if vm.vm_id not in busy_vm_ids and self.is_vm_compatible(task, vm)
            ]

            if not eligible:
                decisions.append(SchedulingDecision(
                    task=task,
                    vm=None,
                    reason=f"No idle VM with sufficient resources (needs {task.cpu_required} vCPU, {task.memory_required}GB RAM). Waiting in queue.",
                    strategy=self.name
                ))
                continue

            # Deterministic selection: pick first eligible worker by VM ID
            eligible.sort(key=lambda v: v.vm_id)
            selected_vm = eligible[0]
            busy_vm_ids.add(selected_vm.vm_id)

            est_duration = task.remaining_duration
            est_cost = (est_duration / 3600.0) * selected_vm.hourly_price

            reason = (
                f"FCFS: Task queued at t={task.queue_entry_virtual_time:.1f}s assigned to {selected_vm.name} "
                f"({selected_vm.category}, {selected_vm.cpu_capacity} vCPU, {selected_vm.memory_capacity}GB RAM) "
                f"by strict arrival sequence order."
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
