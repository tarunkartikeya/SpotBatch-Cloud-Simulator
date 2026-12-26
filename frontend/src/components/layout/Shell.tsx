import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { useSimulation } from '../../context/SimulationContext';

export const Shell: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const {
    metrics,
    startSimulation,
    pauseSimulation,
    stepSimulation,
    resetSimulation,
    loadDemoScenario,
    darkMode,
    toggleDarkMode,
    isLoading,
  } = useSimulation();

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 dark:bg-slate-950 font-sans antialiased text-slate-800 dark:text-slate-100">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />

      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <Topbar
          virtualClock={metrics?.virtual_time ?? 0.0}
          simulationStatus={metrics?.simulation_status ?? 'IDLE'}
          activeStrategy={metrics?.active_strategy ?? 'HYBRID'}
          onStart={startSimulation}
          onPause={pauseSimulation}
          onReset={resetSimulation}
          onStep={() => stepSimulation(5.0)}
          onLoadDemo={loadDemoScenario}
          darkMode={darkMode}
          onToggleDarkMode={toggleDarkMode}
          isLoading={isLoading}
        />

        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
