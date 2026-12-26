import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  RotateCcw,
  Clock,
  Layers,
  Database,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from 'recharts';
import { useSimulation } from '../context/SimulationContext';
import { api } from '../services/api';
import { Checkpoint } from '../types';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';

export const CheckpointsRecoveryPage: React.FC = () => {
  const { activeSimulationId, metrics } = useSimulation();
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const loadCheckpoints = async () => {
    setIsLoading(true);
    try {
      const data = await api.getCheckpoints(activeSimulationId || undefined);
      setCheckpoints(data);
    } catch (err) {
      console.error('Failed to load checkpoints:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCheckpoints();
  }, [activeSimulationId, metrics?.virtual_time]);

  const totalOverhead = metrics?.checkpoint_overhead_time ?? 0.0;
  const lostWork = metrics?.lost_processing_time ?? 0.0;
  const interruptions = metrics?.total_interruptions ?? 0;
  const recoveries = metrics?.successful_recoveries ?? 0;

  const avgLostPerInterruption = interruptions > 0 ? (lostWork / interruptions).toFixed(1) : '0.0';

  // Trade-off Demonstration Data
  const tradeoffComparison = [
    {
      strategy: 'No Checkpointing',
      'Average Lost Work per Preemption (s)': 35.0,
      'Snapshot Overhead Accumulated (s)': 0.0,
    },
    {
      strategy: 'Moderate Checkpointing (15-20s)',
      'Average Lost Work per Preemption (s)': parseFloat(avgLostPerInterruption),
      'Snapshot Overhead Accumulated (s)': parseFloat(totalOverhead.toFixed(1)),
    },
    {
      strategy: 'Aggressive Checkpointing (5s)',
      'Average Lost Work per Preemption (s)': 2.5,
      'Snapshot Overhead Accumulated (s)': 48.0,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Checkpoints & Fault Tolerance Recovery"
        description="State snapshot engine and preemption resilience metrics. Evaluates the mathematical trade-off between checkpoint serialization overhead and preserved compute cycles."
        actions={
          <Button variant="outline" size="sm" onClick={loadCheckpoints}>
            Refresh Snapshots
          </Button>
        }
      />

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-violet-500">
          <p className="text-xs text-slate-500 font-medium">Saved Checkpoints</p>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {checkpoints.length}
          </h3>
          <p className="text-[11px] text-slate-400 mt-2">
            Persisted in SQLite database
          </p>
        </Card>

        <Card className="border-l-4 border-l-emerald-500">
          <p className="text-xs text-slate-500 font-medium">Successful Recoveries</p>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {recoveries} / {interruptions}
          </h3>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-2 font-medium">
            {interruptions > 0 ? `${((recoveries / interruptions) * 100).toFixed(0)}% resilience` : '100% (No preemptions)'}
          </p>
        </Card>

        <Card className="border-l-4 border-l-blue-500">
          <p className="text-xs text-slate-500 font-medium">Checkpoint Overhead</p>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {totalOverhead.toFixed(1)}s
          </h3>
          <p className="text-[11px] text-slate-400 mt-2">
            Billed snapshot freeze time
          </p>
        </Card>

        <Card className="border-l-4 border-l-amber-500">
          <p className="text-xs text-slate-500 font-medium">Avg Work Lost / Eviction</p>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {avgLostPerInterruption}s
          </h3>
          <p className="text-[11px] text-slate-400 mt-2">
            Total lost work: {lostWork.toFixed(1)}s
          </p>
        </Card>
      </div>

      {/* Trade-off Analysis Chart */}
      <Card
        title="Checkpoint Frequency Optimization Model"
        subtitle="Illustrates the fundamental trade-off: frequent snapshots diminish wasted compute upon preemption but increase billed execution overhead"
      >
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={tradeoffComparison} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
              <XAxis dataKey="strategy" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#1e293b',
                  borderColor: '#334155',
                  color: '#f8fafc',
                  borderRadius: '8px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="Average Lost Work per Preemption (s)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Snapshot Overhead Accumulated (s)" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Checkpoints History Table */}
      <Card
        title="Saved Checkpoint Snapshots"
        subtitle="Authoritative checkpoint records created at runtime and queryable for rollback recovery"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">Checkpoint ID</th>
                <th className="py-3 px-4">Task & Job Target</th>
                <th className="py-3 px-4">Virtual Timestamp</th>
                <th className="py-3 px-4">Saved Progress</th>
                <th className="py-3 px-4">Source Worker</th>
                <th className="py-3 px-4">Overhead Billed</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-sans">
              {checkpoints.length > 0 ? (
                checkpoints.map((chk) => (
                  <tr key={chk.checkpoint_id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-slate-100">
                      {chk.checkpoint_id}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono text-slate-800 dark:text-slate-200">
                        {chk.task_id}
                      </span>
                      <span className="text-[11px] text-slate-400 block font-mono">
                        {chk.job_id}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">
                      t={chk.simulation_timestamp.toFixed(1)}s
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                          {chk.saved_progress_pct.toFixed(1)}%
                        </span>
                        <span className="text-[11px] text-slate-400">
                          ({chk.saved_duration_seconds.toFixed(1)}s)
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400">
                      {chk.source_vm_id || 'System'}
                    </td>
                    <td className="py-3 px-4 font-mono text-violet-600 dark:text-violet-400">
                      +{chk.checkpoint_overhead_seconds.toFixed(1)}s
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={chk.is_valid ? 'success' : 'danger'} size="sm">
                        {chk.is_valid ? 'VALID' : 'CORRUPTED'}
                      </Badge>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No checkpoints captured yet. Checkpoint events occur automatically when running checkpoint-enabled jobs.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
