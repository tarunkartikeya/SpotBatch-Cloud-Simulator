import uuid
import datetime
from fastapi import APIRouter, Depends, HTTPException, Query, BackgroundTasks
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database.session import get_db
from app.models.simulation import Simulation, SimulationConfiguration
from app.models.job import BatchJob, BatchTask
from app.models.vm import VirtualMachine
from app.models.event import SimulationEvent
from app.models.checkpoint import Checkpoint
from app.models.interruption import InterruptionEvent
from app.models.attempt import JobAttempt
from app.models.cost import CostRecord
from app.models.metrics import SimulationMetrics
from app.simulator.manager import simulation_manager
from app.simulator.engine import simulation_engine
from app.recovery.interruption_handler import interruption_handler
from app.analytics.cost_engine import cost_engine
from app.analytics.metrics_engine import metrics_engine
from app.schemas.simulation import (
    SimulationCreate,
    SimulationResponse,
    SimulationControlRequest,
    InterruptionTriggerRequest,
    SimulationEventResponse,
)
from app.schemas.analytics import CostReportResponse

router = APIRouter()

@router.post("/simulations", response_model=SimulationResponse)
def create_simulation(sim_in: SimulationCreate, db: Session = Depends(get_db)):
    sim_id = f"sim-{uuid.uuid4().hex[:8]}"
    db_sim = Simulation(
        simulation_id=sim_id,
        name=sim_in.name,
        description=sim_in.description,
        status="IDLE",
        scheduling_strategy=sim_in.scheduling_strategy.upper(),
        random_seed=sim_in.random_seed,
        virtual_clock=0.0,
        speed_multiplier=sim_in.speed_multiplier,
        auto_interruptions_enabled=sim_in.auto_interruptions_enabled
    )
    db.add(db_sim)

    # Add configuration
    cfg = sim_in.config
    db_cfg = SimulationConfiguration(
        simulation_id=sim_id,
        spot_price_hourly=cfg.spot_price_hourly if cfg else 0.04,
        ondemand_price_hourly=cfg.ondemand_price_hourly if cfg else 0.17,
        billing_granularity_seconds=cfg.billing_granularity_seconds if cfg else 1,
        default_checkpoint_overhead_seconds=cfg.default_checkpoint_overhead_seconds if cfg else 2.0,
        default_recovery_overhead_seconds=cfg.default_recovery_overhead_seconds if cfg else 3.0,
        storage_cost_per_gb_hour=cfg.storage_cost_per_gb_hour if cfg else 0.00003,
        interruption_recovery_cooldown=cfg.interruption_recovery_cooldown if cfg else 15.0
    )
    db.add(db_cfg)

    # Add default fleet for this simulation
    default_fleet = [
        {"name": "spot-worker-alpha", "type": "c6i.xlarge-spot", "category": "SPOT", "cpu": 4, "mem": 16, "price": 0.040, "rate": 0.10},
        {"name": "spot-worker-beta", "type": "c6i.xlarge-spot", "category": "SPOT", "cpu": 4, "mem": 16, "price": 0.040, "rate": 0.08},
        {"name": "spot-worker-gamma", "type": "m6i.2xlarge-spot", "category": "SPOT", "cpu": 8, "mem": 32, "price": 0.076, "rate": 0.12},
        {"name": "spot-worker-delta", "type": "c6i.2xlarge-spot", "category": "SPOT", "cpu": 8, "mem": 16, "price": 0.072, "rate": 0.09},
        {"name": "ondemand-anchor-01", "type": "c6i.xlarge-ondemand", "category": "ON_DEMAND", "cpu": 4, "mem": 16, "price": 0.170, "rate": 0.0},
        {"name": "ondemand-anchor-02", "type": "m6i.2xlarge-ondemand", "category": "ON_DEMAND", "cpu": 8, "mem": 32, "price": 0.340, "rate": 0.0},
    ]

    for node in default_fleet:
        vm = VirtualMachine(
            vm_id=f"vm-{uuid.uuid4().hex[:6]}",
            simulation_id=sim_id,
            name=node["name"],
            instance_type=node["type"],
            category=node["category"],
            cpu_capacity=node["cpu"],
            memory_capacity=node["mem"],
            hourly_price=node["price"],
            interruption_rate=node["rate"],
            status="IDLE"
        )
        db.add(vm)

    # Initial event
    evt = SimulationEvent(
        event_id=f"evt-{uuid.uuid4().hex[:8]}",
        simulation_id=sim_id,
        virtual_timestamp=0.0,
        event_type="SIMULATION_CREATED",
        severity="INFO",
        title="Simulation Environment Initialized",
        details=f"Initialized '{sim_in.name}' with strategy '{sim_in.scheduling_strategy}' and 6-node heterogeneous worker fleet."
    )
    db.add(evt)

    db.commit()
    db.refresh(db_sim)
    return db_sim

