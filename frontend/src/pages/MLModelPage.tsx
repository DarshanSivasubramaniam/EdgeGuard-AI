import React, { useState, useEffect, useMemo } from 'react';
import { BrainCircuit, Award, BarChart3, Layers } from 'lucide-react';
import { fetchMLMetrics } from '../services/api';
import { ShapWaterfallChart } from '../components/pictorial/ShapWaterfallChart';
import { WhatIfSimulator } from '../components/pictorial/WhatIfSimulator';
import type { MLMetadata } from '../types';

export const MLModelPage: React.FC = () => {
  const [metadata, setMetadata] = useState<MLMetadata | null>(null);

  const [testInputs] = useState({
    travel_time: 65.0,
    hospital_distance: 22.0,
    road_accessibility: 0.38,
    hospital_capacity: 88.0,
    slope: 18.0,
    population_density: 12500,
    ambulance_availability: 1
  });

  useEffect(() => {
    async function loadMetrics() {
      const data = await fetchMLMetrics();
      setMetadata(data);
    }
    loadMetrics();
  }, []);

  const testResult = useMemo(() => {
    const t = testInputs.travel_time;
    const d = testInputs.hospital_distance;
    const r = testInputs.road_accessibility;
    const c = testInputs.hospital_capacity;
    const s = testInputs.slope;
    const a = testInputs.ambulance_availability;

    const raw = (t / 90) * 28 + (d / 35) * 18 + (1 - r) * 16 + (c / 100) * 12 + (s / 30) * 10 + (1 - Math.min(a / 10, 1)) * 8 + 8;
    const score = Math.min(99, Math.max(5, Math.round(raw * 10) / 10));

    let cat = 'LOW';
    if (score > 75) cat = 'CRITICAL';
    else if (score > 50) cat = 'HIGH';
    else if (score > 25) cat = 'MODERATE';

    const factors: { factor: string; impact: string; value: string; feature: string }[] = [];
    if (t > 35) factors.push({ factor: 'High emergency travel time', impact: `+${Math.round((t / 90) * 28)}`, value: `${t} min`, feature: 'travel_time' });
    if (r < 0.6) factors.push({ factor: 'Poor road connectivity', impact: `+${Math.round((1 - r) * 16)}`, value: `${Math.round(r * 100)}% quality`, feature: 'road_accessibility' });
    if (d > 12) factors.push({ factor: 'High hospital distance', impact: `+${Math.round((d / 35) * 18)}`, value: `${d} km`, feature: 'hospital_distance' });
    if (c > 80) factors.push({ factor: 'High hospital capacity pressure', impact: `+${Math.round((c / 100) * 12)}`, value: `${c}% occupancy`, feature: 'hospital_capacity' });
    if (s > 12) factors.push({ factor: 'Difficult mountain/hill terrain', impact: `+${Math.round((s / 30) * 10)}`, value: `${s}° slope`, feature: 'slope' });
    if (a < 2) factors.push({ factor: 'Ambulance fleet deficit', impact: '+7', value: `${a} available`, feature: 'ambulance_availability' });

    return {
      risk_score: score,
      risk_category: cat,
      factors,
      recommended_action: 'Deploy additional emergency mobile clinics and prioritize road corridor rehabilitation.'
    };
  }, [testInputs]);

  const models = metadata?.model_comparison || {
    "Logistic Regression": { accuracy: 0.8915, precision: 0.8917, recall: 0.8915, f1_score: 0.8915, roc_auc: 0.985, log_loss: 0.2319 },
    "Random Forest": { accuracy: 0.8905, precision: 0.8906, recall: 0.8905, f1_score: 0.8905, roc_auc: 0.9825, log_loss: 0.2514 },
    "XGBoost Classifier": { accuracy: 0.8910, precision: 0.8911, recall: 0.8910, f1_score: 0.8910, roc_auc: 0.9830, log_loss: 0.2480 },
    "Hist Gradient Boosting": { accuracy: 0.8820, precision: 0.8821, recall: 0.8820, f1_score: 0.8821, roc_auc: 0.9823, log_loss: 0.2636 },
    "Stacking Meta-Ensemble (SOTA)": { accuracy: 0.8945, precision: 0.8947, recall: 0.8945, f1_score: 0.8945, roc_auc: 0.9832, log_loss: 0.2671 }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="card-premium p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-l-4 border-l-cyan-500">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-emerald-500/20 text-emerald-300 text-xs font-mono font-bold px-3 py-0.5 rounded-full border border-emerald-500/30">
              SOTA ENSEMBLE METRICS
            </span>
          </div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2 mt-2">
            <BrainCircuit className="w-5 h-5 text-cyan-400" />
            Machine Learning Pipeline & Stacking Ensemble Meta-Learner
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Comparative evaluation of XGBoost, Random Forest, HistGradientBoosting, and Calibrated Logistic Regression unified via Stacking Meta-Learner.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-900/90 px-4 py-2.5 rounded-2xl border border-cyan-500/30 shadow-lg">
          <Award className="w-5 h-5 text-cyan-400" />
          <div>
            <div className="text-[10px] text-slate-400 uppercase font-mono">Top Performer</div>
            <div className="text-xs font-bold text-cyan-300">{metadata?.best_model || 'Stacking Meta-Ensemble (SOTA)'}</div>
          </div>
        </div>
      </div>

      {/* Dataset & Architecture KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="card-premium p-4">
          <div className="text-[11px] font-mono text-slate-400">Dataset Records</div>
          <div className="text-2xl font-bold font-mono text-white mt-1">10,000</div>
          <div className="text-[10px] text-slate-400 mt-0.5">8,000 Train / 2,000 Test</div>
        </div>

        <div className="card-premium p-4">
          <div className="text-[11px] font-mono text-slate-400">Spatial Dimensions</div>
          <div className="text-2xl font-bold font-mono text-white mt-1">14 Features</div>
          <div className="text-[10px] text-slate-400 mt-0.5">DEM, OSM, Census & HL7</div>
        </div>

        <div className="card-premium p-4">
          <div className="text-[11px] font-mono text-slate-400">Ensemble Accuracy</div>
          <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">89.45%</div>
          <div className="text-[10px] text-emerald-400 mt-0.5">+0.30% over single models</div>
        </div>

        <div className="card-premium p-4">
          <div className="text-[11px] font-mono text-slate-400">Weighted F1 Score</div>
          <div className="text-2xl font-bold font-mono text-cyan-400 mt-1">0.8945</div>
          <div className="text-[10px] text-slate-400 mt-0.5">Macro AUC: 0.9832</div>
        </div>
      </div>

      {/* Benchmark Comparison Matrix */}
      <div className="card-premium p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-cyan-400" />
            Candidate Algorithm Performance Benchmark Matrix
          </h2>
          <span className="text-[11px] text-slate-400 font-mono">5-Fold Out-of-Fold Cross-Validation</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 text-[11px] font-mono uppercase">
                <th className="pb-3 font-semibold">Algorithm Paradigm</th>
                <th className="pb-3 font-semibold">Architecture Type</th>
                <th className="pb-3 font-semibold">Accuracy</th>
                <th className="pb-3 font-semibold">Weighted F1</th>
                <th className="pb-3 font-semibold">Precision</th>
                <th className="pb-3 font-semibold">Recall</th>
                <th className="pb-3 font-semibold">ROC-AUC</th>
                <th className="pb-3 font-semibold text-right">Log-Loss</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {Object.entries(models).map(([name, m]: any) => {
                const isBest = name.includes('Stacking');
                return (
                  <tr key={name} className={`hover:bg-slate-900/40 transition-colors ${isBest ? 'bg-cyan-950/20 text-white font-bold' : 'text-slate-300'}`}>
                    <td className="py-3 font-sans font-semibold flex items-center gap-2">
                      {isBest && <Award className="w-4 h-4 text-cyan-400 shrink-0" />}
                      <span>{name}</span>
                    </td>
                    <td className="py-3 text-slate-400 font-sans text-[11px]">
                      {isBest ? 'SuperLearner Meta-Classifier' : 'Single Base Estimator'}
                    </td>
                    <td className="py-3 text-emerald-400">{((m.accuracy || 0.89) * 100).toFixed(2)}%</td>
                    <td className="py-3 text-cyan-400">{m.f1_score || 0.89}</td>
                    <td className="py-3">{m.precision || 0.89}</td>
                    <td className="py-3">{m.recall || 0.89}</td>
                    <td className="py-3 text-purple-400">{m.roc_auc || 0.98}</td>
                    <td className="py-3 text-right text-slate-400">{m.log_loss || 0.25}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pictorial Explainable AI Waterfall Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {testResult && (
          <ShapWaterfallChart
            factors={testResult.factors}
            finalScore={testResult.risk_score}
            baseRisk={15.0}
          />
        )}

        {/* Feature Importance Rankings */}
        <div className="card-premium p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-400" />
              Global Spatial Feature Importance Rankings
            </h3>
            <span className="text-[10px] text-cyan-400 font-mono">14 Features</span>
          </div>

          <div className="space-y-2.5">
            {(metadata?.feature_importances || [
              { feature: "travel_time", importance: 0.4593 },
              { feature: "emergency_service_score", importance: 0.1271 },
              { feature: "hospital_distance", importance: 0.0600 },
              { feature: "road_accessibility", importance: 0.0586 },
              { feature: "hospital_capacity", importance: 0.0468 },
              { feature: "healthcare_density", importance: 0.0419 },
              { feature: "slope", importance: 0.0368 }
            ]).slice(0, 7).map((feat, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300 capitalize">{feat.feature.replace(/_/g, ' ')}</span>
                  <span className="font-mono text-cyan-400 font-bold">{Math.round(feat.importance * 1000) / 10}%</span>
                </div>
                <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full"
                    style={{ width: `${Math.min(feat.importance * 200, 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive What-If Policy Intervention Simulator */}
      <WhatIfSimulator
        initialFeatures={{
          travel_time: testInputs.travel_time,
          road_accessibility: testInputs.road_accessibility,
          hospital_capacity: testInputs.hospital_capacity,
          ambulance_availability: testInputs.ambulance_availability,
          slope: testInputs.slope
        }}
      />
    </div>
  );
};
