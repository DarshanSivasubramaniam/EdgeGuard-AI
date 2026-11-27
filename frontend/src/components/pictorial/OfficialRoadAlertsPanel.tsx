import React, { useState } from 'react';
import { 
  ShieldAlert, 
  Send, 
  CheckCircle2, 
  Radio
} from 'lucide-react';
import { 
  INITIAL_ROAD_INCIDENTS, 
  autoDispatchToOfficials, 
  type RoadHazardIncident, 
  type OfficialDispatchResponse 
} from '../../services/roadAnomalyService';

interface OfficialRoadAlertsPanelProps {
  onSelectHazardLocation?: (lat: number, lon: number) => void;
}

export const OfficialRoadAlertsPanel: React.FC<OfficialRoadAlertsPanelProps> = ({
  onSelectHazardLocation,
}) => {
  const [incidents, setIncidents] = useState<RoadHazardIncident[]>(INITIAL_ROAD_INCIDENTS);
  const [filter, setFilter] = useState<'ALL' | 'CRITICAL' | 'DISPATCHED'>('ALL');
  const [selectedIncident, setSelectedIncident] = useState<RoadHazardIncident>(INITIAL_ROAD_INCIDENTS[0]);
  const [dispatchResults, setDispatchResults] = useState<Record<string, OfficialDispatchResponse>>({});
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);

  const handleDispatch = (hazard: RoadHazardIncident) => {
    setDispatchingId(hazard.id);
    setTimeout(() => {
      const result = autoDispatchToOfficials(hazard);
      setDispatchResults((prev) => ({ ...prev, [hazard.id]: result }));
      setIncidents((prev) =>
        prev.map((h) => (h.id === hazard.id ? { ...h, status: 'DISPATCHED_TO_OFFICIALS' } : h))
      );
      setDispatchingId(null);
    }, 600);
  };

  const handleDispatchAll = () => {
    incidents.forEach((h) => {
      if (h.status !== 'DISPATCHED_TO_OFFICIALS') {
        const result = autoDispatchToOfficials(h);
        setDispatchResults((prev) => ({ ...prev, [h.id]: result }));
      }
    });
    setIncidents((prev) =>
      prev.map((h) => ({ ...h, status: 'DISPATCHED_TO_OFFICIALS' }))
    );
  };

  const filtered = incidents.filter((inc) => {
    if (filter === 'CRITICAL') return inc.severity === 'CRITICAL';
    if (filter === 'DISPATCHED') return inc.status === 'DISPATCHED_TO_OFFICIALS';
    return true;
  });

  return (
    <div className="bg-white rounded-2xl border border-red-100 shadow-md p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-red-50 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse"></span>
            <span className="text-[10px] font-mono font-bold text-red-600 uppercase tracking-wider">
              Autonomous AI Road Behavior & Hazard Radar
            </span>
          </div>
          <h2 className="text-base font-bold text-slate-900 mt-1 flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-red-600" />
            Automated Official Alerts: Traffic Police & PWD Infrastructure
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Monitors inappropriate road behavior, illegal parking obstructing emergency lanes, and road surface failures.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleDispatchAll}
            className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-md shadow-red-600/20 flex items-center gap-1.5 transition-all"
          >
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            <span>Auto-Alert All Officials</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 text-xs">
        <button
          onClick={() => setFilter('ALL')}
          className={`px-3 py-1 rounded-lg font-bold transition-all ${
            filter === 'ALL'
              ? 'bg-red-100 text-red-800'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          All Anomalies ({incidents.length})
        </button>
        <button
          onClick={() => setFilter('CRITICAL')}
          className={`px-3 py-1 rounded-lg font-bold transition-all ${
            filter === 'CRITICAL'
              ? 'bg-red-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Critical Violations
        </button>
        <button
          onClick={() => setFilter('DISPATCHED')}
          className={`px-3 py-1 rounded-lg font-bold transition-all ${
            filter === 'DISPATCHED'
              ? 'bg-emerald-100 text-emerald-800'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Dispatched to Officials ({incidents.filter((i) => i.status === 'DISPATCHED_TO_OFFICIALS').length})
        </button>
      </div>

      {/* Main Grid: Incident List & Detailed Dispatch Dossier */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Incident Cards */}
        <div className="lg:col-span-6 space-y-3">
          {filtered.map((item) => {
            const isSelected = selectedIncident.id === item.id;
            const isDispatched = item.status === 'DISPATCHED_TO_OFFICIALS';
            const isCritical = item.severity === 'CRITICAL';

            return (
              <div
                key={item.id}
                onClick={() => setSelectedIncident(item)}
                className={`p-4 rounded-xl border text-left cursor-pointer transition-all ${
                  isSelected
                    ? 'border-red-500 bg-red-50/40 shadow-md ring-1 ring-red-400'
                    : 'border-slate-200 bg-white hover:border-red-200 hover:bg-slate-50/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[9px] font-mono font-black px-2 py-0.5 rounded ${
                        isCritical
                          ? 'bg-red-100 text-red-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {item.severity}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {item.ticketId} &bull; {item.detectedAt}
                    </span>
                  </div>

                  {isDispatched ? (
                    <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> OFFICIALS EN ROUTE
                    </span>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDispatch(item);
                      }}
                      disabled={dispatchingId === item.id}
                      className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold flex items-center gap-1 shadow-sm"
                    >
                      <Send className="w-2.5 h-2.5" />
                      {dispatchingId === item.id ? 'Alerting...' : 'Alert Officials'}
                    </button>
                  )}
                </div>

                <div className="font-bold text-slate-900 text-sm mt-1.5">{item.title}</div>
                <div className="text-xs text-slate-500 mt-0.5">{item.locationName}</div>

                <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                  {item.description}
                </p>

                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 truncate max-w-[220px]">
                    Gov: <strong className="text-slate-700">{item.responsibleAgency}</strong>
                  </span>
                  {onSelectHazardLocation && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectHazardLocation(item.latitude, item.longitude);
                      }}
                      className="text-red-600 font-bold hover:underline flex items-center gap-0.5"
                    >
                      View on Real Map &rarr;
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Right: Detailed Dossier & Official Communications Log */}
        <div className="lg:col-span-6 bg-slate-50/80 rounded-xl p-4 border border-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider">
                Official Incident Dossier
              </span>
              <h3 className="text-sm font-bold text-slate-900">{selectedIncident.title}</h3>
            </div>
            <span className="font-mono text-xs font-bold text-red-600 bg-white px-2.5 py-1 rounded-lg border border-red-100 shadow-sm">
              {selectedIncident.ticketId}
            </span>
          </div>

          <div className="p-3 bg-white rounded-xl border border-slate-200 text-xs space-y-2">
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase">CORRIDOR COORDINATES</div>
              <div className="font-mono text-slate-800 font-bold">
                {selectedIncident.latitude.toFixed(4)}° N, {selectedIncident.longitude.toFixed(4)}° E &bull; {selectedIncident.locationName}
              </div>
            </div>

            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase">LEGAL ENFORCEMENT & PUBLIC SAFETY CODE</div>
              <div className="text-red-700 font-medium">
                {selectedIncident.legalSection || 'Emergency Transport Obstruction Act'}
              </div>
            </div>

            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase">PRIMARY RESPONSIBLE AUTHORITY</div>
              <div className="font-bold text-slate-800">{selectedIncident.responsibleAgency}</div>
            </div>
          </div>

          {/* Automated Dispatch Actions */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-800 flex items-center justify-between">
              <span>Official Notification Channels:</span>
              <span className="text-[10px] text-emerald-600 font-mono font-bold">AUTO-SYNC ACTIVE</span>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="p-2.5 bg-white rounded-lg border border-slate-200 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800">Traffic Police Control Room (VHF + CAD)</div>
                  <div className="text-[10px] text-slate-500">Signal Priority Override & Motorcycle Interceptor</div>
                </div>
                <span className="text-[10px] bg-red-100 text-red-800 px-2 py-0.5 rounded font-bold">
                  HIGHWAY PATROL
                </span>
              </div>

              <div className="p-2.5 bg-white rounded-lg border border-slate-200 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800">State Highways PWD Incident Response</div>
                  <div className="text-[10px] text-slate-500">Emergency Obstacle Removal & Rapid Road Patching</div>
                </div>
                <span className="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-bold">
                  SLA &lt; 30 MIN
                </span>
              </div>

              <div className="p-2.5 bg-white rounded-lg border border-slate-200 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800">EMRI 108 Emergency Medical Command</div>
                  <div className="text-[10px] text-slate-500">Ambulance Pilot Dynamic Rerouting Alert</div>
                </div>
                <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">
                  CORRIDOR CLEARANCE
                </span>
              </div>
            </div>
          </div>

          {/* Trigger Dispatch Button */}
          <div className="pt-2">
            {selectedIncident.status === 'DISPATCHED_TO_OFFICIALS' ? (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-center text-xs text-emerald-800 font-bold space-y-1">
                <div className="flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Alert Successfully Broadcasted to Official Command Centers
                </div>
                {dispatchResults[selectedIncident.id] && (
                  <div className="text-[10px] font-mono text-emerald-700">
                    Cad Ticket ID: {dispatchResults[selectedIncident.id].dispatchId} &bull; Window ETA: {dispatchResults[selectedIncident.id].clearanceWindowEta}
                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={() => handleDispatch(selectedIncident)}
                disabled={dispatchingId === selectedIncident.id}
                className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-md shadow-red-600/30 flex items-center justify-center gap-2 transition-all"
              >
                <Send className="w-4 h-4" />
                <span>
                  {dispatchingId === selectedIncident.id
                    ? 'Broadcasting to Authorities...'
                    : 'Dispatch Priority Emergency Alert to Officials'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
