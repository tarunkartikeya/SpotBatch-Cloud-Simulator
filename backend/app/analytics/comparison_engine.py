from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from app.models.simulation import Simulation
from app.models.metrics import SimulationMetrics
from app.models.cost import CostRecord
from app.analytics.metrics_engine import metrics_engine
from app.analytics.cost_engine import cost_engine

class ComparisonEngine:
    @staticmethod
    def compare_simulations(db: Session, simulation_ids: List[str], objective: str = "BALANCED") -> Dict[str, Any]:
        """
        Compare performance, reliability, and costs across multiple simulation runs.
        Calculates normalized multi-criteria objective scores to provide justifiable recommendation.
        """
        results = []

        for sim_id in simulation_ids:
            sim = db.query(Simulation).filter(Simulation.simulation_id == sim_id).first()
            if not sim:
                continue

            metrics = metrics_engine.compute_metrics(db, sim_id, sim.virtual_clock)
            costs = cost_engine.calculate_simulation_cost(db, sim_id, sim.virtual_clock)

            results.append({
                "simulation_id": sim.simulation_id,
                "strategy": sim.scheduling_strategy,
                "name": sim.name,
                "completed_tasks": metrics["completed_tasks"],
                "failed_tasks": metrics["failed_tasks"],
                "completion_time": sim.virtual_clock,
                "total_simulated_cost": costs["total_simulated_cost"],
                "baseline_cost": costs["baseline_ondemand_cost"],
                "absolute_savings": costs["absolute_savings"],
                "percentage_savings": costs["percentage_savings"],
                "interruptions": metrics["total_interruptions"],
                "lost_work_seconds": metrics["total_lost_work_seconds"],
                "checkpoint_overhead_seconds": metrics["total_checkpoint_overhead_seconds"],
                "avg_vm_utilization": metrics["average_vm_utilization"],
                "task_success_rate": metrics["task_success_rate"],
                "throughput_per_hour": metrics["task_throughput_per_hour"]
            })

        if not results:
            return {
                "items": [],
                "recommendation": {
                    "strategy": "HYBRID",
                    "reason": "No simulation records found for comparison."
                }
            }

        # Multi-objective scoring
        # Normalization helper
        min_cost = min(r["total_simulated_cost"] for r in results)
        max_cost = max(r["total_simulated_cost"] for r in results) or 1.0

        min_time = min(r["completion_time"] for r in results)
        max_time = max(r["completion_time"] for r in results) or 1.0

        scored_results = []
        for r in results:
            cost_norm = 1.0 - (r["total_simulated_cost"] - min_cost) / (max_cost - min_cost + 1e-6)
            time_norm = 1.0 - (r["completion_time"] - min_time) / (max_time - min_time + 1e-6)
            rel_norm = r["task_success_rate"] / 100.0

            if objective == "LOWEST_COST":
                score = cost_norm * 0.8 + rel_norm * 0.2
            elif objective == "HIGHEST_RELIABILITY":
                score = rel_norm * 0.7 + time_norm * 0.2 + cost_norm * 0.1
            elif objective == "SHORTEST_TIME":
                score = time_norm * 0.7 + rel_norm * 0.2 + cost_norm * 0.1
            else: # BALANCED
                score = cost_norm * 0.45 + rel_norm * 0.35 + time_norm * 0.20

            scored_results.append((score, r))

        scored_results.sort(key=lambda x: x[0], reverse=True)
        winner_score, winner = scored_results[0]

        recommendation_reason = (
            f"Strategy '{winner['strategy']}' achieved optimal performance for objective '{objective}'. "
            f"Savings: {winner['percentage_savings']:.1f}% (${winner['absolute_savings']:.4f}), "
            f"Success Rate: {winner['task_success_rate']:.1f}%, Duration: {winner['completion_time']:.1f}s."
        )

        return {
            "items": results,
            "recommendation": {
                "strategy": winner["strategy"],
                "simulation_id": winner["simulation_id"],
                "score": round(winner_score * 100, 1),
                "reason": recommendation_reason
            }
        }

comparison_engine = ComparisonEngine()
