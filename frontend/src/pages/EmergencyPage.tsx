import React, { useState, useEffect } from 'react';
import { 
  AlertTriangle, 
  Hospital as HospIcon, 
  Navigation, 
  MapPin, 
  Activity, 
  ArrowRight,
  Radio
} from 'lucide-react';
import { RealWorldRoutingMap } from '../components/map/RealWorldRoutingMap';
import { RiskMap3D } from '../components/map/RiskMap3D';
import { RouteElevationProfile } from '../components/pictorial/RouteElevationProfile';
import { HospitalCapacityGauge } from '../components/pictorial/HospitalCapacityGauge';
import { WorkflowFrames, type WorkflowStepId } from '../components/layout/WorkflowFrames';
import { OfficialRoadAlertsPanel } from '../components/pictorial/OfficialRoadAlertsPanel';
import { analyzeEmergency, HOSPITAL_ZONES, acknowledgeEmergencyToOfficials, dispatchAmbulanceToHospital, getLocalHospitals } from '../services/api';
import { OfficialAcknowledgmentModal } from '../components/pictorial/OfficialAcknowledgmentModal';
import { useTheme } from '../context/ThemeContext';
import { useHospitalTelemetry } from '../hooks/useHospitalTelemetry';
import type { Hospital, RouteOption, OfficialCorridorAcknowledgment } from '../types';

interface EmergencyPageProps {
  onNavigate?: (tab: string) => void;
  initialHospital?: Hospital | null;
  initialLocation?: { lat: number; lon: number; address: string } | null;
  initialEmergencyType?: string;
}

