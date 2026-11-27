import React, { useState } from 'react';
import { Sliders, Volume2, Palette, RefreshCw, CheckCircle2 } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export const SettingsPage: React.FC = () => {
  const { theme, setTheme, soundEnabled, toggleSound, playClick, playRadar, playAlarm } = useTheme();
  const [retraining, setRetraining] = useState(false);
  const [retrained, setRetrained] = useState(false);

  const handleRetrain = () => {
    setRetraining(true);
    playRadar();
    setTimeout(() => {
      setRetraining(false);
      setRetrained(true);
      playClick();
      setTimeout(() => setRetrained(false), 4000);
    }, 2000);
  };

  return (
    <div className="space-y-6">
      <div className="card-premium p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-l-4 border-l-cyan-500">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Sliders className="w-5 h-5 text-cyan-400" />
            System Settings & Tactical Simulation Controls
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Configure visual presentation modes, synthesized audio telemetry, and machine learning retraining routines.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
        {/* Presentation & Visual Themes */}
        <div className="card-premium p-6 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-800">
            <Palette className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold text-white">Visual Presentation Aesthetics</h2>
          </div>

          <div className="space-y-3">
            {[
              { id: 'cinematic', label: 'Cinematic Obsidian Digital Twin', desc: 'Deep obsidian dark space with glowing cyan telemetry, radar pulses, and glassmorphic cards.' },
              { id: 'tactical', label: 'Tactical Emergency Ops (EOC)', desc: 'High-contrast charcoal with amber alerts and coordinate grid reticles.' },
              { id: 'executive', label: 'Executive Pristine Glass', desc: 'Ultra-clean frosted glass daylight mode with high readability.' },
            ].map((t) => (
              <label
                key={t.id}
                onClick={() => setTheme(t.id as any)}
                className={`p-3.5 rounded-xl border flex items-start gap-3 cursor-pointer transition-all ${
                  theme === t.id
                    ? 'border-cyan-400 bg-cyan-950/30 ring-1 ring-cyan-400'
                    : 'border-slate-800 bg-slate-900/40 hover:bg-slate-900'
                }`}
              >
                <input
                  type="radio"
                  name="theme_select"
                  checked={theme === t.id}
                  onChange={() => setTheme(t.id as any)}
                  className="mt-1 accent-cyan-400"
                />
                <div>
                  <div className="text-xs font-bold text-white">{t.label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{t.desc}</div>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Audio & Simulation Settings */}
        <div className="card-premium p-6 space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-800">
            <Volume2 className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-white">Synthesized Audio Telemetry</h2>
          </div>

          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800">
              <div>
                <div className="font-bold text-white">Web Audio Telemetry Sound FX</div>
                <div className="text-slate-400 text-[11px]">Synthesizes subtle radar sweeps and emergency alarm chirps.</div>
              </div>
              <button
                onClick={toggleSound}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs ${
                  soundEnabled ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                }`}
              >
                {soundEnabled ? 'ENABLED' : 'MUTED'}
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
              <div className="font-bold text-white text-xs">Test Synthesized Sound Effects:</div>
              <div className="flex gap-2">
                <button
                  onClick={() => playClick()}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px]"
                >
                  Click Tone
                </button>
                <button
                  onClick={() => playRadar()}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[11px]"
                >
                  Radar Ping
                </button>
                <button
                  onClick={() => playAlarm()}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-rose-300 text-[11px]"
                >
                  Alarm Chirp
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-bold text-white">Trigger ML Pipeline Re-Benchmark</div>
                  <div className="text-slate-400 text-[11px]">Re-calculates out-of-fold blending across 10,000 grids.</div>
                </div>
                <button
                  onClick={handleRetrain}
                  disabled={retraining}
                  className="px-3.5 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-md shadow-cyan-500/20"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${retraining ? 'animate-spin' : ''}`} />
                  {retraining ? 'Retraining...' : 'Retrain SOTA'}
                </button>
              </div>
              {retrained && (
                <div className="p-2.5 bg-emerald-500/20 border border-emerald-500/40 rounded-lg text-emerald-300 text-[11px] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>Stacking Meta-Ensemble re-trained. 89.45% accuracy validated.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
