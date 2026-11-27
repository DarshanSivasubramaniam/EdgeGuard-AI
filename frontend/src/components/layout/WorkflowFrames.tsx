import React from 'react';
import { MapPin, Hospital as HospIcon, Navigation, ShieldAlert, Radio, CheckCircle2 } from 'lucide-react';

export type WorkflowStepId = 'location' | 'hospitals' | 'routing' | 'hazards' | 'dispatch';

interface WorkflowFramesProps {
  currentStep: WorkflowStepId;
  onStepChange: (step: WorkflowStepId) => void;
  completedSteps?: WorkflowStepId[];
}

export const WorkflowFrames: React.FC<WorkflowFramesProps> = ({
  currentStep,
  onStepChange,
  completedSteps = ['location'],
}) => {
  const steps: { id: WorkflowStepId; number: number; label: string; sublabel: string; icon: any }[] = [
    {
      id: 'location',
      number: 1,
      label: 'Predict Location',
      sublabel: 'GPS & Incident Point',
      icon: MapPin,
    },
    {
      id: 'hospitals',
      number: 2,
      label: 'Hospital Triage',
      sublabel: 'ICU & Bed Capacity',
      icon: HospIcon,
    },
    {
      id: 'routing',
      number: 3,
      label: 'Real Map Routing',
      sublabel: 'Corridor Navigation',
      icon: Navigation,
    },
    {
      id: 'hazards',
      number: 4,
      label: 'Road Behavior Alerts',
      sublabel: 'Obstruction & Hazards',
      icon: ShieldAlert,
    },
    {
      id: 'dispatch',
      number: 5,
      label: 'Official Dispatch',
      sublabel: 'Police & PWD Action',
      icon: Radio,
    },
  ];

  return (
    <div className="bg-white rounded-2xl p-4 border border-red-100 shadow-md">
      <div className="flex items-center justify-between mb-3">
        <div>
          <span className="text-[10px] font-mono font-bold text-red-600 uppercase tracking-wider">
            Standard World-Class Emergency Operations Flow
          </span>
          <h2 className="text-sm font-bold text-slate-900">
            End-to-End Emergency Corridor & Incident Management Pipeline
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-red-600"></span>
          </span>
          <span className="text-[11px] font-mono font-bold text-red-700">LIVE CORRIDOR SYNC</span>
        </div>
      </div>

      {/* Steps Track */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
        {steps.map((s) => {
          const Icon = s.icon;
          const isActive = currentStep === s.id;
          const isDone = completedSteps.includes(s.id) && !isActive;

          return (
            <button
              key={s.id}
              onClick={() => onStepChange(s.id)}
              className={`p-3 rounded-xl border text-left transition-all relative overflow-hidden flex flex-col justify-between ${
                isActive
                  ? 'border-red-500 bg-red-50/80 shadow-md ring-2 ring-red-400/50'
                  : isDone
                  ? 'border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50'
                  : 'border-slate-200 bg-white hover:border-red-200 hover:bg-slate-50/60'
              }`}
            >
              {/* Top Row: Step Number & Icon */}
              <div className="flex items-center justify-between mb-2">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black font-mono ${
                    isActive
                      ? 'bg-red-600 text-white'
                      : isDone
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {isDone ? <CheckCircle2 className="w-3.5 h-3.5" /> : s.number}
                </span>
                <Icon
                  className={`w-4 h-4 ${
                    isActive ? 'text-red-600' : isDone ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                />
              </div>

              {/* Labels */}
              <div>
                <div
                  className={`text-xs font-bold truncate ${
                    isActive ? 'text-red-950 font-black' : isDone ? 'text-emerald-950' : 'text-slate-800'
                  }`}
                >
                  {s.label}
                </div>
                <div className="text-[10px] text-slate-500 truncate">{s.sublabel}</div>
              </div>

              {/* Active Bottom Bar */}
              {isActive && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-red-600 to-rose-500" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
