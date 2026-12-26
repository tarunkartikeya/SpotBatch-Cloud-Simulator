from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import Optional
from app.database.session import get_db
from app.models.simulation import Simulation
from app.models.event import SimulationEvent
from app.analytics.metrics_engine import metrics_engine
from app.analytics.cost_engine import cost_engine
from app.schemas.analytics import DashboardMetricsResponse
from app.schemas.simulation import SimulationEventResponse

router = APIRouter()

@router.get("/dashboard", response_model=DashboardMetricsResponse)
def get_dashboard_data(
    simulation_id: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    sim = None
    if simulation_id:
        sim = db.query(Simulation).filter(Simulation.simulation_id == simulation_id).first()
    if not sim:
        sim = db.query(Simulation).order_by(Simulation.created_at.desc()).first()

    if not sim:
        return DashboardMetricsResponse(
            total_jobs=0,
            total_tasks=0,
            completed_tasks=0,
            running_tasks=0,
            queued_tasks=0,
            failed_tasks=0,
            active_spot_vms=0,
            active_ondemand_vms=0,
            total_vms=0,
            simulated_compute_cost=0.0,
            equivalent_ondemand_cost=0.0,
            absolute_savings=0.0,
            percentage_savings=0.0,
            task_success_rate=100.0,
            average_vm_utilization=0.0,
            total_interruptions=0,
            successful_recoveries=0,
            lost_processing_time=0.0,
            checkpoint_overhead_time=0.0,
            virtual_time=0.0,
            simulation_status="IDLE",
            active_strategy="HYBRID",
            recent_events=[]
        )

    metrics = metrics_engine.compute_metrics(db, sim.simulation_id, sim.virtual_clock)
    costs = cost_engine.calculate_simulation_cost(db, sim.simulation_id, sim.virtual_clock)

    events = db.query(SimulationEvent).filter(
        SimulationEvent.simulation_id == sim.simulation_id
    ).order_by(SimulationEvent.virtual_timestamp.desc(), SimulationEvent.created_at.desc()).limit(15).all()

    recent_events_dto = [
        SimulationEventResponse(
            event_id=e.event_id,
            simulation_id=e.simulation_id,
            virtual_timestamp=e.virtual_timestamp,
            event_type=e.event_type,
            severity=e.severity,
            job_id=e.job_id,
            task_id=e.task_id,
            vm_id=e.vm_id,
            title=e.title,
            details=e.details,
            created_at=e.created_at
        ) for e in events
    ]

    return DashboardMetricsResponse(
        total_jobs=metrics["total_jobs"],
        total_tasks=metrics["total_tasks"],
        completed_tasks=metrics["completed_tasks"],
        running_tasks=metrics["running_tasks"],
        queued_tasks=metrics["queued_tasks"],
        failed_tasks=metrics["failed_tasks"],
        active_spot_vms=metrics["active_spot_vms"],
        active_ondemand_vms=metrics["active_ondemand_vms"],
        total_vms=metrics["total_vms"],
        simulated_compute_cost=costs["total_simulated_cost"],
        equivalent_ondemand_cost=costs["baseline_ondemand_cost"],
        absolute_savings=costs["absolute_savings"],
        percentage_savings=costs["percentage_savings"],
        task_success_rate=metrics["task_success_rate"],
        average_vm_utilization=metrics["average_vm_utilization"],
        total_interruptions=metrics["total_interruptions"],
        successful_recoveries=metrics["successful_recoveries"],
        lost_processing_time=metrics["total_lost_work_seconds"],
        checkpoint_overhead_time=metrics["total_checkpoint_overhead_seconds"],
        virtual_time=sim.virtual_clock,
        simulation_status=sim.status,
        active_strategy=sim.scheduling_strategy,
        recent_events=recent_events_dto
    )
