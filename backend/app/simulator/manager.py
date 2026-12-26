import asyncio
import logging
from typing import Dict, Optional
from sqlalchemy.orm import Session
from app.database.session import SessionLocal
from app.models.simulation import Simulation
from app.simulator.engine import simulation_engine

logger = logging.getLogger(__name__)

class SimulationManager:
    def __init__(self):
        self._tasks: Dict[str, asyncio.Task] = {}
        self._running: Dict[str, bool] = {}

    def is_running(self, simulation_id: str) -> bool:
        return self._running.get(simulation_id, False)

    async def start_simulation(self, simulation_id: str):
        """Start or resume background simulation execution."""
        if self._running.get(simulation_id, False):
            return

        db = SessionLocal()
        try:
            sim = db.query(Simulation).filter(Simulation.simulation_id == simulation_id).first()
            if not sim:
                return
            sim.status = "RUNNING"
            db.commit()
        finally:
            db.close()

        self._running[simulation_id] = True
        self._tasks[simulation_id] = asyncio.create_task(self._simulation_loop(simulation_id))

    async def pause_simulation(self, simulation_id: str):
        """Pause running simulation."""
        self._running[simulation_id] = False
        task = self._tasks.get(simulation_id)
        if task and not task.done():
            task.cancel()

        db = SessionLocal()
        try:
            sim = db.query(Simulation).filter(Simulation.simulation_id == simulation_id).first()
            if sim and sim.status == "RUNNING":
                sim.status = "PAUSED"
                db.commit()
        finally:
            db.close()

    async def stop_simulation(self, simulation_id: str):
        """Stop simulation."""
        self._running[simulation_id] = False
        task = self._tasks.get(simulation_id)
        if task and not task.done():
            task.cancel()

        db = SessionLocal()
        try:
            sim = db.query(Simulation).filter(Simulation.simulation_id == simulation_id).first()
            if sim:
                sim.status = "STOPPED"
                db.commit()
        finally:
            db.close()

    def step_simulation(self, simulation_id: str, step_seconds: float = 5.0) -> dict:
        """Advance simulation by a single step of virtual time."""
        db = SessionLocal()
        try:
            result = simulation_engine.step(db, simulation_id, step_seconds)
            return result
        finally:
            db.close()

    async def _simulation_loop(self, simulation_id: str):
        """Continuous background tick loop."""
        try:
            while self._running.get(simulation_id, False):
                db = SessionLocal()
                try:
                    sim = db.query(Simulation).filter(Simulation.simulation_id == simulation_id).first()
                    if not sim or sim.status != "RUNNING":
                        self._running[simulation_id] = False
                        break

                    speed = sim.speed_multiplier or 1.0
                    # Advance 1.0s of virtual time per tick
                    delta_virtual = 1.0 * speed
                    res = simulation_engine.step(db, simulation_id, delta_virtual)

                    if res.get("status") in ["COMPLETED", "STOPPED", "ERROR"]:
                        self._running[simulation_id] = False
                        break
                finally:
                    db.close()

                # Real world sleep between ticks (e.g., 200ms)
                await asyncio.sleep(0.25)
        except asyncio.CancelledError:
            pass
        except Exception as e:
            logger.error(f"Error in simulation loop for {simulation_id}: {e}")
            self._running[simulation_id] = False

simulation_manager = SimulationManager()
