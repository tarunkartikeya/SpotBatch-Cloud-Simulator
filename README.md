# SpotBatch Cloud Simulator

> **Intelligent Scheduling. Resilient Execution. Lower Compute Costs.** — Full-stack local discrete-event simulator for Spot/Preemptible VM batch scheduling, checkpointing, rollback recovery, and multi-strategy cost comparison.

---

## Project Overview

**SpotBatch Cloud Simulator** models distributed batch workload execution across heterogeneous Spot (preemptible) and On-Demand virtual machine fleets. It runs **100% locally** with zero paid cloud accounts or credentials, using a deterministic virtual clock and discrete-event simulation engine in FastAPI paired with a React 19 + TypeScript engineering console.

---

## Implemented Features

- **5 Scheduling Strategies (`backend/app/scheduler/`):**
  1. **FCFS** — First Come, First Served arrival ordering.
  2. **SJF** — Shortest Job First to minimize average wait/turnaround time.
  3. **Priority-Based** — 3-tier hierarchy (`HIGH` > `NORMAL` > `LOW`) preferring On-Demand VMs for critical tasks.
  4. **Cost-Optimized** — Evaluates preemption hazard rates and checkpoint recovery overhead.
  5. **Hybrid Spot & On-Demand** — Routes flexible batch tasks to Spot VMs and escalates repeatedly interrupted tasks to On-Demand nodes.
- **Deterministic Virtual Clock (`backend/app/simulator/`):** Fast-forwards hours of execution in seconds using reproducible seeds (e.g., `seed=42`) with `Start`, `Pause`, `Resume`, `Stop`, `Reset`, and `Step (+5s)` controls.
- **Checkpointing & Fault Recovery (`backend/app/recovery/`):** Periodic snapshots, manual/automatic Spot preemption triggers, lost-work accounting, rollback to latest valid checkpoint, and retry-limit enforcement.
- **Cost Intelligence & Comparison (`backend/app/analytics/`):** Reconciles billed runtime against an equivalent 100% On-Demand baseline and exports itemized reports in CSV and JSON.
- **12-View Engineering Console (`frontend/src/pages/`):** React 19 + TypeScript UI with Recharts visualizations, TanStack Query, and one-click preset demo setup.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Backend** | Python 3.10+, FastAPI (`>=0.110.0`), Uvicorn, Pydantic v2, SQLAlchemy 2.0, SQLite, asyncio |
| **Frontend** | React 19, TypeScript 5+, Vite, Tailwind CSS v4, Recharts, Lucide React, React Router, TanStack Query |
| **Testing** | pytest (`>=8.0.0`), httpx |

---

## Architecture

```mermaid
flowchart LR
    UI["React 19 + TS Console<br/>(12 Views, Recharts)"] -->|REST /api/*| API["FastAPI Router<br/>(backend/app/api/)"]
    API --> SIM["Discrete-Event Engine<br/>(Virtual Clock + Seed)"]
    SIM --> SCH["Scheduler Engine<br/>(FCFS, SJF, Priority, Cost, Hybrid)"]
    SIM --> REC["Recovery Manager<br/>(Checkpoints & Preemption)"]
    SIM --> ANA["Cost & Metrics Engine<br/>(Baseline Reconciliation)"]
    SIM --> DB[("SQLAlchemy / SQLite")]
    API --> EXP["CSV / JSON Exporters"]
```

---

## Technical Implementation

- **Monorepo Layout:** Decoupled `backend/` (FastAPI + SQLAlchemy) and `frontend/` (Vite + React 19 + TypeScript) communicating over typed REST contracts validated by Pydantic v2 schemas.
- **Authoritative State Transitions:** Worker allocation, preemption, checkpoint serialization, retry counters, and cost records are persisted per simulation experiment in SQLite.
- **Reproducibility:** Passing a fixed `seed` to `POST /api/simulations` reproduces identical preemption sequences and scheduling outcomes across strategies.

---

## Algorithms & Data Structures

- **Scheduling Policies:** FCFS queue, SJF min-duration selection, strict priority queues, expected-cost heuristic incorporating hazard rate and checkpoint overhead, and Hybrid escalation policy.
- **Discrete Event Loop:** Authoritative virtual clock stepping through task dispatch, periodic checkpointing, Spot preemption, rollback recovery, and completion events.
- **Data Structures:** Relational models for `BatchJob`, `BatchTask`, `VM`, `Simulation`, `Checkpoint`, `Attempt`, and `CostRecord`.

