import React, { useState } from 'react';
import { Layers, Database, Cpu, BrainCircuit, Activity, ChevronRight, CheckCircle2, Sliders } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface BlueprintNode {
  id: string;
  title: string;
  subtitle: string;
  icon: any;
  color: string;
  badge: string;
  formula?: string;
  details: string[];
  metrics: { label: string; value: string }[];
}

export const SystemBlueprintView: React.FC = () => {
  const { playClick } = useTheme();
  const [selectedNodeId, setSelectedNodeId] = useState<string>('ensemble');

  const nodes: BlueprintNode[] = [
    {
      id: 'ingestion',
      title: 'Geospatial Data Ingestion',
      subtitle: 'Multi-Modal GIS & Live Telemetry',
      icon: Database,
      color: '#06B6D4',
      badge: '10,000 Grids',
      formula: 'D = {SRTM_{30m}, OSM_{roads}, Pop_{census}, Hosp_{HL7}}',
      details: [
        'SRTM 30m Digital Elevation Model (DEM) satellite surface raster',
        'OpenStreetMap multi-modal road graph with slope friction',
        'Census demographic population demand grid (2,000-25,000/km²)',
        'State Hospital HL7 real-time bed & ICU occupancy streams'
      ],
      metrics: [
        { label: 'Spatial Resolution', value: '30m Grids' },
        { label: 'Telemetry Frequency', value: 'Real-time 1s' },
        { label: 'Data Integrity', value: '98.4%' }
      ]
    },
    {
      id: 'spatial_e2sfca',
      title: 'Spatial Feature Engineering & E2SFCA',
      subtitle: 'Gold Standard Impedance Decay Catchment',
      icon: Layers,
      color: '#8B5CF6',
      badge: 'E2SFCA Catchment',
      formula: 'A_i = \\sum_{j} R_j \\cdot W_r \\quad \\text{where } R_j = \\frac{S_j}{\\sum_k P_k W_r}',
      details: [
        'Enhanced Two-Step Floating Catchment Area (Luo & Wang 2003)',
        'Continuous Gaussian multi-zone decay: 0-15m (1.0), 15-30m (0.68), 30-60m (0.22)',
        'Terrain slope friction tensor: F_friction = tan(θ) × v_max',
        'Multi-criteria Dijkstra network routing (Fastest, Safest, Shortest)'
      ],
      metrics: [
        { label: 'Gini Inequity Coeff', value: '0.42' },
        { label: 'Catchment Zones', value: '4 Tiers' },
        { label: 'Mean Access Index', value: '58.4 / 100' }
      ]
    },
    {
      id: 'ensemble',
      title: 'SuperLearner Stacking Meta-Ensemble',
      subtitle: 'XGBoost + RF + HistGB + Calibrated LR',
      icon: BrainCircuit,
      color: '#10B981',
      badge: 'SOTA Meta-Learner',
      formula: '\\hat{y}_{meta} = \\sigma \\left( \\sum_{m=1}^4 w_m \\cdot P_m(y|X) + b \\right)',
      details: [
        'Level 0 Base: XGBoost (depth=5), Random Forest (120 trees), HistGradientBoosting, Calibrated LR',
        'Level 1 Meta: L2-Regularized meta-classifier trained on 5-fold out-of-fold probability vectors',
        'Outperforms all single learners in Test Accuracy (89.45%) and weighted F1 score',
        'Full calibration curve alignment preventing over-confident triage errors'
      ],
      metrics: [
        { label: 'Ensemble Accuracy', value: '89.45%' },
        { label: 'Weighted F1 Score', value: '0.8945' },
        { label: 'ROC-AUC (OVR)', value: '0.9832' }
      ]
    },
    {
      id: 'xai',
      title: 'Explainable AI & Counterfactual Engine',
      subtitle: 'SHAP Waterfall & Policy Optimization',
      icon: Sliders,
      color: '#F59E0B',
      badge: 'ROI Policy Sandbox',
      formula: '\\Delta x^* = \\arg\\min_{x\'} \\|x\' - x\\| \\quad \\text{s.t. } f_{ML}(x\') \\le \\text{Threshold}',
      details: [
        'Game-Theoretic SHAP-style waterfall attribution per spatial feature',
        'Counterfactual policy solver finding minimal intervention vector to flip CRITICAL to MODERATE',
        'Evaluates Infrastructure vs. Capacity Expansion vs. Rapid Hybrid intervention ROI',
        'Direct automated government alert dispatch ticket generation'
      ],
      metrics: [
        { label: 'Features Explained', value: '14 Dimensions' },
        { label: 'Top Contributor', value: 'Travel Time (45.9%)' },
        { label: 'Policy Pathways', value: '3 Actionable Tiers' }
      ]
    },
    {
      id: 'twin',
      title: 'Cinematic 3D Digital Twin GIS',
      subtitle: 'Dynamic Camera & Real-Time Dispatch',
      icon: Activity,
      color: '#F43F5E',
      badge: 'Mission Control',
      formula: 'P_{3D}(x, y, z) = R(\\theta) \\cdot R(\\phi) \\cdot \\begin{bmatrix} x \\\\ y \\\\ z_{elev} + h_{risk} \\end{bmatrix}',
      details: [
        'Dynamic camera orbits: Cinematic Drone Flyover, Satellite Recon, Tactical Isometric',
        'Volumetric risk towers extruded proportionally to predicted healthcare risk score',
        'Animated ambulance patrols with glowing headlight trails along road corridors',
        'Synthesized Web Audio telemetry and audible siren warning pings'
      ],
      metrics: [
        { label: 'Rendering FPS', value: '60 FPS Canvas 3D' },
        { label: 'Extrusion Height', value: '0 - 1,200m' },
        { label: 'Audio Engine', value: 'Web Audio Synth' }
      ]
    }
  ];

  const activeNode = nodes.find((n) => n.id === selectedNodeId) || nodes[2];

  return (
    <div className="card-premium p-6 space-y-6">
      {/* Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold tracking-wider uppercase px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
              Interactive Blueprint
            </span>
            <span className="text-xs text-slate-400">Architecture Pipeline Diagram</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-white mt-1 flex items-center gap-2">
            <Cpu className="w-5 h-5 text-cyan-400" />
            System Blueprint & Machine Learning Data Pipeline
          </h2>
          <p className="text-xs text-slate-400 max-w-2xl mt-0.5">
            Click through the pipeline stages below to inspect mathematical formulations, algorithmic implementations, and real-time operational benchmarks.
          </p>
        </div>
      </div>

      {/* Pictorial Flowchart Nodes */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        {nodes.map((node, index) => {
          const Icon = node.icon;
          const isSelected = selectedNodeId === node.id;
          return (
            <button
              key={node.id}
              onClick={() => {
                setSelectedNodeId(node.id);
                playClick();
              }}
              className={`p-4 rounded-xl text-left border transition-all duration-200 relative group flex flex-col justify-between ${
                isSelected
                  ? 'border-cyan-400 bg-cyan-950/40 shadow-lg shadow-cyan-500/20 ring-1 ring-cyan-400'
                  : 'border-slate-800 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-900/80'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div
                    className="p-2 rounded-lg"
                    style={{ backgroundColor: `${node.color}20`, color: node.color }}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <span
                    className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                    style={{ backgroundColor: `${node.color}20`, color: node.color }}
                  >
                    {node.badge}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 font-mono font-bold">STAGE 0{index + 1}</div>
                <h3 className="text-xs font-bold text-white mt-0.5 leading-snug">{node.title}</h3>
                <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">{node.subtitle}</p>
              </div>

              {index < nodes.length - 1 && (
                <div className="hidden md:block absolute -right-3 top-1/2 -translate-y-1/2 z-10 text-slate-600">
                  <ChevronRight className="w-4 h-4" />
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Stage Detail Inspector Panel */}
      <div className="p-5 rounded-xl border border-slate-800 bg-slate-950/70 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
          <div className="flex items-center gap-3">
            <div
              className="p-2.5 rounded-xl"
              style={{ backgroundColor: `${activeNode.color}20`, color: activeNode.color }}
            >
              <activeNode.icon className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">{activeNode.title}</h3>
              <p className="text-xs text-slate-400">{activeNode.subtitle}</p>
            </div>
          </div>

          {activeNode.formula && (
            <div className="bg-slate-900 px-3.5 py-1.5 rounded-lg border border-slate-800 font-mono text-xs text-cyan-300">
              {activeNode.formula}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Key Algorithms / Specifications */}
          <div className="md:col-span-2 space-y-2">
            <div className="text-xs font-semibold text-slate-300">Technical Specifications & Algorithmic Steps:</div>
            <div className="space-y-2">
              {activeNode.details.map((detail, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{detail}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Operational Metrics */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-300">Pipeline Performance Metrics:</div>
            <div className="space-y-2">
              {activeNode.metrics.map((m, idx) => (
                <div key={idx} className="bg-slate-900/80 p-2.5 rounded-lg border border-slate-800 flex justify-between items-center text-xs">
                  <span className="text-slate-400">{m.label}</span>
                  <span className="font-mono font-bold text-white">{m.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
