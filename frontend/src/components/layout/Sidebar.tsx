import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Layers,
  Server,
  Cpu,
  Activity,
  ShieldCheck,
  TrendingDown,
  BarChart3,
  GitCompare,
  History,
  Network,
  BookOpen,
  Cloud,
  ChevronRight
} from 'lucide-react';

interface SidebarProps {
  collapsed?: boolean;
  onToggle?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ collapsed = false }) => {
  const navItems = [
    { to: '/', label: 'Overview Dashboard', icon: LayoutDashboard },
    { to: '/jobs', label: 'Batch Jobs', icon: Layers },
    { to: '/fleet', label: 'VM Fleet', icon: Server },
    { to: '/scheduler', label: 'Scheduler Lab', icon: Cpu },
    { to: '/simulation', label: 'Live Simulation', icon: Activity, highlight: true },
    { to: '/recovery', label: 'Checkpoints & Recovery', icon: ShieldCheck },
    { to: '/costs', label: 'Cost Intelligence', icon: TrendingDown },
    { to: '/analytics', label: 'Reliability Analytics', icon: BarChart3 },
    { to: '/comparison', label: 'Experiment Comparison', icon: GitCompare },
    { to: '/history', label: 'Simulation History', icon: History },
    { to: '/architecture', label: 'Architecture Explorer', icon: Network },
    { to: '/settings', label: 'Documentation & Settings', icon: BookOpen },
  ];

  return (
    <aside
      className={`bg-slate-900 text-slate-300 border-r border-slate-800 flex flex-col shrink-0 transition-all duration-200 z-30 ${
        collapsed ? 'w-18' : 'w-64'
      }`}
    >
      {/* Brand */}
      <div className="h-16 flex items-center px-5 border-b border-slate-800/80 gap-3">
        <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-blue-600 to-violet-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20 shrink-0">
          <Cloud className="w-5 h-5" />
        </div>
        {!collapsed && (
          <div className="overflow-hidden">
            <h1 className="text-sm font-bold text-white tracking-tight leading-none truncate">
              SpotBatch
            </h1>
            <p className="text-[11px] text-slate-400 mt-1 font-mono tracking-wider truncate uppercase">
              Cloud Simulator
            </p>
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
        <div className="px-3 pb-2 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
          {!collapsed ? 'Simulator Console' : '•••'}
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-blue-600 text-white font-semibold shadow-xs shadow-blue-500/20'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
                } ${item.highlight && !isActive ? 'text-blue-400' : ''}`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && (
                <span className="truncate flex-1">{item.label}</span>
              )}
              {!collapsed && item.highlight && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 animate-pulse" />
              )}
            </NavLink>
          );
        })}
      </div>

      {/* System Status Pill */}
      {!collapsed && (
        <div className="p-4 border-t border-slate-800/80 bg-slate-950/40">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[11px] font-mono text-slate-400 font-medium">Engine v1.0 • Local</span>
          </div>
          <p className="text-[11px] text-slate-500 leading-snug">
            Zero cloud credentials required. Deterministic discrete event simulation.
          </p>
        </div>
      )}
    </aside>
  );
};
