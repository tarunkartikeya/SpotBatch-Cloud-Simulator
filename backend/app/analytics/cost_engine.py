from typing import Dict, Any, List
from sqlalchemy.orm import Session
from app.models.vm import VirtualMachine
from app.models.job import BatchJob, BatchTask
from app.models.cost import CostRecord
from app.models.simulation import Simulation, SimulationConfiguration
from app.models.checkpoint import Checkpoint

class CostEngine:
    @staticmethod
    def calculate_simulation_cost(
        db: Session,
        simulation_id: str,
        virtual_time: float
    ) -> Dict[str, Any]:
        """
        Calculates itemized costs for active simulation including Spot compute,
        On-Demand compute, checkpoint storage, lost work overhead, and baseline comparison.
        """
        sim = db.query(Simulation).filter(Simulation.simulation_id == simulation_id).first()
        config = sim.configuration if sim and sim.configuration else None
        
        ondemand_base_rate = config.ondemand_price_hourly if config else 0.17
        storage_rate = config.storage_cost_per_gb_hour if config else 0.00003

        # 1. Compute costs from all VMs for this simulation
        vms = db.query(VirtualMachine).filter(VirtualMachine.simulation_id == simulation_id).all()
        spot_compute_cost = 0.0
        ondemand_compute_cost = 0.0
        by_worker = []

        for vm in vms:
            # Uptime in hours
            uptime_hours = vm.uptime_seconds / 3600.0
            vm_cost = uptime_hours * vm.hourly_price
            if vm.category == "SPOT":
                spot_compute_cost += vm_cost
            else:
                ondemand_compute_cost += vm_cost

            by_worker.append({
                "vm_id": vm.vm_id,
                "name": vm.name,
                "category": vm.category,
                "instance_type": vm.instance_type,
                "uptime_seconds": vm.uptime_seconds,
                "hourly_price": vm.hourly_price,
                "accumulated_cost": vm_cost,
                "completed_tasks": vm.completed_tasks_count,
                "interruptions": vm.interruption_count
            })

        # 2. Checkpoint Storage Cost and Overhead Cost
        checkpoints = db.query(Checkpoint).filter(Checkpoint.simulation_id == simulation_id).all()
        total_checkpoint_storage = 0.0
        total_checkpoint_overhead_seconds = 0.0
        for chk in checkpoints:
            total_checkpoint_storage += chk.storage_cost
            total_checkpoint_overhead_seconds += chk.checkpoint_overhead_seconds

        # Checkpoint compute overhead cost: billed at spot worker rate
        spot_rate = config.spot_price_hourly if config else 0.04
        checkpoint_overhead_cost = (total_checkpoint_overhead_seconds / 3600.0) * spot_rate

        # 3. Tasks & Jobs breakdown
        tasks = db.query(BatchTask).filter(BatchTask.simulation_id == simulation_id).all()
        completed_tasks = [t for t in tasks if t.status == "COMPLETED"]
        total_lost_work_seconds = sum(t.total_lost_work_seconds for t in tasks)
        lost_work_cost = (total_lost_work_seconds / 3600.0) * spot_rate

        # 4. Equivalent On-Demand Baseline Cost
        # What would all completed tasks cost if run uninterrupted on baseline On-Demand VMs?
        baseline_ondemand_cost = 0.0
        for t in completed_tasks:
            baseline_ondemand_cost += (t.total_duration / 3600.0) * ondemand_base_rate

        # Total simulated cost = Spot + OnDemand compute + Checkpoint storage
        total_simulated_cost = spot_compute_cost + ondemand_compute_cost + total_checkpoint_storage

        # Savings calculations
        if baseline_ondemand_cost > 0:
            absolute_savings = max(0.0, baseline_ondemand_cost - total_simulated_cost)
            percentage_savings = (absolute_savings / baseline_ondemand_cost) * 100.0
        else:
            absolute_savings = 0.0
            percentage_savings = 0.0

        num_completed = len(completed_tasks)
        cost_per_task = (total_simulated_cost / num_completed) if num_completed > 0 else 0.0

        # By Job Breakdown
        jobs = db.query(BatchJob).filter(BatchJob.simulation_id == simulation_id).all()
        by_job = []
        completed_jobs_count = 0
        for j in jobs:
            j_tasks = [t for t in tasks if t.job_id == j.job_id]
            j_completed = [t for t in j_tasks if t.status == "COMPLETED"]
            if len(j_tasks) > 0 and len(j_tasks) == len(j_completed):
                completed_jobs_count += 1

            # Job share of compute time
            job_duration_sum = sum(t.elapsed_duration for t in j_tasks)
            job_cost_approx = (job_duration_sum / 3600.0) * spot_rate
            by_job.append({
                "job_id": j.job_id,
                "name": j.name,
                "category": j.workload_category,
                "tasks_count": j.tasks_count,
                "completed_tasks": len(j_completed),
                "approx_cost": job_cost_approx,
                "status": j.status
            })

        cost_per_job = (total_simulated_cost / completed_jobs_count) if completed_jobs_count > 0 else 0.0

        return {
            "simulation_id": simulation_id,
            "virtual_time": virtual_time,
            "spot_compute_cost": spot_compute_cost,
            "ondemand_compute_cost": ondemand_compute_cost,
            "checkpoint_storage_cost": total_checkpoint_storage,
            "checkpoint_overhead_cost": checkpoint_overhead_cost,
            "lost_work_cost": lost_work_cost,
            "total_simulated_cost": total_simulated_cost,
            "baseline_ondemand_cost": baseline_ondemand_cost,
            "absolute_savings": absolute_savings,
            "percentage_savings": percentage_savings,
            "cost_per_completed_task": cost_per_task,
            "cost_per_completed_job": cost_per_job,
            "by_worker": by_worker,
            "by_job": by_job
        }

cost_engine = CostEngine()
