import React, { useState, useEffect } from 'react';
import {
  BellRing,
  Send,
  Users,
  Radio,
  CheckCircle2,
  Clock,
  FileText
} from 'lucide-react';
import { fetchAlerts, simulateAlert, updateAlertTicketStatus } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import type { Alert, AlertStatus } from '../types';

interface AlertsPageProps {
  onNavigate?: (tab: string) => void;
}

export const AlertsPage: React.FC<AlertsPageProps> = () => {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [isSimulating, setIsSimulating] = useState(false);
  const [selectedAlert, setSelectedAlert] = useState<Alert | null>(null);
  const [updatingAlertId, setUpdatingAlertId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'>('ALL');

  const { theme, playAlarm, playClick } = useTheme();
  const isLight = theme === 'crimson-flow' || theme === 'executive';

  useEffect(() => {
    async function loadData() {
      const data = await fetchAlerts();
      setAlerts(data.alerts || []);
      if (data.alerts && data.alerts.length > 0) {
        setSelectedAlert(data.alerts[0]);
      }
    }
    loadData();
  }, []);

  const handleTriggerSimulation = async () => {
    setIsSimulating(true);
    playAlarm();

    const newAlert = await simulateAlert({
      region_id: 'REG_00412',
      district_name: 'Thiruvallur Rural West',
      risk_score: 89.4,
      risk_category: 'CRITICAL',
      primary_causes: [
        'Excessive emergency travel delay (68 min)',
        'Unpaved road connectivity deficit (quality 0.35)',
        'Hospital ICU capacity at 88%'
      ],
      recommended_actions: [
        'Deploy 3 additional ambulances to West Substation',
        'Alert tertiary trauma care beds at SRMC Hospital',
        'Inspect road segments and prioritize paving'
      ],
      stakeholders: ['District Administration', 'Emergency Healthcare Ops', 'Hospital Network', 'Ambulance Command']
    });

    setAlerts((prev) => [newAlert, ...prev]);
    setSelectedAlert(newAlert);
    setIsSimulating(false);
  };

  const handleUpdateStatus = async (alertId: string, newStatus: AlertStatus) => {
    setUpdatingAlertId(alertId);
    playClick();
    try {
      await updateAlertTicketStatus(alertId, newStatus, `Status updated to ${newStatus} by command operator`);
      setAlerts(prev => prev.map(a => {
        if (a.alert_id === alertId) {
          const updatedHistory = [
            ...(a.history || []),
            { timestamp: new Date().toISOString().substring(11, 19), action: `STATUS_${newStatus}`, actor: 'Command Center Officer' }
          ];
          return { ...a, status: newStatus, history: updatedHistory };
        }
        return a;
      }));
      if (selectedAlert?.alert_id === alertId) {
        setSelectedAlert(prev => prev ? { ...prev, status: newStatus } : null);
      }
    } catch (err) {
      console.error('Failed to update status:', err);
    } finally {
      setUpdatingAlertId(null);
    }
  };

  const filteredAlerts = alerts.filter(a => {
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'OPEN') return a.status === 'OPEN' || a.status === 'ACTIVE';
    if (statusFilter === 'IN_PROGRESS') return a.status === 'IN_PROGRESS' || a.status === 'ACKNOWLEDGED' || a.status === 'DISPATCHED';
    if (statusFilter === 'RESOLVED') return a.status === 'RESOLVED';
    return true;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-in fade-in duration-200">
      
      {/* 1. Header Banner */}
      <div className={`p-6 rounded-2xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
        isLight ? 'bg-white border-red-200 shadow-md' : 'bg-slate-900/80 border-slate-800'
      }`}>
        <div>
          <div className="flex items-center gap-2">
            <span className={`p-2 rounded-xl text-white ${isLight ? 'bg-red-600' : 'bg-rose-600'}`}>
              <BellRing className="w-5 h-5 animate-pulse" />
            </span>
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                Government Healthcare Alerts & Intervention Tickets
              </h1>
              <p className={`text-xs mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                Automated ML risk trigger notifications, official inter-agency ticket lifecycle, and SLA tracking.
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={handleTriggerSimulation}
          disabled={isSimulating}
          className="bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold px-5 py-3 rounded-xl text-xs shadow-lg shadow-red-600/30 transition-all flex items-center gap-2 shrink-0 border border-red-400/30"
        >
          {isSimulating ? (
            <span className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
              Dispatching Notifications...
            </span>
          ) : (
            <>
              <Send className="w-4 h-4" />
              RUN SIMULATED GOVERNMENT ALERT DISPATCH
            </>
          )}
        </button>
      </div>

      {/* 2. Filter Pills Bar */}
      <div className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
        isLight ? 'bg-white border-red-100 shadow-sm' : 'bg-slate-900/60 border-slate-800'
      }`}>
        <div className="flex items-center gap-2 text-xs font-bold">
          <span className="text-slate-400 uppercase text-[10px] tracking-wider">Ticket Lifecycle:</span>
          {(['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED'] as const).map(st => (
            <button
              key={st}
              onClick={() => { setStatusFilter(st); playClick(); }}
              className={`px-3 py-1 rounded-xl transition-all ${
                statusFilter === st
                  ? 'bg-red-600 text-white shadow-sm'
                  : isLight ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <div className="text-[11px] font-mono text-slate-400">
          {filteredAlerts.length} tickets matching
        </div>
      </div>

      {/* 3. Grid: Alerts Stream (7 cols) + Ticket Inspector & Stakeholders (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Left Column: Alerts List (7 cols) */}
        <div className="lg:col-span-7 space-y-3">
          {filteredAlerts.map((alt) => {
            const isSelected = selectedAlert?.alert_id === alt.alert_id;
            const isCritical = alt.risk_category === 'CRITICAL';
            
            return (
              <div
                key={alt.alert_id}
                onClick={() => {
                  setSelectedAlert(alt);
                  playClick();
                }}
                className={`p-5 rounded-2xl border transition-all cursor-pointer relative ${
                  isSelected
                    ? isLight
                      ? 'bg-red-50/70 border-red-500 shadow-md ring-2 ring-red-400'
                      : 'bg-red-950/20 border-red-500 shadow-lg shadow-red-500/10 ring-1 ring-red-400'
                    : isLight
                    ? 'bg-white border-slate-200 hover:border-red-200 hover:shadow-sm'
                    : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                }`}
              >
                {/* Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-black text-red-600">
                        {alt.alert_id}
                      </span>
                      <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white">
                        {alt.district_name}
                      </h3>
                      <span className="text-[10px] font-mono text-slate-400">({alt.region_id})</span>
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono mt-0.5 flex items-center gap-2">
                      <Clock className="w-3 h-3" />
                      <span>{alt.timestamp}</span>
                      <span>&bull;</span>
                      <span className="text-amber-600 font-bold">SLA: ~45m target</span>
                    </div>
                  </div>

                  {/* Status Badge */}
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                      alt.status === 'RESOLVED'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : alt.status === 'IN_PROGRESS' || alt.status === 'DISPATCHED'
                        ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                        : alt.status === 'ACKNOWLEDGED'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 animate-pulse'
                    }`}>
                      {alt.status}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                      isCritical ? 'bg-red-600 text-white' : 'bg-amber-500 text-white'
                    }`}>
                      RISK {alt.risk_score}
                    </span>
                  </div>
                </div>

                {/* Primary Causes */}
                <div className="text-xs space-y-1 my-3 bg-slate-50 dark:bg-slate-950/40 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                  <div className="font-bold text-slate-700 dark:text-slate-300 text-[11px]">Primary Deficit Triggers:</div>
                  <ul className="list-disc list-inside space-y-0.5 text-slate-500 dark:text-slate-400 text-[11px]">
                    {alt.primary_causes.map((cause, i) => (
                      <li key={i}>{cause}</li>
                    ))}
                  </ul>
                </div>

                {/* Status Transition Control Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800" onClick={(e) => e.stopPropagation()}>
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Change Status:</div>
                  <div className="flex items-center gap-1.5 text-[10px] font-bold">
                    {(['OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED'] as AlertStatus[]).map(st => (
                      <button
                        key={st}
                        disabled={alt.status === st || updatingAlertId === alt.alert_id}
                        onClick={() => handleUpdateStatus(alt.alert_id, st)}
                        className={`px-2 py-0.5 rounded-lg border transition-all ${
                          alt.status === st
                            ? 'bg-slate-800 text-white border-slate-700 opacity-60 cursor-default'
                            : isLight
                            ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700'
                            : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

              </div>
            );
          })}
        </div>

        {/* Right Column: Ticket Inspector & Stakeholders (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          
          {/* Active Ticket Details Card */}
          {selectedAlert ? (
            <div className={`p-5 rounded-2xl border space-y-4 ${
              isLight ? 'bg-white border-red-100 shadow-md' : 'bg-slate-900/80 border-slate-800'
            }`}>
              <div className="flex items-center justify-between border-b pb-3 border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-red-600" />
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    Intervention Ticket Detail
                  </h3>
                </div>
                <span className="font-mono text-xs font-bold text-slate-500">{selectedAlert.alert_id}</span>
              </div>

              {/* Recommended Actions */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Mandated Government Actions:
                </div>
                <div className="space-y-1.5">
                  {selectedAlert.recommended_actions.map((act, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs p-2.5 rounded-xl bg-red-50/60 dark:bg-red-950/20 border border-red-100 dark:border-red-900/30 text-red-900 dark:text-red-200">
                      <CheckCircle2 className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                      <span>{act}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Notified Stakeholders */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Dispatched Multi-Agency Feeds:
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {selectedAlert.notified_stakeholders.map((stk, i) => (
                    <div key={i} className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-[10px] font-bold flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                      <Radio className="w-3 h-3 text-emerald-500 shrink-0 animate-pulse" />
                      <span className="truncate">{stk}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Ticket Audit Log History */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Lifecycle Audit Trail:
                </div>
                <div className="space-y-1 text-[10px] font-mono text-slate-500">
                  <div className="flex justify-between">
                    <span>CREATED (ML Inference):</span>
                    <span>{selectedAlert.timestamp}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>CURRENT STATE:</span>
                    <span className="font-bold text-emerald-600">{selectedAlert.status}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {/* Connected Stakeholders Directory */}
          <div className={`p-5 rounded-2xl border space-y-3 ${
            isLight ? 'bg-white border-red-100 shadow-md' : 'bg-slate-900/80 border-slate-800'
          }`}>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-cyan-500" />
              Connected Stakeholder Agency Nodes
            </h2>

            <div className="space-y-2">
              {[
                { agency: 'State Disaster Management Authority (TNSDMA)', role: 'Command & Resource Allocation', channel: 'Direct Push / SMS Gateway' },
                { agency: '108 Ambulance Dispatch Command', role: 'Fleet Re-positioning & CAD Sync', channel: 'Computer Aided Dispatch' },
                { agency: 'Dept of Public Health & Family Welfare', role: 'ICU Capacity & Bed Availability', channel: 'State Health Dashboard' },
                { agency: 'Highways & Rural Road Development Board', role: 'Road Segment Repair & Signal Priority', channel: 'Infrastructure Alert Feed' }
              ].map((sh, idx) => (
                <div key={idx} className="p-3 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1 text-xs">
                  <div className="flex justify-between items-start">
                    <h4 className="font-bold text-slate-900 dark:text-white text-xs">{sh.agency}</h4>
                    <span className="text-[9px] font-mono font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                      CONNECTED
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">{sh.role}</div>
                  <div className="text-[10px] text-cyan-600 dark:text-cyan-400 font-mono pt-1 flex items-center gap-1">
                    <Radio className="w-3 h-3" /> {sh.channel}
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
