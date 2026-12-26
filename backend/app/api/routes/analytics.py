import uuid
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database.session import get_db
from app.models.simulation import Simulation, SimulationConfiguration
from app.models.job import BatchJob, BatchTask
from app.models.vm import VirtualMachine
from app.models.event import SimulationEvent
from app.analytics.comparison_engine import comparison_engine
from app.simulator.engine import simulation_engine
from app.schemas.analytics import ExperimentComparisonResponse

router = APIRouter()

@router.get("/analytics/comparison", response_model=ExperimentComparisonResponse)
def compare_experiments(
    simulation_ids: Optional[List[str]] = Query(None),
    objective: str = Query("BALANCED"),
    db: Session = Depends(get_db)
):
    if not simulation_ids:
        # Pick top 5 most recent simulations
        sims = db.query(Simulation).order_by(Simulation.created_at.desc()).limit(5).all()
        simulation_ids = [s.simulation_id for s in sims]

    return comparison_engine.compare_simulations(db, simulation_ids, objective)

@router.post("/demo/setup")
def setup_demo_scenario(db: Session = Depends(get_db)):
    """
    Sets up the reproducible demonstration scenario satisfying Section 22:
    - Multiple batch jobs across workload categories
    - Multiple Spot VMs + 2 On-Demand VMs
    - Different priorities, durations, resource requirements
    - Checkpointing enabled for critical workloads
    - Deterministic random seed
    """
    sim_id = f"demo-{uuid.uuid4().hex[:6]}"
    sim = Simulation(
        simulation_id=sim_id,
        name="SpotBatch Production Demonstration",
        description="Comprehensive evaluation of Spot VM preemption resiliency, checkpoint recovery, and Hybrid scheduling.",
        status="IDLE",
        scheduling_strategy="HYBRID",
        random_seed=42,
        virtual_clock=0.0,
        speed_multiplier=2.0,
        auto_interruptions_enabled=True
    )
    db.add(sim)

    cfg = SimulationConfiguration(
        simulation_id=sim_id,
        spot_price_hourly=0.040,
        ondemand_price_hourly=0.170,
        billing_granularity_seconds=1,
        default_checkpoint_overhead_seconds=2.0,
        default_recovery_overhead_seconds=3.0,
        storage_cost_per_gb_hour=0.00003,
        interruption_recovery_cooldown=15.0
    )
    db.add(cfg)

    # 1. Heterogeneous Fleet (Spot + On-Demand)
    fleet = [
        {"id": f"vm-{uuid.uuid4().hex[:6]}", "name": "spot-compute-01", "type": "c6i.xlarge-spot", "cat": "SPOT", "cpu": 4, "mem": 16, "price": 0.040, "rate": 0.12},
        {"id": f"vm-{uuid.uuid4().hex[:6]}", "name": "spot-compute-02", "type": "c6i.xlarge-spot", "cat": "SPOT", "cpu": 4, "mem": 16, "price": 0.040, "rate": 0.10},
        {"id": f"vm-{uuid.uuid4().hex[:6]}", "name": "spot-memory-01", "type": "m6i.2xlarge-spot", "cat": "SPOT", "cpu": 8, "mem": 32, "price": 0.076, "rate": 0.14},
        {"id": f"vm-{uuid.uuid4().hex[:6]}", "name": "spot-compute-03", "type": "c6i.2xlarge-spot", "cat": "SPOT", "cpu": 8, "mem": 16, "price": 0.072, "rate": 0.09},
        {"id": f"vm-{uuid.uuid4().hex[:6]}", "name": "ondemand-anchor-01", "type": "c6i.xlarge-ondemand", "cat": "ON_DEMAND", "cpu": 4, "mem": 16, "price": 0.170, "rate": 0.0},
        {"id": f"vm-{uuid.uuid4().hex[:6]}", "name": "ondemand-anchor-02", "type": "m6i.2xlarge-ondemand", "cat": "ON_DEMAND", "cpu": 8, "mem": 32, "price": 0.340, "rate": 0.0},
    ]

    for node in fleet:
        vm = VirtualMachine(
            vm_id=node["id"],
            simulation_id=sim_id,
            name=node["name"],
            instance_type=node["type"],
            category=node["cat"],
            cpu_capacity=node["cpu"],
            memory_capacity=node["mem"],
            hourly_price=node["price"],
            interruption_rate=node["rate"],
            status="IDLE"
        )
        db.add(vm)

    # 2. Batch Jobs with varying characteristics
    workloads = [
        {
            "name": "Distributed Genomic Sequencing",
            "cat": "Scientific computation",
            "tasks": 4,
            "cpu": 2,
            "mem": 8,
            "dur": 45.0,
            "pri": "HIGH",
            "retries": 3,
            "chk": True,
            "chk_int": 15.0,
            "flex": "SENSITIVE"
        },
        {
            "name": "Large-Scale LLM Inference Sharding",
            "cat": "Machine learning batch inference",
            "tasks": 6,
            "cpu": 4,
            "mem": 16,
            "dur": 60.0,
            "pri": "NORMAL",
            "retries": 3,
            "chk": True,
            "chk_int": 20.0,
            "flex": "FLEXIBLE"
        },
        {
            "name": "Financial Monte Carlo Simulations",
            "cat": "Data processing",
            "tasks": 5,
            "cpu": 2,
            "mem": 4,
            "dur": 30.0,
            "pri": "LOW",
            "retries": 2,
            "chk": False,
            "chk_int": 0.0,
            "flex": "FLEXIBLE"
        }
    ]

    for w in workloads:
        job_id = f"job-{uuid.uuid4().hex[:6]}"
        job = BatchJob(
            job_id=job_id,
            simulation_id=sim_id,
            name=w["name"],
            workload_category=w["cat"],
            tasks_count=w["tasks"],
            cpu_required=w["cpu"],
            memory_required=w["mem"],
            duration_per_task=w["dur"],
            priority=w["pri"],
            max_retries=w["retries"],
            checkpoint_enabled=w["chk"],
            checkpoint_interval=w["chk_int"],
            checkpoint_overhead=2.0,
            flexibility=w["flex"],
            status="QUEUED"
        )
        db.add(job)

        for i in range(w["tasks"]):
            task = BatchTask(
                task_id=f"tsk-{uuid.uuid4().hex[:6]}",
                job_id=job_id,
                simulation_id=sim_id,
                task_index=i + 1,
                cpu_required=w["cpu"],
                memory_required=w["mem"],
                total_duration=w["dur"],
                remaining_duration=w["dur"],
                elapsed_duration=0.0,
                progress_pct=0.0,
                status="QUEUED",
                max_retries=w["retries"],
                checkpoint_enabled=w["chk"],
                checkpoint_interval=w["chk_int"],
                checkpoint_overhead=2.0,
                queue_entry_virtual_time=0.0
            )
            db.add(task)

    evt = SimulationEvent(
        event_id=f"evt-{uuid.uuid4().hex[:8]}",
        simulation_id=sim_id,
        virtual_timestamp=0.0,
        event_type="DEMO_INITIALIZED",
        severity="SUCCESS",
        title="Demonstration Scenario Ready",
        details="Loaded 3 production batch workloads (15 tasks), 6 heterogeneous worker VMs, checkpoint intervals, and deterministic seed 42."
    )
    db.add(evt)
    db.commit()

    return {
        "success": True,
        "simulation_id": sim_id,
        "message": "Demo scenario initialized successfully. Ready to run simulation."
    }
