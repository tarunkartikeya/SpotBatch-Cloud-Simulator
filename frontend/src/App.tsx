import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SimulationProvider } from './context/SimulationContext';
import { Shell } from './components/layout/Shell';

// Pages
import { DashboardPage } from './pages/DashboardPage';
import { BatchJobsPage } from './pages/BatchJobsPage';
import { VmFleetPage } from './pages/VmFleetPage';
import { SchedulerLabPage } from './pages/SchedulerLabPage';
import { LiveSimulationPage } from './pages/LiveSimulationPage';
import { CheckpointsRecoveryPage } from './pages/CheckpointsRecoveryPage';
import { CostIntelligencePage } from './pages/CostIntelligencePage';
import { ReliabilityAnalyticsPage } from './pages/ReliabilityAnalyticsPage';
import { ExperimentComparisonPage } from './pages/ExperimentComparisonPage';
import { SimulationHistoryPage } from './pages/SimulationHistoryPage';
import { ArchitectureExplorerPage } from './pages/ArchitectureExplorerPage';
import { DocumentationSettingsPage } from './pages/DocumentationSettingsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <SimulationProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Shell />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/jobs" element={<BatchJobsPage />} />
              <Route path="/fleet" element={<VmFleetPage />} />
              <Route path="/scheduler" element={<SchedulerLabPage />} />
              <Route path="/simulation" element={<LiveSimulationPage />} />
              <Route path="/recovery" element={<CheckpointsRecoveryPage />} />
              <Route path="/costs" element={<CostIntelligencePage />} />
              <Route path="/analytics" element={<ReliabilityAnalyticsPage />} />
              <Route path="/comparison" element={<ExperimentComparisonPage />} />
              <Route path="/history" element={<SimulationHistoryPage />} />
              <Route path="/architecture" element={<ArchitectureExplorerPage />} />
              <Route path="/settings" element={<DocumentationSettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </SimulationProvider>
    </QueryClientProvider>
  );
};

export default App;
