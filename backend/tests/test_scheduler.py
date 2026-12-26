import pytest
from app.models.job import BatchTask, BatchJob
from app.models.vm import VirtualMachine
from app.scheduler.engine import scheduler_engine

def create_task(task_id, duration, cpu=2, mem=4, queue_time=0.0, priority="NORMAL", retries=0):
    t = BatchTask(
        task_id=task_id,
        job_id="job-1",
        task_index=1,
        cpu_required=cpu,
        memory_required=mem,
        total_duration=duration,
        remaining_duration=duration,
        elapsed_duration=0.0,
        progress_pct=0.0,
        status="QUEUED",
        attempts_count=retries,
        queue_entry_virtual_time=queue_time,
        checkpoint_enabled=True,
        checkpoint_interval=15.0
    )
    # mock job
    t.job = BatchJob(job_id="job-1", name="TestJob", priority=priority, flexibility="FLEXIBLE")
    return t

def create_vm(vm_id, name, cat="SPOT", cpu=4, mem=16, price=0.04, rate=0.08, status="IDLE"):
    return VirtualMachine(
        vm_id=vm_id,
        name=name,
        instance_type="c6i.xlarge",
        category=cat,
        cpu_capacity=cpu,
        memory_capacity=mem,
        hourly_price=price,
        interruption_rate=rate,
        status=status,
        assigned_task_id=None
    )

def test_fcfs_scheduler_ordering():
    t1 = create_task("t-first", duration=60.0, queue_time=5.0)
    t2 = create_task("t-second", duration=30.0, queue_time=10.0)
    vms = [create_vm("vm-01", "Worker-1")]

    decisions = scheduler_engine.execute_scheduling("FCFS", [t2, t1], vms, virtual_time=12.0)
    assigned = [d for d in decisions if d.vm is not None]
    assert len(assigned) == 1
    assert assigned[0].task.task_id == "t-first"
    assert "FCFS" in assigned[0].reason

def test_sjf_scheduler_ordering():
    t_long = create_task("t-long", duration=120.0, queue_time=1.0)
    t_short = create_task("t-short", duration=25.0, queue_time=2.0)
    vms = [create_vm("vm-01", "Worker-1")]

    decisions = scheduler_engine.execute_scheduling("SJF", [t_long, t_short], vms, virtual_time=5.0)
    assigned = [d for d in decisions if d.vm is not None]
    assert len(assigned) == 1
    assert assigned[0].task.task_id == "t-short"
    assert "SJF" in assigned[0].reason

def test_priority_scheduler_ordering():
    t_low = create_task("t-low", duration=30.0, queue_time=1.0, priority="LOW")
    t_high = create_task("t-high", duration=60.0, queue_time=5.0, priority="HIGH")
    vms = [create_vm("vm-01", "Worker-1")]

    decisions = scheduler_engine.execute_scheduling("PRIORITY", [t_low, t_high], vms, virtual_time=6.0)
    assigned = [d for d in decisions if d.vm is not None]
    assert len(assigned) == 1
    assert assigned[0].task.task_id == "t-high"
    assert "Priority [HIGH]" in assigned[0].reason

def test_cost_optimized_prefers_cheapest_feasible_worker():
    t = create_task("t-cost", duration=60.0)
    vm_cheap = create_vm("vm-cheap", "Spot-Cheap", cat="SPOT", price=0.035, rate=0.05)
    vm_expensive = create_vm("vm-exp", "Spot-Exp", cat="SPOT", price=0.090, rate=0.05)

    decisions = scheduler_engine.execute_scheduling("COST_OPTIMIZED", [t], [vm_expensive, vm_cheap], virtual_time=0.0)
    assigned = [d for d in decisions if d.vm is not None]
    assert len(assigned) == 1
    assert assigned[0].vm.vm_id == "vm-cheap"
    assert "Cost-Optimized" in assigned[0].reason

def test_hybrid_scheduler_escalation():
    # A task with retries >= 1 is escalated to On-Demand
    t_retrying = create_task("t-retry", duration=40.0, retries=1)
    vm_spot = create_vm("vm-spot", "Spot-Worker", cat="SPOT", price=0.04)
    vm_ondemand = create_vm("vm-ondemand", "OnDemand-Worker", cat="ON_DEMAND", price=0.17)

    decisions = scheduler_engine.execute_scheduling("HYBRID", [t_retrying], [vm_spot, vm_ondemand], virtual_time=10.0)
    assigned = [d for d in decisions if d.vm is not None]
    assert len(assigned) == 1
    assert assigned[0].vm.category == "ON_DEMAND"
    assert "Escalated to On-Demand" in assigned[0].reason

def test_resource_capacity_enforcement():
    # Task requires 8 vCPU, VM only has 4
    t_huge = create_task("t-huge", duration=30.0, cpu=8, mem=16)
    vm_small = create_vm("vm-small", "SmallNode", cpu=4, mem=16)

    decisions = scheduler_engine.execute_scheduling("FCFS", [t_huge], [vm_small], virtual_time=0.0)
    assert len(decisions) == 1
    assert decisions[0].vm is None
    assert "No idle VM with sufficient resources" in decisions[0].reason
