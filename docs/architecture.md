# SpotBatch Cloud Simulator: Architecture Guide

## 1. System Overview
**SpotBatch Cloud Simulator** is a full-stack educational cloud computing platform engineered to demonstrate high-throughput batch workload execution over low-cost Spot/Preemptible Virtual Machines while managing preemption risks, periodic checkpointing, state rollback recovery, retries, and cost optimization.

The system runs entirely locally on standard development hardware without requiring cloud credentials, third-party cloud accounts, or active internet connectivity.

```
+-------------------------------------------------------------------------+
|                  React 19 / TypeScript / Tailwind CSS UI                |
|           (Live Worker Map, Queues, Telemetry & Comparison)             |
+-------------------------------------------------------------------------+
                                     |
                                     v HTTP / REST
+-------------------------------------------------------------------------+
|                        FastAPI ASGI Gateway                             |
|          (Pydantic v2 Contracts, CORS, Exception Handlers)             |
+-------------------------------------------------------------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
|                Authoritative State Machine & Virtual Clock               |
|      (Deterministic Event Dispatcher, Tick Advances, Speed Control)      |
+-------------------------------------------------------------------------+
          |                         |                        |
          v                         v                        v
+--------------------+    +--------------------+    +---------------------+
| Scheduling Engine  |    | Checkpoint Manager |    | Cost & Metrics      |
| - FCFS             |    | - Snapshot Creator |    | - Spot Billed       |
| - SJF              |    | - Lost Work Math   |    | - On-Demand Baseline|
| - Priority-Based   |    | - Requeue & Retry  |    | - Savings % & Net $ |
| - Cost-Optimized   |    | - Worker Recovery  |    | - SLA Success Rate  |
| - Hybrid Fallback  |    +--------------------+    +---------------------+
+--------------------+
                                     |
                                     v
+-------------------------------------------------------------------------+
|                      SQLite Relational Database                         |
|     (Jobs, Tasks, VMs, Checkpoints, Attempts, Cost Records, Events)      |
+-------------------------------------------------------------------------+
```

## 2. Core Subsystems

### 2.1 Virtual Clock & Deterministic Simulation Engine
- **Non-blocking Execution**: The simulation does not rely on wall-clock sleep operations (`time.sleep`) to simulate hours of computation. Virtual time advances in discrete simulated seconds (`t`), enabling the execution of hours of workload in seconds.
- **Authoritative Backend**: The simulation engine is the single source of truth. Task progress, worker state transitions, and preemption events are calculated authoritatively by the Python backend.
- **Repeatable Pseudo-Randomness**: Uses a seeded random generator `random.Random(seed)` ensuring that identical workloads and configurations yield 100% reproducible execution trajectories.

### 2.2 Scheduling Engine (5 Strategies)
1. **First Come, First Served (FCFS)**: Strict arrival sequence order with deterministic tie-breaking.
2. **Shortest Job First (SJF)**: Minimizes queue wait time by giving short tasks execution priority.
3. **Priority-Based**: Enforces high, normal, and low workload priority tiers.
4. **Cost-Optimized**: Models preemption risk probability to pick the cheapest expected execution path.
5. **Hybrid Spot & On-Demand**: Routes flexible, checkpointed workloads to Spot VMs and automatically escalates critical or repeatedly preempted tasks to On-Demand instances.

### 2.3 Fault Tolerance & Checkpoint Manager
- Periodically serializes running task progress into snapshot records (`Checkpoint`).
- Calculates uncheckpointed compute lost during provider evictions.
- Enforces retry limits (`max_retries`) and transitions exhausted tasks to `FAILED`.
