import uuid
import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database.session import get_db
from app.models.job import BatchJob, BatchTask
from app.models.simulation import Simulation
from app.models.vm import VirtualMachine
from app.models.event import SimulationEvent
from app.schemas.job import JobCreate, JobResponse, BulkJobCreate, TaskResponse

router = APIRouter()

@router.post("/jobs", response_model=JobResponse)
def create_job(job_in: JobCreate, simulation_id: Optional[str] = Query(None), db: Session = Depends(get_db)):
    # Find active simulation if not provided
    if not simulation_id:
        sim = db.query(Simulation).order_by(Simulation.created_at.desc()).first()
        if sim:
            simulation_id = sim.simulation_id

    job_id = f"job-{uuid.uuid4().hex[:8]}"
    db_job = BatchJob(
        job_id=job_id,
        simulation_id=simulation_id,
        name=job_in.name,
        description=job_in.description,
        workload_category=job_in.workload_category,
        tasks_count=job_in.tasks_count,
        cpu_required=job_in.cpu_required,
        memory_required=job_in.memory_required,
        duration_per_task=job_in.duration_per_task,
        priority=job_in.priority.upper(),
        max_retries=job_in.max_retries,
        checkpoint_enabled=job_in.checkpoint_enabled,
        checkpoint_interval=job_in.checkpoint_interval,
        checkpoint_overhead=job_in.checkpoint_overhead,
        deadline=job_in.deadline,
        flexibility=job_in.flexibility.upper(),
        status="QUEUED"
    )
    db.add(db_job)

    # Generate logical tasks
    current_time = 0.0
    if simulation_id:
        sim = db.query(Simulation).filter_by(simulation_id=simulation_id).first()
        if sim:
            current_time = sim.virtual_clock

    for i in range(job_in.tasks_count):
        task_id = f"tsk-{uuid.uuid4().hex[:8]}"
        task = BatchTask(
            task_id=task_id,
            job_id=job_id,
            simulation_id=simulation_id,
            task_index=i + 1,
            cpu_required=job_in.cpu_required,
            memory_required=job_in.memory_required,
            total_duration=job_in.duration_per_task,
            remaining_duration=job_in.duration_per_task,
            elapsed_duration=0.0,
            progress_pct=0.0,
            status="QUEUED",
            max_retries=job_in.max_retries,
            checkpoint_enabled=job_in.checkpoint_enabled,
            checkpoint_interval=job_in.checkpoint_interval,
            checkpoint_overhead=job_in.checkpoint_overhead,
            queue_entry_virtual_time=current_time
        )
        db.add(task)

    if simulation_id:
        evt = SimulationEvent(
            event_id=f"evt-{uuid.uuid4().hex[:8]}",
            simulation_id=simulation_id,
            virtual_timestamp=current_time,
            event_type="JOB_SUBMITTED",
            severity="INFO",
            job_id=job_id,
            title=f"Batch Job Submitted: {job_in.name}",
            details=f"Queued {job_in.tasks_count} tasks ({job_in.cpu_required} vCPU, {job_in.memory_required}GB RAM, {job_in.duration_per_task}s each, Priority: {job_in.priority})."
        )
        db.add(evt)

    db.commit()
    db.refresh(db_job)
    return db_job

@router.post("/jobs/bulk", response_model=List[JobResponse])
def create_bulk_jobs(bulk_in: BulkJobCreate, simulation_id: Optional[str] = Query(None), db: Session = Depends(get_db)):
    created = []
    for j_in in bulk_in.jobs:
        job = create_job(j_in, simulation_id, db)
        created.append(job)
    return created

@router.post("/jobs/sample", response_model=List[JobResponse])
def create_sample_workloads(simulation_id: Optional[str] = Query(None), db: Session = Depends(get_db)):
    samples = [
        JobCreate(
            name="Genomics Sequence Alignment",
            description="Parallel DNA sequence batch alignment pipeline",
            workload_category="Data processing",
            tasks_count=4,
            cpu_required=2,
            memory_required=8,
            duration_per_task=50.0,
            priority="HIGH",
            checkpoint_enabled=True,
            checkpoint_interval=15.0,
            checkpoint_overhead=2.0,
            flexibility="SENSITIVE"
        ),
        JobCreate(
            name="Deep Learning Model Batch Inference",
            description="Vision transformer distributed batch inference across frame shards",
            workload_category="Machine learning batch inference",
            tasks_count=6,
            cpu_required=4,
            memory_required=16,
            duration_per_task=80.0,
            priority="NORMAL",
            checkpoint_enabled=True,
            checkpoint_interval=20.0,
            checkpoint_overhead=3.0,
            flexibility="FLEXIBLE"
        ),
        JobCreate(
            name="Monte Carlo Risk Simulation",
            description="High-frequency financial derivative stochastic simulation",
            workload_category="Scientific computation",
            tasks_count=5,
            cpu_required=2,
            memory_required=4,
            duration_per_task=40.0,
            priority="LOW",
            checkpoint_enabled=True,
            checkpoint_interval=10.0,
            checkpoint_overhead=1.5,
            flexibility="FLEXIBLE"
        )
    ]
    created = []
    for s in samples:
        created.append(create_job(s, simulation_id, db))
    return created

@router.get("/jobs", response_model=List[JobResponse])
def list_jobs(
    simulation_id: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    query = db.query(BatchJob)
    if simulation_id:
        query = query.filter(BatchJob.simulation_id == simulation_id)
    if status:
        query = query.filter(BatchJob.status == status.upper())
    if search:
        query = query.filter(BatchJob.name.ilike(f"%{search}%"))
    return query.order_by(BatchJob.created_at.desc()).all()

@router.get("/jobs/{job_id}", response_model=JobResponse)
def get_job_detail(job_id: str, db: Session = Depends(get_db)):
    job = db.query(BatchJob).filter(BatchJob.job_id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail=f"Job {job_id} not found")
    return job

@router.post("/jobs/{job_id}/cancel", response_model=JobResponse)
def cancel_job(job_id: str, db: Session = Depends(get_db)):
    job = db.query(BatchJob).filter(BatchJob.job_id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail=f"Job {job_id} not found")

    job.status = "CANCELLED"
    tasks = db.query(BatchTask).filter(BatchTask.job_id == job_id).all()
    for t in tasks:
        if t.status not in ["COMPLETED", "FAILED"]:
            if t.current_vm_id:
                vm = db.query(VirtualMachine).filter(VirtualMachine.vm_id == t.current_vm_id).first()
                if vm:
                    vm.status = "IDLE"
                    vm.assigned_task_id = None
                    vm.cpu_utilization = 0.0
                    vm.memory_utilization = 0.0
            t.status = "CANCELLED"
            t.current_vm_id = None

    db.commit()
    db.refresh(job)
    return job
