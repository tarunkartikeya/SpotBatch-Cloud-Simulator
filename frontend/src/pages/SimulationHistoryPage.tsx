import React, { useState, useEffect } from 'react';
import {
  History,
  Download,
  FileSpreadsheet,
  FileCode,
  RotateCcw,
  Search,
  CheckCircle2,
  Clock,
  Layers,
  Sparkles,
} from 'lucide-react';
import { useSimulation } from '../context/SimulationContext';
import { api } from '../services/api';
import { Simulation } from '../types';
import { PageHeader } from '../components/layout/PageHeader';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';

export const SimulationHistoryPage: React.FC = () => {
  const { setActiveSimulationId, activeSimulationId } = useSimulation();
  const [simulations, setSimulations] = useState<Simulation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');

  const loadSimulations = async () => {
    setIsLoading(true);
    try {
      const data = await api.getSimulations();
      setSimulations(data);
    } catch (err) {
      console.error('Failed to load simulations:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSimulations();
  }, []);

  const filteredSims = simulations.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.simulation_id.toLowerCase().includes(search.toLowerCase()) ||
      s.scheduling_strategy.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Simulation History & Immutable Reports"
        description="Persisted records stored in local SQLite database. Review historical experiment runs, download CSV/JSON audit trails, or replay initial parameters."
        actions={
          <Button variant="outline" size="sm" onClick={loadSimulations}>
            Refresh History
          </Button>
        }
      />

      {/* Filter and Search Bar */}
      <Card>
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-96">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search experiments by name or ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="text-xs text-slate-500 font-mono">
            {filteredSims.length} total experiments recorded
          </div>
        </div>
      </Card>

      {/* Simulations Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">Simulation ID & Name</th>
                <th className="py-3 px-4">Strategy</th>
                <th className="py-3 px-4">Virtual Clock</th>
                <th className="py-3 px-4">Random Seed</th>
                <th className="py-3 px-4">Preemptions</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Export & Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-sans">
              {filteredSims.length > 0 ? (
                filteredSims.map((sim) => {
                  const isActive = activeSimulationId === sim.simulation_id;
                  return (
                    <tr
                      key={sim.simulation_id}
                      className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors ${
                        isActive ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          {sim.name}
                          {isActive && (
                            <Badge variant="info" size="sm">
                              ACTIVE
                            </Badge>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                          ID: {sim.simulation_id} • Created: {new Date(sim.created_at || '').toLocaleDateString()}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant="purple" size="sm">
                          {sim.scheduling_strategy}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">
                        t = {sim.virtual_clock.toFixed(1)}s
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">
                        {sim.random_seed}
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          {sim.auto_interruptions_enabled ? 'Auto-enabled' : 'Manual only'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <Badge
                          variant={
                            sim.status === 'COMPLETED'
                              ? 'success'
                              : sim.status === 'RUNNING'
                              ? 'info'
                              : 'default'
                          }
                          size="sm"
                        >
                          {sim.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {!isActive && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setActiveSimulationId(sim.simulation_id)}
                            >
                              Inspect
                            </Button>
                          )}
                          <a
                            href={`/api/exports/csv?simulation_id=${sim.simulation_id}&export_type=tasks`}
                            className="inline-flex items-center p-1.5 text-slate-500 hover:text-emerald-600 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Download CSV Tasks Report"
                          >
                            <FileSpreadsheet className="w-4 h-4" />
                          </a>
                          <a
                            href={`/api/exports/json?simulation_id=${sim.simulation_id}`}
                            className="inline-flex items-center p-1.5 text-slate-500 hover:text-blue-600 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Download Full JSON Artifact"
                          >
                            <FileCode className="w-4 h-4" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No simulation records found.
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
