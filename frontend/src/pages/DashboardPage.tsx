import React from 'react';
import {
  Layers,
  Server,
  DollarSign,
  TrendingDown,
  ShieldAlert,
  CheckCircle2,
  Clock,
  Zap,
  Activity,
  AlertTriangle,
  ArrowUpRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useSimulation } from '../context/SimulationContext';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';

export const DashboardPage: React.FC = () => {
  const { metrics, startSimulation, pauseSimulation, stepSimulation, loadDemoScenario } =
    useSimulation();

  if (!metrics) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center">
        <div className="w-12 h-12 rounded-full border-4 border-blue-600 border-t-transparent animate-spin mb-4" />
        <h3 className="text-base font-semibold text-slate-800 dark:text-slate-200">
          Loading Simulation Metrics...
        </h3>
        <p className="text-xs text-slate-500 mt-1">Connecting to authoritative backend state</p>
      </div>
    );
  }

  const isRunning = metrics.simulation_status === 'RUNNING';

  // Task Distribution Data for Donut Chart
  const taskStatusData = [
    { name: 'Completed', value: metrics.completed_tasks, color: '#10b981' },
    { name: 'Running', value: metrics.running_tasks, color: '#3b82f6' },
    { name: 'Queued', value: metrics.queued_tasks, color: '#f59e0b' },
    { name: 'Failed', value: metrics.failed_tasks, color: '#ef4444' },
  ].filter((d) => d.value > 0);

  // Cost Comparison Chart Data
  const costComparisonData = [
    {
      name: 'Workload Cost ($)',
      'Spot Actual Cost': parseFloat(metrics.simulated_compute_cost.toFixed(4)),
      'On-Demand Baseline': parseFloat(metrics.equivalent_ondemand_cost.toFixed(4)),
    },
  ];

  // Overhead Trade-off Data
  const overheadData = [
    {
      metric: 'Work Preservation',
      'Checkpoint Overhead (s)': parseFloat(metrics.checkpoint_overhead_time.toFixed(1)),
      'Lost Work (s)': parseFloat(metrics.lost_processing_time.toFixed(1)),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview Dashboard"
        description="Authoritative real-time telemetry from the simulation engine. Measures Spot VM cost reduction, interruption recovery, and worker utilization."
        badge={
          <Badge variant={isRunning ? 'success' : 'default'}>
            Status: {metrics.simulation_status}
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => stepSimulation(5.0)}
              disabled={isRunning}
            >
              Step +5s
            </Button>
            {isRunning ? (
              <Button variant="danger" size="sm" onClick={pauseSimulation}>
                Pause Execution
              </Button>
            ) : (
              <Button variant="primary" size="sm" onClick={startSimulation}>
                Run Simulation
              </Button>
            )}
          </div>
        }
      />

      {/* Top Key Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Cost Savings */}
        <Card className="border-l-4 border-l-emerald-500">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Spot Cost Savings
              </p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {metrics.percentage_savings.toFixed(1)}%
              </h3>
            </div>
            <div className="p-2 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 rounded-lg">
              <TrendingDown className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-center text-xs text-emerald-600 dark:text-emerald-400 font-medium">
            <span>Saved ${metrics.absolute_savings.toFixed(4)} vs On-Demand</span>
          </div>
        </Card>

        {/* Compute Cost Actual vs Baseline */}
        <Card className="border-l-4 border-l-blue-500">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Simulated Cost
              </p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                ${metrics.simulated_compute_cost.toFixed(4)}
              </h3>
            </div>
            <div className="p-2 bg-blue-50 dark:bg-blue-950/60 text-blue-600 rounded-lg">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Baseline: ${metrics.equivalent_ondemand_cost.toFixed(4)}
          </div>
        </Card>

        {/* Task Completion Rate */}
        <Card className="border-l-4 border-l-violet-500">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Completed Tasks
              </p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {metrics.completed_tasks} / {metrics.total_tasks}
              </h3>
            </div>
            <div className="p-2 bg-violet-50 dark:bg-violet-950/60 text-violet-600 rounded-lg">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {metrics.task_success_rate.toFixed(1)}%
            </span>{' '}
            success rate ({metrics.failed_tasks} failed)
          </div>
        </Card>

        {/* Fault Tolerance & Preemptions */}
        <Card className="border-l-4 border-l-amber-500">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Spot Interruptions
              </p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {metrics.total_interruptions}
              </h3>
            </div>
            <div className="p-2 bg-amber-50 dark:bg-amber-950/60 text-amber-600 rounded-lg">
              <ShieldAlert className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Recovered: {metrics.successful_recoveries} via checkpoints
          </div>
        </Card>
      </div>

      {/* Fleet & Resource Status Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 rounded-xl">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-50 dark:bg-blue-950/40 text-blue-600 rounded-lg">
            <Server className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[11px] text-slate-500">Spot Workers Active</p>
            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
              {metrics.active_spot_vms} Nodes
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-violet-50 dark:bg-violet-950/40 text-violet-600 rounded-lg">
            <Server className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[11px] text-slate-500">On-Demand Anchors</p>
            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
              {metrics.active_ondemand_vms} Nodes
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 rounded-lg">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[11px] text-slate-500">Avg VM Utilization</p>
            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
              {metrics.average_vm_utilization.toFixed(1)}%
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-amber-50 dark:bg-amber-950/40 text-amber-600 rounded-lg">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[11px] text-slate-500">Lost Compute Time</p>
            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
              {metrics.lost_processing_time.toFixed(1)}s
            </p>
          </div>
        </div>
      </div>

      {/* Main Visual Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Cost Comparison Bar Chart */}
        <Card
          title="Spot Strategy vs On-Demand Baseline Cost"
          subtitle="Reconciled compute cost comparing actual billed runtime vs hypothetical 100% On-Demand"
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={costComparisonData} margin={{ top: 20, right: 30, left: 10, bottom: 5 }}>
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(val: any) => [`$${val}`, '']}
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    borderColor: '#334155',
                    color: '#f8fafc',
                    borderRadius: '8px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Spot Actual Cost" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="On-Demand Baseline" fill="#94a3b8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Task Lifecycle Distribution */}
        <Card
          title="Task Execution Lifecycle Distribution"
          subtitle="Breakdown of logical tasks across completion, running, queued, and failed states"
        >
          <div className="h-64 w-full flex items-center justify-center">
            {taskStatusData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={taskStatusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={4}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {taskStatusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1e293b',
                      borderColor: '#334155',
                      color: '#f8fafc',
                      borderRadius: '8px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center text-slate-400 text-xs">
                No active tasks in current simulation. Submit jobs or run the demo preset.
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Checkpoint Overhead vs Lost Work Analysis */}
      <Card
        title="Fault Tolerance Trade-off: Checkpoint Overhead vs Work Lost"
        subtitle="Snapshot serialization overhead compared directly against salvaged work following preemption"
      >
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={overheadData} layout="vertical" margin={{ top: 20, right: 30, left: 40, bottom: 5 }}>
              <XAxis type="number" tick={{ fontSize: 12 }} />
              <YAxis dataKey="metric" type="category" tick={{ fontSize: 12 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#1e293b',
                  borderColor: '#334155',
                  color: '#f8fafc',
                  borderRadius: '8px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="Checkpoint Overhead (s)" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
              <Bar dataKey="Lost Work (s)" fill="#f59e0b" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Live Activity Table */}
      <Card
        title="Authoritative Event Feed"
        subtitle="Chronological sequence of simulation transitions emitted by the backend state machine"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-2.5 px-3">Virtual Time</th>
                <th className="py-2.5 px-3">Event Type</th>
                <th className="py-2.5 px-3">Target / Worker</th>
                <th className="py-2.5 px-3">Severity</th>
                <th className="py-2.5 px-3">Event Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-sans">
              {metrics.recent_events && metrics.recent_events.length > 0 ? (
                metrics.recent_events.map((evt) => (
                  <tr key={evt.event_id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-mono font-medium text-slate-600 dark:text-slate-300">
                      t={evt.virtual_timestamp.toFixed(1)}s
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">
                      {evt.title}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-500">
                      {evt.vm_id || evt.task_id || evt.job_id || 'System'}
                    </td>
                    <td className="py-2.5 px-3">
                      <Badge
                        variant={
                          evt.severity === 'SUCCESS'
                            ? 'success'
                            : evt.severity === 'WARNING'
                            ? 'warning'
                            : evt.severity === 'ERROR'
                            ? 'danger'
                            : 'info'
                        }
                        size="sm"
                      >
                        {evt.severity}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 truncate max-w-md">
                      {evt.details}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    No simulation events recorded yet. Start the simulation to observe live state transitions.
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
