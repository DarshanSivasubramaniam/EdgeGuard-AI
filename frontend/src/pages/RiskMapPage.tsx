import React, { useState, useEffect } from 'react';
import { Activity, AlertTriangle, X, ArrowRight, BrainCircuit } from 'lucide-react';
import { RiskMap3D } from '../components/map/RiskMap3D';
import { ShapWaterfallChart } from '../components/pictorial/ShapWaterfallChart';
import { fetchRiskMapGeoJSON, MOCK_HOSPITALS } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import type { RegionData } from '../types';

interface RiskMapPageProps {
  selectedRegion: RegionData | null;
  onSelectRegion: (region: RegionData | null) => void;
  onNavigate: (tab: string) => void;
}

export const RiskMapPage: React.FC<RiskMapPageProps> = ({
  selectedRegion,
  onSelectRegion,
  onNavigate,
}) => {
  const [geoJson, setGeoJson] = useState<any>(null);
  const [activeMetric, setActiveMetric] = useState<string>('risk_score');
  const { playClick, playAlarm } = useTheme();

  const [layers, setLayers] = useState({
    terrain: true,
    riskZones: true,
    hospitals: true,
    roads: true,
    population: false,
    emergencyRoutes: true,
    weather: false,
    ambulances: true,
  });

  useEffect(() => {
    async function loadMap() {
      const res = await fetchRiskMapGeoJSON();
      setGeoJson(res);
    }
    loadMap();
  }, []);

  const toggleLayer = (key: string) => {
    setLayers((prev: any) => ({ ...prev, [key]: !prev[key] }));
  };

  const sampleFactors = selectedRegion ? [
    { factor: "Emergency travel delay", impact: `+${Math.round(((selectedRegion.travel_time || 45) / 90) * 28)}`, value: `${selectedRegion.travel_time || 45}m`, feature: "travel_time" },
    { factor: "Road quality deficiency", impact: "+14", value: "Poor (0.42)", feature: "road_accessibility" },
    { factor: "Hospital ICU occupancy", impact: `+${Math.round(((selectedRegion.hospital_capacity || 75) / 100) * 12)}`, value: `${selectedRegion.hospital_capacity || 75}%`, feature: "hospital_capacity" },
    { factor: "Terrain elevation friction", impact: `+${Math.round(((selectedRegion.slope || 10) / 30) * 10)}`, value: `${selectedRegion.slope || 10}°`, feature: "slope" },
  ] : [];

  return (
    <div className="space-y-6">
      {/* Top Header & Layer Metric Selectors */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 card-premium p-5 border-l-4 border-l-cyan-500">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-cyan-400" />
            3D Geographical Risk & Digital Twin Command Map
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Interactive 3D elevation terrain mesh with extruded ML risk severity pillars, animated ambulances, and drone orbit.
          </p>
        </div>

        {/* Heatmap Layer Selector */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-slate-400 font-mono">Heatmap Metric:</span>
          {[
            { id: 'risk_score', label: 'Overall Risk' },
            { id: 'travel_time', label: 'Travel Time' },
            { id: 'hospital_capacity', label: 'Capacity Pressure' },
            { id: 'road_accessibility', label: 'Road Quality' },
            { id: 'slope', label: 'Terrain Slope' },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => {
                setActiveMetric(m.id);
                playClick();
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeMetric === m.id
                  ? 'bg-cyan-500 text-slate-950 font-bold shadow-md shadow-cyan-500/20'
                  : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Map View & Side Analysis Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className={`${selectedRegion ? 'lg:col-span-2' : 'lg:col-span-3'} transition-all duration-300`}>
          <RiskMap3D
            features={geoJson?.features || []}
            hospitals={MOCK_HOSPITALS}
            height="620px"
            onSelectRegion={(reg) => {
              onSelectRegion(reg);
              playClick();
            }}
            activeLayers={layers}
            onToggleLayer={toggleLayer}
          />
        </div>

        {/* Region Analysis & Counterfactual Drawer */}
        {selectedRegion && (
          <div className="card-premium p-5 space-y-4 border-l-4 border-l-rose-500 shadow-2xl relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => onSelectRegion(null)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>

            <div>
              <div className="text-[10px] font-mono font-bold text-cyan-400 uppercase tracking-wider">
                Geospatial Sector Telemetry
              </div>
              <h2 className="text-lg font-bold text-white mt-0.5">
                {selectedRegion.district_name || 'Selected Region Sector'}
              </h2>
              <div className="text-xs text-slate-400 font-mono">ID: {selectedRegion.region_id}</div>
            </div>

            {/* Score & Risk Badge */}
            <div className="bg-slate-900/90 p-4 rounded-xl border border-slate-800 flex items-center justify-between">
              <div>
                <div className="text-[11px] text-slate-400 font-mono">Emergency Risk Severity</div>
                <div className="text-3xl font-mono font-black text-white mt-0.5">
                  {selectedRegion.risk_score} <span className="text-xs text-slate-500 font-normal">/ 100</span>
                </div>
              </div>

              <span
                className={
                  selectedRegion.risk_category === 'CRITICAL'
                    ? 'risk-badge-critical text-sm px-3 py-1.5'
                    : selectedRegion.risk_category === 'HIGH'
                    ? 'risk-badge-high text-sm px-3 py-1.5'
                    : selectedRegion.risk_category === 'MODERATE'
                    ? 'risk-badge-moderate text-sm px-3 py-1.5'
                    : 'risk-badge-low text-sm px-3 py-1.5'
                }
              >
                {selectedRegion.risk_category}
              </span>
            </div>

            {/* Regional Metrics Grid */}
            <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
              <div className="p-2.5 bg-slate-900/70 rounded-lg border border-slate-800">
                <span className="text-slate-400 text-[10px]">Population Density</span>
                <div className="font-bold text-white mt-0.5">
                  {selectedRegion.population_density ? Math.round(selectedRegion.population_density).toLocaleString() : '8,500'}/km²
                </div>
              </div>

              <div className="p-2.5 bg-slate-900/70 rounded-lg border border-slate-800">
                <span className="text-slate-400 text-[10px]">Nearest Hospital</span>
                <div className="font-bold text-white mt-0.5">
                  {selectedRegion.hospital_distance || '18.4'} km
                </div>
              </div>

              <div className="p-2.5 bg-slate-900/70 rounded-lg border border-slate-800">
                <span className="text-slate-400 text-[10px]">Transit Travel Time</span>
                <div className="font-bold text-rose-400 mt-0.5">
                  {selectedRegion.travel_time || '47'} min
                </div>
              </div>

              <div className="p-2.5 bg-slate-900/70 rounded-lg border border-slate-800">
                <span className="text-slate-400 text-[10px]">Bed Occupancy</span>
                <div className="font-bold text-amber-400 mt-0.5">
                  {selectedRegion.hospital_capacity || '82'}%
                </div>
              </div>
            </div>

            {/* Explainable AI SHAP Breakdown */}
            <ShapWaterfallChart
              factors={sampleFactors}
              finalScore={selectedRegion.risk_score}
              baseRisk={15.0}
            />

            {/* Recommended Policy Action */}
            <div className="bg-rose-950/30 border border-rose-500/30 p-3.5 rounded-xl space-y-1 text-xs">
              <div className="font-bold text-rose-300 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                Recommended Government Triage Action
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Deploy 2 advanced life support ambulances to local substation and activate trauma signal clearance.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 space-y-2">
              <button
                onClick={() => {
                  playAlarm();
                  onNavigate('emergency');
                }}
                className="w-full py-2.5 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 text-white font-bold rounded-xl text-xs shadow-md shadow-rose-600/30 transition-all flex items-center justify-center gap-2"
              >
                Dispatch Emergency Response <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  playClick();
                  onNavigate('analytics');
                }}
                className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 font-semibold rounded-xl text-xs flex items-center justify-center gap-2"
              >
                <BrainCircuit className="w-4 h-4 text-cyan-400" />
                Open AI Analytics & Sensitivity Sandbox
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