@router.get("/simulations", response_model=List[SimulationResponse])
def list_simulations(db: Session = Depends(get_db)):
    return db.query(Simulation).order_by(Simulation.created_at.desc()).all()

@router.get("/simulations/{simulation_id}", response_model=SimulationResponse)
def get_simulation(simulation_id: str, db: Session = Depends(get_db)):
    sim = db.query(Simulation).filter(Simulation.simulation_id == simulation_id).first()
    if not sim:
        raise HTTPException(status_code=404, detail="Simulation not found")
    return sim

@router.post("/simulations/{simulation_id}/start")
async def start_sim(simulation_id: str, db: Session = Depends(get_db)):
    sim = db.query(Simulation).filter(Simulation.simulation_id == simulation_id).first()
    if not sim:
        raise HTTPException(status_code=404, detail="Simulation not found")
    await simulation_manager.start_simulation(simulation_id)
    return {"status": "RUNNING", "message": f"Simulation {simulation_id} started in background"}

@router.post("/simulations/{simulation_id}/pause")
async def pause_sim(simulation_id: str, db: Session = Depends(get_db)):
    sim = db.query(Simulation).filter(Simulation.simulation_id == simulation_id).first()
    if not sim:
        raise HTTPException(status_code=404, detail="Simulation not found")
    await simulation_manager.pause_simulation(simulation_id)
    return {"status": "PAUSED", "message": f"Simulation {simulation_id} paused"}

@router.post("/simulations/{simulation_id}/resume")
async def resume_sim(simulation_id: str, db: Session = Depends(get_db)):
    sim = db.query(Simulation).filter(Simulation.simulation_id == simulation_id).first()
    if not sim:
        raise HTTPException(status_code=404, detail="Simulation not found")
    await simulation_manager.start_simulation(simulation_id)
    return {"status": "RUNNING", "message": f"Simulation {simulation_id} resumed"}

@router.post("/simulations/{simulation_id}/stop")
async def stop_sim(simulation_id: str, db: Session = Depends(get_db)):
    sim = db.query(Simulation).filter(Simulation.simulation_id == simulation_id).first()
    if not sim:
        raise HTTPException(status_code=404, detail="Simulation not found")
    await simulation_manager.stop_simulation(simulation_id)
    return {"status": "STOPPED", "message": f"Simulation {simulation_id} stopped"}

@router.post("/simulations/{simulation_id}/step")
def step_sim(simulation_id: str, req: Optional[SimulationControlRequest] = None, db: Session = Depends(get_db)):
    sim = db.query(Simulation).filter(Simulation.simulation_id == simulation_id).first()
    if not sim:
        raise HTTPException(status_code=404, detail="Simulation not found")

    step_sec = req.step_seconds if req and req.step_seconds else 5.0
    result = simulation_manager.step_simulation(simulation_id, step_sec)
    return result

