# SpotBatch Cloud Simulator: Simulation Model Specification

## 1. Virtual Clock & Discrete State Transitions
The simulation clock $t$ advances in virtual seconds:
$$t_{next} = t_{current} + \Delta t$$
Where $\Delta t = \text{speed\_multiplier} \times \delta$ in real-time execution mode, or discrete manual stepping values (e.g. $\Delta t = 5.0\text{s}$).

## 2. Worker Lifecycle State Machine
Virtual Machines transition across the following deterministic states:
- `IDLE`: Worker is online, healthy, and has 0 active workloads.
- `BUSY`: Worker has been matched with a task; vCPU and RAM allocated.
- `CHECKPOINTING`: Worker is serializing task state to disk/storage.
- `INTERRUPTED`: Worker has received provider preemption. Workload halted.
- `RECOVERING`: Worker is undergoing provider capacity cooldown before returning to IDLE.
- `TERMINATED`: Decommissioned from the worker pool.

## 3. Spot Preemption Hazard Model
For each active Spot VM, the interruption probability during time step $\Delta t$ is modeled as a Poisson-derived hazard function:
$$P(\text{preemption} \in [t, t+\Delta t]) = \lambda_{\text{spot}} \times \left(\frac{\Delta t}{3600}\right)$$
Where $\lambda_{\text{spot}}$ is the configured preemption rate per virtual hour (e.g., $0.08$ to $0.15$). On-Demand instances have $\lambda_{\text{ondemand}} \equiv 0$.

## 4. Checkpoint Restoration & Work Salvage
When a preemption occurs on worker $W$ with active task $T$:
1. The engine inspects $T$'s checkpoint history to find the latest valid record $C_{latest}$.
2. If $C_{latest}$ exists:
   - Restored Duration: $D_{\text{restored}} = C_{latest}.\text{saved\_duration}$
   - Lost Work: $W_{\text{lost}} = T.\text{elapsed\_duration} - D_{\text{restored}}$
   - Task progress is rolled back to $C_{latest}.\text{progress\_pct}$.
3. If no checkpoint exists:
   - Lost Work: $W_{\text{lost}} = T.\text{elapsed\_duration}$
   - Task progress resets to $0\%$.
4. Task attempt counter $T.\text{attempts\_count}$ increments by 1.
   - If $\text{attempts} \le \text{max\_retries}$, status $\to$ `RETRYING` and re-enters queue.
   - If $\text{attempts} > \text{max\_retries}$, status $\to$ `FAILED`.
