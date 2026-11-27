import React, { useState, useMemo } from 'react';
import {
  Hospital as HospIcon,
  Building2,
  Activity,
  Ambulance,
  AlertTriangle,
  Pause,
  Play,
  RotateCcw,
  Search,
  Table,
  LayoutGrid,
  Info
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useHospitalTelemetry } from '../hooks/useHospitalTelemetry';
import { NATIONWIDE_HOSPITALS, HOSPITAL_ZONES } from '../services/api';
import { HospitalCapacityGauge } from '../components/pictorial/HospitalCapacityGauge';
import type { Hospital, HospitalEmergencyStatus, HospitalOperationalStatus } from '../types';

export const HospitalsPage: React.FC = () => {
  const { theme, playClick } = useTheme();
  const isLight = theme === 'crimson-flow' || theme === 'executive';

  // Live WebSocket Telemetry Hook
  const {
    telemetry,
    isConnected,
    isSimulating,
    toggleSimulation,
    refreshTelemetry
  } = useHospitalTelemetry();

  const [selectedZone, setSelectedZone] = useState<string>('All Spaces');
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('table');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'CRITICAL' | 'NORMAL'>('ALL');
  const [isTogglingSim, setIsTogglingSim] = useState<boolean>(false);

  // Merge NATIONWIDE_HOSPITALS with live WebSocket telemetry
  const enrichedHospitals: Hospital[] = useMemo(() => {
    return NATIONWIDE_HOSPITALS.map(h => {
      const live = telemetry[h.id];
      if (!live) return h;
      return {
        ...h,
        total_beds: h.total_beds,
        occupied_beds: live.occupied_general_beds,
        available_general_beds: live.available_general_beds,
        total_icu_beds: 35,
        icu_beds_free: live.available_icu_beds,
        available_icu_beds: live.available_icu_beds,
        ambulances_ready: live.available_ambulances,
        available_ambulances: live.available_ambulances,
        capacity_percentage: live.capacity_percentage,
        emergency_department_status: live.emergency_department_status as HospitalEmergencyStatus,
        operational_status: live.operational_status as HospitalOperationalStatus,
        data_source: live.data_source,
        last_updated: live.last_updated
      };
    });
  }, [telemetry]);

  // Filtered List
  const filteredHospitals = useMemo(() => {
    return enrichedHospitals.filter(h => {
      const matchesZone = selectedZone === 'All Spaces' || selectedZone === 'All Zones'
        || h.zone === selectedZone || h.district === selectedZone;
      const matchesSearch = !searchFilter || h.name.toLowerCase().includes(searchFilter.toLowerCase())
        || (h.district && h.district.toLowerCase().includes(searchFilter.toLowerCase()));
      const matchesStatus = statusFilter === 'ALL'
        || (statusFilter === 'CRITICAL' && (h.emergency_department_status === 'CRITICAL' || h.emergency_department_status === 'OVERLOADED' || h.icu_beds_free <= 2))
        || (statusFilter === 'NORMAL' && h.emergency_department_status === 'NORMAL');
      return matchesZone && matchesSearch && matchesStatus;
    });
  }, [enrichedHospitals, selectedZone, searchFilter, statusFilter]);

  // Aggregate Metrics
  const metrics = useMemo(() => {
    const total = enrichedHospitals.length;
    const totalIcuFree = enrichedHospitals.reduce((sum, h) => sum + (h.icu_beds_free || 0), 0);
    const totalAmbulancesReady = enrichedHospitals.reduce((sum, h) => sum + (h.ambulances_ready || 0), 0);
    const totalCriticalED = enrichedHospitals.filter(h => h.emergency_department_status === 'CRITICAL' || h.emergency_department_status === 'OVERLOADED').length;
    return { total, totalIcuFree, totalAmbulancesReady, totalCriticalED };
  }, [enrichedHospitals]);

  const handleToggleSimulation = async () => {
    setIsTogglingSim(true);
    playClick();
    try {
      await toggleSimulation(!isSimulating);
    } finally {
      setIsTogglingSim(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-in fade-in duration-200">
      
      {/* 1. Page Header & Live Telemetry Controls */}
      <div className={`p-6 rounded-2xl border transition-all ${
        isLight ? 'bg-white border-red-200 shadow-md' : 'bg-slate-900/80 border-slate-800'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className={`p-2 rounded-xl text-white ${isLight ? 'bg-red-600' : 'bg-red-500'}`}>
                <HospIcon className="w-5 h-5" />
              </span>
              <div>
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                  Hospital Operational Capacity & Telemetry Engine
                </h1>
                <p className={`text-xs mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  Real-time hospital bed availability, ICU readiness, ambulance status, and emergency diversion tracking.
                </p>
              </div>
            </div>
          </div>

          {/* Live Engine Controls & Connection Status */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* WebSocket Status Pill */}
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-mono ${
              isConnected
                ? isLight ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-emerald-950/40 border-emerald-500/30 text-emerald-400'
                : isLight ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-amber-950/40 border-amber-500/30 text-amber-400'
            }`}>
              <span className="relative flex h-2 w-2">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isConnected ? 'bg-emerald-400' : 'bg-amber-400'}`}></span>
                <span className={`relative inline-flex rounded-full h-2 w-2 ${isConnected ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
              </span>
              <span>{isConnected ? 'LIVE WEBSOCKET' : 'FALLBACK POLLING'}</span>
            </div>

            {/* Simulation Play / Pause Button */}
            <button
              onClick={handleToggleSimulation}
              disabled={isTogglingSim}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border shadow-sm ${
                isSimulating
                  ? isLight ? 'bg-red-50 hover:bg-red-100 text-red-700 border-red-200' : 'bg-red-950/40 hover:bg-red-900/60 text-red-300 border-red-500/30'
                  : isLight ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200' : 'bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 border-emerald-500/30'
              }`}
            >
              {isSimulating ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isSimulating ? 'Pause Simulation' : 'Resume Simulation'}</span>
            </button>

            {/* Refresh Button */}
            <button
              onClick={() => { refreshTelemetry(); playClick(); }}
              className={`p-2 rounded-xl border transition-all ${
                isLight ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700' : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300'
              }`}
              title="Poll latest snapshot"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 2. Aggregate Telemetry KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 mt-5">
          <div className={`p-3.5 rounded-xl border ${
            isLight ? 'bg-red-50/50 border-red-100' : 'bg-slate-950/40 border-slate-800'
          }`}>
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Monitored Facilities</div>
            <div className="text-xl sm:text-2xl font-mono font-black text-slate-900 dark:text-white mt-1">
              {metrics.total}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">Across 7 Indian Health Spaces</div>
          </div>

          <div className={`p-3.5 rounded-xl border ${
            isLight ? 'bg-emerald-50/50 border-emerald-100' : 'bg-emerald-950/20 border-emerald-900/40'
          }`}>
            <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1">
              <Activity className="w-3 h-3" /> Available ICU Beds
            </div>
            <div className="text-xl sm:text-2xl font-mono font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {metrics.totalIcuFree}
            </div>
            <div className="text-[10px] text-emerald-700/80 dark:text-emerald-300/80 mt-0.5">Live stochastic stream</div>
          </div>

          <div className={`p-3.5 rounded-xl border ${
            isLight ? 'bg-blue-50/50 border-blue-100' : 'bg-blue-950/20 border-blue-900/40'
          }`}>
            <div className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider flex items-center gap-1">
              <Ambulance className="w-3 h-3" /> Ready Ambulances
            </div>
            <div className="text-xl sm:text-2xl font-mono font-black text-blue-600 dark:text-blue-400 mt-1">
              {metrics.totalAmbulancesReady}
            </div>
            <div className="text-[10px] text-blue-700/80 dark:text-blue-300/80 mt-0.5">Active station fleet</div>
          </div>

          <div className={`p-3.5 rounded-xl border ${
            metrics.totalCriticalED > 0
              ? isLight ? 'bg-rose-50/60 border-rose-200' : 'bg-rose-950/30 border-rose-900/50'
              : isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-950/40 border-slate-800'
          }`}>
            <div className="text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" /> Overloaded EDs
            </div>
            <div className="text-xl sm:text-2xl font-mono font-black text-rose-600 dark:text-rose-400 mt-1">
              {metrics.totalCriticalED}
            </div>
            <div className="text-[10px] text-rose-700/80 dark:text-rose-300/80 mt-0.5">
              {metrics.totalCriticalED > 0 ? 'Diverting emergency cases' : 'All channels normal'}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Search & View Controls Bar */}
      <div className={`p-4 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-3 ${
        isLight ? 'bg-white border-red-100 shadow-sm' : 'bg-slate-900/80 border-slate-800'
      }`}>
        <div className="flex flex-wrap items-center gap-3 flex-1">
          {/* Search Box */}
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Filter by hospital or district..."
              className={`w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border outline-none font-medium transition-all ${
                isLight ? 'bg-slate-50 border-slate-200 focus:bg-white text-slate-900' : 'bg-slate-950 border-slate-800 text-slate-100'
              }`}
            />
          </div>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className={`py-1.5 px-3 text-xs rounded-xl border outline-none font-bold cursor-pointer ${
              isLight ? 'bg-slate-50 border-slate-200 text-slate-700' : 'bg-slate-950 border-slate-800 text-slate-300'
            }`}
          >
            <option value="ALL">All ED Statuses</option>
            <option value="CRITICAL">High Alert & Critical</option>
            <option value="NORMAL">Normal Flow</option>
          </select>
        </div>

        {/* View Switcher: Table vs Grid */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono text-slate-400 mr-1">
            {filteredHospitals.length} showing
          </span>
          <div className={`flex items-center p-1 rounded-xl border text-xs ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-950 border-slate-800'
          }`}>
            <button
              onClick={() => { setViewMode('table'); playClick(); }}
              className={`p-1.5 rounded-lg transition-all ${
                viewMode === 'table'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
              title="Table View"
            >
              <Table className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => { setViewMode('grid'); playClick(); }}
              className={`p-1.5 rounded-lg transition-all ${
                viewMode === 'grid'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
              title="Card Grid View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Zone Filter Bar */}
      <div className={`p-3 rounded-2xl border flex items-center gap-1.5 overflow-x-auto no-scrollbar ${
        isLight ? 'bg-white border-red-100 shadow-sm' : 'bg-slate-900/60 border-slate-800'
      }`}>
        <div className="flex items-center gap-1 text-xs font-bold text-red-600 shrink-0 pr-2 border-r border-slate-200 dark:border-slate-800">
          <Building2 className="w-3.5 h-3.5" />
          <span>Zones:</span>
        </div>
        {HOSPITAL_ZONES.map((zone) => {
          const isSelected = selectedZone === zone;
          const count = zone === 'All Spaces'
            ? enrichedHospitals.length
            : enrichedHospitals.filter(h => h.zone === zone || h.district === zone).length;
          return (
            <button
              key={zone}
              onClick={() => { setSelectedZone(zone); playClick(); }}
              className={`shrink-0 px-3 py-1 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                isSelected
                  ? 'bg-red-600 text-white shadow-sm'
                  : isLight ? 'bg-slate-100 hover:bg-red-50 text-slate-700' : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300'
              }`}
            >
              <span>{zone}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                isSelected ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
              }`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 4. Main Telemetry Presentation: Table View or Grid View */}
      {viewMode === 'table' ? (
        <div className={`rounded-2xl border overflow-hidden shadow-md ${
          isLight ? 'bg-white border-red-100' : 'bg-slate-900/80 border-slate-800'
        }`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className={`border-b text-[10px] uppercase font-bold tracking-wider ${
                isLight ? 'bg-slate-50 text-slate-500 border-slate-200' : 'bg-slate-950/60 text-slate-400 border-slate-800'
              }`}>
                <tr>
                  <th className="py-3 px-4">Hospital & Location</th>
                  <th className="py-3 px-4">General Beds</th>
                  <th className="py-3 px-4">ICU Capacity</th>
                  <th className="py-3 px-4">Ambulances</th>
                  <th className="py-3 px-4">ED Acuity</th>
                  <th className="py-3 px-4">Operational Status</th>
                  <th className="py-3 px-4 text-right">Data Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-medium">
                {filteredHospitals.map((hosp) => {
                  const icuFree = hosp.icu_beds_free ?? 0;
                  const genFree = hosp.available_general_beds ?? Math.max(0, hosp.total_beds - hosp.occupied_beds);
                  const edStatus = hosp.emergency_department_status || 'NORMAL';
                  const opStatus = hosp.operational_status || 'OPERATIONAL';

                  return (
                    <tr
                      key={hosp.id}
                      className={`transition-colors ${
                        isLight ? 'hover:bg-red-50/40' : 'hover:bg-slate-800/50'
                      }`}
                    >
                      {/* Name & Region */}
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-white">{hosp.name}</div>
                        <div className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                          <span>{hosp.district || hosp.address}</span>
                          <span>&bull;</span>
                          <span className="font-mono text-red-600">{hosp.trauma_level || 'General ER'}</span>
                        </div>
                      </td>

                      {/* General Beds */}
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-slate-800 dark:text-slate-200">
                          {genFree} / {hosp.total_beds}
                        </div>
                        <div className="w-20 bg-slate-200 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden mt-1">
                          <div
                            className="bg-blue-600 h-full rounded-full"
                            style={{ width: `${Math.min(100, (hosp.occupied_beds / hosp.total_beds) * 100)}%` }}
                          />
                        </div>
                      </td>

                      {/* ICU Beds */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded font-mono font-bold text-xs ${
                            icuFree >= 10
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                              : icuFree > 0
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                              : 'bg-red-100 text-red-800 dark:bg-red-950/80 dark:text-red-300'
                          }`}>
                            {icuFree} FREE
                          </span>
                        </div>
                      </td>

                      {/* Ambulances */}
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                          <Ambulance className="w-3.5 h-3.5 text-red-500" />
                          <span>{hosp.ambulances_ready ?? 4} Ready</span>
                        </div>
                      </td>

                      {/* ED Status */}
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          edStatus === 'CRITICAL' || edStatus === 'OVERLOADED'
                            ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 animate-pulse'
                            : edStatus === 'BUSY'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        }`}>
                          {edStatus}
                        </span>
                      </td>

                      {/* Operational Status */}
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          opStatus === 'AT_CAPACITY'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                            : opStatus === 'DIVERTING'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}>
                          {opStatus}
                        </span>
                      </td>

                      {/* Data Source Badge */}
                      <td className="py-3 px-4 text-right">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700">
                          🗺️ OSM + ⚡ Live
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredHospitals.map((hosp) => (
            <div key={hosp.id} className="relative">
              <div className="absolute top-3 right-3 z-10">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/90 text-red-700 border border-red-200 shadow-sm">
                  {hosp.zone || hosp.district}
                </span>
              </div>
              <HospitalCapacityGauge hospital={hosp} />
            </div>
          ))}
        </div>
      )}

      {/* Data Source Integrity Note */}
      <div className={`p-4 rounded-2xl border flex items-start gap-3 text-xs leading-relaxed ${
        isLight ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-slate-900/60 border-slate-800 text-slate-400'
      }`}>
        <Info className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
        <div>
          <strong className="text-slate-900 dark:text-slate-200">Simulation Engine Architecture:</strong> Telemetry updates arrive every 10–15s via FastAPI WebSocket broadcasting to React clients. Simulated patient admissions, ICU transitions, and ambulance dispatches maintain absolute capacity bounds (available &ge; 0, occupied &le; total capacity).
        </div>
      </div>

    </div>
  );
};
