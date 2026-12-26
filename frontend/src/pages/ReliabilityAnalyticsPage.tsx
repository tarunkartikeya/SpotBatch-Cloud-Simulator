import React from 'react';
import {
  BarChart3,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Activity,
  ShieldCheck,
  Zap,
  TrendingUp,
  HelpCircle,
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
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { ProgressBar } from '../components/ui/ProgressBar';

export const ReliabilityAnalyticsPage: React.FC = () => {
  const { metrics } = useSimulation();

  const totalTasks = metrics?.total_tasks ?? 0;
  const completedTasks = metrics?.completed_tasks ?? 0;
  const failedTasks = metrics?.failed_tasks ?? 0;
  const successRate = metrics?.task_success_rate ?? 100.0;
  const throughput = (metrics as any)?.task_throughput_per_hour ?? 0.0;
  const avgWait = (metrics as any)?.avg_queue_wait_time ?? 0.0;
  const avgExec = (metrics as any)?.avg_execution_time ?? 0.0;
  const interruptions = metrics?.total_interruptions ?? 0;
  const recoveries = metrics?.successful_recoveries ?? 0;
  const lostTime = metrics?.lost_processing_time ?? 0.0;

  const recoveryRate = interruptions > 0 ? (recoveries / interruptions) * 100.0 : 100.0;

  const performanceBars = [
    {
      metric: 'Workload Turnaround (s)',
      'Avg Queue Wait (s)': parseFloat(avgWait.toFixed(1)),
      'Avg Turnaround (s)': parseFloat(avgExec.toFixed(1)),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reliability & Distributed System Analytics"
        description="Formal reliability modeling. Differentiates logical task completions from intermediate preemption attempts, measuring throughput and fault tolerance."
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-emerald-500">
          <p className="text-xs text-slate-500 font-medium">Logical Task Success Rate</p>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {successRate.toFixed(1)}%
          </h3>
          <p className="text-[11px] text-slate-400 mt-2">
            {completedTasks} passed, {failedTasks} failed
          </p>
        </Card>

        <Card className="border-l-4 border-l-violet-500">
          <p className="text-xs text-slate-500 font-medium">Interruption Recovery Rate</p>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {recoveryRate.toFixed(1)}%
          </h3>
          <p className="text-[11px] text-slate-400 mt-2">
            {recoveries} successful of {interruptions} preemptions
          </p>
        </Card>

        <Card className="border-l-4 border-l-blue-500">
          <p className="text-xs text-slate-500 font-medium">Workload Throughput</p>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {throughput.toFixed(1)} tasks/hr
          </h3>
          <p className="text-[11px] text-slate-400 mt-2">
            Normalized to virtual hours
          </p>
        </Card>

        <Card className="border-l-4 border-l-amber-500">
          <p className="text-xs text-slate-500 font-medium">Average Queue Wait Time</p>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {avgWait.toFixed(1)}s
          </h3>
          <p className="text-[11px] text-slate-400 mt-2">
            Turnaround: {avgExec.toFixed(1)}s
          </p>
        </Card>
      </div>

      {/* Turnaround Time Analysis Chart */}
      <Card
        title="Queue Waiting vs Execution Turnaround Time"
        subtitle="Measures dispatch latency and worker throughput for completed workloads"
      >
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={performanceBars} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
              <XAxis dataKey="metric" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#1e293b',
                  borderColor: '#334155',
                  color: '#f8fafc',
                  borderRadius: '8px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="Avg Queue Wait (s)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Avg Turnaround (s)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Metric Definitions & Methodology Table */}
      <Card
        title="Reliability Metrics Definitions & Mathematical Methodology"
        subtitle="Clear criteria separating transient worker interruptions from final application SLA results"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">Metric</th>
                <th className="py-3 px-4">Mathematical Definition</th>
                <th className="py-3 px-4">Engineering Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              <tr>
                <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                  Logical Task Completion Rate
                </td>
                <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                  (Tasks_Completed / Tasks_Total) × 100%
                </td>
                <td className="py-3 px-4 text-slate-500">
                  Reflects final workload success. A task that experienced 2 preemptions and succeeded counts as 1 completed task.
                </td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                  Recovery Success Rate
                </td>
                <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                  (Recoveries_Successful / Preemptions_Total) × 100%
                </td>
                <td className="py-3 px-4 text-slate-500">
                  Measures checkpointing integrity. Demonstrates that tasks restored progress without exceeding maximum retry thresholds.
                </td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                  Lost Processing Time
                </td>
                <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                  Σ (Duration_Preemption - Duration_LastCheckpoint)
                </td>
                <td className="py-3 px-4 text-slate-500">
                  Measures uncheckpointed compute cycles discarded upon provider preemption.
                </td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                  Task Throughput
                </td>
                <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                  Tasks_Completed / (Virtual_Elapsed_Seconds / 3600)
                </td>
                <td className="py-3 px-4 text-slate-500">
                  Rate of task completion per simulated cluster hour.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
