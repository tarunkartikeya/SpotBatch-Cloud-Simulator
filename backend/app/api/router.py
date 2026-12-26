from fastapi import APIRouter
from app.api.routes.health import router as health_router
from app.api.routes.dashboard import router as dashboard_router
from app.api.routes.jobs import router as jobs_router
from app.api.routes.vms import router as vms_router
from app.api.routes.simulations import router as simulations_router
from app.api.routes.checkpoints import router as checkpoints_router
from app.api.routes.scheduler import router as scheduler_router
from app.api.routes.analytics import router as analytics_router
from app.api.routes.exports import router as exports_router

api_router = APIRouter()

api_router.include_router(health_router, tags=["Health"])
api_router.include_router(dashboard_router, tags=["Dashboard"])
api_router.include_router(jobs_router, tags=["Jobs"])
api_router.include_router(vms_router, tags=["Virtual Machines"])
api_router.include_router(simulations_router, tags=["Simulations"])
api_router.include_router(checkpoints_router, tags=["Checkpoints"])
api_router.include_router(scheduler_router, tags=["Scheduler"])
api_router.include_router(analytics_router, tags=["Analytics"])
api_router.include_router(exports_router, tags=["Exports"])
