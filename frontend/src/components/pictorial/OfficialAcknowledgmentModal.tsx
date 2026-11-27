import React, { useState } from 'react';
import {
  ShieldAlert,
  Radio,
  Clock,
  CheckCircle2,
  FileText,
  Copy,
  Printer,
  X
} from 'lucide-react';
import type { OfficialCorridorAcknowledgment } from '../../types';

interface OfficialAcknowledgmentModalProps {
  acknowledgment: OfficialCorridorAcknowledgment;
  isOpen: boolean;
  onClose: () => void;
}

export const OfficialAcknowledgmentModal: React.FC<OfficialAcknowledgmentModalProps> = ({
  acknowledgment,
  isOpen,
  onClose
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopyToken = () => {
    navigator.clipboard.writeText(
      `[OFFICIAL DISPATCH] ${acknowledgment.acknowledgment_id} | Destination: ${acknowledgment.target_hospital.name} | Status: ${acknowledgment.status}`
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/70 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border-2 border-red-500/30 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header Bar */}
        <div className="bg-gradient-to-r from-red-600 via-rose-600 to-red-700 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/30 shadow-inner">
              <ShieldAlert className="w-5 h-5 text-white animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase tracking-widest font-black text-red-200">Official Inter-Agency Handover</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500 text-white tracking-wider animate-pulse">
                  CORRIDOR SECURED
                </span>
              </div>
              <h2 className="text-lg font-black tracking-tight text-white">
                Emergency Corridor Acknowledgment
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all hover:scale-105 active:scale-95"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Security Watermark & Meta Bar */}
        <div className="bg-red-50/80 px-6 py-2.5 border-b border-red-100 flex flex-wrap items-center justify-between text-xs text-red-900 gap-2">
          <div className="flex items-center gap-1.5 font-mono font-bold">
            <span className="text-slate-500">ACK TOKEN:</span>
            <span className="bg-red-600 text-white px-2 py-0.5 rounded-md text-[11px] font-black">
              {acknowledgment.acknowledgment_id}
            </span>
          </div>
          <div className="flex items-center gap-1 text-slate-600 text-[11px]">
            <Clock className="w-3.5 h-3.5 text-red-600" />
            <span>{acknowledgment.timestamp}</span>
          </div>
          <div className="text-[10px] text-red-700 font-semibold bg-red-100/80 px-2 py-0.5 rounded-full">
            Section 194E MVA 2026 Compliant
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-5 text-slate-800">
          {/* Target Hospital & Priority Corridor Card */}
          <div className="bg-gradient-to-br from-slate-50 to-white rounded-2xl p-4 border border-slate-200/80 shadow-sm space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-red-600">Receiving Medical Destination</span>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <span>{acknowledgment.target_hospital.name}</span>
                  <span className="text-xs px-2 py-0.5 rounded-md bg-red-100 text-red-700 font-bold">
                    {acknowledgment.target_hospital.zone}
                  </span>
                </h3>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Est. Transit</span>
                <div className="text-base font-black text-red-600">
                  {acknowledgment.estimated_arrival_min} mins
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/60 text-xs">
              <div className="bg-white p-2 rounded-xl border border-slate-100 shadow-2xs">
                <span className="text-[10px] text-slate-500 block">Verified Trauma Level</span>
                <span className="font-bold text-slate-800">{acknowledgment.target_hospital.trauma_level}</span>
              </div>
              <div className="bg-white p-2 rounded-xl border border-slate-100 shadow-2xs">
                <span className="text-[10px] text-slate-500 block">Allocated ICU Free</span>
                <span className="font-bold text-emerald-600">{acknowledgment.target_hospital.icu_free} Beds Ready</span>
              </div>
              <div className="bg-white p-2 rounded-xl border border-slate-100 shadow-2xs">
                <span className="text-[10px] text-slate-500 block">ER Direct Line</span>
                <span className="font-bold text-red-600 truncate block">{acknowledgment.target_hospital.contact}</span>
              </div>
            </div>
          </div>

          {/* Inter-Agency Acknowledgment Grid */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs uppercase tracking-wider font-bold text-slate-700 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-red-600" />
                <span>Four-Pillar Inter-Agency Acknowledgment Grid</span>
              </h4>
              <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                4/4 Agencies Confirmed
              </span>
            </div>

            <div className="space-y-2.5">
              {acknowledgment.inter_agency_acknowledgments.map((item, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-xl p-3.5 border border-slate-200/80 shadow-xs hover:border-red-300 transition-all space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="font-bold text-xs text-slate-900">{item.agency}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-100 text-emerald-800 tracking-wide border border-emerald-300">
                      {item.status}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 pl-6 leading-relaxed">
                    {item.action}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pl-6 text-[10px] text-slate-500 font-mono pt-1">
                    <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                      TOKEN: {item.token}
                    </span>
                    <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                      DESK: {item.officer_desk}
                    </span>
                    <span className="bg-red-50 text-red-700 px-1.5 py-0.5 rounded font-bold">
                      {item.radio_channel}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Legal Mandate & Seal */}
          <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 text-slate-600 text-[11px] space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-slate-800">
              <FileText className="w-3.5 h-3.5 text-red-600" />
              <span>Statutory Emergency Medical Transit Certificate</span>
            </div>
            <p className="leading-relaxed">
              This document serves as digital evidence of priority passage under Section 194E of the Motor Vehicles Act.
              All civilian vehicles failing to yield to the active corridor vehicle are subject to automated e-challan enforcement.
            </p>
            <div className="text-[10px] font-semibold text-slate-500 pt-1">
              Authorized Authority: {acknowledgment.official_seal}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyToken}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all shadow-xs"
            >
              <Copy className="w-3.5 h-3.5 text-slate-500" />
              <span>{copied ? 'Copied Token!' : 'Copy Dispatch Token'}</span>
            </button>
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all shadow-xs"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500" />
              <span>Print Handover Slip</span>
            </button>
          </div>

          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-md shadow-red-600/30 transition-all hover:scale-105 active:scale-95"
          >
            Acknowledge & Confirm Transit
          </button>
        </div>
      </div>
    </div>
  );
};
