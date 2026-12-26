import csv
import io
import json
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session
from typing import Optional
from app.database.session import get_db
from app.models.simulation import Simulation
from app.models.job import BatchJob, BatchTask
from app.models.vm import VirtualMachine
from app.models.checkpoint import Checkpoint
from app.models.interruption import InterruptionEvent
from app.models.cost import CostRecord
from app.analytics.cost_engine import cost_engine
from app.analytics.metrics_engine import metrics_engine

router = APIRouter()

@router.get("/exports/csv")
def export_csv(
    simulation_id: str,
    export_type: str = Query("tasks", pattern="^(tasks|events|cost|vms)$"),
    db: Session = Depends(get_db)
):
    sim = db.query(Simulation).filter(Simulation.simulation_id == simulation_id).first()
    if not sim:
        raise HTTPException(status_code=404, detail="Simulation not found")

    output = io.StringIO()
    writer = csv.writer(output)

    if export_type == "tasks":
        writer.writerow([
            "task_id", "job_id", "task_index", "cpu", "memory_gb", "duration_sec",
            "progress_pct", "status", "assigned_vm", "attempts", "lost_work_sec", "chk_overhead_sec", "reason"
        ])
        tasks = db.query(BatchTask).filter(BatchTask.simulation_id == simulation_id).all()
        for t in tasks:
            writer.writerow([
                t.task_id, t.job_id, t.task_index, t.cpu_required, t.memory_required, t.total_duration,
                f"{t.progress_pct:.1f}%", t.status, t.current_vm_id or "NONE", t.attempts_count,
                t.total_lost_work_seconds, t.total_checkpoint_overhead_seconds, t.scheduling_reason or ""
            ])
    elif export_type == "vms":
        writer.writerow(["vm_id", "name", "category", "cpu", "memory_gb", "hourly_price", "uptime_sec", "cost", "status", "interruptions", "completed_tasks"])
        vms = db.query(VirtualMachine).filter(VirtualMachine.simulation_id == simulation_id).all()
        for v in vms:
            writer.writerow([v.vm_id, v.name, v.category, v.cpu_capacity, v.memory_capacity, v.hourly_price, v.uptime_seconds, f"${v.accumulated_cost:.4f}", v.status, v.interruption_count, v.completed_tasks_count])
    else:
        # Default cost record export
        writer.writerow(["virtual_time", "spot_cost", "ondemand_cost", "total_cost", "baseline_ondemand", "savings_dollar", "savings_pct"])
        costs = db.query(CostRecord).filter(CostRecord.simulation_id == simulation_id).order_by(CostRecord.virtual_timestamp.asc()).all()
        for c in costs:
            writer.writerow([c.virtual_timestamp, c.spot_compute_cost, c.ondemand_compute_cost, c.total_simulated_cost, c.baseline_ondemand_cost, c.absolute_savings, c.percentage_savings])

    output.seek(0)
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=spotbatch-{export_type}-{simulation_id}.csv"}
    )

@router.get("/exports/json")
def export_json(simulation_id: str, db: Session = Depends(get_db)):
    sim = db.query(Simulation).filter(Simulation.simulation_id == simulation_id).first()
    if not sim:
        raise HTTPException(status_code=404, detail="Simulation not found")

    metrics = metrics_engine.compute_metrics(db, simulation_id, sim.virtual_clock)
    cost = cost_engine.calculate_simulation_cost(db, simulation_id, sim.virtual_clock)
    tasks = db.query(BatchTask).filter(BatchTask.simulation_id == simulation_id).all()
    vms = db.query(VirtualMachine).filter(VirtualMachine.simulation_id == simulation_id).all()

    payload = {
        "simulation": {
            "id": sim.simulation_id,
            "name": sim.name,
            "strategy": sim.scheduling_strategy,
            "clock_seconds": sim.virtual_clock,
            "status": sim.status,
            "seed": sim.random_seed
        },
        "metrics": metrics,
        "cost_summary": cost,
        "tasks": [
            {
                "id": t.task_id, "job_id": t.job_id, "status": t.status, "duration": t.total_duration,
                "progress": t.progress_pct, "attempts": t.attempts_count, "lost_work": t.total_lost_work_seconds
            } for t in tasks
        ],
        "vms": [
            {
                "id": v.vm_id, "name": v.name, "category": v.category, "status": v.status,
                "uptime": v.uptime_seconds, "cost": v.accumulated_cost, "interruptions": v.interruption_count
            } for v in vms
        ]
    }

    return Response(
        content=json.dumps(payload, indent=2),
        media_type="application/json",
        headers={"Content-Disposition": f"attachment; filename=spotbatch-report-{simulation_id}.json"}
    )
