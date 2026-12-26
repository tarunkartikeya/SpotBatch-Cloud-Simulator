import uuid
import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database.session import get_db
from app.models.vm import VirtualMachine
from app.models.simulation import Simulation
from app.models.job import BatchTask
from app.recovery.interruption_handler import interruption_handler
from app.schemas.vm import VMCreate, VMResponse

router = APIRouter()

@router.get("/vms", response_model=List[VMResponse])
def list_vms(
    simulation_id: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    query = db.query(VirtualMachine)
    if simulation_id:
        query = query.filter(VirtualMachine.simulation_id == simulation_id)
    if category:
        query = query.filter(VirtualMachine.category == category.upper())
    if status:
        query = query.filter(VirtualMachine.status == status.upper())
    return query.order_by(VirtualMachine.category.desc(), VirtualMachine.vm_id.asc()).all()

@router.get("/vms/{vm_id}", response_model=VMResponse)
def get_vm(vm_id: str, db: Session = Depends(get_db)):
    vm = db.query(VirtualMachine).filter(VirtualMachine.vm_id == vm_id).first()
    if not vm:
        raise HTTPException(status_code=404, detail=f"Virtual machine {vm_id} not found")
    return vm

@router.post("/vms", response_model=VMResponse)
def create_vm(vm_in: VMCreate, simulation_id: Optional[str] = Query(None), db: Session = Depends(get_db)):
    if not simulation_id:
        sim = db.query(Simulation).order_by(Simulation.created_at.desc()).first()
        if sim:
            simulation_id = sim.simulation_id

    vm_id = f"vm-{uuid.uuid4().hex[:6]}"
    vm = VirtualMachine(
        vm_id=vm_id,
        simulation_id=simulation_id,
        name=vm_in.name,
        instance_type=vm_in.instance_type,
        category=vm_in.category.upper(),
        cpu_capacity=vm_in.cpu_capacity,
        memory_capacity=vm_in.memory_capacity,
        hourly_price=vm_in.hourly_price,
        interruption_rate=vm_in.interruption_rate if vm_in.category.upper() == "SPOT" else 0.0,
        status="IDLE"
    )
    db.add(vm)
    db.commit()
    db.refresh(vm)
    return vm

@router.delete("/vms/{vm_id}")
def delete_vm(vm_id: str, force: bool = False, db: Session = Depends(get_db)):
    vm = db.query(VirtualMachine).filter(VirtualMachine.vm_id == vm_id).first()
    if not vm:
        raise HTTPException(status_code=404, detail=f"Virtual machine {vm_id} not found")

    if vm.assigned_task_id and not force:
        raise HTTPException(
            status_code=400,
            detail=f"Worker {vm.name} is currently running task {vm.assigned_task_id}. Requeue or cancel task before terminating worker, or pass force=true."
        )

    if vm.assigned_task_id and force:
        # Requeue active task
        task = db.query(BatchTask).filter(BatchTask.task_id == vm.assigned_task_id).first()
        if task:
            task.status = "QUEUED"
            task.current_vm_id = None

    vm.status = "TERMINATED"
    db.commit()
    return {"message": f"Worker {vm_id} marked as TERMINATED and decommissioned from pool"}

@router.post("/vms/{vm_id}/interrupt")
def trigger_manual_interruption(vm_id: str, db: Session = Depends(get_db)):
    vm = db.query(VirtualMachine).filter(VirtualMachine.vm_id == vm_id).first()
    if not vm:
        raise HTTPException(status_code=404, detail=f"VM {vm_id} not found")

    sim_id = vm.simulation_id
    virtual_time = 0.0
    if sim_id:
        sim = db.query(Simulation).filter(Simulation.simulation_id == sim_id).first()
        if sim:
            virtual_time = sim.virtual_clock

    result = interruption_handler.handle_interruption(
        db=db,
        simulation_id=sim_id,
        vm_id=vm_id,
        virtual_time=virtual_time,
        trigger_type="MANUAL"
    )

    if not result.get("success"):
        raise HTTPException(status_code=400, detail=result.get("message"))

    return result
