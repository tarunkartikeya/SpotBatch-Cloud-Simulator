import React, { useState, useEffect } from 'react';
import {
  Cpu,
  Layers,
  ArrowRight,
  HelpCircle,
  Sparkles,
  DollarSign,
  Clock,
  Shield,
  Zap,
} from 'lucide-react';
import { useSimulation } from '../context/SimulationContext';
import { api } from '../services/api';
import { BatchTask, VirtualMachine } from '../types';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';

export const SchedulerLabPage: React.FC = () => {
  const { activeSimulationId, metrics, stepSimulation } = useSimulation();
  const [strategies, setStrategies] = useState<any[]>([]);
  const [selectedStrategy, setSelectedStrategy] = useState<string>('HYBRID');
  const [tasks, setTasks] = useState<BatchTask[]>([]);
  const [vms, setVms] = useState<VirtualMachine[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const fetchMeta = async () => {
      try {
        const strats = await api.getStrategies();
        setStrategies(strats);
        if (metrics?.active_strategy) {
          setSelectedStrategy(metrics.active_strategy);
        }
      } catch (err) {
        console.error('Failed to load strategies:', err);
      }
    };
    fetchMeta();
  }, [metrics?.active_strategy]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [allJobs, allVms] = await Promise.all([
        api.getJobs(activeSimulationId || undefined),
        api.getVMs(activeSimulationId || undefined),
      ]);

      const flattenedTasks: BatchTask[] = [];
      allJobs.forEach((j) => {
        if (j.tasks) flattenedTasks.push(...j.tasks);
      });

      setTasks(flattenedTasks);
      setVms(allVms);
    } catch (err) {
      console.error('Failed to load scheduler data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeSimulationId, metrics?.virtual_time]);

  const queuedTasks = tasks.filter((t) => t.status === 'QUEUED' || t.status === 'RETRYING');
  const activeTasks = tasks.filter((t) => t.status === 'RUNNING' || t.status === 'CHECKPOINTING');
  const availableVms = vms.filter((v) => v.status === 'IDLE' && !v.assigned_task_id);

  const selectedStrategyInfo = strategies.find((s) => s.id === selectedStrategy) || strategies[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Scheduler Lab & Algorithmic Dispatch"
        description="Inspect and compare 5 distinct cloud scheduling strategies. Visualizes the queue dispatch matrix, resource constraints, and human-readable decision rationales."
      />

      {/* Strategy Selection Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {strategies.map((strat) => {
          const isSelected = selectedStrategy === strat.id;
          return (
            <button
              key={strat.id}
              onClick={() => setSelectedStrategy(strat.id)}
              className={`p-3 rounded-xl border text-left transition-all ${
                isSelected
                  ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/40 shadow-xs ring-2 ring-blue-500/20'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                  {strat.id}
                </span>
                {isSelected && (
                  <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                )}
              </div>
              <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                {strat.name}
              </p>
              <p className="text-[10px] text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                {strat.best_for}
              </p>
            </button>
          );
        })}
      </div>

      {/* Selected Strategy Deep-Dive Banner */}
      {selectedStrategyInfo && (
        <Card className="bg-gradient-to-r from-blue-500/5 via-violet-500/5 to-transparent border-blue-200 dark:border-blue-900/50">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-blue-600 text-white rounded-xl shadow-xs shrink-0">
              <Cpu className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {selectedStrategyInfo.name} ({selectedStrategyInfo.id})
                </h3>
                <Badge variant="purple" size="sm">
                  Active Algorithm
                </Badge>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                {selectedStrategyInfo.description}
              </p>
              <div className="mt-2 text-[11px] text-slate-500 flex items-center gap-1.5">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Recommended For:
                </span>{' '}
                {selectedStrategyInfo.best_for}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Queue & Worker Matching Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pending Task Queue */}
        <Card
          title={`Ready Task Queue (${queuedTasks.length} waiting)`}
          subtitle="Tasks waiting for compatible worker instances with matching CPU and memory requirements"
        >
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {queuedTasks.length > 0 ? (
              queuedTasks.map((t) => (
                <div
                  key={t.task_id}
                  className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                      Task #{t.task_index} ({t.task_id})
                    </span>
                    <Badge variant={t.status === 'RETRYING' ? 'danger' : 'warning'} size="sm">
                      {t.status}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <div>Duration: <span className="font-mono text-slate-700 dark:text-slate-300">{t.remaining_duration.toFixed(1)}s</span></div>
                    <div>Needs: <span className="font-mono text-slate-700 dark:text-slate-300">{t.cpu_required}C / {t.memory_required}GB</span></div>
                    <div>Attempts: <span className="font-mono text-slate-700 dark:text-slate-300">{t.attempts_count}/{t.max_retries}</span></div>
                  </div>
                  {t.scheduling_reason && (
                    <div className="text-[11px] text-slate-500 italic border-t border-slate-200 dark:border-slate-700 pt-1">
                      Last Decision: {t.scheduling_reason}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-slate-400 text-xs">
                Queue is empty. All eligible tasks have been scheduled or completed.
              </div>
            )}
          </div>
        </Card>

        {/* Available Idle Workers */}
        <Card
          title={`Available Worker Pool (${availableVms.length} idle)`}
          subtitle="Idle nodes ready to receive task assignments on next simulation clock tick"
        >
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {availableVms.length > 0 ? (
              availableVms.map((v) => (
                <div
                  key={v.vm_id}
                  className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {v.name}
                      </span>
                      <Badge variant={v.category === 'SPOT' ? 'info' : 'purple'} size="sm">
                        {v.category}
                      </Badge>
                    </div>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                      ${v.hourly_price.toFixed(3)}/hr
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <div>Capacity: <span className="font-mono text-slate-700 dark:text-slate-300">{v.cpu_capacity}C / {v.memory_capacity}GB</span></div>
                    <div>Preemption: <span className="font-mono text-slate-700 dark:text-slate-300">{(v.interruption_rate * 100).toFixed(0)}%/hr</span></div>
                    <div>Completed: <span className="font-mono text-slate-700 dark:text-slate-300">{v.completed_tasks_count} tasks</span></div>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-slate-400 text-xs">
                No idle workers. All machines are busy processing or in interruption recovery.
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Active Assignments & Scheduling Rationale Log */}
      <Card
        title="Active Dispatch Allocations & Decision Rationales"
        subtitle="Authoritative log explaining why each worker was selected by the scheduler engine"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider">
                <th className="py-3 px-3">Task ID</th>
                <th className="py-3 px-3">Worker Node</th>
                <th className="py-3 px-3">Strategy Used</th>
                <th className="py-3 px-3">Estimated Cost</th>
                <th className="py-3 px-3">Scheduler Decision Explanation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-sans">
              {activeTasks.length > 0 ? (
                activeTasks.map((t) => {
                  const worker = vms.find((v) => v.vm_id === t.current_vm_id);
                  const estCost = worker ? (t.remaining_duration / 3600) * worker.hourly_price : 0;

                  return (
                    <tr key={t.task_id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-slate-100">
                        {t.task_id}
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {worker ? worker.name : t.current_vm_id}
                        </span>
                        {worker && (
                          <Badge variant={worker.category === 'SPOT' ? 'info' : 'purple'} size="sm" className="ml-2">
                            {worker.category}
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <Badge variant="default" size="sm">
                          {t.scheduling_strategy || 'DEFAULT'}
                        </Badge>
                      </td>
                      <td className="py-3 px-3 font-mono text-emerald-600 dark:text-emerald-400">
                        ${estCost.toFixed(5)}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300 max-w-lg">
                        {t.scheduling_reason || 'Dispatched by priority matching engine.'}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    No active tasks currently executing. Click "Step +5s" or "Start" to advance scheduler.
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
