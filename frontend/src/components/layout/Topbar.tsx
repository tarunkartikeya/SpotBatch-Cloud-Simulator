import React from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  StepForward,
  Clock,
  Sparkles,
  Sun,
  Moon,
  ShieldAlert,
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface TopbarProps {
  virtualClock: number;
  simulationStatus: string;
  activeStrategy: string;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onStep: () => void;
  onLoadDemo: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  isLoading?: boolean;
}

export const Topbar: React.FC<TopbarProps> = ({
  virtualClock,
  simulationStatus,
  activeStrategy,
  onStart,
  onPause,
  onReset,
  onStep,
  onLoadDemo,
  darkMode,
  onToggleDarkMode,
  isLoading = false,
}) => {
  const isRunning = simulationStatus === 'RUNNING';

  const getStatusBadgeVariant = () => {
    switch (simulationStatus) {
      case 'RUNNING':
        return 'success';
      case 'PAUSED':
        return 'warning';
      case 'COMPLETED':
        return 'info';
      case 'ERROR':
        return 'danger';
      default:
        return 'default';
    }
  };

  return (
    <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 px-6 flex items-center justify-between shrink-0 sticky top-0 z-20 transition-colors">
      {/* Left: Simulation Notice and Active Strategy */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-400 px-2.5 py-1 rounded-md text-xs font-semibold tracking-wide uppercase">
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>SIMULATION MODE</span>
        </div>

        <div className="hidden md:flex items-center gap-2 border-l border-slate-200 dark:border-slate-800 pl-3">
          <span className="text-xs text-slate-500 dark:text-slate-400">Strategy:</span>
          <Badge variant="purple" size="sm">
            {activeStrategy}
          </Badge>
        </div>
      </div>

      {/* Center: Virtual Clock and State */}
      <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 px-3 py-1.5 rounded-lg">
        <Clock className="w-4 h-4 text-slate-400" />
        <div className="flex items-baseline gap-1.5">
          <span className="text-xs text-slate-500 dark:text-slate-400">Clock:</span>
          <span className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100">
            t = {virtualClock.toFixed(1)}s
          </span>
        </div>
        <div className="h-3 w-px bg-slate-200 dark:border-slate-700" />
        <Badge variant={getStatusBadgeVariant()} size="sm">
          {simulationStatus}
        </Badge>
      </div>

      {/* Right: Quick Controls and Theme */}
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={onLoadDemo}
          icon={<Sparkles className="w-3.5 h-3.5 text-blue-500" />}
          className="hidden sm:inline-flex"
        >
          Preset Demo
        </Button>

        {isRunning ? (
          <Button
            variant="warning"
            size="sm"
            onClick={onPause}
            icon={<Pause className="w-3.5 h-3.5" />}
            isLoading={isLoading}
          >
            Pause
          </Button>
        ) : (
          <Button
            variant="primary"
            size="sm"
            onClick={onStart}
            icon={<Play className="w-3.5 h-3.5" />}
            isLoading={isLoading}
          >
            Start
          </Button>
        )}

        <Button
          variant="outline"
          size="sm"
          onClick={onStep}
          icon={<StepForward className="w-3.5 h-3.5" />}
          title="Step 5 virtual seconds"
          disabled={isRunning}
        >
          Step
        </Button>

        <Button
          variant="ghost"
          size="sm"
          onClick={onReset}
          icon={<RotateCcw className="w-3.5 h-3.5" />}
          title="Reset simulation to t=0"
        />

        <button
          onClick={onToggleDarkMode}
          className="p-2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ml-1"
          title="Toggle theme"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
};
