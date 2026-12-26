from fastapi import APIRouter
import datetime

router = APIRouter()

@router.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "SpotBatch Cloud Simulator",
        "version": "1.0.0",
        "timestamp": datetime.datetime.utcnow().isoformat()
    }
