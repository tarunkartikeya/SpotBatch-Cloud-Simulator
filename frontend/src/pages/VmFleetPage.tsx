import React, { useState, useEffect } from 'react';
import {
  Server,
  Plus,
  Zap,
  Trash2,
  DollarSign,
  Cpu,
  Clock,
  ShieldCheck,
  AlertTriangle,
  Flame,
} from 'lucide-react';
import { useSimulation } from '../context/SimulationContext';
import { api } from '../services/api';
import { VirtualMachine } from '../types';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ProgressBar } from '../components/ui/ProgressBar';

export const VmFleetPage: React.FC = () => {
  const { activeSimulationId, refreshMetrics } = useSimulation();
  const [vms, setVms] = useState<VirtualMachine[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [showAddModal, setShowAddModal] = useState(false);

  // New VM Form State
  const [newVm, setNewVm] = useState({
    name: 'spot-worker-omega',
    instance_type: 'c6i.xlarge-spot',
    category: 'SPOT',
    cpu_capacity: 4,
    memory_capacity: 16,
    hourly_price: 0.04,
    interruption_rate: 0.10,
  });

  const loadVms = async () => {
    setIsLoading(true);
    try {
      const data = await api.getVMs(
        activeSimulationId || undefined,
        categoryFilter === 'ALL' ? undefined : categoryFilter
      );
      setVms(data);
    } catch (err) {
      console.error('Failed to load fleet:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadVms();
  }, [activeSimulationId, categoryFilter]);

  const handleCreateVM = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await api.createVM(newVm, activeSimulationId || undefined);
      setShowAddModal(false);
      await loadVms();
      await refreshMetrics();
    } catch (err: any) {
      alert(`Failed to provision worker: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleInterruptVM = async (vmId: string, vmName: string) => {
    if (!confirm(`Trigger manual Spot preemption on worker ${vmName}? Active tasks will experience state snapshot restoration or rollback.`)) return;
    try {
      const res = await api.interruptVM(vmId);
      alert(`Worker Interrupted: ${res.message || 'Preemption signal recorded.'}`);
      await loadVms();
      await refreshMetrics();
    } catch (err: any) {
      alert(`Interruption failed: ${err.message}`);
    }
  };

  const handleDeleteVM = async (vmId: string, vmName: string, hasTask: boolean) => {
    const force = hasTask;
    const msg = hasTask
      ? `Worker ${vmName} has an active task assigned! Force terminating will requeue the task. Proceed?`
      : `Decommission worker ${vmName} from pool?`;
    if (!confirm(msg)) return;

    try {
      await api.deleteVM(vmId, force);
      await loadVms();
      await refreshMetrics();
    } catch (err: any) {
      alert(`Deletion failed: ${err.message}`);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'IDLE':
        return <Badge variant="outline">IDLE</Badge>;
      case 'BUSY':
        return <Badge variant="info">BUSY</Badge>;
      case 'CHECKPOINTING':
        return <Badge variant="purple">CHECKPOINTING</Badge>;
      case 'INTERRUPTED':
        return <Badge variant="danger">INTERRUPTED</Badge>;
      case 'RECOVERING':
        return <Badge variant="warning">RECOVERING</Badge>;
      case 'TERMINATED':
        return <Badge variant="default">TERMINATED</Badge>;
      default:
        return <Badge variant="default">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Virtual Machine Fleet Management"
        description="Inspect heterogeneous worker pools. Compare low-cost Spot/Preemptible workers with guaranteed On-Demand baseline instances."
        actions={
          <div className="flex items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs rounded-lg px-3 py-2 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">All Worker Types</option>
              <option value="SPOT">Spot / Preemptible</option>
              <option value="ON_DEMAND">On-Demand Guaranteed</option>
            </select>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowAddModal(true)}
              icon={<Plus className="w-3.5 h-3.5" />}
            >
              Add Virtual Machine
            </Button>
          </div>
        }
      />

      {/* Fleet Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {vms.map((vm) => {
          const isSpot = vm.category === 'SPOT';
          const isInterrupted = vm.status === 'INTERRUPTED';
          const isTerminated = vm.status === 'TERMINATED';

          return (
            <Card
              key={vm.vm_id}
              className={`relative transition-all border ${
                isInterrupted
                  ? 'border-rose-400 dark:border-rose-800 bg-rose-50/10'
                  : isSpot
                  ? 'border-blue-200 dark:border-blue-900/60'
                  : 'border-violet-200 dark:border-violet-900/60'
              }`}
            >
              {/* Header */}
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {vm.name}
                    </h3>
                    <Badge variant={isSpot ? 'info' : 'purple'} size="sm">
                      {vm.category}
                    </Badge>
                  </div>
                  <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                    {vm.instance_type} • ID: {vm.vm_id}
                  </p>
                </div>
                {getStatusBadge(vm.status)}
              </div>

              {/* Specs & Pricing */}
              <div className="grid grid-cols-3 gap-2 py-2 px-3 bg-slate-50 dark:bg-slate-800/60 rounded-lg text-xs mb-3">
                <div>
                  <span className="text-[10px] text-slate-400 block">vCPU</span>
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                    {vm.cpu_capacity} cores
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">RAM</span>
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                    {vm.memory_capacity} GB
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Billed Rate</span>
                  <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                    ${vm.hourly_price.toFixed(3)}/hr
                  </span>
                </div>
              </div>

              {/* Resource Utilization */}
              <div className="space-y-2 mb-3">
                <ProgressBar
                  value={vm.cpu_utilization}
                  label="CPU Load"
                  size="xs"
                  color={vm.cpu_utilization > 80 ? 'amber' : 'blue'}
                />
                <ProgressBar
                  value={vm.memory_utilization}
                  label="Memory Allocated"
                  size="xs"
                  color={vm.memory_utilization > 80 ? 'amber' : 'violet'}
                />
              </div>

              {/* Active Workload info */}
              <div className="p-2.5 bg-slate-50/80 dark:bg-slate-800/40 rounded-lg text-xs mb-3 space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-500">Assigned Task:</span>
                  <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                    {vm.assigned_task_id || 'None (Idle)'}
                  </span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-500">Uptime & Cost:</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300">
                    {vm.uptime_seconds.toFixed(1)}s • ${vm.accumulated_cost.toFixed(4)}
                  </span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-500">Interruption Risk:</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300">
                    {isSpot ? `${(vm.interruption_rate * 100).toFixed(0)}%/hr` : '0% (SLA Protected)'}
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="text-[11px] text-slate-400">
                  {vm.completed_tasks_count} completed • {vm.interruption_count} preempted
                </div>

                <div className="flex items-center gap-1.5">
                  {isSpot && !isInterrupted && !isTerminated && (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleInterruptVM(vm.vm_id, vm.name)}
                      icon={<Flame className="w-3.5 h-3.5" />}
                    >
                      Preempt / Interrupt
                    </Button>
                  )}

                  {!isTerminated && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteVM(vm.vm_id, vm.name, !!vm.assigned_task_id)}
                      icon={<Trash2 className="w-3.5 h-3.5 text-slate-400 hover:text-rose-600" />}
                    />
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Add VM Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Provision New Virtual Machine
              </h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateVM} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Worker Name
                </label>
                <input
                  type="text"
                  required
                  value={newVm.name}
                  onChange={(e) => setNewVm({ ...newVm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={newVm.category}
                    onChange={(e) => {
                      const cat = e.target.value;
                      setNewVm({
                        ...newVm,
                        category: cat,
                        hourly_price: cat === 'SPOT' ? 0.04 : 0.17,
                        interruption_rate: cat === 'SPOT' ? 0.08 : 0.0,
                      });
                    }}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  >
                    <option value="SPOT">Spot / Preemptible</option>
                    <option value="ON_DEMAND">On-Demand</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Instance Type
                  </label>
                  <input
                    type="text"
                    value={newVm.instance_type}
                    onChange={(e) => setNewVm({ ...newVm, instance_type: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    vCPU Capacity
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="64"
                    value={newVm.cpu_capacity}
                    onChange={(e) => setNewVm({ ...newVm, cpu_capacity: parseInt(e.target.value) || 2 })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Memory (GB)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="256"
                    value={newVm.memory_capacity}
                    onChange={(e) => setNewVm({ ...newVm, memory_capacity: parseInt(e.target.value) || 4 })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Hourly Price ($/hr)
                  </label>
                  <input
                    type="number"
                    step="0.005"
                    min="0.001"
                    value={newVm.hourly_price}
                    onChange={(e) => setNewVm({ ...newVm, hourly_price: parseFloat(e.target.value) || 0.04 })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>

                {newVm.category === 'SPOT' && (
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Interruption Rate (/hr)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.0"
                      max="1.0"
                      value={newVm.interruption_rate}
                      onChange={(e) => setNewVm({ ...newVm, interruption_rate: parseFloat(e.target.value) || 0.08 })}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                    />
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <Button variant="outline" size="sm" type="button" onClick={() => setShowAddModal(false)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit" isLoading={isLoading}>
                  Provision Node
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
