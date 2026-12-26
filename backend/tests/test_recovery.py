import pytest
from app.models.simulation import Simulation, SimulationConfiguration
from app.models.job import BatchJob, BatchTask
from app.models.vm import VirtualMachine
from app.recovery.checkpoint_manager import checkpoint_manager
from app.recovery.interruption_handler import interruption_handler

def test_interruption_with_checkpoint_restores_state(db_session):
    sim = Simulation(simulation_id="sim-chk-test", name="Chk Test")
    cfg = SimulationConfiguration(simulation_id="sim-chk-test")
    vm = VirtualMachine(
        vm_id="vm-spot-1", simulation_id="sim-chk-test", name="Spot-1",
        instance_type="c6i.xlarge", category="SPOT", hourly_price=0.04, status="BUSY"
    )
    job = BatchJob(job_id="job-chk", simulation_id="sim-chk-test", name="Job-Chk")
    task = BatchTask(
        task_id="tsk-chk-1", job_id="job-chk", simulation_id="sim-chk-test", task_index=1,
        total_duration=60.0, elapsed_duration=35.0, remaining_duration=25.0,
        progress_pct=58.33, status="RUNNING", current_vm_id="vm-spot-1",
        checkpoint_enabled=True, checkpoint_interval=15.0, max_retries=3
    )
    vm.assigned_task_id = task.task_id

    db_session.add_all([sim, cfg, vm, job, task])
    db_session.commit()

    # Create checkpoint at 30.0s
    task.elapsed_duration = 30.0
    task.progress_pct = 50.0
    chk = checkpoint_manager.create_checkpoint(db_session, "sim-chk-test", task, vm, virtual_time=30.0)

    # Let task run up to 38.0s (8 seconds of uncheckpointed work)
    task.elapsed_duration = 38.0
    task.remaining_duration = 22.0
    task.progress_pct = 63.33
    db_session.commit()

    # Trigger preemption
    result = interruption_handler.handle_interruption(
        db=db_session,
        simulation_id="sim-chk-test",
        vm_id="vm-spot-1",
        virtual_time=38.0,
        trigger_type="MANUAL"
    )

    assert result["success"] is True
    assert result["checkpoint_id"] == chk.checkpoint_id
    # Lost work should be exactly 38.0 - 30.0 = 8.0 seconds!
    assert abs(result["lost_work_seconds"] - 8.0) < 1e-4
    assert result["restored_progress_pct"] == 50.0

    # Task should be requeued with restored progress
    db_session.refresh(task)
    assert task.status == "RETRYING"
    assert task.elapsed_duration == 30.0
    assert task.remaining_duration == 30.0
    assert task.attempts_count == 1

def test_ondemand_vm_is_immune_to_preemption(db_session):
    sim = Simulation(simulation_id="sim-ondemand", name="OD Test")
    vm = VirtualMachine(
        vm_id="vm-od-1", simulation_id="sim-ondemand", name="OnDemand-1",
        category="ON_DEMAND", hourly_price=0.17, status="BUSY"
    )
    db_session.add_all([sim, vm])
    db_session.commit()

    result = interruption_handler.handle_interruption(
        db=db_session,
        simulation_id="sim-ondemand",
        vm_id="vm-od-1",
        virtual_time=10.0
    )
    assert result["success"] is False
    assert "immune to spot preemption" in result["message"]

def test_retry_limit_exhaustion_marks_task_failed(db_session):
    sim = Simulation(simulation_id="sim-exhaust", name="Exhaust Test")
    vm = VirtualMachine(
        vm_id="vm-spot-ex", simulation_id="sim-exhaust", name="Spot-Ex",
        category="SPOT", hourly_price=0.04, status="BUSY"
    )
    job = BatchJob(job_id="job-ex", simulation_id="sim-exhaust", name="Job-Ex")
    # Task already attempted 2 times out of max 2 retries
    task = BatchTask(
        task_id="tsk-ex", job_id="job-ex", simulation_id="sim-exhaust", task_index=1,
        total_duration=50.0, elapsed_duration=20.0, remaining_duration=30.0,
        progress_pct=40.0, status="RUNNING", current_vm_id="vm-spot-ex",
        checkpoint_enabled=False, max_retries=2, attempts_count=2
    )
    vm.assigned_task_id = task.task_id
    db_session.add_all([sim, vm, job, task])
    db_session.commit()

    result = interruption_handler.handle_interruption(
        db=db_session,
        simulation_id="sim-exhaust",
        vm_id="vm-spot-ex",
        virtual_time=20.0
    )
    assert result["success"] is True
    assert result["recovery_status"] == "FAILED_RETRY_LIMIT"

    db_session.refresh(task)
    assert task.status == "FAILED"
