import React from 'react';
import { Layers } from 'lucide-react';
import type { RegionData } from '../types';

interface HealthcareAccessPageProps {
  onNavigate?: (tab: string) => void;
  onSelectRegion?: (region: RegionData) => void;
}

export const HealthcareAccessPage: React.FC<HealthcareAccessPageProps> = () => {

  const catchmentTiers = [
    { zone: "Tier 1: Immediate Catchment", time: "0 - 15 min", weight: "1.00", decay: "0%", status: "Optimal" },
    { zone: "Tier 2: Intermediate Catchment", time: "15 - 30 min", weight: "0.68", decay: "32%", status: "Acceptable" },
    { zone: "Tier 3: Sub-critical Catchment", time: "30 - 60 min", weight: "0.22", decay: "78%", status: "Impeded" },
    { zone: "Tier 4: Remote Catchment", time: "> 60 min", weight: "0.04", decay: "96%", status: "Critical Deficit" },
  ];

  const underservedRegions = [
    {
      priority: 1,
      district: 'Western Ghats Border Ridge',
      region_id: 'REG_00781',
      risk_score: 93.1,
      accessibility_index: 6.9,
      status: 'CRITICAL DEFICIT',
      population: 850,
      nearest_hospital_km: 34.0,
      travel_time_min: 89.0,
      capacity_pressure: '89% Occupied',
      action: 'Establish emergency mobile triage post & deploy 4WD medical vehicles.'
    },
    {
      priority: 2,
      district: 'Kanchipuram South Hinterland',
      region_id: 'REG_00490',
      risk_score: 84.1,
      accessibility_index: 15.9,
      status: 'CRITICAL DEFICIT',
      population: 220000,
      nearest_hospital_km: 37.0,
      travel_time_min: 68.0,
      capacity_pressure: '85% Occupied',
      action: 'Construct 50-bed secondary care center & expand ambulance fleet.'
    },
    {
      priority: 3,
      district: 'Thiruvallur Rural West',
      region_id: 'REG_00412',
      risk_score: 78.9,
      accessibility_index: 21.1,
      status: 'HIGH DEFICIT',
      population: 185000,
      nearest_hospital_km: 28.5,
      travel_time_min: 62.0,
      capacity_pressure: '88% Occupied',
      action: 'Pave main arterial connector road and assign 3 dedicated 108 units.'
    },
    {
      priority: 4,
      district: 'West Suburb Foothills',
      region_id: 'REG_00320',
      risk_score: 62.4,
      accessibility_index: 37.6,
      status: 'MODERATE DEFICIT',
      population: 145000,
      nearest_hospital_km: 14.8,
      travel_time_min: 44.5,
      capacity_pressure: '82% Occupied',
      action: 'Increase weekend ICU staffing and optimize signal priority corridors.'
    },
    {
      priority: 5,
      district: 'Chengalpattu Coastal South',
      region_id: 'REG_00215',
      risk_score: 54.2,
      accessibility_index: 45.8,
      status: 'MODERATE DEFICIT',
      population: 110000,
      nearest_hospital_km: 15.0,
      travel_time_min: 38.0,
      capacity_pressure: '71% Occupied',
      action: 'Upgrade coastal emergency response boat & road infrastructure.'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="card-premium p-6 border-l-4 border-l-purple-500 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 shadow-2xl">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-purple-500/20 text-purple-300 text-xs font-mono font-bold px-3 py-1 rounded-full border border-purple-500/30">
              E2SFCA SPATIAL ACCESSIBILITY GOLD STANDARD
            </span>
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight mt-2">
            Healthcare Accessibility Index & Underserved Region Detection
          </h1>
          <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
            Enhanced Two-Step Floating Catchment Area (E2SFCA) impedance modeling detecting geographical sectors suffering severe travel delay and ICU deficit.
          </p>
        </div>

        {/* Global Regional Accessibility Gauge */}
        <div className="bg-slate-900/90 p-4 rounded-2xl border border-slate-800 flex items-center gap-5 shrink-0">
          <div>
            <div className="text-[10px] text-slate-400 font-mono">GLOBAL REGION INDEX</div>
            <div className="text-3xl font-mono font-black text-purple-400 mt-0.5">58.4 <span className="text-xs text-slate-500">/ 100</span></div>
            <div className="text-[10px] text-amber-400 font-semibold mt-0.5">Moderate Deficit Territory</div>
          </div>
          <div className="border-l border-slate-800 pl-4 space-y-1">
            <div className="text-[10px] text-slate-400 font-mono">Gini Inequity Coeff</div>
            <div className="text-sm font-mono font-bold text-white">0.420</div>
            <div className="text-[10px] text-slate-500">1.82 beds / 1,000 pop</div>
          </div>
        </div>
      </div>

      {/* E2SFCA Multi-Zone Catchment Decay Table */}
      <div className="card-premium p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-purple-400" />
            E2SFCA Spatial Catchment Impedance Decay Tiers
          </h2>
          <span className="text-[11px] text-slate-400 font-mono">Continuous Gaussian Weighting</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {catchmentTiers.map((tier, idx) => (
            <div key={idx} className="bg-slate-900/80 p-3.5 rounded-xl border border-slate-800 space-y-1.5">
              <div className="text-[10px] font-mono text-purple-400 font-bold">{tier.zone}</div>
              <div className="text-base font-bold text-white">{tier.time}</div>
              <div className="flex justify-between items-center text-xs pt-1 border-t border-slate-800">
                <span className="text-slate-400">Decay Weight:</span>
                <span className="font-mono text-cyan-400 font-bold">W = {tier.weight}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Prioritized Underserved Districts */}
      <div className="card-premium p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">Top Prioritized Underserved Sectors (Ranked by Risk Score)</h2>
            <p className="text-xs text-slate-400">Priority intervention ranking for state disaster management authority allocation</p>
          </div>
        </div>

        <div className="space-y-3">
          {underservedRegions.map((reg) => (
            <div
              key={reg.region_id}
              className={`p-4 rounded-xl border transition-all ${
                reg.risk_score > 75
                  ? 'bg-rose-950/20 border-rose-500/30'
                  : 'bg-slate-900/40 border-slate-800'
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className={`w-7 h-7 rounded-lg flex items-center justify-center font-mono font-bold text-xs shrink-0 ${
                    reg.priority <= 2 ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' : 'bg-slate-800 text-slate-300'
                  }`}>
                    #{reg.priority}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-white text-sm">{reg.district}</h3>
                      <span className="font-mono text-[10px] text-slate-400">({reg.region_id})</span>
                    </div>
                    <p className="text-xs text-cyan-300 font-medium mt-0.5">Policy Action: {reg.action}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs font-mono shrink-0">
                  <div className="text-right">
                    <div className="text-[10px] text-slate-500">Travel Time</div>
                    <div className="font-bold text-rose-400">{reg.travel_time_min}m</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-500">Distance</div>
                    <div className="font-bold text-slate-200">{reg.nearest_hospital_km}km</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-500">Risk Score</div>
                    <div className={`font-bold text-sm ${reg.risk_score > 75 ? 'text-rose-400' : 'text-amber-400'}`}>
                      {reg.risk_score}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
