import React from 'react';
import { Clock, Route, Hospital, Activity, Mountain, Users, Ambulance, ShieldAlert } from 'lucide-react';

interface ShapFactor {
  factor: string;
  impact: string;
  value: string;
  feature?: string;
}

interface ShapWaterfallChartProps {
  factors: ShapFactor[];
  baseRisk?: number;
  finalScore: number;
}

export const ShapWaterfallChart: React.FC<ShapWaterfallChartProps> = ({
  factors = [],
  baseRisk = 15.0,
  finalScore
}) => {
  const getIcon = (feat?: string, factorName?: string) => {
    const text = (feat || factorName || '').toLowerCase();
    if (text.includes('time') || text.includes('travel')) return Clock;
    if (text.includes('road') || text.includes('connectivity')) return Route;
    if (text.includes('hospital') && text.includes('capacity')) return Activity;
    if (text.includes('hospital') || text.includes('distance')) return Hospital;
    if (text.includes('slope') || text.includes('mountain') || text.includes('terrain')) return Mountain;
    if (text.includes('population') || text.includes('density')) return Users;
    if (text.includes('ambulance')) return Ambulance;
    return ShieldAlert;
  };

  return (
    <div className="card-premium p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-cyan-400" />
            Pictorial SHAP Waterfall Attribution Breakdown
          </h3>
          <p className="text-[11px] text-slate-400">
            Marginal risk contributions (game-theoretic Shapley values) driving the triage severity
          </p>
        </div>
        <div className="text-right">
          <div className="text-[10px] text-slate-400 uppercase font-mono">Predicted Risk</div>
          <div className={`text-lg font-mono font-bold ${finalScore > 75 ? 'text-rose-400' : finalScore > 50 ? 'text-orange-400' : 'text-emerald-400'}`}>
            {finalScore} / 100
          </div>
        </div>
      </div>

      {/* Waterfall Step Bars */}
      <div className="space-y-2.5">
        {/* Base Rate Bar */}
        <div className="flex items-center gap-3 text-xs">
          <div className="w-44 text-slate-400 text-[11px] truncate flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-slate-500"></span>
            Baseline Regional Risk
          </div>
          <div className="flex-1 bg-slate-900 rounded-full h-3 overflow-hidden border border-slate-800 relative">
            <div
              className="h-full bg-slate-600 rounded-full"
              style={{ width: `${Math.min(baseRisk, 100)}%` }}
            />
          </div>
          <div className="w-16 text-right font-mono text-[11px] text-slate-400">
            +{baseRisk} pts
          </div>
        </div>

        {/* Feature Attribution Steps */}
        {factors.map((f, idx) => {
          const Icon = getIcon(f.feature, f.factor);
          const impactNum = parseInt(f.impact.replace(/[^0-9-]/g, '')) || 0;
          const isPositive = impactNum > 0;
          const barWidth = Math.min(Math.abs(impactNum) * 3, 100);

          return (
            <div key={idx} className="flex items-center gap-3 text-xs group">
              <div className="w-44 text-slate-300 text-[11px] truncate flex items-center gap-1.5">
                <Icon className={`w-3.5 h-3.5 shrink-0 ${isPositive ? 'text-rose-400' : 'text-emerald-400'}`} />
                <span className="truncate" title={f.factor}>{f.factor}</span>
              </div>

              <div className="flex-1 bg-slate-900/80 rounded-full h-3 overflow-hidden border border-slate-800 relative flex items-center">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isPositive ? 'bg-gradient-to-r from-rose-500 to-rose-400' : 'bg-gradient-to-r from-emerald-500 to-emerald-400'
                  }`}
                  style={{ width: `${barWidth}%` }}
                />
              </div>

              <div className="w-24 text-right flex items-center justify-end gap-1.5 font-mono text-[11px]">
                <span className="text-slate-400 text-[10px]">({f.value})</span>
                <span className={`font-bold ${isPositive ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {f.impact}
                </span>
              </div>
            </div>
          );
        })}

        {/* Final Risk Total Bar */}
        <div className="pt-2 border-t border-slate-800 flex items-center gap-3 text-xs">
          <div className="w-44 text-white font-bold text-[11px] truncate flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse"></span>
            Total Calibrated Risk
          </div>
          <div className="flex-1 bg-slate-900 rounded-full h-3.5 overflow-hidden border border-slate-700 relative">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                finalScore > 75
                  ? 'bg-gradient-to-r from-orange-500 to-rose-600'
                  : finalScore > 50
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                  : 'bg-gradient-to-r from-emerald-500 to-teal-400'
              }`}
              style={{ width: `${Math.min(finalScore, 100)}%` }}
            />
          </div>
          <div className="w-16 text-right font-mono font-bold text-white text-xs">
            {finalScore} pts
          </div>
        </div>
      </div>
    </div>
  );
};
