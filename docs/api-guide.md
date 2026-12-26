# SpotBatch Cloud Simulator: REST API Guide

The FastAPI backend exposes fully typed, validated endpoints under the `/api` prefix. Interactive Swagger documentation is automatically available locally at `http://127.0.0.1:8000/docs`.

## Key Endpoints Reference

### Health & Telemetry
- `GET /api/health`: Health status, application name, UTC timestamp.
- `GET /api/dashboard`: Live consolidated dashboard payload (tasks, workers, cost, savings %, recent activity).

### Batch Jobs
- `POST /api/jobs`: Submit a batch job. Automatically decomposes into logical tasks.
- `GET /api/jobs`: Query submitted jobs with search and status filtering.
- `GET /api/jobs/{job_id}`: Job detail view with all sub-tasks and retry attempts.
- `POST /api/jobs/{job_id}/cancel`: Cancel job and release any active worker allocations.
- `POST /api/jobs/bulk`: Bulk job submission array.
- `POST /api/jobs/sample`: Generate standard scientific, ML, and data processing batch workloads.

### VM Fleet
- `GET /api/vms`: Query all VMs in the active simulation fleet.
- `POST /api/vms`: Provision a new VM with custom vCPU, RAM, price, and preemption rate.
- `DELETE /api/vms/{vm_id}`: Decommission worker (requires `force=true` if active task is assigned).
- `POST /api/vms/{vm_id}/interrupt`: Manually trigger Spot preemption on worker.

### Simulations
- `POST /api/simulations`: Initialize a simulation environment with custom strategy and seed.
- `GET /api/simulations`: List all historical experiments.
- `POST /api/simulations/{id}/start`: Start background ticking.
- `POST /api/simulations/{id}/pause`: Pause virtual clock.
- `POST /api/simulations/{id}/reset`: Reset virtual clock to $t=0$, requeuing all tasks.
- `POST /api/simulations/{id}/step`: Advance virtual clock by single discrete step (e.g., $+5\text{s}$).
- `GET /api/simulations/{id}/events`: Event stream of state transitions.
- `GET /api/simulations/{id}/cost-report`: Itemized financial breakdown.

### Reporting & Exports
- `GET /api/exports/csv`: Download CSV export of tasks, VMs, or cost audit records.
- `GET /api/exports/json`: Export full JSON simulation bundle.
- `POST /api/demo/setup`: One-click reproducible college demonstration scenario.
