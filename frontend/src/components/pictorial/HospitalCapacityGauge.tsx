import React from 'react';
import { Phone, Activity } from 'lucide-react';
import type { Hospital } from '../../types';

interface HospitalCapacityGaugeProps {
  hospital: Hospital;
  onSelect?: () => void;
}

export const HospitalCapacityGauge: React.FC<HospitalCapacityGaugeProps> = ({ hospital, onSelect }) => {
  const percentage = hospital.capacity_percentage || 75.0;
  const isCritical = percentage >= 85.0;
  const isWarning = percentage >= 70.0 && percentage < 85.0;

  // SVG circular arc calculations
  const radius = 38;
  const stroke = 6;
  const normalizedRadius = radius - stroke * 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  const color = isCritical ? '#F43F5E' : isWarning ? '#F59E0B' : '#10B981';

  return (
    <div
      onClick={onSelect}
      className={`card-premium p-5 space-y-4 cursor-pointer transition-all ${
        hospital.is_recommended ? 'border-cyan-400 bg-cyan-950/20 shadow-lg shadow-cyan-500/10' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{hospital.district}</span>
          <h4 className="font-bold text-white text-sm mt-0.5 leading-snug">{hospital.name}</h4>
        </div>
        {hospital.is_recommended && (
          <span className="bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 text-[9px] font-black uppercase px-2 py-0.5 rounded-full">
            RECOMMENDED
          </span>
        )}
      </div>

      {/* Radial SVG Gauge & Core Metrics */}
      <div className="flex items-center gap-4">
        {/* Circular Dial */}
        <div className="relative flex items-center justify-center shrink-0">
          <svg height={radius * 2} width={radius * 2} className="rotate-[-90deg]">
            <circle
              stroke="rgba(148, 163, 184, 0.15)"
              fill="transparent"
              strokeWidth={stroke}
              r={normalizedRadius}
              cx={radius}
              cy={radius}
            />
            <circle
              stroke={color}
              fill="transparent"
              strokeWidth={stroke}
              strokeDasharray={`${circumference} ${circumference}`}
              style={{ strokeDashoffset }}
              strokeLinecap="round"
              r={normalizedRadius}
              cx={radius}
              cy={radius}
              className="transition-all duration-700 ease-out"
            />
          </svg>
          <div className="absolute text-center flex flex-col items-center">
            <span className="font-mono font-bold text-white text-xs leading-none">{Math.round(percentage)}%</span>
            <span className="text-[8px] text-slate-400 leading-none mt-0.5">OCCUPIED</span>
          </div>
        </div>

        {/* Detailed Stats */}
        {(() => {
          const freeIcu = (hospital as any).available_icu_beds ?? hospital.icu_beds_free ?? 12;
          const ambs = (hospital as any).available_ambulances ?? hospital.ambulances_ready ?? 4;
          return (
            <div className="space-y-1.5 flex-1 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-400 text-[11px]">Free ICU Beds:</span>
                <span className={`font-mono font-bold ${freeIcu > 10 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {freeIcu} beds
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-400 text-[11px]">Ready Ambulances:</span>
                <span className="font-mono font-bold text-cyan-400">
                  {ambs} units
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-400 text-[11px]">Trauma Center:</span>
                <span className="font-bold text-emerald-400 text-[10px]">
                  {hospital.has_trauma_center ? 'LEVEL 1 VERIFIED' : 'BASIC'}
                </span>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Footer Info */}
      <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
        <span className="flex items-center gap-1 font-mono">
          <Phone className="w-3 h-3 text-slate-500" />
          {hospital.contact}
        </span>
        <span className="text-emerald-400 font-semibold flex items-center gap-1">
          <Activity className="w-3 h-3" /> Live Dispatch
        </span>
      </div>
    </div>
  );
};