@router.post("/simulations/{simulation_id}/reset")
async def reset_sim(simulation_id: str, db: Session = Depends(get_db)):
    """Reset active simulation to t=0, requeuing all tasks and restoring fleet."""
    await simulation_manager.stop_simulation(simulation_id)

    sim = db.query(Simulation).filter(Simulation.simulation_id == simulation_id).first()
    if not sim:
        raise HTTPException(status_code=404, detail="Simulation not found")

    sim.virtual_clock = 0.0
    sim.status = "IDLE"

    # Reset tasks
    tasks = db.query(BatchTask).filter(BatchTask.simulation_id == simulation_id).all()
    for t in tasks:
        t.status = "QUEUED"
        t.current_vm_id = None
        t.elapsed_duration = 0.0
        t.remaining_duration = t.total_duration
        t.progress_pct = 0.0
        t.attempts_count = 0
        t.total_lost_work_seconds = 0.0
        t.total_checkpoint_overhead_seconds = 0.0
        t.last_checkpoint_progress = 0.0

    # Reset VMs
    vms = db.query(VirtualMachine).filter(VirtualMachine.simulation_id == simulation_id).all()
    for v in vms:
        v.status = "IDLE"
        v.assigned_task_id = None
        v.cpu_utilization = 0.0
        v.memory_utilization = 0.0
        v.uptime_seconds = 0.0
        v.accumulated_cost = 0.0
        v.interruption_count = 0
        v.completed_tasks_count = 0

    # Reset jobs
    jobs = db.query(BatchJob).filter(BatchJob.simulation_id == simulation_id).all()
    for j in jobs:
        j.status = "QUEUED"

    evt = SimulationEvent(
        event_id=f"evt-{uuid.uuid4().hex[:8]}",
        simulation_id=simulation_id,
        virtual_timestamp=0.0,
        event_type="SIMULATION_RESET",
        severity="INFO",
        title="Simulation State Reset",
        details="Virtual clock reset to 0s. All tasks restored to initial ready queue. Worker pool re-initialized."
    )
    db.add(evt)
    db.commit()

    return {"message": "Simulation successfully reset to t=0", "virtual_clock": 0.0}

@router.post("/simulations/{simulation_id}/interruptions")
def trigger_sim_interruption(simulation_id: str, req: InterruptionTriggerRequest, db: Session = Depends(get_db)):
    sim = db.query(Simulation).filter(Simulation.simulation_id == simulation_id).first()
    if not sim:
        raise HTTPException(status_code=404, detail="Simulation not found")

    result = interruption_handler.handle_interruption(
        db=db,
        simulation_id=simulation_id,
        vm_id=req.vm_id,
        virtual_time=sim.virtual_clock,
        trigger_type=req.trigger_type
    )
    if not result.get("success"):
        raise HTTPException(status_code=400, detail=result.get("message"))
    return result

@router.get("/simulations/{simulation_id}/events", response_model=List[SimulationEventResponse])
def get_events(simulation_id: str, limit: int = 50, db: Session = Depends(get_db)):
    events = db.query(SimulationEvent).filter(
        SimulationEvent.simulation_id == simulation_id
    ).order_by(SimulationEvent.virtual_timestamp.desc(), SimulationEvent.created_at.desc()).limit(limit).all()
    return events

@router.get("/simulations/{simulation_id}/metrics")
def get_metrics(simulation_id: str, db: Session = Depends(get_db)):
    sim = db.query(Simulation).filter(Simulation.simulation_id == simulation_id).first()
    if not sim:
        raise HTTPException(status_code=404, detail="Simulation not found")
    return metrics_engine.compute_metrics(db, simulation_id, sim.virtual_clock)

@router.get("/simulations/{simulation_id}/cost-report", response_model=CostReportResponse)
def get_cost_report(simulation_id: str, db: Session = Depends(get_db)):
    sim = db.query(Simulation).filter(Simulation.simulation_id == simulation_id).first()
    if not sim:
        raise HTTPException(status_code=404, detail="Simulation not found")
    return cost_engine.calculate_simulation_cost(db, simulation_id, sim.virtual_clock)
