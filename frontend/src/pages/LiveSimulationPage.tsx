import React, { useState, useEffect } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  StepForward,
  Clock,
  Flame,
  Zap,
  Server,
  Layers,
  Activity,
  ShieldCheck,
  Cpu,
  Sparkles,
  Sliders,
} from 'lucide-react';
import { useSimulation } from '../context/SimulationContext';
import { api } from '../services/api';
import { BatchTask, VirtualMachine, SimulationEvent } from '../types';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ProgressBar } from '../components/ui/ProgressBar';

export const LiveSimulationPage: React.FC = () => {
  const {
    activeSimulationId,
    metrics,
    startSimulation,
    pauseSimulation,
    stepSimulation,
    resetSimulation,
    loadDemoScenario,
    refreshMetrics,
  } = useSimulation();

  const [vms, setVms] = useState<VirtualMachine[]>([]);
  const [tasks, setTasks] = useState<BatchTask[]>([]);
  const [events, setEvents] = useState<SimulationEvent[]>([]);
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(1.0);
  const [stepInput, setStepInput] = useState<number>(5.0);

  const isRunning = metrics?.simulation_status === 'RUNNING';

  const loadData = async () => {
    try {
      const [vmsData, jobsData, eventsData] = await Promise.all([
        api.getVMs(activeSimulationId || undefined),
        api.getJobs(activeSimulationId || undefined),
        api.getEvents(activeSimulationId || 'default', 10),
      ]);

      const flattenedTasks: BatchTask[] = [];
      jobsData.forEach((j) => {
        if (j.tasks) flattenedTasks.push(...j.tasks);
      });

      setVms(vmsData);
      setTasks(flattenedTasks);
      setEvents(eventsData);
    } catch (err) {
      console.error('Failed to load simulation state:', err);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeSimulationId, metrics?.virtual_time]);

  const handleManualInterrupt = async (vmId: string, vmName: string) => {
    try {
      await api.interruptVM(vmId);
      await loadData();
      await refreshMetrics();
    } catch (err: any) {
      alert(`Interruption error: ${err.message}`);
    }
  };

  const queuedTasks = tasks.filter((t) => t.status === 'QUEUED' || t.status === 'RETRYING');
  const runningTasks = tasks.filter((t) => t.status === 'RUNNING' || t.status === 'CHECKPOINTING');
  const completedTasks = tasks.filter((t) => t.status === 'COMPLETED');
  const failedTasks = tasks.filter((t) => t.status === 'FAILED');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live Simulation Workspace"
        description="Interactive cloud worker map and resource allocation board. Observe real-time task progression, Spot VM preemptions, checkpoint snapshots, and state recoveries."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={loadDemoScenario}
              icon={<Sparkles className="w-3.5 h-3.5 text-blue-500" />}
            >
              Load Demo Scenario
            </Button>
          </div>
        }
      />

      {/* Primary Interactive Control Bar */}
      <Card className="bg-slate-900 text-white border-slate-800 shadow-md">
        <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
          {/* Virtual Clock Display */}
          <div className="flex items-center gap-4">
            <div className="p-3 bg-blue-600/20 border border-blue-500/30 rounded-xl text-blue-400">
              <Clock className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <p className="text-[11px] text-slate-400 uppercase font-mono tracking-wider">
                Virtual Simulation Clock
              </p>
              <h2 className="text-2xl font-mono font-bold text-white">
                t = {(metrics?.virtual_time ?? 0).toFixed(1)}s
              </h2>
            </div>
            <div className="h-8 w-px bg-slate-800 hidden sm:block" />
            <div className="hidden sm:block">
              <p className="text-[11px] text-slate-400 uppercase font-mono">Engine Status</p>
              <Badge
                variant={
                  isRunning
                    ? 'success'
                    : metrics?.simulation_status === 'COMPLETED'
                    ? 'info'
                    : 'warning'
                }
                size="md"
                className="mt-0.5"
              >
                {metrics?.simulation_status ?? 'IDLE'}
              </Badge>
            </div>
          </div>

          {/* Execution Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {isRunning ? (
              <Button
                variant="danger"
                size="md"
                onClick={pauseSimulation}
                icon={<Pause className="w-4 h-4" />}
              >
                Pause
              </Button>
            ) : (
              <Button
                variant="success"
                size="md"
                onClick={startSimulation}
                icon={<Play className="w-4 h-4" />}
              >
                Start Simulation
              </Button>
            )}

            <div className="flex items-center bg-slate-800 rounded-lg p-0.5 border border-slate-700">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => stepSimulation(stepInput)}
                disabled={isRunning}
                icon={<StepForward className="w-3.5 h-3.5 text-slate-300" />}
                className="text-white hover:bg-slate-700"
              >
                Step +{stepInput}s
              </Button>
            </div>

            <Button
              variant="outline"
              size="md"
              onClick={resetSimulation}
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              className="text-slate-200 border-slate-700 hover:bg-slate-800"
            >
              Reset
            </Button>

            {/* Speed Multiplier Pill */}
            <div className="flex items-center gap-1.5 bg-slate-800/80 border border-slate-700 px-3 py-1.5 rounded-lg text-xs font-mono text-slate-300">
              <Sliders className="w-3.5 h-3.5 text-blue-400" />
              <span>Speed:</span>
              <select
                value={speedMultiplier}
                onChange={(e) => setSpeedMultiplier(parseFloat(e.target.value))}
                className="bg-transparent text-white font-bold focus:outline-none cursor-pointer"
              >
                <option value="0.5" className="bg-slate-900">0.5x</option>
                <option value="1.0" className="bg-slate-900">1.0x</option>
                <option value="2.0" className="bg-slate-900">2.0x</option>
                <option value="5.0" className="bg-slate-900">5.0x</option>
                <option value="10.0" className="bg-slate-900">10.0x</option>
              </select>
            </div>
          </div>
        </div>
      </Card>

      {/* Pipeline Status Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl">
          <p className="text-[11px] text-slate-500 font-medium">Ready Queue</p>
          <p className="text-xl font-mono font-bold text-amber-600 mt-0.5">
            {queuedTasks.length} tasks
          </p>
        </div>
        <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl">
          <p className="text-[11px] text-slate-500 font-medium">Running Tasks</p>
          <p className="text-xl font-mono font-bold text-blue-600 mt-0.5">
            {runningTasks.length} tasks
          </p>
        </div>
        <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl">
          <p className="text-[11px] text-slate-500 font-medium">Completed Work</p>
          <p className="text-xl font-mono font-bold text-emerald-600 mt-0.5">
            {completedTasks.length} tasks
          </p>
        </div>
        <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl">
          <p className="text-[11px] text-slate-500 font-medium">Preemptions Handled</p>
          <p className="text-xl font-mono font-bold text-rose-600 mt-0.5">
            {metrics?.total_interruptions ?? 0}
          </p>
        </div>
      </div>

      {/* Main Interactive Fleet Worker Map */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Simulated Worker Fleet Allocation Board
            </h3>
            <p className="text-xs text-slate-500">
              Live visual state machine for each VM. Click "Preempt / Interrupt" on any Spot worker to simulate cloud spot capacity eviction.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Spot VM
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-violet-500" /> On-Demand VM
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {vms.map((vm) => {
            const isSpot = vm.category === 'SPOT';
            const isInterrupted = vm.status === 'INTERRUPTED';
            const isBusy = vm.status === 'BUSY' || vm.status === 'CHECKPOINTING';
            const runningTask = tasks.find((t) => t.task_id === vm.assigned_task_id);

            return (
              <Card
                key={vm.vm_id}
                className={`transition-all duration-200 border-2 ${
                  isInterrupted
                    ? 'border-rose-500 bg-rose-50/20 dark:bg-rose-950/20 ring-2 ring-rose-500/20'
                    : isBusy
                    ? 'border-blue-500/80 dark:border-blue-600'
                    : 'border-slate-200/80 dark:border-slate-800'
                }`}
              >
                {/* Node Title & State */}
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {vm.name}
                      </span>
                      <Badge variant={isSpot ? 'info' : 'purple'} size="sm">
                        {vm.category}
                      </Badge>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      {vm.cpu_capacity} vCPU • {vm.memory_capacity}GB RAM • ${vm.hourly_price.toFixed(3)}/hr
                    </span>
                  </div>

                  <Badge
                    variant={
                      isInterrupted
                        ? 'danger'
                        : isBusy
                        ? 'info'
                        : vm.status === 'IDLE'
                        ? 'outline'
                        : 'warning'
                    }
                    size="sm"
                  >
                    {vm.status}
                  </Badge>
                </div>

                {/* Active Task Progress Banner */}
                {runningTask ? (
                  <div className="p-3 bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-900/60 rounded-lg text-xs space-y-2 mb-3">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-blue-900 dark:text-blue-200">
                        Task #{runningTask.task_index} ({runningTask.task_id})
                      </span>
                      <span className="font-mono text-[11px] text-blue-700 dark:text-blue-300">
                        {runningTask.elapsed_duration.toFixed(1)}s / {runningTask.total_duration.toFixed(1)}s
                      </span>
                    </div>

                    <ProgressBar
                      value={runningTask.progress_pct}
                      showPercentage={true}
                      color={isSpot ? 'blue' : 'violet'}
                      size="sm"
                    />

                    <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400">
                      <span>Attempts: {runningTask.attempts_count}/{runningTask.max_retries}</span>
                      <span>
                        Checkpoint: {runningTask.checkpoint_enabled ? `Every ${runningTask.checkpoint_interval}s` : 'Off'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-lg text-center text-xs text-slate-400 mb-3 font-mono">
                    {isInterrupted ? 'Node Preempted (Waiting on Recovery)' : 'Node Idle (Awaiting Task Allocation)'}
                  </div>
                )}

                {/* Utilization Meters */}
                <div className="space-y-1.5 mb-3">
                  <ProgressBar
                    value={vm.cpu_utilization}
                    label={`vCPU Load (${vm.cpu_utilization.toFixed(0)}%)`}
                    showPercentage={false}
                    size="xs"
                    color="blue"
                  />
                  <ProgressBar
                    value={vm.memory_utilization}
                    label={`Memory (${vm.memory_utilization.toFixed(0)}%)`}
                    showPercentage={false}
                    size="xs"
                    color="violet"
                  />
                </div>

                {/* Footer and Interruption Trigger */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  <div className="text-[11px] font-mono text-slate-500">
                    Cost: ${vm.accumulated_cost.toFixed(4)}
                  </div>

                  {isSpot && !isInterrupted && (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleManualInterrupt(vm.vm_id, vm.name)}
                      icon={<Flame className="w-3.5 h-3.5" />}
                    >
                      Preempt / Interrupt
                    </Button>
                  )}
                  {isInterrupted && (
                    <span className="text-[11px] text-rose-600 font-semibold flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5 animate-bounce" /> Evicted by Provider
                    </span>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Real-time Ticker of Simulation Events */}
      <Card
        title="Live Simulation Event Log"
        subtitle="Authoritative discrete events driving task transitions, state checkpoints, and recovery"
      >
        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          {events.length > 0 ? (
            events.map((evt) => (
              <div
                key={evt.event_id}
                className="flex items-center justify-between p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg text-xs"
              >
                <div className="flex items-center gap-2.5">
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
                    t={evt.virtual_timestamp.toFixed(1)}s
                  </Badge>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {evt.title}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 truncate max-w-md hidden md:inline">
                    {evt.details}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {evt.vm_id || evt.task_id || 'Global'}
                </span>
              </div>
            ))
          ) : (
            <div className="py-4 text-center text-slate-400 text-xs">
              No recent events. Start simulation to observe live dispatcher events.
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};
