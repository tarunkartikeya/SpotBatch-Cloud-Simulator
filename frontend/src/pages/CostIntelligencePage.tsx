import React, { useState, useEffect } from 'react';
import {
  DollarSign,
  TrendingDown,
  Server,
  Layers,
  PieChart as PieIcon,
  BarChart2,
  FileSpreadsheet,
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
import { api } from '../services/api';
import { CostReport } from '../types';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';

export const CostIntelligencePage: React.FC = () => {
  const { activeSimulationId, metrics } = useSimulation();
  const [report, setReport] = useState<CostReport | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const loadCostReport = async () => {
    if (!activeSimulationId) return;
    setIsLoading(true);
    try {
      const data = await api.getCostReport(activeSimulationId);
      setReport(data);
    } catch (err) {
      console.error('Failed to load cost report:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCostReport();
  }, [activeSimulationId, metrics?.virtual_time]);

  const spotCost = report?.spot_compute_cost ?? 0.0;
  const ondemandCost = report?.ondemand_compute_cost ?? 0.0;
  const chkCost = report?.checkpoint_overhead_cost ?? 0.0;
  const lostCost = report?.lost_work_cost ?? 0.0;
  const totalCost = report?.total_simulated_cost ?? 0.0;
  const baselineCost = report?.baseline_ondemand_cost ?? 0.0;
  const absoluteSavings = report?.absolute_savings ?? 0.0;
  const percentageSavings = report?.percentage_savings ?? 0.0;

  // Breakdown for Donut Chart
  const breakdownData = [
    { name: 'Spot Compute ($)', value: parseFloat(spotCost.toFixed(5)), color: '#3b82f6' },
    { name: 'On-Demand Compute ($)', value: parseFloat(ondemandCost.toFixed(5)), color: '#8b5cf6' },
    { name: 'Checkpoint Overhead ($)', value: parseFloat(chkCost.toFixed(5)), color: '#10b981' },
    { name: 'Lost Work Billed ($)', value: parseFloat(lostCost.toFixed(5)), color: '#f59e0b' },
  ].filter((d) => d.value > 0);

  // Worker Cost Distribution
  const workerCostData = (report?.by_worker || []).map((w) => ({
    name: w.name,
    'Cost ($)': parseFloat(w.accumulated_cost.toFixed(4)),
    category: w.category,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cost Intelligence & Cloud Economics"
        description="Transparent financial modeling. Reconciles Spot VM preemption discounts against equivalent On-Demand execution baselines, checkpoint storage, and retry overheads."
        actions={
          <div className="flex items-center gap-2">
            <a
              href={`/api/exports/csv?simulation_id=${activeSimulationId || 'default'}&export_type=cost`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" /> Export Cost CSV
            </a>
            <Button variant="outline" size="sm" onClick={loadCostReport}>
              Refresh
            </Button>
          </div>
        }
      />

      {/* Top Cost KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-emerald-500">
          <p className="text-xs text-slate-500 font-medium">Net Cost Reduction</p>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {percentageSavings.toFixed(1)}%
          </h3>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-2 font-medium">
            Saved ${absoluteSavings.toFixed(4)} total
          </p>
        </Card>

        <Card className="border-l-4 border-l-blue-500">
          <p className="text-xs text-slate-500 font-medium">Total Spot Compute Billed</p>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            ${spotCost.toFixed(4)}
          </h3>
          <p className="text-[11px] text-slate-400 mt-2">
            Rate ~65-75% cheaper than On-Demand
          </p>
        </Card>

        <Card className="border-l-4 border-l-slate-500">
          <p className="text-xs text-slate-500 font-medium">On-Demand Baseline Baseline</p>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            ${baselineCost.toFixed(4)}
          </h3>
          <p className="text-[11px] text-slate-400 mt-2">
            100% On-Demand baseline reference
          </p>
        </Card>

        <Card className="border-l-4 border-l-violet-500">
          <p className="text-xs text-slate-500 font-medium">Cost / Completed Task</p>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            ${(report?.cost_per_completed_task ?? 0).toFixed(5)}
          </h3>
          <p className="text-[11px] text-slate-400 mt-2">
            Per Job: ${(report?.cost_per_completed_job ?? 0).toFixed(4)}
          </p>
        </Card>
      </div>

      {/* Itemized Cost Breakdown Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card
          title="Itemized Cost Distribution"
          subtitle="Proportional compute cost factoring Spot, On-Demand, checkpoint overhead, and retried lost work"
        >
          <div className="h-64 w-full flex items-center justify-center">
            {breakdownData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={breakdownData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={4}
                    dataKey="value"
                    label={({ name, value }) => `${name}: $${value.toFixed(4)}`}
                  >
                    {breakdownData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v: any) => [`$${Number(v).toFixed(4)}`, '']}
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
                No billed runtime recorded yet. Run simulation to accumulate compute billing.
              </div>
            )}
          </div>
        </Card>

        <Card
          title="Accumulated Cost by Worker Node"
          subtitle="Cumulative billing per instance based on uptime and hourly rate"
        >
          <div className="h-64 w-full">
            {workerCostData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={workerCostData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(v: any) => [`$${Number(v).toFixed(4)}`, 'Cost']}
                    contentStyle={{
                      backgroundColor: '#1e293b',
                      borderColor: '#334155',
                      color: '#f8fafc',
                      borderRadius: '8px',
                    }}
                  />
                  <Bar dataKey="Cost ($)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-slate-400 text-xs">
                No active workers found.
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Itemized Reconciled Cost Table by Worker */}
      <Card
        title="Worker Fleet Cost Reconciliation Table"
        subtitle="Individual accounting of node runtime, hourly rate, completions, and preemptions"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">Worker Node</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Hourly Price</th>
                <th className="py-3 px-4">Billed Uptime</th>
                <th className="py-3 px-4">Completed Tasks</th>
                <th className="py-3 px-4">Preemptions</th>
                <th className="py-3 px-4 font-bold text-right">Accumulated Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-sans">
              {report?.by_worker && report.by_worker.length > 0 ? (
                report.by_worker.map((w) => (
                  <tr key={w.vm_id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                      {w.name}
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={w.category === 'SPOT' ? 'info' : 'purple'} size="sm">
                        {w.category}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">
                      ${w.hourly_price.toFixed(3)}/hr
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">
                      {w.uptime_seconds.toFixed(1)}s
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">
                      {w.completed_tasks} tasks
                    </td>
                    <td className="py-3 px-4 font-mono text-rose-600">
                      {w.interruptions}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400 text-right">
                      ${w.accumulated_cost.toFixed(5)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No worker cost records found for active simulation.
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
