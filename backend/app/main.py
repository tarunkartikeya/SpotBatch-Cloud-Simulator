import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.database.session import engine, SessionLocal
from app.database.base import Base
from app.api.router import api_router
from app.api.routes.analytics import setup_demo_scenario
from app.models.simulation import Simulation

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("spotbatch")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: initialize database tables
    logger.info("Initializing SpotBatch database schema...")
    Base.metadata.create_all(bind=engine)
    
    # Auto-seed initial demo simulation if database is fresh
    db = SessionLocal()
    try:
        existing = db.query(Simulation).first()
        if not existing:
            logger.info("Fresh database detected. Initializing default demonstration scenario...")
            setup_demo_scenario(db)
    except Exception as e:
        logger.error(f"Error initializing demo scenario on startup: {e}")
    finally:
        db.close()
        
    yield
    # Shutdown logic if needed
    logger.info("SpotBatch Cloud Simulator shutting down.")

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Educational Cloud Computing Simulator for Spot/Preemptible VM Batch Workloads, Fault Tolerance, and Intelligent Scheduling.",
    version="1.0.0",
    lifespan=lifespan
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Allow all for seamless local development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix=settings.API_V1_STR)

@app.get("/")
def root_redirect():
    return {
        "name": settings.PROJECT_NAME,
        "tagline": "Intelligent Scheduling. Resilient Execution. Lower Compute Costs.",
        "docs_url": "/docs",
        "api_prefix": settings.API_V1_STR
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
