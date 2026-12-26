import React, { useState, useEffect } from 'react';
import {
  Layers,
  Plus,
  Sparkles,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  RotateCcw,
  AlertCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useSimulation } from '../context/SimulationContext';
import { api } from '../services/api';
import { BatchJob, BatchTask } from '../types';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ProgressBar } from '../components/ui/ProgressBar';

export const BatchJobsPage: React.FC = () => {
  const { activeSimulationId, refreshMetrics } = useSimulation();
  const [jobs, setJobs] = useState<BatchJob[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [showSubmitModal, setShowSubmitModal] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    name: 'Parallel Genomics Pipeline',
    description: 'BWA sequence alignment across genome segments',
    workload_category: 'Scientific computation',
    tasks_count: 4,
    cpu_required: 2,
    memory_required: 8,
    duration_per_task: 45.0,
    priority: 'NORMAL',
    max_retries: 3,
    checkpoint_enabled: true,
    checkpoint_interval: 15.0,
    checkpoint_overhead: 2.0,
    flexibility: 'FLEXIBLE',
  });

  const loadJobs = async () => {
    setIsLoading(true);
    try {
      const data = await api.getJobs(
        activeSimulationId || undefined,
        statusFilter === 'ALL' ? undefined : statusFilter,
        search || undefined
      );
      setJobs(data);
    } catch (err) {
      console.error('Failed to load jobs:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, [activeSimulationId, statusFilter]);

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await api.createJob(formData, activeSimulationId || undefined);
      setShowSubmitModal(false);
      await loadJobs();
      await refreshMetrics();
    } catch (err: any) {
      alert(`Submission error: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadSamples = async () => {
    setIsLoading(true);
    try {
      await api.createSampleWorkloads(activeSimulationId || undefined);
      await loadJobs();
      await refreshMetrics();
    } catch (err: any) {
      alert(`Failed to load samples: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelJob = async (jobId: string) => {
    if (!confirm(`Are you sure you want to cancel job ${jobId}?`)) return;
    try {
      await api.cancelJob(jobId);
      await loadJobs();
      await refreshMetrics();
    } catch (err: any) {
      alert(`Failed to cancel job: ${err.message}`);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return <Badge variant="success">COMPLETED</Badge>;
      case 'RUNNING':
        return <Badge variant="info">RUNNING</Badge>;
      case 'QUEUED':
        return <Badge variant="warning">QUEUED</Badge>;
      case 'FAILED':
        return <Badge variant="danger">FAILED</Badge>;
      case 'CANCELLED':
        return <Badge variant="default">CANCELLED</Badge>;
      default:
        return <Badge variant="default">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Batch Workload Management"
        description="Submit, inspect, and manage multi-task computational batch jobs. Enforces discrete CPU and RAM quotas with automatic task generation."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleLoadSamples}
              icon={<Sparkles className="w-3.5 h-3.5 text-blue-500" />}
            >
              Load Sample Workloads
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowSubmitModal(true)}
              icon={<Plus className="w-3.5 h-3.5" />}
            >
              Submit Batch Job
            </Button>
          </div>
        }
      />

      {/* Filter and Search Bar */}
      <Card>
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search jobs by name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadJobs()}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <span className="text-xs text-slate-500 shrink-0">Filter Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs rounded-lg px-3 py-2 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">All Statuses</option>
              <option value="QUEUED">Queued</option>
              <option value="RUNNING">Running</option>
              <option value="COMPLETED">Completed</option>
              <option value="FAILED">Failed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
            <Button variant="outline" size="sm" onClick={loadJobs}>
              Refresh
            </Button>
          </div>
        </div>
      </Card>

      {/* Jobs List Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">Job Name & Category</th>
                <th className="py-3 px-4">Tasks</th>
                <th className="py-3 px-4">Resources Req</th>
                <th className="py-3 px-4">Task Duration</th>
                <th className="py-3 px-4">Priority & SLA</th>
                <th className="py-3 px-4">Checkpointing</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {jobs.length > 0 ? (
                jobs.map((job) => {
                  const isExpanded = expandedJobId === job.job_id;
                  const completedTasks = job.tasks ? job.tasks.filter((t) => t.status === 'COMPLETED').length : 0;
                  const progressPct = job.tasks_count > 0 ? (completedTasks / job.tasks_count) * 100 : 0;

                  return (
                    <React.Fragment key={job.job_id}>
                      <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {job.name}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {job.workload_category} • ID: {job.job_id}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-mono text-slate-700 dark:text-slate-300">
                            {completedTasks} / {job.tasks_count} done
                          </div>
                          <div className="w-24 mt-1">
                            <ProgressBar value={progressPct} showPercentage={false} size="xs" color="blue" />
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400">
                          {job.cpu_required} vCPU • {job.memory_required} GB
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400">
                          {job.duration_per_task}s / task
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <Badge
                              variant={
                                job.priority === 'HIGH'
                                  ? 'danger'
                                  : job.priority === 'NORMAL'
                                  ? 'info'
                                  : 'default'
                              }
                              size="sm"
                            >
                              {job.priority}
                            </Badge>
                            <span className="text-[10px] text-slate-400 uppercase">
                              {job.flexibility}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          {job.checkpoint_enabled ? (
                            <span className="inline-flex items-center text-emerald-600 dark:text-emerald-400 text-[11px]">
                              Every {job.checkpoint_interval}s (+{job.checkpoint_overhead}s)
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">Disabled</span>
                          )}
                        </td>
                        <td className="py-3 px-4">{getStatusBadge(job.status)}</td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setExpandedJobId(isExpanded ? null : job.job_id)}
                              icon={isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            >
                              Tasks ({job.tasks?.length || job.tasks_count})
                            </Button>
                            {job.status !== 'COMPLETED' && job.status !== 'CANCELLED' && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleCancelJob(job.job_id)}
                                className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                              >
                                Cancel
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Task Drill-Down */}
                      {isExpanded && job.tasks && (
                        <tr className="bg-slate-50/50 dark:bg-slate-900/60">
                          <td colSpan={8} className="p-4">
                            <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-4 space-y-3">
                              <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                                Logical Schedulable Tasks ({job.tasks.length} total)
                              </h4>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {job.tasks.map((task) => (
                                  <div
                                    key={task.task_id}
                                    className="p-3 bg-slate-50 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700/80 rounded-md text-xs space-y-2"
                                  >
                                    <div className="flex justify-between items-center">
                                      <span className="font-mono font-bold text-slate-900 dark:text-slate-200">
                                        Task #{task.task_index} ({task.task_id})
                                      </span>
                                      {getStatusBadge(task.status)}
                                    </div>

                                    <ProgressBar
                                      value={task.progress_pct}
                                      label={`Progress: ${task.elapsed_duration.toFixed(1)}s / ${task.total_duration.toFixed(1)}s`}
                                      size="xs"
                                      color={task.status === 'COMPLETED' ? 'emerald' : task.status === 'INTERRUPTED' ? 'rose' : 'blue'}
                                    />

                                    <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                                      <div>Assigned VM: <span className="font-mono text-slate-700 dark:text-slate-300">{task.current_vm_id || 'Unassigned'}</span></div>
                                      <div>Attempts: <span className="font-mono text-slate-700 dark:text-slate-300">{task.attempts_count} / {task.max_retries} max</span></div>
                                      <div>Lost Work: <span className="font-mono text-amber-600">{task.total_lost_work_seconds.toFixed(1)}s</span></div>
                                      <div>Checkpoint O/H: <span className="font-mono text-violet-600">{task.total_checkpoint_overhead_seconds.toFixed(1)}s</span></div>
                                    </div>

                                    {task.scheduling_reason && (
                                      <div className="text-[11px] bg-blue-50/50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 p-2 rounded border border-blue-100 dark:border-blue-900/50">
                                        <span className="font-semibold">Scheduler Rationale:</span> {task.scheduling_reason}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No batch jobs match your filters. Click "Submit Batch Job" or "Load Sample Workloads".
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Submit Job Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Submit Computational Batch Job
              </h3>
              <button
                onClick={() => setShowSubmitModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateJob} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Job Name
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Workload Category
                  </label>
                  <select
                    value={formData.workload_category}
                    onChange={(e) => setFormData({ ...formData, workload_category: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-slate-100"
                  >
                    <option value="CPU-intensive computation">CPU-intensive computation</option>
                    <option value="Data processing">Data processing</option>
                    <option value="Scientific computation">Scientific computation</option>
                    <option value="Image processing">Image processing</option>
                    <option value="Machine learning batch inference">Machine learning batch inference</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Number of Tasks (1-50)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    required
                    value={formData.tasks_count}
                    onChange={(e) => setFormData({ ...formData, tasks_count: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Duration per Task (s)
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="3600"
                    required
                    value={formData.duration_per_task}
                    onChange={(e) => setFormData({ ...formData, duration_per_task: parseFloat(e.target.value) || 30 })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    vCPU Required
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="32"
                    required
                    value={formData.cpu_required}
                    onChange={(e) => setFormData({ ...formData, cpu_required: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    RAM Required (GB)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="128"
                    required
                    value={formData.memory_required}
                    onChange={(e) => setFormData({ ...formData, memory_required: parseInt(e.target.value) || 2 })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-slate-100"
                  >
                    <option value="HIGH">HIGH</option>
                    <option value="NORMAL">NORMAL</option>
                    <option value="LOW">LOW</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Max Retries
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    required
                    value={formData.max_retries}
                    onChange={(e) => setFormData({ ...formData, max_retries: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    SLA Flexibility
                  </label>
                  <select
                    value={formData.flexibility}
                    onChange={(e) => setFormData({ ...formData, flexibility: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-slate-100"
                  >
                    <option value="FLEXIBLE">FLEXIBLE</option>
                    <option value="SENSITIVE">SENSITIVE</option>
                    <option value="CRITICAL">CRITICAL</option>
                  </select>
                </div>
              </div>

              {/* Checkpoint Configuration */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-lg border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="chk_enable"
                    checked={formData.checkpoint_enabled}
                    onChange={(e) => setFormData({ ...formData, checkpoint_enabled: e.target.checked })}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <label htmlFor="chk_enable" className="font-semibold text-slate-800 dark:text-slate-200">
                    Enable Periodic Checkpointing (Fault Tolerance)
                  </label>
                </div>

                {formData.checkpoint_enabled && (
                  <div className="grid grid-cols-2 gap-3 pl-6">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">
                        Checkpoint Interval (seconds)
                      </label>
                      <input
                        type="number"
                        min="5"
                        max="300"
                        value={formData.checkpoint_interval}
                        onChange={(e) => setFormData({ ...formData, checkpoint_interval: parseFloat(e.target.value) || 15 })}
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-xs text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">
                        Snapshot Overhead (seconds)
                      </label>
                      <input
                        type="number"
                        min="0.5"
                        max="30"
                        step="0.5"
                        value={formData.checkpoint_overhead}
                        onChange={(e) => setFormData({ ...formData, checkpoint_overhead: parseFloat(e.target.value) || 2 })}
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-xs text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <Button variant="outline" size="sm" type="button" onClick={() => setShowSubmitModal(false)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit" isLoading={isLoading}>
                  Submit Job
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
