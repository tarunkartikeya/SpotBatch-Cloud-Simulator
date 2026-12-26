from typing import List, Any
from app.scheduler.base import BaseScheduler, SchedulingDecision
from app.models.job import BatchTask
from app.models.vm import VirtualMachine

class HybridScheduler(BaseScheduler):
    def __init__(self):
        super().__init__("HYBRID")

    def schedule(
        self,
        queued_tasks: List[BatchTask],
        available_vms: List[VirtualMachine],
        virtual_time: float,
        config: Any = None
    ) -> List[SchedulingDecision]:
        decisions: List[SchedulingDecision] = []
        busy_vm_ids = set()

        # Sort tasks: prioritize tasks with prior interruptions/retries first to prevent SLA failure
        def hybrid_task_priority(task: BatchTask):
            is_retrying = 1 if task.attempts_count > 0 else 0
            is_critical = 1 if (hasattr(task, "job") and task.job and getattr(task.job, "flexibility", "") == "CRITICAL") else 0
            return (-is_retrying, -is_critical, task.queue_entry_virtual_time, task.task_id)

        sorted_tasks = sorted(queued_tasks, key=hybrid_task_priority)

        for task in sorted_tasks:
            eligible = [
                vm for vm in available_vms
                if vm.vm_id not in busy_vm_ids and self.is_vm_compatible(task, vm)
            ]

            if not eligible:
                decisions.append(SchedulingDecision(
                    task=task,
                    vm=None,
                    reason="Hybrid: No compatible worker available in either Spot or On-Demand pools. Task queued.",
                    strategy=self.name
                ))
                continue

            # Determine routing policy
            is_critical = (hasattr(task, "job") and task.job and getattr(task.job, "flexibility", "") == "CRITICAL")
            is_high_priority = (hasattr(task, "job") and task.job and getattr(task.job, "priority", "") == "HIGH")
            has_retries = task.attempts_count >= 1

            # Rule: If critical or retrying, prefer On-Demand to avoid failure
            must_protect = is_critical or has_retries or is_high_priority

            eligible_spot = [v for v in eligible if v.category == "SPOT"]
            eligible_ondemand = [v for v in eligible if v.category == "ON_DEMAND"]

            selected_vm = None
            explanation = ""

            if must_protect and eligible_ondemand:
                # Assign to On-Demand for guaranteed execution
                eligible_ondemand.sort(key=lambda v: (v.hourly_price, v.vm_id))
                selected_vm = eligible_ondemand[0]
                reason_tag = "Repeated attempt / Fallback" if has_retries else "Critical SLA workload"
                explanation = (
                    f"Hybrid: Escalated to On-Demand VM ({selected_vm.name}) [{reason_tag}]. "
                    f"Attempts so far: {task.attempts_count}/{task.max_retries}. Guarantees non-preemptible execution."
                )
            elif eligible_spot:
                # Flexible workload on Spot VM to maximize savings
                eligible_spot.sort(key=lambda v: (v.hourly_price, v.vm_id))
                selected_vm = eligible_spot[0]
                explanation = (
                    f"Hybrid: Dispatched to Spot VM ({selected_vm.name}) at ${selected_vm.hourly_price:.3f}/hr "
                    f"for cost efficiency. Checkpointing enabled ({task.checkpoint_interval}s interval) for interruption resiliency."
                )
            else:
                # No Spot available, use On-Demand if idle, or vice versa
                eligible.sort(key=lambda v: (v.hourly_price, v.vm_id))
                selected_vm = eligible[0]
                explanation = (
                    f"Hybrid: Selected available {selected_vm.category} VM ({selected_vm.name}) "
                    f"to prevent idle waiting and maintain pipeline throughput."
                )

            busy_vm_ids.add(selected_vm.vm_id)
            est_duration = task.remaining_duration
            est_cost = (est_duration / 3600.0) * selected_vm.hourly_price

            decisions.append(SchedulingDecision(
                task=task,
                vm=selected_vm,
                reason=explanation,
                strategy=self.name,
                estimated_cost=est_cost,
                estimated_duration=est_duration
            ))

        return decisions
