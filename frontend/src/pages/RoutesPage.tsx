import React, { useState, useEffect } from 'react';
import { Navigation, AlertTriangle, Compass } from 'lucide-react';
import { RealWorldRoutingMap } from '../components/map/RealWorldRoutingMap';
import { RiskMap3D } from '../components/map/RiskMap3D';
import { RouteElevationProfile } from '../components/pictorial/RouteElevationProfile';
import { OfficialRoadAlertsPanel } from '../components/pictorial/OfficialRoadAlertsPanel';
import { MOCK_HOSPITALS, analyzeEmergency } from '../services/api';
import type { RouteOption } from '../types';

export const RoutesPage: React.FC = () => {
  const [currentLat, setCurrentLat] = useState(13.0827);
  const [currentLon, setCurrentLon] = useState(80.2707);
  const [locationName, setLocationName] = useState('Chennai Central Station (Locked GPS)');
  const [activeRoute, setActiveRoute] = useState<RouteOption | null>(null);
  const [allRoutes, setAllRoutes] = useState<RouteOption[]>([]);
  const [viewMode, setViewMode] = useState<'real' | '3d'>('real');

  useEffect(() => {
    const fetchRoutes = async () => {
      const res = await analyzeEmergency(currentLat, currentLon);
      if (res.all_routes && res.all_routes.length > 0) {
        setAllRoutes(res.all_routes);
        setActiveRoute(res.all_routes[0]);
      }
    };
    fetchRoutes();
  }, [currentLat, currentLon]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl p-6 border border-red-200 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse"></span>
            <span className="text-[10px] font-mono font-bold text-red-600 uppercase tracking-wider">
              Geospatial Emergency Route Intelligence & Official Alert Engine
            </span>
          </div>
          <h1 className="text-xl font-black text-slate-900 tracking-tight mt-1 flex items-center gap-2">
            <Navigation className="w-5 h-5 text-red-600" />
            Road Impedance, Infrastructure Quality & Turn-by-Turn Clear Routing
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time road surface friction, automated alerts for obstructive driving behavior, and green wave emergency dispatch.
          </p>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-bold border border-slate-200 shrink-0">
          <button
            onClick={() => setViewMode('real')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              viewMode === 'real'
                ? 'bg-red-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            🗺️ Real Street Map
          </button>
          <button
            onClick={() => setViewMode('3d')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              viewMode === '3d'
                ? 'bg-red-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            🌐 3D Digital Twin
          </button>
        </div>
      </div>

      {/* Main Grid: Real-World Map & Bottleneck Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-5">
          <div className="bg-white rounded-2xl p-5 border border-red-100 shadow-md space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Compass className="w-4 h-4 text-red-600" />
                Live OpenStreetMap Emergency Corridor Graph
              </h2>
              <span className="text-xs text-red-600 font-mono font-bold">
                Origin: {currentLat.toFixed(4)}°N, {currentLon.toFixed(4)}°E
              </span>
            </div>

            {viewMode === 'real' ? (
              <RealWorldRoutingMap
                currentLocation={{ latitude: currentLat, longitude: currentLon, address: locationName }}
                onLocationChange={(lat, lon, addr) => {
                  setCurrentLat(lat);
                  setCurrentLon(lon);
                  if (addr) setLocationName(addr);
                }}
                hospitals={MOCK_HOSPITALS}
                activeRoute={activeRoute}
                alternativeRoutes={allRoutes}
                onSelectRoute={(rt) => setActiveRoute(rt)}
                height="480px"
              />
            ) : (
              <div className="rounded-2xl overflow-hidden border border-slate-200">
                <RiskMap3D
                  hospitals={MOCK_HOSPITALS}
                  routes={allRoutes}
                  height="480px"
                  emergencyLocation={{ latitude: currentLat, longitude: currentLon }}
                  onMapClick={(lat, lon) => {
                    setCurrentLat(lat);
                    setCurrentLon(lon);
                  }}
                />
              </div>
            )}

            {/* Route Selection Pills */}
            {allRoutes.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                {allRoutes.map((rt) => {
                  const isSelected = activeRoute?.route_id === rt.route_id;
                  return (
                    <button
                      key={rt.route_id}
                      onClick={() => setActiveRoute(rt)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        isSelected
                          ? 'border-red-500 bg-red-50 shadow-md ring-2 ring-red-400'
                          : 'border-slate-200 bg-white hover:border-red-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className={isSelected ? 'text-red-900' : 'text-slate-800'}>{rt.name}</span>
                        {rt.is_recommended && (
                          <span className="bg-red-600 text-white text-[9px] px-1.5 py-0.2 rounded font-black">
                            OPTIMAL
                          </span>
                        )}
                      </div>
                      <div className="text-lg font-mono font-black text-red-600 mt-1">
                        {rt.travel_time_min} mins
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {rt.distance_km} km &bull; {rt.traffic_level}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pictorial Route Elevation Profile */}
          <RouteElevationProfile route={activeRoute} />
        </div>

        {/* Right Column: Road Quality Bottleneck Reports */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white rounded-2xl p-5 border border-red-100 shadow-md space-y-4">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              Live Road Friction & Bottleneck Log
            </h2>
            <p className="text-[11px] text-slate-500">
              Evaluates road roughness, unpaved hazards, and traffic delay factors.
            </p>

            <div className="space-y-3 text-xs">
              <div className="p-3.5 bg-red-50/70 border border-red-200 rounded-xl space-y-1">
                <div className="font-bold text-red-900 flex justify-between">
                  <span>Corridor 4: West Foothills Pass</span>
                  <span className="font-mono text-red-700">POOR (0.32)</span>
                </div>
                <p className="text-slate-600 text-[11px] leading-relaxed">
                  Unpaved road segment with steep 18° incline. Transit delay: +24 min.
                </p>
              </div>

              <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl space-y-1">
                <div className="font-bold text-amber-900 flex justify-between">
                  <span>Arterial 2: North Industrial Ring</span>
                  <span className="font-mono text-amber-700">MODERATE (0.58)</span>
                </div>
                <p className="text-slate-600 text-[11px] leading-relaxed">
                  Heavy logistics trucks and intermediate 8° gradient. Transit delay: +12 min.
                </p>
              </div>

              <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-1">
                <div className="font-bold text-emerald-900 flex justify-between">
                  <span>Expressway 1: South Green Wave Corridor</span>
                  <span className="font-mono text-emerald-700">EXCELLENT (0.92)</span>
                </div>
                <p className="text-slate-600 text-[11px] leading-relaxed">
                  Dedicated 6-lane priority emergency transit corridor. Delay: 0 min.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Official Road Alerts Panel */}
      <OfficialRoadAlertsPanel
        onSelectHazardLocation={(lat, lon) => {
          setCurrentLat(lat);
          setCurrentLon(lon);
          setLocationName(`Reported Hazard Zone (${lat.toFixed(4)}, ${lon.toFixed(4)})`);
          window.scrollTo({ top: 80, behavior: 'smooth' });
        }}
      />
    </div>
  );
};
