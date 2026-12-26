import pytest
from app.models.simulation import Simulation, SimulationConfiguration
from app.models.job import BatchJob, BatchTask
from app.models.vm import VirtualMachine
from app.simulator.engine import simulation_engine
from app.analytics.cost_engine import cost_engine
from app.analytics.metrics_engine import metrics_engine

def test_simulation_step_advances_workload(db_session):
    sim = Simulation(
        simulation_id="sim-step-test",
        name="Step Test",
        scheduling_strategy="FCFS",
        status="RUNNING",
        virtual_clock=0.0
    )
    cfg = SimulationConfiguration(simulation_id="sim-step-test", spot_price_hourly=0.04, ondemand_price_hourly=0.17)
    vm = VirtualMachine(
        vm_id="vm-1", simulation_id="sim-step-test", name="Worker-1",
        category="SPOT", hourly_price=0.04, status="IDLE"
    )
    job = BatchJob(job_id="job-1", simulation_id="sim-step-test", name="Job-1", tasks_count=1)
    task = BatchTask(
        task_id="tsk-1", job_id="job-1", simulation_id="sim-step-test", task_index=1,
        total_duration=10.0, elapsed_duration=0.0, remaining_duration=10.0,
        progress_pct=0.0, status="QUEUED", cpu_required=2, memory_required=4
    )
    db_session.add_all([sim, cfg, vm, job, task])
    db_session.commit()

    # Step 1: Scheduler should assign task to VM-1 and start running
    res1 = simulation_engine.step(db_session, "sim-step-test", delta_seconds=2.0)
    assert res1["virtual_clock"] == 2.0
    db_session.refresh(task)
    assert task.status == "RUNNING"
    assert task.current_vm_id == "vm-1"

    # Step 2: Advance by 10.0s (task should complete)
    res2 = simulation_engine.step(db_session, "sim-step-test", delta_seconds=10.0)
    assert res2["virtual_clock"] == 12.0
    db_session.refresh(task)
    assert task.status == "COMPLETED"
    assert task.progress_pct == 100.0

    # VM should be released back to IDLE
    db_session.refresh(vm)
    assert vm.status == "IDLE"
    assert vm.completed_tasks_count == 1

def test_cost_calculation_and_savings(db_session):
    sim = Simulation(simulation_id="sim-cost-calc", name="Cost Test", virtual_clock=3600.0)
    cfg = SimulationConfiguration(simulation_id="sim-cost-calc", spot_price_hourly=0.04, ondemand_price_hourly=0.17)
    vm_spot = VirtualMachine(
        vm_id="vm-s", simulation_id="sim-cost-calc", name="Spot",
        category="SPOT", hourly_price=0.04, uptime_seconds=3600.0, status="IDLE"
    )
    task_done = BatchTask(
        task_id="t-done", job_id="j-1", simulation_id="sim-cost-calc", task_index=1,
        total_duration=3600.0, elapsed_duration=3600.0, remaining_duration=0.0,
        progress_pct=100.0, status="COMPLETED"
    )
    db_session.add_all([sim, cfg, vm_spot, task_done])
    db_session.commit()

    cost_report = cost_engine.calculate_simulation_cost(db_session, "sim-cost-calc", 3600.0)
    # 1 hour on Spot = $0.04
    assert abs(cost_report["spot_compute_cost"] - 0.04) < 1e-4
    # Baseline 1 hour on OnDemand = $0.17
    assert abs(cost_report["baseline_ondemand_cost"] - 0.17) < 1e-4
    # Absolute savings = $0.13
    assert abs(cost_report["absolute_savings"] - 0.13) < 1e-4
    # Percentage savings = (0.13 / 0.17) * 100 = 76.47%
    assert abs(cost_report["percentage_savings"] - 76.4705) < 0.1
