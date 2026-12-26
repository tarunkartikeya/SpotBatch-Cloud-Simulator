from abc import ABC, abstractmethod
from typing import List, Optional, Tuple, Dict, Any
from app.models.job import BatchTask
from app.models.vm import VirtualMachine

class SchedulingDecision:
    def __init__(
        self,
        task: BatchTask,
        vm: Optional[VirtualMachine],
        reason: str,
        strategy: str,
        estimated_cost: float = 0.0,
        estimated_duration: float = 0.0
    ):
        self.task = task
        self.vm = vm
        self.reason = reason
        self.strategy = strategy
        self.estimated_cost = estimated_cost
        self.estimated_duration = estimated_duration

class BaseScheduler(ABC):
    def __init__(self, name: str):
        self.name = name

    def is_vm_compatible(self, task: BatchTask, vm: VirtualMachine) -> bool:
        """Check if VM is currently IDLE and satisfies CPU and memory constraints."""
        if vm.status != "IDLE":
            return False
        if vm.assigned_task_id is not None:
            return False
        if vm.cpu_capacity < task.cpu_required:
            return False
        if vm.memory_capacity < task.memory_required:
            return False
        return True

    def get_eligible_vms(self, task: BatchTask, vms: List[VirtualMachine]) -> List[VirtualMachine]:
        """Filter idle VMs with sufficient CPU and memory."""
        return [vm for vm in vms if self.is_vm_compatible(task, vm)]

    @abstractmethod
    def schedule(
        self,
        queued_tasks: List[BatchTask],
        available_vms: List[VirtualMachine],
        virtual_time: float,
        config: Any = None
    ) -> List[SchedulingDecision]:
        """
        Produce a list of (task, vm) scheduling decisions.
        Must respect capacity and ensure one task per VM.
        """
        pass
