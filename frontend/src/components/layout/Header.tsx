import React, { useState, useEffect } from 'react';
import { Activity, Clock, MapPin, Volume2, VolumeX, AlertTriangle } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface HeaderProps {
  activeTab: string;
  onNavigate: (tab: string) => void;
  onActivateEmergencyMode: () => void;
  isEmergencyModeActive: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab: _activeTab,
  onNavigate,
  onActivateEmergencyMode,
  isEmergencyModeActive,
}) => {
  const [timeStr, setTimeStr] = useState('');
  const { theme, setTheme, soundEnabled, toggleSound, playAlarm, playClick } = useTheme();

  const isLight = theme === 'crimson-flow' || theme === 'executive';

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setTimeStr(now.toLocaleTimeString('en-US', { hour12: false }) + ' UTC+05:30');
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleEmergencyClick = () => {
    onActivateEmergencyMode();
    if (!isEmergencyModeActive) {
      playAlarm();
    } else {
      playClick();
    }
  };

  return (
    <header
      className={`sticky top-0 z-40 backdrop-blur-xl border-b transition-all duration-200 ${
        isLight
          ? 'bg-white/95 border-red-100 shadow-sm'
          : 'bg-slate-950/85 border-slate-800/80 shadow-2xl'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Platform Vision */}
          <div
            className="flex items-center gap-3 cursor-pointer group"
            onClick={() => {
              onNavigate('dashboard');
              playClick();
            }}
          >
            <div
              className={`p-2 rounded-xl text-white shadow-md transition-transform group-hover:scale-105 ${
                theme === 'crimson-flow'
                  ? 'bg-gradient-to-br from-red-600 to-rose-600 shadow-red-600/30'
                  : 'bg-gradient-to-br from-cyan-500 to-blue-600 shadow-cyan-500/20'
              }`}
            >
              <Activity className="w-5 h-5 animate-pulse" />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`font-black text-base tracking-tight transition-colors ${
                    isLight
                      ? 'text-slate-900 group-hover:text-red-600'
                      : 'text-white group-hover:text-cyan-300'
                  }`}
                >
                  Emergency Healthcare Intelligence
                </span>
                <span
                  className={`text-[10px] font-mono font-black px-2 py-0.5 rounded-full border ${
                    theme === 'crimson-flow'
                      ? 'bg-red-50 text-red-600 border-red-200'
                      : 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30'
                  }`}
                >
                  v2.5 CORRIDOR SOTA
                </span>
              </div>
              <p className={`text-[11px] hidden sm:block ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                Real-World GIS Routing & Automated Official Alerts Command
              </p>
            </div>
          </div>

          {/* Center Telemetry & Clock */}
          <div className="hidden lg:flex items-center gap-5 text-xs font-mono">
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border ${
                isLight
                  ? 'bg-red-50/60 border-red-100 text-slate-600'
                  : 'bg-slate-900/90 border-slate-800 text-slate-400'
              }`}
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="font-semibold text-slate-500">CORRIDOR SYNC:</span>
              <span className="font-bold text-emerald-600">ACTIVE &bull; 60 FPS</span>
            </div>

            <div className={`flex items-center gap-1.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              <Clock className="w-3.5 h-3.5 text-red-500" />
              <span>{timeStr}</span>
            </div>

            <div className={`flex items-center gap-1.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              <MapPin className="w-3.5 h-3.5 text-red-600" />
              <span className={`font-sans font-semibold ${isLight ? 'text-slate-800' : 'text-slate-200'}`}>
                Tamil Nadu & India Grid
              </span>
            </div>
          </div>

          {/* Right Action Controls: Themes, Sound, Emergency Dispatch */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Theme Selector Dropdown */}
            <div
              className={`flex items-center p-1 rounded-xl border text-[11px] ${
                isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'
              }`}
            >
              <button
                onClick={() => setTheme('crimson-flow')}
                title="White & Red Emergency Medical Flow"
                className={`px-2.5 py-1 rounded-lg font-black transition-all ${
                  theme === 'crimson-flow'
                    ? 'bg-red-600 text-white shadow-md shadow-red-600/30'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                WHITE & RED
              </button>

              <button
                onClick={() => setTheme('cinematic')}
                title="Cinematic Obsidian Digital Twin Mode"
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  theme === 'cinematic'
                    ? 'bg-cyan-500 text-white shadow-md shadow-cyan-500/30'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                CINEMATIC
              </button>

              <button
                onClick={() => setTheme('tactical')}
                title="Tactical EOC Ops Mode"
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  theme === 'tactical'
                    ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/30'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                TACTICAL
              </button>
            </div>

            {/* Sound FX Toggle Button */}
            <button
              onClick={toggleSound}
              className={`p-2 rounded-xl border transition-all ${
                isLight
                  ? soundEnabled
                    ? 'bg-red-50 border-red-200 text-red-600 hover:bg-red-100'
                    : 'bg-white border-slate-200 text-slate-400 hover:text-slate-600'
                  : soundEnabled
                  ? 'bg-slate-900 border-cyan-500/40 text-cyan-400 hover:bg-slate-800'
                  : 'bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-400'
              }`}
              title={soundEnabled ? 'Mute HUD Sound Effects' : 'Enable Audio Telemetry'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {/* Emergency Mode Trigger Button */}
            <button
              onClick={handleEmergencyClick}
              className={`px-3.5 py-2 rounded-xl text-xs font-black tracking-wide transition-all shadow-md flex items-center gap-2 ${
                isEmergencyModeActive
                  ? 'bg-red-600 text-white animate-pulse shadow-red-600/40 ring-2 ring-red-400'
                  : isLight
                  ? 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                  : 'bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30'
              }`}
            >
              <AlertTriangle className="w-4 h-4 text-red-600 animate-bounce" />
              <span className="hidden sm:inline">
                {isEmergencyModeActive ? 'DISPATCH SOS ACTIVE' : 'DISPATCH SOS'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