---

## Project Structure

```text
SpotBatch-Cloud-Simulator/
├── backend/
│   ├── app/
│   │   ├── api/              # Centralized router & routes/
│   │   ├── core/             # Settings & logging
│   │   ├── database/         # SQLAlchemy base & session
│   │   ├── models/           # ORM models
│   │   ├── schemas/          # Pydantic v2 contracts
│   │   ├── scheduler/        # 5 scheduling strategies
│   │   ├── simulator/        # Virtual clock & step engine
│   │   ├── recovery/         # Checkpointing & preemption handler
│   │   ├── analytics/        # Cost, metrics & comparison engines
│   │   └── main.py
│   ├── tests/                # conftest.py + 5 test modules
│   └── requirements.txt
├── frontend/
│   ├── src/                  # components/, context/, pages/, services/, types/
│   ├── package.json
│   └── vite.config.ts
├── docs/                     # architecture.md, simulation-model.md, cost-model.md, api-guide.md
├── .env.example
├── .gitignore
└── README.md
```

---

## Installation & Execution

### Backend
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\Activate.ps1 | macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
Swagger UI: `http://127.0.0.1:8000/docs`

### Frontend
```bash
cd frontend
npm install
npm run dev
```
App URL: `http://localhost:5173`

---

## Usage Examples

```bash
# Initialize preset demo workload (3 jobs / 15 tasks across 4 Spot + 2 On-Demand VMs)
curl -X POST http://127.0.0.1:8000/api/demo/setup

# Advance the virtual clock by one step
curl -X POST http://127.0.0.1:8000/api/simulations/1/step

# Manually preempt a Spot VM worker
curl -X POST http://127.0.0.1:8000/api/vms/1/interrupt

# Download CSV export
curl -O http://127.0.0.1:8000/api/exports/csv
```

---

## API Documentation

Full endpoint reference is in [`docs/api-guide.md`](docs/api-guide.md):

| Group | Key Endpoints |
|---|---|
| Health & Dashboard | `GET /api/health`, `GET /api/dashboard` |
| Jobs | `POST/GET /api/jobs`, `GET /api/jobs/{job_id}`, `POST /api/jobs/{job_id}/cancel`, `POST /api/jobs/bulk`, `POST /api/jobs/sample` |
| VM Fleet | `GET/POST /api/vms`, `DELETE /api/vms/{vm_id}`, `POST /api/vms/{vm_id}/interrupt` |
| Simulations | `POST/GET /api/simulations`, `POST /api/simulations/{id}/{start,pause,reset,step}`, `GET /api/simulations/{id}/{events,cost-report}` |
| Exports & Demo | `GET /api/exports/csv`, `GET /api/exports/json`, `POST /api/demo/setup` |

---

## Testing & Validation

- **Test Suite (`backend/tests/`):** `test_api.py`, `test_jobs.py`, `test_recovery.py`, `test_scheduler.py`, `test_simulation.py`.
- **Verification Status:**
  - Python syntax compilation (`compileall`): **Passed** during staging preparation.
  - `pytest` suite: Previously reported as `17 passed` in the project README; **not re-executed** in the staging shell because `pytest` is not installed in the active Python 3.15 environment. Run locally with `cd backend && python -m pytest -v`.

---

## Screenshots

No screenshot files are currently committed in this repository.

---

## Known Limitations

- Single-node SQLite persistence is intended for local simulation rather than multi-tenant cloud production.
- Preemption hazard rates and pricing follow analytical simulation models (`docs/cost-model.md`, `docs/simulation-model.md`), not live cloud provider APIs.
- No Docker Compose file or CI workflow is currently included.

---

## Future Improvements

- Add GitHub Actions CI running backend `pytest` and frontend `npm run build` + `npm run lint`.
- Add Dockerfiles + `docker-compose.yml` for one-command startup.
- Capture and commit genuine dashboard screenshots for the preset demo workflow.

---

## Contributor Attribution

- **Bhavana Tarun Bala Anjani Kartikeya** (`tarunkartikeya`) — Author / Developer.

---

## License

No `LICENSE` file is currently specified in this repository.
