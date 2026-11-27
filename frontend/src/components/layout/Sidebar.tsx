import React from 'react';
import {
  LayoutDashboard,
  Map,
  AlertOctagon,
  Building2,
  BellRing,
  BrainCircuit,
  Activity,
  Radio
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface SidebarProps {
  activeTab: string;
  onNavigate: (tab: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, onNavigate }) => {
  const { theme, playClick } = useTheme();
  const isLight = theme === 'crimson-flow' || theme === 'executive';

  const navItems = [
    { id: 'dashboard', label: '1. Dashboard', icon: LayoutDashboard, desc: 'Accessibility Stats & Incident Overview' },
    { id: 'risk-map', label: '2. 3D Risk Map', icon: Map, desc: 'Interactive GIS & Terrain Elevation', badge: '3D GIS' },
    { id: 'find-hospitals', label: '3. Find Hospitals', icon: Building2, desc: 'OSM Discovery & Road Distance', badge: 'Real OSM' },
    { id: 'emergency', label: '4. Emergency Dispatch', icon: AlertOctagon, desc: 'Multi-Corridor Route & Fleet SOS', highlight: true, badge: 'SOS Priority' },
    { id: 'hospitals', label: '5. Hospital Monitoring', icon: Activity, desc: 'Simulated ICU Telemetry Stream', badge: 'Live Stream' },
    { id: 'analytics', label: '6. AI Analytics', icon: BrainCircuit, desc: 'Stacking Meta-Ensemble & SHAP', badge: 'SOTA ML' },
    { id: 'alerts', label: '7. Government Alerts', icon: BellRing, desc: 'Automated Intervention Tickets', badge: 'Gov SLA' },
  ];

  return (
    <aside
      className={`w-64 border-r min-h-[calc(100vh-4rem)] p-4 flex flex-col justify-between shrink-0 transition-all duration-200 ${
        isLight
          ? 'bg-white/95 border-red-100 shadow-sm'
          : 'bg-slate-950/70 border-slate-800/80 backdrop-blur-xl'
      }`}
    >
      <div className="space-y-4">
        <div className={`px-3 py-1 text-[10px] font-mono font-bold uppercase tracking-wider ${
          isLight ? 'text-slate-400' : 'text-slate-500'
        }`}>
          Primary Navigation
        </div>

        <div className="space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  playClick();
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all duration-150 ${
                  isActive
                    ? isLight
                      ? 'bg-red-50 text-red-700 border border-red-200 shadow-sm font-bold'
                      : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-lg shadow-cyan-500/10'
                    : item.highlight
                    ? isLight
                      ? 'text-red-600 hover:bg-red-50/60 font-bold'
                      : 'text-rose-400 hover:bg-rose-500/10 hover:text-rose-300'
                    : isLight
                    ? 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900'
                    : 'text-slate-400 hover:bg-slate-900/60 hover:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-3 truncate">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive
                        ? isLight ? 'text-red-600' : 'text-cyan-400'
                        : item.highlight
                        ? 'text-red-500'
                        : isLight ? 'text-slate-400' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </div>

                {item.badge && (
                  <span
                    className={`text-[9px] font-mono font-black px-2 py-0.5 rounded-full shrink-0 ${
                      item.badge.includes('SOS')
                        ? 'bg-red-600 text-white animate-pulse'
                        : item.badge === 'SOTA ML'
                        ? isLight
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : isLight
                        ? 'bg-red-50 text-red-700 border border-red-200'
                        : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Emergency Status Widget */}
      <div className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
        isLight
          ? 'bg-red-50/70 border-red-200 text-slate-800'
          : 'bg-slate-900/80 border-slate-800 text-slate-300'
      }`}>
        <div className="flex items-center justify-between text-[10px] font-mono font-bold">
          <span className="text-red-600 flex items-center gap-1">
            <Radio className="w-3 h-3 text-red-600 animate-pulse" />
            GOV CAD LINK:
          </span>
          <span className="text-emerald-600 font-bold">ONLINE</span>
        </div>
        <div className="text-[11px] font-bold">Traffic Police & PWD Auto-Feed</div>
        <div className="text-[10px] text-slate-500">
          Section 194E Auto-Challan & Road Obstacle Radar Active
        </div>
      </div>
    </aside>
  );
};
