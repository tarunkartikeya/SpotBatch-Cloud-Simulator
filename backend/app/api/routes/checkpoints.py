from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database.session import get_db
from app.models.checkpoint import Checkpoint
from app.schemas.checkpoint import CheckpointResponse

router = APIRouter()

@router.get("/checkpoints", response_model=List[CheckpointResponse])
def list_checkpoints(
    simulation_id: Optional[str] = Query(None),
    task_id: Optional[str] = Query(None),
    job_id: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    query = db.query(Checkpoint)
    if simulation_id:
        query = query.filter(Checkpoint.simulation_id == simulation_id)
    if task_id:
        query = query.filter(Checkpoint.task_id == task_id)
    if job_id:
        query = query.filter(Checkpoint.job_id == job_id)
    return query.order_by(Checkpoint.simulation_timestamp.desc()).all()
