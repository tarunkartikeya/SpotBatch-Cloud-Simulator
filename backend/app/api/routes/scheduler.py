from fastapi import APIRouter
from app.scheduler.engine import scheduler_engine

router = APIRouter()

@router.get("/scheduler/strategies")
def list_scheduler_strategies():
    return scheduler_engine.list_strategies()
