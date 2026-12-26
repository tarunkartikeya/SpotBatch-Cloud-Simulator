import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import { DashboardMetrics } from '../types';

interface SimulationContextType {
  activeSimulationId: string | null;
  setActiveSimulationId: (id: string) => void;
  metrics: DashboardMetrics | null;
  isLoading: boolean;
  refreshMetrics: () => Promise<void>;
  startSimulation: () => Promise<void>;
  pauseSimulation: () => Promise<void>;
  stepSimulation: (stepSeconds?: number) => Promise<void>;
  resetSimulation: () => Promise<void>;
  loadDemoScenario: () => Promise<void>;
  darkMode: boolean;
  toggleDarkMode: () => void;
}

const SimulationContext = createContext<SimulationContextType | undefined>(undefined);

export const SimulationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeSimulationId, setActiveSimulationId] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [darkMode, setDarkMode] = useState<boolean>(false);

  // Initialize theme
  useEffect(() => {
    const isDark = localStorage.getItem('theme') === 'dark';
    setDarkMode(isDark);
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      localStorage.setItem('theme', next ? 'dark' : 'light');
      if (next) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      return next;
    });
  };

  const refreshMetrics = useCallback(async () => {
    try {
      const data = await api.getDashboard(activeSimulationId || undefined);
      setMetrics(data);
    } catch (err) {
      console.error('Failed to load dashboard metrics:', err);
    }
  }, [activeSimulationId]);

  // Initial load
  useEffect(() => {
    refreshMetrics();
  }, [refreshMetrics]);

  // Polling loop
  useEffect(() => {
    const isRunning = metrics?.simulation_status === 'RUNNING';
    const intervalTime = isRunning ? 750 : 3000;

    const timer = setInterval(() => {
      refreshMetrics();
    }, intervalTime);

    return () => clearInterval(timer);
  }, [metrics?.simulation_status, refreshMetrics]);

  const startSimulation = async () => {
    setIsLoading(true);
    try {
      // Find simulation or create if none exists
      let simId = activeSimulationId;
      if (!simId) {
        const sims = await api.getSimulations();
        if (sims.length > 0) {
          simId = sims[0].simulation_id;
          setActiveSimulationId(simId);
        } else {
          const res = await api.setupDemo();
          simId = res.simulation_id;
          setActiveSimulationId(simId);
        }
      }
      await api.startSimulation(simId);
      await refreshMetrics();
    } catch (err) {
      console.error('Failed to start simulation:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const pauseSimulation = async () => {
    if (!activeSimulationId) return;
    setIsLoading(true);
    try {
      await api.pauseSimulation(activeSimulationId);
      await refreshMetrics();
    } catch (err) {
      console.error('Failed to pause simulation:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const stepSimulation = async (stepSeconds: number = 5.0) => {
    let simId = activeSimulationId;
    if (!simId) {
      const sims = await api.getSimulations();
      if (sims.length > 0) simId = sims[0].simulation_id;
    }
    if (!simId) return;

    try {
      await api.stepSimulation(simId, stepSeconds);
      await refreshMetrics();
    } catch (err) {
      console.error('Failed to step simulation:', err);
    }
  };

  const resetSimulation = async () => {
    if (!activeSimulationId) return;
    try {
      await api.resetSimulation(activeSimulationId);
      await refreshMetrics();
    } catch (err) {
      console.error('Failed to reset simulation:', err);
    }
  };

  const loadDemoScenario = async () => {
    setIsLoading(true);
    try {
      const res = await api.setupDemo();
      setActiveSimulationId(res.simulation_id);
      await refreshMetrics();
    } catch (err) {
      console.error('Failed to setup demo:', err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SimulationContext.Provider
      value={{
        activeSimulationId,
        setActiveSimulationId,
        metrics,
        isLoading,
        refreshMetrics,
        startSimulation,
        pauseSimulation,
        stepSimulation,
        resetSimulation,
        loadDemoScenario,
        darkMode,
        toggleDarkMode,
      }}
    >
      {children}
    </SimulationContext.Provider>
  );
};

export const useSimulation = () => {
  const context = useContext(SimulationContext);
  if (!context) {
    throw new Error('useSimulation must be used within a SimulationProvider');
  }
  return context;
};