export const EmergencyPage: React.FC<EmergencyPageProps> = ({
  onNavigate: _onNavigate,
  initialHospital,
  initialLocation,
  initialEmergencyType = 'CARDIAC'
}) => {
  const [selectedLat, setSelectedLat] = useState<number>(initialLocation?.lat || 11.0168);
  const [selectedLon, setSelectedLon] = useState<number>(initialLocation?.lon || 76.9558);
  const [locationName, setLocationName] = useState<string>(initialLocation?.address || 'Coimbatore Central Medical Zone');
  const [emergencyType, setEmergencyType] = useState<string>(initialEmergencyType);
  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [emergencyResult, setEmergencyResult] = useState<any>(null);
  const [activeRoute, setActiveRoute] = useState<RouteOption | null>(null);
  const [selectedHospital, setSelectedHospital] = useState<Hospital | null>(initialHospital || null);
  const [currentStep, setCurrentStep] = useState<WorkflowStepId>('routing');
  const [mapMode, setMapMode] = useState<'real' | '3d'>('real');
  const [dispatchSuccessToast, setDispatchSuccessToast] = useState<string | null>(null);

  // Live WebSocket Telemetry Hook
  const { refreshTelemetry } = useHospitalTelemetry();

  // Zone & Official Acknowledgment State
  const [selectedZone, setSelectedZone] = useState<string>('All Spaces');
  const [officialAck, setOfficialAck] = useState<OfficialCorridorAcknowledgment | null>(null);
  const [showOfficialAckModal, setShowOfficialAckModal] = useState<boolean>(false);
  const [isAcknowledging, setIsAcknowledging] = useState<boolean>(false);

  const { playAlarm, playClick } = useTheme();

  // If initialHospital changes externally
  useEffect(() => {
    if (initialHospital) {
      setSelectedHospital(initialHospital);
    }
  }, [initialHospital]);

  useEffect(() => {
    if (initialLocation) {
      setSelectedLat(initialLocation.lat);
      setSelectedLon(initialLocation.lon);
      setLocationName(initialLocation.address);
    }
  }, [initialLocation]);

  const handleLocationChange = (lat: number, lon: number, address?: string) => {
    setSelectedLat(lat);
    setSelectedLon(lon);
    if (address) setLocationName(address);
    // Immediately anchor to local hospital in immediate vicinity
    const localPool = getLocalHospitals(lat, lon);
    if (localPool.length > 0) {
      setSelectedHospital(localPool[0]);
    }
    playAlarm();
  };

  const handleAcknowledgeOfficials = async () => {
    if (!selectedHospital) return;
    setIsAcknowledging(true);
    try {
      // 1. Dispatch ambulance and decrement fleet via API
      await dispatchAmbulanceToHospital(
        selectedHospital.id,
        emergencyType,
        { lat: selectedLat, lon: selectedLon }
      );
      refreshTelemetry();

      // 2. Transmit official inter-agency green wave acknowledgment
      const ack = await acknowledgeEmergencyToOfficials(
        selectedLat,
        selectedLon,
        selectedHospital.id,
        activeRoute?.route_id || 'R01'
      );
      setOfficialAck(ack);
      setShowOfficialAckModal(true);
      setDispatchSuccessToast(`Ambulance #AMB-${Math.floor(100+Math.random()*900)} dispatched to ${selectedHospital.name}. Corridor secured.`);
      setTimeout(() => setDispatchSuccessToast(null), 6000);
      playAlarm();
    } finally {
      setIsAcknowledging(false);
    }
  };

  const runEmergencyAnalysis = async (lat: number, lon: number, zone?: string) => {
    setAnalyzing(true);
    try {
      const result = await analyzeEmergency(lat, lon, zone);
      setEmergencyResult(result);
      if (result.all_routes && result.all_routes.length > 0) {
        setActiveRoute(result.all_routes[0]);
      }
      if (result.recommended_hospital) {
        setSelectedHospital(result.recommended_hospital);
      }
    } catch (err) {
      console.error('Failed to run emergency analysis:', err);
    } finally {
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    runEmergencyAnalysis(selectedLat, selectedLon, selectedZone);
  }, [selectedLat, selectedLon, selectedZone]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. Emergency Command Header (White & Redded Flow) */}
      <div className="bg-white rounded-2xl p-6 border border-red-200 shadow-md relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="absolute top-0 left-0 bottom-0 w-2 bg-gradient-to-b from-red-600 via-rose-500 to-red-700" />

        <div className="pl-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="bg-red-600 text-white text-[10px] font-mono font-black px-2.5 py-0.5 rounded-full shadow-sm shadow-red-600/30 flex items-center gap-1.5 animate-pulse">
              <span className="w-1.5 h-1.5 rounded-full bg-white"></span>
              PRIORITY SOS DISPATCH ACTIVE
            </span>
            <span className="text-xs font-semibold text-red-700">
              National Emergency Response Protocol (108 Integration)
            </span>
          </div>

          <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-2 flex items-center gap-2">
            <AlertTriangle className="w-6 h-6 text-red-600 animate-bounce" />
            Live Emergency Routing & Multi-Agency Official Alert System
          </h1>

          <p className="text-xs text-slate-600 mt-1 max-w-3xl leading-relaxed">
            Predicts accurate incident location, computes green-wave emergency corridors on real OpenStreetMap infrastructure, and automatically broadcasts obstruction & road violation alerts to Traffic Police & PWD officials.
          </p>
        </div>

        {/* Incident Coordinates Telemetry Badge & Triage Selector */}
        <div className="bg-red-50/80 p-3.5 rounded-2xl border border-red-200 text-xs space-y-2 font-mono shrink-0 shadow-sm">
          <div>
            <div className="text-red-700 font-bold text-[10px] flex items-center gap-1">
              <MapPin className="w-3 h-3 text-red-600" />
              INCIDENT LOCATION
            </div>
            <div className="font-mono text-slate-900 text-sm font-black">
              {selectedLat.toFixed(4)}° N, {selectedLon.toFixed(4)}° E
            </div>
            <div className="text-[11px] text-slate-600 font-sans font-medium truncate max-w-[220px]">
              {locationName}
            </div>
          </div>

          <div className="pt-1 border-t border-red-200">
            <div className="text-[10px] font-bold text-red-700 uppercase mb-1">Emergency Triage:</div>
            <select
              value={emergencyType}
              onChange={(e) => {
                setEmergencyType(e.target.value);
                playClick();
              }}
              className="w-full py-1 px-2 text-[11px] font-bold rounded-lg border border-red-300 bg-white text-red-900 outline-none"
            >
              <option value="CARDIAC">Cardiac Arrest (ICU Required)</option>
              <option value="POLYTRAUMA">Severe Polytrauma (Level 1)</option>
              <option value="STROKE">Acute Stroke / Neuro ER</option>
              <option value="RESPIRATORY">Respiratory Failure</option>
              <option value="MATERNAL">High-Risk Maternal / Neo</option>
              <option value="GENERAL">General Medical Emergency</option>
            </select>
          </div>
        </div>
      </div>

      {/* Dispatch Notification Toast */}
      {dispatchSuccessToast && (
        <div className="bg-emerald-600 text-white p-4 rounded-2xl shadow-xl flex items-center justify-between animate-in slide-in-from-top duration-300">
          <div className="flex items-center gap-2 text-xs font-bold">
            <Radio className="w-4 h-4 animate-ping" />
            <span>{dispatchSuccessToast}</span>
          </div>
          <button onClick={() => setDispatchSuccessToast(null)} className="text-xs font-mono text-emerald-100 hover:text-white">✕</button>
        </div>
      )}

      {/* Hard Clinical Constraint Warning if 0 ICU beds for ICU emergency */}
      {selectedHospital && ['CARDIAC', 'POLYTRAUMA', 'STROKE', 'RESPIRATORY'].includes(emergencyType.toUpperCase()) && (selectedHospital.icu_beds_free <= 0) && (
        <div className="bg-red-600 text-white p-4 rounded-2xl shadow-xl flex items-center gap-3 animate-pulse">
          <AlertTriangle className="w-6 h-6 shrink-0 text-white" />
          <div className="text-xs">
            <div className="font-black tracking-wide uppercase">Hard Clinical Constraint Violation</div>
            <div>
              <strong>{selectedHospital.name}</strong> currently has <strong>0 free ICU beds</strong>. Patient condition (<strong>{emergencyType}</strong>) mandates immediate ICU availability. Diversion to alternate hospital recommended.
            </div>
          </div>
        </div>
      )}

      {/* 2. Simple Flow-Flow Workflow Navigation Frames */}
      <WorkflowFrames
        currentStep={currentStep}
        onStepChange={(step) => {
          setCurrentStep(step);
          playClick();
        }}
        completedSteps={['location', 'hospitals', 'routing']}
      />

      {/* 3. Main Map & Corridor Control Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Real-World Map & Elevation Profiles (8 cols) */}
        <div className="lg:col-span-8 space-y-5">
          <div className="bg-white rounded-2xl p-5 border border-red-100 shadow-md space-y-4">
            {/* Map Header with Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Navigation className="w-4 h-4 text-red-600" />
                  Real-World Emergency Corridor Navigation (OpenStreetMap & Road Telemetry)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Live traffic impedance, road surface friction, and automated official hazard dispatch pins.
                </p>
              </div>

              {/* View Switcher: Real World vs 3D Isometric */}
              <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-bold border border-slate-200">
                <button
                  onClick={() => setMapMode('real')}
                  className={`px-3 py-1 rounded-lg transition-all ${
                    mapMode === 'real'
                      ? 'bg-red-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  🗺️ Real-World Street Map
                </button>
                <button
                  onClick={() => setMapMode('3d')}
                  className={`px-3 py-1 rounded-lg transition-all ${
                    mapMode === '3d'
                      ? 'bg-red-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  🌐 3D Digital Twin
                </button>
              </div>
            </div>

            {/* Map Display */}
            {mapMode === 'real' ? (
              <RealWorldRoutingMap
                currentLocation={{ latitude: selectedLat, longitude: selectedLon, address: locationName }}
                onLocationChange={handleLocationChange}
                hospitals={emergencyResult?.hospital_options || getLocalHospitals(selectedLat, selectedLon)}
                selectedHospital={selectedHospital}
                onSelectHospital={(hosp) => {
                  setSelectedHospital(hosp);
                  playClick();
                }}
                activeRoute={activeRoute}
                alternativeRoutes={emergencyResult?.all_routes || []}
                onSelectRoute={(rt) => {
                  setActiveRoute(rt);
                  playClick();
                }}
                height="500px"
              />
            ) : (
              <div className="rounded-2xl overflow-hidden border border-slate-200">
                <RiskMap3D
                  hospitals={emergencyResult?.hospital_options || getLocalHospitals(selectedLat, selectedLon)}
                  routes={emergencyResult?.all_routes || []}
                  height="500px"
                  emergencyLocation={{ latitude: selectedLat, longitude: selectedLon }}
                  onMapClick={(lat, lon) => handleLocationChange(lat, lon, `3D Selected Point (${lat.toFixed(4)}, ${lon.toFixed(4)})`)}
                />
              </div>
            )}

            {/* Turn-by-Turn Route Comparison Options */}
            {emergencyResult?.all_routes && emergencyResult.all_routes.length > 0 && (
              <div className="pt-2 space-y-2">
                <div className="text-xs font-bold text-slate-800 flex items-center justify-between">
                  <span>Available Corridors to Optimal Emergency Facility:</span>
                  <span className="text-[10px] text-red-600 font-bold">Select corridor to sync GPS route</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {emergencyResult.all_routes.map((rt: RouteOption) => {
                    const isSelected = activeRoute?.route_id === rt.route_id;
                    return (
                      <button
                        key={rt.route_id}
                        onClick={() => {
                          setActiveRoute(rt);
                          playClick();
                        }}
                        className={`p-3.5 rounded-xl border text-left transition-all ${
                          isSelected
                            ? 'border-red-500 bg-red-50/80 shadow-md ring-2 ring-red-400'
                            : 'border-slate-200 bg-white hover:border-red-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className={isSelected ? 'text-red-900 font-black' : 'text-slate-800'}>
                            {rt.name}
                          </span>
                          {rt.is_recommended && (
                            <span className="bg-red-600 text-white text-[9px] px-1.5 py-0.5 rounded font-black">
                              BEST
                            </span>
                          )}
                        </div>

                        <div className="text-xl font-mono font-black text-red-600 mt-1">
                          {rt.travel_time_min} mins
                        </div>

                        <div className="text-[11px] text-slate-500 mt-0.5 flex items-center justify-between">
                          <span>{rt.distance_km} km</span>
                          <span className="capitalize">{rt.traffic_level} Traffic</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Route Elevation Profile Component */}
          <RouteElevationProfile route={activeRoute} />
        </div>

        {/* Right Column: AI Hospital Triage & Bed Availability (4 cols) */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white rounded-2xl p-5 border border-red-100 shadow-md space-y-4">
            <div>
              <div className="text-[10px] font-mono font-bold text-red-600 uppercase tracking-wider">
                Multi-Criteria Decision Engine
              </div>
              <h2 className="text-base font-bold text-slate-900 mt-0.5 flex items-center gap-2">
                <HospIcon className="w-5 h-5 text-red-600" />
                Ranked Emergency Hospitals
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Calculates live ICU beds, trauma unit status, travel friction, and capacity.
              </p>
            </div>

            {/* Zone Selector Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
              {HOSPITAL_ZONES.map((zone) => {
                const isSelected = selectedZone === zone;
                return (
                  <button
                    key={zone}
                    onClick={() => {
                      setSelectedZone(zone);
                      playClick();
                    }}
                    className={`shrink-0 px-2.5 py-1 rounded-xl text-[10px] font-bold transition-all ${
                      isSelected
                        ? 'bg-red-600 text-white shadow-xs'
                        : 'bg-slate-100 hover:bg-red-50 text-slate-700'
                    }`}
                  >
                    {zone}
                  </button>
                );
              })}
            </div>

            {analyzing ? (
              <div className="p-8 text-center text-xs text-slate-500 space-y-3">
                <div className="w-7 h-7 border-3 border-red-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
                <div>Synthesizing hospital ICU capacity and calculating clear transit corridors...</div>
              </div>
            ) : (
              <div className="space-y-3.5">
                {emergencyResult?.hospital_options?.map((hosp: Hospital) => {
                  const isSelected = selectedHospital?.id === hosp.id;
                  return (
                    <div
                      key={hosp.id}
                      onClick={() => {
                        setSelectedHospital(hosp);
                        playClick();
                      }}
                      className={`cursor-pointer transition-all rounded-xl ${
                        isSelected ? 'ring-2 ring-red-500 shadow-md' : ''
                      }`}
                    >
                      <HospitalCapacityGauge
                        hospital={hosp}
                        onSelect={() => {
                          setSelectedHospital(hosp);
                          playClick();
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick Dispatch Action Card */}
          <div className="bg-gradient-to-br from-red-600 to-rose-700 text-white rounded-2xl p-5 shadow-lg shadow-red-600/25 space-y-3">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 animate-pulse" />
              <span className="font-bold text-sm">Automated Corridor Dispatch Ready</span>
            </div>
            <p className="text-xs text-red-100 leading-relaxed">
              Target destination: <strong className="text-white">{selectedHospital?.name || 'Nearest Tertiary Center'}</strong>.
              Estimated transit: <strong className="text-white">{activeRoute?.travel_time_min || 14} minutes</strong> via priority corridor.
            </p>
            <div className="space-y-2 pt-1">
              <button
                onClick={handleAcknowledgeOfficials}
                disabled={isAcknowledging}
                className="w-full py-2.5 rounded-xl bg-white text-red-700 hover:bg-red-50 font-black text-xs shadow-md transition-all flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98]"
              >
                <Radio className={`w-4 h-4 ${isAcknowledging ? 'animate-spin' : 'animate-pulse'}`} />
                <span>{isAcknowledging ? 'Broadcasting...' : 'Acknowledge to Officials (Green Wave)'}</span>
              </button>

              <button
                onClick={() => {
                  playAlarm();
                  setCurrentStep('hazards');
                }}
                className="w-full py-2.5 rounded-xl bg-red-800/80 hover:bg-red-800 text-white font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-2"
              >
                <span>Inspect Road Behavior & Hazard Alerts</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Automated Alerts to Officials for Inappropriate Road Behavior & Potholes */}
      <OfficialRoadAlertsPanel
        onSelectHazardLocation={(lat, lon) => {
          setSelectedLat(lat);
          setSelectedLon(lon);
          setLocationName(`Hazard Zone (${lat.toFixed(4)}°N, ${lon.toFixed(4)}°E)`);
          window.scrollTo({ top: 120, behavior: 'smooth' });
        }}
      />

      {/* Official Inter-Agency Handover Modal */}
      {officialAck && (
        <OfficialAcknowledgmentModal
          acknowledgment={officialAck}
          isOpen={showOfficialAckModal}
          onClose={() => setShowOfficialAckModal(false)}
        />
      )}
    </div>
  );
};
