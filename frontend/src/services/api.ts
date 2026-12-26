import {
  DashboardMetrics,
  BatchJob,
  VirtualMachine,
  Simulation,
  SimulationEvent,
  Checkpoint,
  CostReport,
  StrategyComparisonItem,
} from '../types';

const API_BASE = '/api';

async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let errorMsg = `API request failed with status ${res.status}`;
    try {
      const errorData = await res.json();
      if (errorData.detail) errorMsg = errorData.detail;
    } catch (_) {}
    throw new Error(errorMsg);
  }

  return res.json();
}

export const api = {
  // Health
  getHealth: () => request<{ status: string; service: string }>('/health'),

  // Dashboard
  getDashboard: (simulationId?: string) =>
    request<DashboardMetrics>(`/dashboard${simulationId ? `?simulation_id=${simulationId}` : ''}`),

  // Jobs
  getJobs: (simulationId?: string, status?: string, search?: string) => {
    const params = new URLSearchParams();
    if (simulationId) params.append('simulation_id', simulationId);
    if (status) params.append('status', status);
    if (search) params.append('search', search);
    return request<BatchJob[]>(`/jobs?${params.toString()}`);
  },

  getJob: (jobId: string) => request<BatchJob>(`/jobs/${jobId}`),

  createJob: (payload: any, simulationId?: string) =>
    request<BatchJob>(`/jobs${simulationId ? `?simulation_id=${simulationId}` : ''}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createBulkJobs: (jobs: any[], simulationId?: string) =>
    request<BatchJob[]>(`/jobs/bulk${simulationId ? `?simulation_id=${simulationId}` : ''}`, {
      method: 'POST',
      body: JSON.stringify({ jobs }),
    }),

  createSampleWorkloads: (simulationId?: string) =>
    request<BatchJob[]>(`/jobs/sample${simulationId ? `?simulation_id=${simulationId}` : ''}`, {
      method: 'POST',
    }),

  cancelJob: (jobId: string) =>
    request<BatchJob>(`/jobs/${jobId}/cancel`, {
      method: 'POST',
    }),

  // Virtual Machines
  getVMs: (simulationId?: string, category?: string, status?: string) => {
    const params = new URLSearchParams();
    if (simulationId) params.append('simulation_id', simulationId);
    if (category) params.append('category', category);
    if (status) params.append('status', status);
    return request<VirtualMachine[]>(`/vms?${params.toString()}`);
  },

  getVM: (vmId: string) => request<VirtualMachine>(`/vms/${vmId}`),

  createVM: (payload: any, simulationId?: string) =>
    request<VirtualMachine>(`/vms${simulationId ? `?simulation_id=${simulationId}` : ''}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteVM: (vmId: string, force: boolean = false) =>
    request<{ message: string }>(`/vms/${vmId}?force=${force}`, {
      method: 'DELETE',
    }),

  interruptVM: (vmId: string) =>
    request<any>(`/vms/${vmId}/interrupt`, {
      method: 'POST',
    }),

  // Simulations
  getSimulations: () => request<Simulation[]>('/simulations'),

  getSimulation: (simulationId: string) => request<Simulation>(`/simulations/${simulationId}`),

  createSimulation: (payload: any) =>
    request<Simulation>('/simulations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  startSimulation: (simulationId: string) =>
    request<{ status: string }>(`/simulations/${simulationId}/start`, {
      method: 'POST',
    }),

  pauseSimulation: (simulationId: string) =>
    request<{ status: string }>(`/simulations/${simulationId}/pause`, {
      method: 'POST',
    }),

  resumeSimulation: (simulationId: string) =>
    request<{ status: string }>(`/simulations/${simulationId}/resume`, {
      method: 'POST',
    }),

  stopSimulation: (simulationId: string) =>
    request<{ status: string }>(`/simulations/${simulationId}/stop`, {
      method: 'POST',
    }),

  resetSimulation: (simulationId: string) =>
    request<{ message: string; virtual_clock: number }>(`/simulations/${simulationId}/reset`, {
      method: 'POST',
    }),

  stepSimulation: (simulationId: string, stepSeconds: number = 5.0) =>
    request<any>(`/simulations/${simulationId}/step`, {
      method: 'POST',
      body: JSON.stringify({ action: 'step', step_seconds: stepSeconds }),
    }),

  getEvents: (simulationId: string, limit: number = 50) =>
    request<SimulationEvent[]>(`/simulations/${simulationId}/events?limit=${limit}`),

  getCostReport: (simulationId: string) =>
    request<CostReport>(`/simulations/${simulationId}/cost-report`),

  // Checkpoints
  getCheckpoints: (simulationId?: string, taskId?: string) => {
    const params = new URLSearchParams();
    if (simulationId) params.append('simulation_id', simulationId);
    if (taskId) params.append('task_id', taskId);
    return request<Checkpoint[]>(`/checkpoints?${params.toString()}`);
  },

  // Scheduler Strategies
  getStrategies: () =>
    request<Array<{ id: string; name: string; description: string; best_for: string }>>(
      '/scheduler/strategies'
    ),

  // Analytics & Comparison
  getComparison: (simulationIds?: string[], objective: string = 'BALANCED') => {
    const params = new URLSearchParams();
    if (simulationIds && simulationIds.length > 0) {
      simulationIds.forEach((id) => params.append('simulation_ids', id));
    }
    params.append('objective', objective);
    return request<{
      items: StrategyComparisonItem[];
      recommendation: { strategy: string; simulation_id?: string; score?: number; reason: string };
    }>(`/analytics/comparison?${params.toString()}`);
  },

  // Demo Setup
  setupDemo: () =>
    request<{ success: boolean; simulation_id: string; message: string }>('/demo/setup', {
      method: 'POST',
    }),
};
