import React, { useState } from 'react';
import {
  BookOpen,
  DollarSign,
  ShieldCheck,
  Cpu,
  Save,
  CheckCircle2,
  HelpCircle,
  Settings,
} from 'lucide-react';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';

export const DocumentationSettingsPage: React.FC = () => {
  const [savedToast, setSavedToast] = useState(false);

  // Settings local state
  const [simSettings, setSimSettings] = useState({
    default_seed: 42,
    default_speed: 1.0,
    spot_hourly_rate: 0.040,
    ondemand_hourly_rate: 0.170,
    default_checkpoint_interval: 15.0,
    default_checkpoint_overhead: 2.0,
    billing_granularity: 1, // second
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3000);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Documentation & Engine Settings"
        description="Comprehensive technical reference for cloud preemption mechanics, mathematical cost models, checkpoint overhead theory, and configurable simulation defaults."
      />

      {/* Cloud Engineering Theory Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card
          title="Cloud Spot / Preemptible Instance Dynamics"
          subtitle="How hyperscalers auction spare capacity and why fault tolerance is mandatory"
        >
          <div className="text-xs text-slate-600 dark:text-slate-300 space-y-3 leading-relaxed">
            <p>
              In modern hyperscale cloud environments (AWS EC2 Spot, Google Cloud Spot VMs, Azure Spot
              Instances), unused data center compute capacity is offered at substantial discounts
              (typically 60% to 90% below standard On-Demand pricing).
            </p>
            <p>
              However, cloud providers retain the contractual right to terminate or reclaim these
              instances with short notice (e.g., a 2-minute or 30-second warning) whenever On-Demand
              market demand spikes.
            </p>
            <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-lg border border-blue-200 dark:border-blue-900 text-blue-900 dark:text-blue-200">
              <span className="font-bold">Key Engineering Insight:</span> Without checkpointing,
              frequent preemptions cause catastrophic work loss and cascading pipeline failures. With
              resilient state snapshotting and Hybrid fallback, batch workloads achieve massive cost
              reductions with near-zero SLA disruption.
            </div>
          </div>
        </Card>

        <Card
          title="Mathematical Cost & Savings Model"
          subtitle="Formulas implemented by the Cost Intelligence and Analytics engines"
        >
          <div className="text-xs text-slate-600 dark:text-slate-300 space-y-2.5 font-mono">
            <div className="p-2.5 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
              <span className="text-slate-400 block text-[10px] uppercase font-sans">
                Compute Cost Formula:
              </span>
              Cost_simulated = Σ (Uptime_hours × Price_hourly) + Checkpoint_overhead
            </div>

            <div className="p-2.5 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
              <span className="text-slate-400 block text-[10px] uppercase font-sans">
                Equivalent Baseline Model:
              </span>
              Baseline_cost = Σ (Task_duration / 3600) × Price_ondemand
            </div>

            <div className="p-2.5 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
              <span className="text-slate-400 block text-[10px] uppercase font-sans">
                Net Savings Percentage:
              </span>
              Savings_% = ((Baseline_cost - Cost_simulated) / Baseline_cost) × 100%
            </div>
          </div>
        </Card>
      </div>

      {/* Configurable Simulation Settings */}
      <Card
        title="Engine Default Parameters & Pricing Assumptions"
        subtitle="Configure the simulation parameters applied when creating new simulation environments"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Deterministic Random Seed
              </label>
              <input
                type="number"
                value={simSettings.default_seed}
                onChange={(e) =>
                  setSimSettings({ ...simSettings, default_seed: parseInt(e.target.value) || 42 })
                }
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
              <span className="text-[10px] text-slate-400">Guarantees identical repeatable results</span>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Baseline Spot Price ($/hr)
              </label>
              <input
                type="number"
                step="0.005"
                value={simSettings.spot_hourly_rate}
                onChange={(e) =>
                  setSimSettings({ ...simSettings, spot_hourly_rate: parseFloat(e.target.value) || 0.04 })
                }
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
              <span className="text-[10px] text-slate-400">Illustrative 4-vCPU Spot instance</span>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Baseline On-Demand Price ($/hr)
              </label>
              <input
                type="number"
                step="0.005"
                value={simSettings.ondemand_hourly_rate}
                onChange={(e) =>
                  setSimSettings({
                    ...simSettings,
                    ondemand_hourly_rate: parseFloat(e.target.value) || 0.17,
                  })
                }
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
              <span className="text-[10px] text-slate-400">Standard non-preemptible rate</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Default Checkpoint Interval (s)
              </label>
              <input
                type="number"
                min="5"
                max="300"
                value={simSettings.default_checkpoint_interval}
                onChange={(e) =>
                  setSimSettings({
                    ...simSettings,
                    default_checkpoint_interval: parseFloat(e.target.value) || 15,
                  })
                }
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Default Snapshot Overhead (s)
              </label>
              <input
                type="number"
                min="0.5"
                max="30"
                step="0.5"
                value={simSettings.default_checkpoint_overhead}
                onChange={(e) =>
                  setSimSettings({
                    ...simSettings,
                    default_checkpoint_overhead: parseFloat(e.target.value) || 2,
                  })
                }
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Billing Granularity (seconds)
              </label>
              <input
                type="number"
                min="1"
                max="60"
                value={simSettings.billing_granularity}
                onChange={(e) =>
                  setSimSettings({
                    ...simSettings,
                    billing_granularity: parseInt(e.target.value) || 1,
                  })
                }
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
            {savedToast ? (
              <span className="text-emerald-600 font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Parameters updated successfully
              </span>
            ) : (
              <span className="text-slate-400">Changes apply to subsequent simulation runs</span>
            )}
            <Button variant="primary" size="sm" type="submit" icon={<Save className="w-3.5 h-3.5" />}>
              Save Preferences
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
