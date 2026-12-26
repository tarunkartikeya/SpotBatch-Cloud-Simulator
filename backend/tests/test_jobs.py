import pytest
from app.models.job import BatchJob, BatchTask
from app.models.simulation import Simulation

def test_create_job_and_tasks_generation(client, db_session):
    sim = Simulation(
        simulation_id="sim-test-01",
        name="Test Sim",
        scheduling_strategy="HYBRID",
        random_seed=42,
        virtual_clock=0.0
    )
    db_session.add(sim)
    db_session.commit()

    payload = {
        "name": "ETL Spark Pipeline",
        "workload_category": "Data processing",
        "tasks_count": 3,
        "cpu_required": 2,
        "memory_required": 8,
        "duration_per_task": 45.0,
        "priority": "HIGH",
        "max_retries": 3,
        "checkpoint_enabled": True,
        "checkpoint_interval": 15.0,
        "checkpoint_overhead": 2.0
    }
    response = client.post("/api/jobs?simulation_id=sim-test-01", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "ETL Spark Pipeline"
    assert data["tasks_count"] == 3
    assert len(data["tasks"]) == 3
    for t in data["tasks"]:
        assert t["cpu_required"] == 2
        assert t["memory_required"] == 8
        assert t["status"] == "QUEUED"

def test_job_validation_error(client):
    # Invalid tasks_count (0) and negative cpu
    payload = {
        "name": "",
        "tasks_count": 0,
        "cpu_required": -1
    }
    response = client.post("/api/jobs", json=payload)
    assert response.status_code == 422

def test_job_cancellation(client, db_session):
    sim = Simulation(simulation_id="sim-cancel", name="Cancel Sim", scheduling_strategy="FCFS")
    db_session.add(sim)
    db_session.commit()

    job_res = client.post("/api/jobs?simulation_id=sim-cancel", json={
        "name": "Cancelable Batch",
        "tasks_count": 2,
        "cpu_required": 1,
        "memory_required": 2,
        "duration_per_task": 30.0
    })
    job_id = job_res.json()["job_id"]

    cancel_res = client.post(f"/api/jobs/{job_id}/cancel")
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "CANCELLED"

    # Tasks should also be CANCELLED
    tasks = db_session.query(BatchTask).filter_by(job_id=job_id).all()
    assert all(t.status == "CANCELLED" for t in tasks)
