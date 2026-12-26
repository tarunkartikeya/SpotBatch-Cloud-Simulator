from typing import List, Any
from app.scheduler.base import BaseScheduler, SchedulingDecision
from app.models.job import BatchTask
from app.models.vm import VirtualMachine

class CostOptimizedScheduler(BaseScheduler):
    def __init__(self):
        super().__init__("COST_OPTIMIZED")

    def schedule(
        self,
        queued_tasks: List[BatchTask],
        available_vms: List[VirtualMachine],
        virtual_time: float,
        config: Any = None
    ) -> List[SchedulingDecision]:
        decisions: List[SchedulingDecision] = []
        busy_vm_ids = set()

        # Sort tasks by lowest remaining duration first to minimize cost exposure time
        sorted_tasks = sorted(queued_tasks, key=lambda t: (t.remaining_duration, t.queue_entry_virtual_time, t.task_id))

        for task in sorted_tasks:
            eligible = [
                vm for vm in available_vms
                if vm.vm_id not in busy_vm_ids and self.is_vm_compatible(task, vm)
            ]

            if not eligible:
                decisions.append(SchedulingDecision(
                    task=task,
                    vm=None,
                    reason="Cost-Optimized: No suitable idle VM currently available. Awaiting cost-effective capacity.",
                    strategy=self.name
                ))
                continue

            def calculate_expected_cost(vm: VirtualMachine):
                nominal_time = task.remaining_duration
                # Probability of interruption during this task: rate is per hour
                p_interruption = min(1.0, vm.interruption_rate * (nominal_time / 3600.0))
                # If interrupted, expected retry time lost (with checkpointing: interval / 2; without: full time)
                expected_lost = (task.checkpoint_interval / 2.0) if task.checkpoint_enabled else (nominal_time / 2.0)
                expected_time = nominal_time + (p_interruption * expected_lost)
                expected_cost = (expected_time / 3600.0) * vm.hourly_price
                return (expected_cost, vm.hourly_price, vm.vm_id)

            eligible.sort(key=calculate_expected_cost)
            selected_vm = eligible[0]
            busy_vm_ids.add(selected_vm.vm_id)

            est_cost, _, _ = calculate_expected_cost(selected_vm)
            est_duration = task.remaining_duration

            reason = (
                f"Cost-Optimized: Selected {selected_vm.name} ({selected_vm.category}) at ${selected_vm.hourly_price:.3f}/hr. "
                f"Factoring interruption rate ({selected_vm.interruption_rate * 100:.1f}%/hr) and checkpoint protection, "
                f"expected cost is minimized to ${est_cost:.5f}."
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
