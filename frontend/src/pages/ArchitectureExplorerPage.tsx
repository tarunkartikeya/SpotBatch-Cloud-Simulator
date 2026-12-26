import React, { useState } from 'react';
import {
  Network,
  Layers,
  Cpu,
  Server,
  ShieldCheck,
  TrendingDown,
  Database,
  ArrowRight,
  ShieldAlert,
  ChevronRight,
  Code2,
} from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';

export const ArchitectureExplorerPage: React.FC = () => {
  const [selectedLayer, setSelectedLayer] = useState<string>('scheduler');

  const layers = [
    {
      id: 'ui',
      title: '1. UI & Visual Console',
      tech: 'React 19, TypeScript, Tailwind CSS v4, Recharts',
      summary: 'Responsive engineering console providing real-time telemetry, worker maps, and interactive control bars.',
      details:
        'Uses TanStack Query and controlled polling over Vite proxy to maintain real-time synchronization with the backend state machine without inventing artificial progress.',
    },
    {
      id: 'api',
      title: '2. FastAPI REST Interface',
      tech: 'FastAPI, Pydantic v2, Uvicorn, ASGI',
      summary: 'Typed asynchronous HTTP gateway validating workload schemas and handling control signals.',
      details:
        'Provides idempotent endpoints for starting, pausing, stepping, resetting, and manually preempting VMs with strict Pydantic model validation.',
    },
    {
      id: 'queue',
      title: '3. Persistent Task Queue',
      tech: 'SQLAlchemy 2.0, Discrete FIFO & Priority Queues',
      summary: 'Maintains waiting and retrying tasks with hardware resource constraints (vCPU and RAM).',
      details:
        'Prevents duplicate dispatch, tracks arrival timestamps for queue waiting duration accounting, and enforces retry limits.',
    },
    {
      id: 'scheduler',
      title: '4. Scheduling Engine',
      tech: 'Modular Python Strategy Service (FCFS, SJF, Priority, Cost-Optimized, Hybrid)',
      summary: 'Core algorithmic dispatcher mapping eligible tasks to compatible Spot or On-Demand workers.',
      details:
        'Evaluates hardware quotas, calculates expected execution costs considering preemption probabilities, escalates repeatedly interrupted tasks to On-Demand anchors, and outputs human-readable decision rationales.',
    },
    {
      id: 'fleet',
      title: '5. Virtual Worker Fleet',
      tech: 'Heterogeneous Spot & On-Demand Worker Instances',
      summary: 'Simulated compute instances with configurable hourly prices and preemption hazard rates.',
      details:
        'Models realistic provider spot preemption behavior, resource utilization tracking, and uptime billing without needing cloud credentials.',
    },
    {
      id: 'recovery',
      title: '6. Checkpoint & Recovery Manager',
      tech: 'State Snapshot Serialization, Rollback & Requeue Policy',
      summary: 'Protects state by saving periodic snapshots and salvaging work during spot preemption events.',
      details:
        'Calculates exact uncheckpointed lost compute time, enforces retry limit thresholds (transitions to FAILED if exhausted), and restores closest valid snapshot.',
    },
    {
      id: 'analytics',
      title: '7. Cost & Reliability Engine',
      tech: 'Mathematical Analytics & Baseline Modeling',
      summary: 'Reconciles billed runtime against equivalent 100% On-Demand baselines to compute net dollar and percentage savings.',
      details:
        'Computes logical completion rates, throughput per virtual cluster hour, and multi-objective Pareto trade-off recommendations.',
    },
    {
      id: 'database',
      title: '8. SQLite Persistence Layer',
      tech: 'SQLite, Indexed Relational Schema, ACID Transactions',
      summary: 'Zero-configuration embedded relational store recording all experiments, snapshots, and audit feeds.',
      details:
        'Stores immutable historical experiment reports that persist across sessions and can be exported as standard CSV or JSON files.',
    },
  ];

  const selectedLayerInfo = layers.find((l) => l.id === selectedLayer) || layers[3];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Architecture Explorer & System Topology"
        description="Comprehensive technical walkthrough of SpotBatch's distributed simulation pipeline, state machine transitions, and cloud fault tolerance design."
      />

      {/* Cloud Simulation Disclaimer */}
      <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs text-amber-800 dark:text-amber-300 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
        <div>
          <span className="font-bold">Educational Simulation Disclaimer:</span> SpotBatch Cloud
          Simulator executes entirely locally on your workstation using a deterministic virtual clock
          and discrete event engine. All instance types, prices, and preemption hazards are configurable
          engineering assumptions. No live cloud resources or paid provider credentials are required.
        </div>
      </div>

      {/* Interactive Topology Pipeline */}
      <Card
        title="Distributed Cloud Simulator Topology"
        subtitle="Click any architectural layer to inspect its implementation, technologies, and system responsibilities"
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 py-4 overflow-x-auto">
          {layers.map((layer) => {
            const isSelected = selectedLayer === layer.id;
            return (
              <button
                key={layer.id}
                onClick={() => setSelectedLayer(layer.id)}
                className={`p-3 rounded-lg border text-left transition-all flex flex-col justify-between ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/40 shadow-xs ring-2 ring-blue-500/20'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
                }`}
              >
                <span className="text-[10px] font-bold text-slate-400 block uppercase">
                  Layer
                </span>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-1 line-clamp-2">
                  {layer.title.split('. ')[1]}
                </span>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">
                    Inspect
                  </span>
                  <ChevronRight className="w-3 h-3 text-slate-400" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Layer Detail Box */}
        <div className="mt-4 p-5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-2 mb-2">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              {selectedLayerInfo.title}
            </h4>
            <Badge variant="purple" size="sm">
              {selectedLayerInfo.tech}
            </Badge>
          </div>
          <p className="text-xs text-slate-700 dark:text-slate-300 font-medium">
            {selectedLayerInfo.summary}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
            {selectedLayerInfo.details}
          </p>
        </div>
      </Card>

      {/* Workload Execution Lifecycle Stages */}
      <Card
        title="End-to-End Batch Workload Lifecycle"
        subtitle="13 sequential state transitions executed deterministically by the virtual clock engine"
      >
        <div className="space-y-3">
          {[
            { step: '01', title: 'Workload Submission', desc: 'Batch job submitted with task duration, CPU/RAM quotas, and priority.' },
            { step: '02', title: 'Task Generation', desc: 'Job decomposed into independently schedulable logical tasks added to persistent queue.' },
            { step: '03', title: 'Scheduler Dispatch', desc: 'Selected strategy (FCFS, SJF, Priority, Cost-Optimized, Hybrid) matches tasks to compatible idle VMs.' },
            { step: '04', title: 'Allocation & Execution', desc: 'Task transitions to RUNNING; worker vCPU and memory utilization are updated.' },
            { step: '05', title: 'Periodic Checkpointing', desc: 'At designated intervals, state snapshots are written to database incurring configured serialization overhead.' },
            { step: '06', title: 'Spot Preemption Event', desc: 'Triggered manually or via probabilistic hazard rate. VM transitions to INTERRUPTED.' },
            { step: '07', title: 'Snapshot Restoration', desc: 'Interruption handler loads most recent valid checkpoint, salvaging saved progress.' },
            { step: '08', title: 'Lost Work Calculation', desc: 'Delta between current elapsed time and checkpoint timestamp is recorded as lost work.' },
            { step: '09', title: 'Retry Escalation', desc: 'Task attempts incremented. If within threshold, requeued as RETRYING. Hybrid scheduler may route to On-Demand.' },
            { step: '10', title: 'Task Completion', desc: 'Remaining duration reaches zero. Worker released to IDLE; task marked COMPLETED.' },
            { step: '11', title: 'Cost Accounting', desc: 'Billed runtime computed against On-Demand baseline to derive net dollar and percentage savings.' },
            { step: '12', title: 'Persistence & Metrics', desc: 'Comprehensive snapshot recorded in SQLite database for historical reporting.' },
          ].map((item) => (
            <div
              key={item.step}
              className="flex items-center gap-4 p-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-lg text-xs"
            >
              <div className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400 font-mono font-bold flex items-center justify-center shrink-0">
                {item.step}
              </div>
              <div className="flex-1">
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {item.title}:
                </span>{' '}
                <span className="text-slate-500 dark:text-slate-400">{item.desc}</span>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
