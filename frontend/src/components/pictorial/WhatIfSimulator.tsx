import React, { useState } from 'react';
import { Sliders, TrendingDown } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface WhatIfSimulatorProps {
  initialFeatures?: {
    travel_time?: number;
    road_accessibility?: number;
    hospital_capacity?: number;
    ambulance_availability?: number;
    slope?: number;
  };
}

export const WhatIfSimulator: React.FC<WhatIfSimulatorProps> = ({ initialFeatures = {} }) => {
  const { playClick } = useTheme();

  const [travelTime, setTravelTime] = useState(initialFeatures.travel_time || 55.0);
  const [roadQuality, setRoadQuality] = useState(initialFeatures.road_accessibility || 0.45);
  const [hospitalOccupancy, setHospitalOccupancy] = useState(initialFeatures.hospital_capacity || 82.0);
  const [ambulances, setAmbulances] = useState(initialFeatures.ambulance_availability || 2);
  const [slope, setSlope] = useState(initialFeatures.slope || 14.0);

  // Initial baseline calculation
  const baseline = Math.round(
    Math.min(99, Math.max(5, (55.0 / 90) * 28 + (12.0 / 35) * 18 + (1.0 - 0.45) * 16 + (82.0 / 100) * 12 + (14.0 / 30) * 10 + 6.4))
  );

  // Dynamic simulated risk calculation
  const simulatedScore = Math.round(
    Math.min(
      99,
      Math.max(
        5,
        (travelTime / 90) * 28 +
        (12.0 / 35) * 18 +
        (1.0 - roadQuality) * 16 +
        (hospitalOccupancy / 100) * 12 +
        (slope / 30) * 10 +
        (1.0 - Math.min(ambulances / 8.0, 1.0)) * 8
      )
    )
  );

  const delta = baseline - simulatedScore;
  const isImproved = delta > 0;

  const getCategory = (score: number) => {
    if (score <= 25) return { name: 'LOW RISK', color: 'text-emerald-400', bg: 'bg-emerald-500/20 border-emerald-500/30' };
    if (score <= 50) return { name: 'MODERATE', color: 'text-amber-400', bg: 'bg-amber-500/20 border-amber-500/30' };
    if (score <= 75) return { name: 'HIGH RISK', color: 'text-orange-400', bg: 'bg-orange-500/20 border-orange-500/30' };
    return { name: 'CRITICAL', color: 'text-rose-400', bg: 'bg-rose-500/20 border-rose-500/30' };
  };

  const simCat = getCategory(simulatedScore);

  return (
    <div className="card-premium p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold tracking-wider uppercase px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              Sensitivity Sandbox
            </span>
            <span className="text-xs text-slate-400">Interactive Counterfactual Policy Engine</span>
          </div>
          <h3 className="text-lg font-bold text-white mt-1 flex items-center gap-2">
            <Sliders className="w-5 h-5 text-emerald-400" />
            What-If Policy Simulation & Risk Mitigation Sandbox
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Adjust emergency infrastructure parameters in real-time to compute the quantitative reduction in healthcare accessibility risk.
          </p>
        </div>

        {/* Dynamic Risk Gauge Badge */}
        <div className="flex items-center gap-4 bg-slate-900/90 p-3.5 rounded-2xl border border-slate-800">
          <div>
            <div className="text-[10px] text-slate-400 uppercase font-mono">Simulated Risk</div>
            <div className={`text-2xl font-mono font-black ${simCat.color}`}>
              {simulatedScore} <span className="text-xs font-normal text-slate-500">/ 100</span>
            </div>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${simCat.bg} ${simCat.color}`}>
              {simCat.name}
            </span>
          </div>

          <div className="border-l border-slate-800 pl-4 space-y-1">
            <div className="text-[10px] text-slate-400 font-mono">Net Intervention ROI</div>
            <div className={`text-sm font-mono font-bold flex items-center gap-1 ${isImproved ? 'text-emerald-400' : 'text-slate-400'}`}>
              <TrendingDown className="w-4 h-4" />
              {isImproved ? `-${delta} pts` : `+${Math.abs(delta)} pts`}
            </div>
            <div className="text-[10px] text-slate-500">
              {isImproved ? `${Math.round((delta / baseline) * 100)}% risk drop` : 'Neutral change'}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Parameter Sliders Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* Road Quality */}
        <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800 space-y-2">
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-300 font-semibold">Road Quality & Connectivity</span>
            <span className="font-mono text-cyan-400 font-bold">{Math.round(roadQuality * 100)}%</span>
          </div>
          <input
            type="range"
            min="0.20"
            max="1.00"
            step="0.05"
            value={roadQuality}
            onChange={(e) => {
              setRoadQuality(parseFloat(e.target.value));
              // Faster road decreases travel time
              const speedRatio = parseFloat(e.target.value) / 0.45;
              setTravelTime(Math.max(12, Math.round(55.0 / speedRatio)));
              playClick();
            }}
            className="w-full accent-cyan-400 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-500">
            <span>Unpaved (20%)</span>
            <span>Expressway (100%)</span>
          </div>
        </div>

        {/* Emergency Travel Time */}
        <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800 space-y-2">
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-300 font-semibold">Transit Travel Time</span>
            <span className="font-mono text-cyan-400 font-bold">{travelTime} min</span>
          </div>
          <input
            type="range"
            min="10"
            max="90"
            step="2"
            value={travelTime}
            onChange={(e) => {
              setTravelTime(parseInt(e.target.value));
              playClick();
            }}
            className="w-full accent-cyan-400 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-500">
            <span>Fast (10 min)</span>
            <span>Severe (90 min)</span>
          </div>
        </div>

        {/* Hospital Capacity Pressure */}
        <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800 space-y-2">
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-300 font-semibold">Hospital Bed Occupancy</span>
            <span className={`font-mono font-bold ${hospitalOccupancy > 80 ? 'text-rose-400' : 'text-emerald-400'}`}>
              {hospitalOccupancy}%
            </span>
          </div>
          <input
            type="range"
            min="40"
            max="98"
            step="2"
            value={hospitalOccupancy}
            onChange={(e) => {
              setHospitalOccupancy(parseInt(e.target.value));
              playClick();
            }}
            className="w-full accent-cyan-400 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-500">
            <span>Optimal (40%)</span>
            <span>Saturated (98%)</span>
          </div>
        </div>

        {/* Ready Ambulances */}
        <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800 space-y-2">
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-300 font-semibold">Ready Ambulance Fleet</span>
            <span className="font-mono text-emerald-400 font-bold">{ambulances} units</span>
          </div>
          <input
            type="range"
            min="1"
            max="8"
            step="1"
            value={ambulances}
            onChange={(e) => {
              setAmbulances(parseInt(e.target.value));
              playClick();
            }}
            className="w-full accent-emerald-400 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-500">
            <span>Critical Deficit (1)</span>
            <span>Full Fleet (8)</span>
          </div>
        </div>

        {/* Terrain Incline Slope */}
        <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800 space-y-2">
          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-300 font-semibold">Terrain Incline Gradient</span>
            <span className="font-mono text-amber-400 font-bold">{slope}°</span>
          </div>
          <input
            type="range"
            min="2"
            max="28"
            step="1"
            value={slope}
            onChange={(e) => {
              setSlope(parseInt(e.target.value));
              playClick();
            }}
            className="w-full accent-amber-400 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-500">
            <span>Flat Plains (2°)</span>
            <span>Steep Hill (28°)</span>
          </div>
        </div>

        {/* Quick Presets */}
        <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800 space-y-2 flex flex-col justify-center">
          <div className="text-xs text-slate-300 font-semibold">Quick Policy Interventions:</div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => {
                setRoadQuality(0.85);
                setTravelTime(24);
                playClick();
              }}
              className="text-[11px] px-2.5 py-1 rounded-lg bg-cyan-950 text-cyan-300 border border-cyan-800 hover:bg-cyan-900"
            >
              + Road Upgrade
            </button>
            <button
              onClick={() => {
                setHospitalOccupancy(58);
                setAmbulances(5);
                playClick();
              }}
              className="text-[11px] px-2.5 py-1 rounded-lg bg-emerald-950 text-emerald-300 border border-emerald-800 hover:bg-emerald-900"
            >
              + Add ICU & Fleet
            </button>
            <button
              onClick={() => {
                setRoadQuality(0.90);
                setTravelTime(18);
                setHospitalOccupancy(52);
                setAmbulances(6);
                playClick();
              }}
              className="text-[11px] px-2.5 py-1 rounded-lg bg-purple-950 text-purple-300 border border-purple-800 hover:bg-purple-900"
            >
              ★ Full SOTA Package
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
