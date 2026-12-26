import pytest
from app.models.simulation import Simulation

def test_health_endpoint(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "healthy"

def test_dashboard_and_demo_setup(client):
    demo_res = client.post("/api/demo/setup")
    assert demo_res.status_code == 200
    sim_id = demo_res.json()["simulation_id"]

    dash_res = client.get(f"/api/dashboard?simulation_id={sim_id}")
    assert dash_res.status_code == 200
    dash_data = dash_res.json()
    assert dash_data["total_jobs"] >= 3
    assert dash_data["total_tasks"] >= 15
    assert dash_data["total_vms"] >= 6

def test_csv_and_json_exports(client):
    demo_res = client.post("/api/demo/setup")
    sim_id = demo_res.json()["simulation_id"]

    csv_res = client.get(f"/api/exports/csv?simulation_id={sim_id}&export_type=tasks")
    assert csv_res.status_code == 200
    assert "task_id,job_id" in csv_res.text

    json_res = client.get(f"/api/exports/json?simulation_id={sim_id}")
    assert json_res.status_code == 200
    data = json_res.json()
    assert data["simulation"]["id"] == sim_id
    assert "metrics" in data
    assert "tasks" in data
