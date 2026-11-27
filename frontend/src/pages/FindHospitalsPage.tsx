import React, { useState, useEffect, useRef, useMemo } from 'react';
import L from 'leaflet';
import {
  MapPin,
  Crosshair,
  Search,
  Navigation,
  Building2,
  Activity,
  ShieldAlert,
  PhoneCall,
  ArrowRight,
  AlertTriangle,
  RotateCcw,
  Bed,
  Ambulance,
  Sparkles,
  Info
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { discoverHospitals, searchHospitalLocations } from '../services/api';
import { reverseGeocodeOSM, fetchOSRMRoute } from '../services/osmService';
import { useHospitalTelemetry } from '../hooks/useHospitalTelemetry';
import type { HospitalRanked } from '../types';

interface FindHospitalsPageProps {
  onNavigate?: (tab: string, state?: any) => void;
  onSelectForDispatch?: (hospital: HospitalRanked, userLocation: { lat: number; lon: number; address: string }) => void;
}

export const FindHospitalsPage: React.FC<FindHospitalsPageProps> = ({
  onNavigate,
  onSelectForDispatch
}) => {
  const { theme, playClick } = useTheme();
  const isLight = theme === 'crimson-flow' || theme === 'executive';

  // Live WebSocket Telemetry Hook
  const { telemetry, isConnected: isWsConnected } = useHospitalTelemetry();

  // User Location State (Default: Coimbatore Central)
  const [userLocation, setUserLocation] = useState<{ lat: number; lon: number; address: string }>({
    lat: 11.0168,
    lon: 76.9558,
    address: 'Gandhipuram / Coimbatore Central, Tamil Nadu'
  });
  const [isLocating, setIsLocating] = useState<boolean>(false);

  // Search Controls
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [showLocationDropdown, setShowLocationDropdown] = useState<boolean>(false);
  const [radiusKm, setRadiusKm] = useState<number>(25);
  const [emergencyType, setEmergencyType] = useState<string>('GENERAL');
  const [filterMode, setFilterMode] = useState<'ALL' | 'ICU_AVAILABLE' | 'TRAUMA_LEVEL_1'>('ALL');
  const [sortBy, setSortBy] = useState<'SUITABILITY' | 'DISTANCE' | 'ICU_BEDS'>('SUITABILITY');

  // Hospital Results State
  const [hospitals, setHospitals] = useState<HospitalRanked[]>([]);
  const [selectedHospital, setSelectedHospital] = useState<HospitalRanked | null>(null);
  const [isLoadingHospitals, setIsLoadingHospitals] = useState<boolean>(false);
  const [lastDiscoveredAt, setLastDiscoveredAt] = useState<string>('');

  // Road Routing State
  const [routeMetrics, setRouteMetrics] = useState<{ distance_km: number; duration_min: number; isRealOSRM: boolean } | null>(null);

  // Leaflet Map Refs
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const hospitalMarkersGroupRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.Polyline | null>(null);

  // Quick Presets prioritizing Tamil Nadu & India
  const PRESET_LOCATIONS = [
    { name: 'Tiruppur', lat: 11.1085, lon: 77.3411, state: 'Tamil Nadu' },
    { name: 'Coimbatore', lat: 11.0168, lon: 76.9558, state: 'Tamil Nadu' },
    { name: 'Kinathukadavu', lat: 10.8231, lon: 77.0194, state: 'Coimbatore District' },
    { name: 'Pollachi', lat: 10.6609, lon: 77.0048, state: 'Coimbatore District' },
    { name: 'Erode', lat: 11.3410, lon: 77.7280, state: 'Tamil Nadu' },
    { name: 'Chennai Central', lat: 13.0827, lon: 80.2707, state: 'Tamil Nadu' },
    { name: 'Madurai', lat: 9.9252, lon: 78.1198, state: 'Tamil Nadu' },
    { name: 'Salem', lat: 11.6643, lon: 78.1460, state: 'Tamil Nadu' },
    { name: 'Bengaluru', lat: 12.9716, lon: 77.5946, state: 'Karnataka' },
    { name: 'New Delhi', lat: 28.6139, lon: 77.2090, state: 'Delhi NCR' },
  ];

  // 1. Initial Leaflet Map Setup
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [userLocation.lat, userLocation.lon],
      zoom: 12,
      zoomControl: false
    });

    // Clean ESRI World Street Map (high reliability, no key needed)
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      attribution: '&copy; Esri, DeLorme, NAVTEQ, USGS, OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map);

    L.control.zoom({ position: 'topright' }).addTo(map);

    hospitalMarkersGroupRef.current = L.layerGroup().addTo(map);

    // Map Click to manually relocate incident point
    map.on('click', async (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      playClick();
      const addr = await reverseGeocodeOSM(lat, lng);
      setUserLocation({ lat, lon: lng, address: addr });
    });

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // 2. Discover Hospitals when location, radius, or emergency type changes
  const executeDiscovery = async (lat: number, lon: number, rKm: number, emType: string) => {
    setIsLoadingHospitals(true);
    try {
      const res = await discoverHospitals(lat, lon, rKm, emType);
      setHospitals(res.hospitals);
      setLastDiscoveredAt(new Date().toLocaleTimeString('en-US', { hour12: false }));
      if (res.hospitals.length > 0) {
        setSelectedHospital(res.hospitals[0]);
      } else {
        setSelectedHospital(null);
      }
    } catch (err) {
      console.error('Failed to discover hospitals:', err);
    } finally {
      setIsLoadingHospitals(false);
    }
  };

  useEffect(() => {
    executeDiscovery(userLocation.lat, userLocation.lon, radiusKm, emergencyType);
  }, [userLocation.lat, userLocation.lon, radiusKm, emergencyType]);

  // 3. Merge Live WebSocket Telemetry into Discovered Hospitals
  const liveHospitals = useMemo(() => {
    return hospitals.map(h => {
      const live = telemetry[h.id];
      if (!live) return h;
      return {
        ...h,
        occupied_beds: live.occupied_general_beds,
        available_general_beds: live.available_general_beds,
        icu_beds_free: live.available_icu_beds,
        available_icu_beds: live.available_icu_beds,
        ambulances_ready: live.available_ambulances,
        available_ambulances: live.available_ambulances,
        emergency_department_status: live.emergency_department_status,
        operational_status: live.operational_status,
        capacity_percentage: live.capacity_percentage,
        last_updated: live.last_updated,
        data_source: live.data_source
      };
    });
  }, [hospitals, telemetry]);

  // 4. Filter and Sort
  const displayedHospitals = useMemo(() => {
    let list = [...liveHospitals];

    if (filterMode === 'ICU_AVAILABLE') {
      list = list.filter(h => h.icu_beds_free > 0);
    } else if (filterMode === 'TRAUMA_LEVEL_1') {
      list = list.filter(h => h.has_trauma_center || (h.trauma_level && h.trauma_level.includes('Level 1')));
    }

    if (sortBy === 'DISTANCE') {
      list.sort((a, b) => a.distance_km - b.distance_km);
    } else if (sortBy === 'ICU_BEDS') {
      list.sort((a, b) => b.icu_beds_free - a.icu_beds_free);
    } else {
      list.sort((a, b) => b.suitability_score - a.suitability_score);
    }

    return list;
  }, [liveHospitals, filterMode, sortBy]);

  // 5. Update Map Markers
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Update User Location Marker
    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng([userLocation.lat, userLocation.lon]);
    } else {
      const userIcon = L.divIcon({
        className: 'user-location-pin',
        html: `
          <div style="position:relative; width:34px; height:34px;">
            <div style="position:absolute; inset:0; border-radius:50%; background:rgba(239, 68, 68, 0.35); animation:ping 1.5s cubic-bezier(0,0,0.2,1) infinite;"></div>
            <div style="position:relative; width:34px; height:34px; border-radius:50%; background:#DC2626; border:3px solid #FFFFFF; box-shadow:0 4px 12px rgba(220,38,38,0.5); display:flex; align-items:center; justify-content:center; color:#FFFFFF;">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg>
            </div>
          </div>
        `,
        iconSize: [34, 34],
        iconAnchor: [17, 17]
      });

      userMarkerRef.current = L.marker([userLocation.lat, userLocation.lon], { icon: userIcon })
        .addTo(map)
        .bindPopup(`<b>Incident Origin</b><br/>${userLocation.address}`);
    }

    // Update Hospital Markers
    if (hospitalMarkersGroupRef.current) {
      hospitalMarkersGroupRef.current.clearLayers();

      displayedHospitals.forEach(hosp => {
        const isSelected = selectedHospital?.id === hosp.id;
        const icuBeds = hosp.icu_beds_free ?? 0;
        const markerColor = icuBeds >= 10 ? '#10B981' : icuBeds > 0 ? '#F59E0B' : '#EF4444';

        const hospIcon = L.divIcon({
          className: 'hospital-marker-pin',
          html: `
            <div style="position:relative; width:${isSelected ? '38px' : '30px'}; height:${isSelected ? '38px' : '30px'}; transition:all 0.2s;">
              <div style="width:100%; height:100%; border-radius:50%; background:${markerColor}; border:${isSelected ? '3px solid #FFFFFF' : '2px solid #FFFFFF'}; box-shadow:${isSelected ? '0 0 16px ' + markerColor : '0 2px 6px rgba(0,0,0,0.3)'}; display:flex; align-items:center; justify-content:center; color:#FFFFFF; font-weight:bold; font-size:${isSelected ? '14px' : '11px'};">
                +
              </div>
              <div style="position:absolute; bottom:-16px; left:50%; transform:translateX(-50%); background:rgba(15,23,42,0.9); color:#fff; font-size:9px; padding:1px 5px; border-radius:4px; white-space:nowrap; font-weight:bold; border:1px solid rgba(255,255,255,0.2);">
                ${icuBeds} ICU
              </div>
            </div>
          `,
          iconSize: [isSelected ? 38 : 30, isSelected ? 38 : 30],
          iconAnchor: [isSelected ? 19 : 15, isSelected ? 19 : 15]
        });

        const marker = L.marker([hosp.latitude, hosp.longitude], { icon: hospIcon });
        marker.on('click', () => {
          setSelectedHospital(hosp);
          playClick();
        });
        marker.bindPopup(`
          <div style="font-family:sans-serif; min-width:180px;">
            <b style="font-size:13px; color:#0F172A;">${hosp.name}</b><br/>
            <span style="font-size:11px; color:#64748B;">${hosp.district || hosp.address}</span>
            <div style="margin-top:6px; display:flex; justify-content:space-between; font-size:11px; font-weight:bold;">
              <span style="color:#059669;">ICU Beds: ${icuBeds}</span>
              <span style="color:#2563EB;">${hosp.distance_km} km</span>
            </div>
          </div>
        `);

        hospitalMarkersGroupRef.current?.addLayer(marker);
      });
    }
  }, [displayedHospitals, selectedHospital, userLocation]);

  // 6. Calculate Real OSRM Road Route between User and Selected Hospital
  useEffect(() => {
    if (!selectedHospital || !mapInstanceRef.current) return;

    let isCancelled = false;

    fetchOSRMRoute(
      userLocation.lat,
      userLocation.lon,
      selectedHospital.latitude,
      selectedHospital.longitude
    ).then(res => {
      if (isCancelled) return;
      setRouteMetrics({
        distance_km: res.distance_km,
        duration_min: res.duration_min,
        isRealOSRM: res.isRealOSRM
      });

      // Render Polyline on Map
      if (mapInstanceRef.current) {
        if (routeLayerRef.current) {
          routeLayerRef.current.remove();
        }
        const polyline = L.polyline(res.coordinates, {
          color: '#DC2626',
          weight: 5,
          opacity: 0.85,
          lineJoin: 'round',
          dashArray: res.isRealOSRM ? undefined : '8, 8'
        }).addTo(mapInstanceRef.current);
        routeLayerRef.current = polyline;

        // Fit bounds to show both user and destination
        const bounds = L.latLngBounds([
          [userLocation.lat, userLocation.lon],
          [selectedHospital.latitude, selectedHospital.longitude]
        ]);
        mapInstanceRef.current.fitBounds(bounds, { padding: [50, 50], maxZoom: 14 });
      }
    }).catch(err => {
      if (isCancelled) return;
      console.warn('OSRM route fetch failed:', err);
    });

    return () => {
      isCancelled = true;
    };
  }, [selectedHospital, userLocation.lat, userLocation.lon]);

  // Location Autocomplete Search handler
  const handleLocationSearch = async (val: string) => {
    setSearchQuery(val);
    if (val.trim().length >= 2) {
      setShowLocationDropdown(true);
      try {
        const results = await searchHospitalLocations(val);
        setSearchResults(results);
      } catch (err) {
        setSearchResults([]);
      }
    } else {
      setSearchResults([]);
      setShowLocationDropdown(false);
    }
  };

  // Browser Geolocation Detection
  const handleDetectGPS = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setIsLocating(false);
        const { latitude, longitude } = pos.coords;
        const addr = await reverseGeocodeOSM(latitude, longitude);
        setUserLocation({ lat: latitude, lon: longitude, address: addr });
        if (mapInstanceRef.current) {
          mapInstanceRef.current.setView([latitude, longitude], 13);
        }
      },
      (err) => {
        setIsLocating(false);
        console.warn('Geolocation failed:', err.message);
        // Fallback gracefully to Coimbatore Central
        setUserLocation({
          lat: 11.0168,
          lon: 76.9558,
          address: 'Gandhipuram, Coimbatore, Tamil Nadu (GPS fallback)'
        });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  // Select preset location
  const handleSelectPreset = (p: typeof PRESET_LOCATIONS[0]) => {
    setUserLocation({
      lat: p.lat,
      lon: p.lon,
      address: `${p.name}, ${p.state}`
    });
    setSearchQuery('');
    setShowLocationDropdown(false);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([p.lat, p.lon], 13);
    }
  };

  // Action: Select for Emergency Dispatch
  const handleProceedToEmergency = () => {
    if (!selectedHospital) return;
    if (onSelectForDispatch) {
      onSelectForDispatch(selectedHospital, userLocation);
    } else if (onNavigate) {
      onNavigate('emergency', {
        hospital: selectedHospital,
        userLocation: userLocation,
        emergencyType: emergencyType
      });
    }
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className={`p-2 rounded-xl text-white ${isLight ? 'bg-red-600' : 'bg-red-500'}`}>
              <Building2 className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight">
              Real Hospital Discovery & Capacity Intelligence
            </h1>
          </div>
          <p className={`text-xs mt-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
            Live OpenStreetMap geographical discovery with real-time ICU telemetry & multi-factor suitability scoring.
          </p>
        </div>

        {/* Telemetry Sync Status Indicator */}
        <div className="flex items-center gap-3">
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-mono ${
            isWsConnected
              ? isLight ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-emerald-950/40 border-emerald-500/30 text-emerald-400'
              : isLight ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-amber-950/40 border-amber-500/30 text-amber-400'
          }`}>
            <span className="relative flex h-2 w-2">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isWsConnected ? 'bg-emerald-400' : 'bg-amber-400'}`}></span>
              <span className={`relative inline-flex rounded-full h-2 w-2 ${isWsConnected ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
            </span>
            <span>{isWsConnected ? 'WEBSOCKET TELEMETRY: LIVE' : 'TELEMETRY: POLLING'}</span>
          </div>
          <button
            onClick={() => executeDiscovery(userLocation.lat, userLocation.lon, radiusKm, emergencyType)}
            className={`p-2 rounded-xl border transition-all ${
              isLight ? 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700' : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300'
            }`}
            title="Refresh Hospital Discovery"
          >
            <RotateCcw className={`w-4 h-4 ${isLoadingHospitals ? 'animate-spin text-red-600' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Grid: Left Controls & Map (8 cols) | Right Results Panel (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* Left Column: Search Panel + Interactive Map */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          
          {/* Location & Triage Search Controls */}
          <div className={`p-4 rounded-2xl border transition-all ${
            isLight ? 'bg-white border-red-100 shadow-sm' : 'bg-slate-900/80 border-slate-800'
          }`}>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              
              {/* Address / City Search Input */}
              <div className="md:col-span-6 relative">
                <label className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  Search Location or City
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => handleLocationSearch(e.target.value)}
                    placeholder="e.g. Coimbatore, Kinathukadavu, Chennai..."
                    className={`w-full pl-9 pr-8 py-2 text-xs rounded-xl border outline-none font-medium transition-all ${
                      isLight
                        ? 'bg-slate-50 border-slate-200 focus:bg-white focus:border-red-500 text-slate-900'
                        : 'bg-slate-950 border-slate-800 focus:border-red-500 text-slate-100'
                    }`}
                  />
                  {searchQuery && (
                    <button
                      onClick={() => { setSearchQuery(''); setShowLocationDropdown(false); }}
                      className="absolute right-2.5 top-2.5 text-xs text-slate-400 hover:text-slate-600"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Autocomplete Dropdown */}
                {showLocationDropdown && searchResults.length > 0 && (
                  <div className={`absolute top-full left-0 right-0 mt-1 z-50 rounded-xl border shadow-xl overflow-hidden max-h-56 overflow-y-auto ${
                    isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'
                  }`}>
                    {searchResults.map((r, i) => (
                      <div
                        key={i}
                        onClick={() => {
                          setUserLocation({ lat: r.latitude, lon: r.longitude, address: r.display_name });
                          setSearchQuery(r.name);
                          setShowLocationDropdown(false);
                          if (mapInstanceRef.current) {
                            mapInstanceRef.current.setView([r.latitude, r.longitude], 13);
                          }
                        }}
                        className={`p-2.5 text-xs cursor-pointer border-b last:border-0 transition-colors ${
                          isLight ? 'hover:bg-red-50 border-slate-100' : 'hover:bg-slate-800 border-slate-800/50'
                        }`}
                      >
                        <div className="font-bold">{r.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">{r.display_name}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Patient Emergency Type Triage */}
              <div className="md:col-span-3">
                <label className={`block text-[11px] font-bold uppercase tracking-wider mb-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  Clinical Emergency Type
                </label>
                <select
                  value={emergencyType}
                  onChange={(e) => setEmergencyType(e.target.value)}
                  className={`w-full py-2 px-3 text-xs rounded-xl border outline-none font-bold cursor-pointer transition-all ${
                    isLight
                      ? 'bg-red-50/60 border-red-200 text-red-700'
                      : 'bg-slate-950 border-slate-800 text-red-400'
                  }`}
                >
                  <option value="GENERAL">General ER (Any Facility)</option>
                  <option value="CARDIAC">Cardiac Arrest (ICU Req.)</option>
                  <option value="POLYTRAUMA">Severe Polytrauma (Level 1)</option>
                  <option value="STROKE">Acute Stroke / Neuro ER</option>
                  <option value="RESPIRATORY">Respiratory Distress</option>
                  <option value="MATERNAL">High-Risk Maternal / Neo</option>
                </select>
              </div>

              {/* Search Radius Slider */}
              <div className="md:col-span-3">
                <div className="flex items-center justify-between mb-1">
                  <label className={`text-[11px] font-bold uppercase tracking-wider ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    Search Radius
                  </label>
                  <span className="text-xs font-mono font-bold text-red-600">{radiusKm} km</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="50"
                  step="5"
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Number(e.target.value))}
                  className="w-full accent-red-600 cursor-pointer"
                />
              </div>

            </div>

            {/* Quick Presets & GPS Auto-Detect Button */}
            <div className="mt-3 pt-3 border-t flex flex-wrap items-center justify-between gap-2 border-slate-200/60 dark:border-slate-800">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className={`text-[10px] font-bold uppercase tracking-wider mr-1 ${isLight ? 'text-slate-400' : 'text-slate-500'}`}>
                  Quick Areas:
                </span>
                {PRESET_LOCATIONS.map((preset) => (
                  <button
                    key={preset.name}
                    onClick={() => handleSelectPreset(preset)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                      userLocation.address.includes(preset.name)
                        ? 'bg-red-600 text-white shadow-sm'
                        : isLight
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>

              <button
                onClick={handleDetectGPS}
                disabled={isLocating}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white shadow-md shadow-red-600/20 flex items-center gap-1.5 transition-all"
              >
                <Crosshair className={`w-3.5 h-3.5 ${isLocating ? 'animate-spin' : ''}`} />
                <span>{isLocating ? 'Detecting GPS...' : 'My Live Location'}</span>
              </button>
            </div>
          </div>

          {/* Current Search Origin Banner */}
          <div className={`px-4 py-2.5 rounded-xl border flex items-center justify-between text-xs ${
            isLight ? 'bg-red-50/50 border-red-100 text-slate-700' : 'bg-slate-900/50 border-slate-800 text-slate-300'
          }`}>
            <div className="flex items-center gap-2 truncate">
              <MapPin className="w-4 h-4 text-red-600 shrink-0" />
              <span className="font-bold text-slate-900 dark:text-white truncate">{userLocation.address}</span>
              <span className="text-[10px] font-mono text-slate-400 hidden sm:inline">
                ({userLocation.lat.toFixed(4)}°N, {userLocation.lon.toFixed(4)}°E)
              </span>
            </div>
            <div className="text-[11px] font-mono text-slate-500 shrink-0">
              Click map to relocate
            </div>
          </div>

          {/* Interactive Leaflet Map Container */}
          <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-lg">
            <div
              ref={mapContainerRef}
              className="w-full h-[460px] sm:h-[500px] z-0"
            />

            {/* Floating Map Overlay: Route Metrics Badge */}
            {routeMetrics && selectedHospital && (
              <div className="absolute top-4 left-4 z-10 bg-slate-950/85 backdrop-blur-md text-white p-3 rounded-xl border border-red-500/30 shadow-xl text-xs max-w-xs space-y-1">
                <div className="flex items-center gap-2 font-bold text-red-400">
                  <Navigation className="w-4 h-4" />
                  <span>Road Route to Destination</span>
                </div>
                <div className="text-sm font-black truncate">{selectedHospital.name}</div>
                <div className="flex items-center justify-between font-mono pt-1 text-slate-300 border-t border-slate-800">
                  <span>Distance: <strong>{routeMetrics.distance_km} km</strong></span>
                  <span>Est. Time: <strong className="text-emerald-400">~{routeMetrics.duration_min} min</strong></span>
                </div>
                <div className="text-[9px] text-slate-400">
                  Engine: {routeMetrics.isRealOSRM ? 'OSRM Highway Grid' : 'Topological Estimate'}
                </div>
              </div>
            )}

            {/* Map Legend */}
            <div className="absolute bottom-4 left-4 z-10 bg-slate-950/80 backdrop-blur-md text-white px-3 py-1.5 rounded-lg border border-slate-800 text-[10px] font-mono flex items-center gap-3">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> ICU Free (&ge;10)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span> ICU Tight (1-9)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span> ICU Zero (Divert)
              </span>
            </div>
          </div>

          {/* Data Authenticity & Verification Card */}
          <div className={`p-3.5 rounded-xl border flex items-start gap-3 text-xs leading-relaxed ${
            isLight ? 'bg-slate-50 border-slate-200 text-slate-600' : 'bg-slate-900/60 border-slate-800 text-slate-400'
          }`}>
            <Info className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
            <div>
              <strong className="text-slate-900 dark:text-slate-200">Data Integrity & Transparency:</strong> Real hospital coordinates and identities are queried from <strong>OpenStreetMap / Overpass API</strong>. Bed & ICU telemetry represents a live calibrated simulation reflecting stochastic emergency arrivals and discharges.
            </div>
          </div>

        </div>

        {/* Right Column: Ranked Hospital Discovery Results */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-4">
          
          {/* Header & Filter Controls */}
          <div className={`p-4 rounded-2xl border ${
            isLight ? 'bg-white border-red-100 shadow-sm' : 'bg-slate-900/80 border-slate-800'
          }`}>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-red-600" />
                  Nearby Facilities ({displayedHospitals.length})
                </h2>
                <span className="text-[10px] text-slate-400 font-mono">
                  Ranked for: {emergencyType}
                </span>
              </div>
              <div className="text-[10px] font-mono text-slate-500">
                {lastDiscoveredAt && `Updated ${lastDiscoveredAt}`}
              </div>
            </div>

            {/* Filter Pills */}
            <div className="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
              <button
                onClick={() => setFilterMode('ALL')}
                className={`py-1.5 rounded-lg transition-all ${
                  filterMode === 'ALL'
                    ? 'bg-red-600 text-white shadow-sm'
                    : isLight ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-slate-800 text-slate-300'
                }`}
              >
                All Facilities
              </button>
              <button
                onClick={() => setFilterMode('ICU_AVAILABLE')}
                className={`py-1.5 rounded-lg transition-all ${
                  filterMode === 'ICU_AVAILABLE'
                    ? 'bg-red-600 text-white shadow-sm'
                    : isLight ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-slate-800 text-slate-300'
                }`}
              >
                ICU Available
              </button>
              <button
                onClick={() => setFilterMode('TRAUMA_LEVEL_1')}
                className={`py-1.5 rounded-lg transition-all ${
                  filterMode === 'TRAUMA_LEVEL_1'
                    ? 'bg-red-600 text-white shadow-sm'
                    : isLight ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' : 'bg-slate-800 text-slate-300'
                }`}
              >
                Level 1 Trauma
              </button>
            </div>

            {/* Sort Dropdown */}
            <div className="mt-2.5 pt-2 border-t flex items-center justify-between text-[11px] border-slate-100 dark:border-slate-800">
              <span className="text-slate-400 font-bold uppercase text-[10px]">Sort by:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className={`py-1 px-2 text-[10px] font-bold rounded-lg border outline-none cursor-pointer ${
                  isLight ? 'bg-slate-50 border-slate-200 text-slate-800' : 'bg-slate-900 border-slate-800 text-slate-200'
                }`}
              >
                <option value="SUITABILITY">Suitability Score</option>
                <option value="DISTANCE">Distance (Nearest)</option>
                <option value="ICU_BEDS">Free ICU Beds (Highest)</option>
              </select>
            </div>
          </div>

          {/* Hospital Cards Scroll Area */}
          <div className="space-y-3 max-h-[620px] overflow-y-auto pr-1">
            {isLoadingHospitals ? (
              <div className="p-8 text-center space-y-3">
                <RotateCcw className="w-8 h-8 animate-spin mx-auto text-red-600" />
                <p className="text-xs text-slate-500 font-mono">Querying OpenStreetMap GIS & live telemetry...</p>
              </div>
            ) : displayedHospitals.length === 0 ? (
              <div className={`p-8 rounded-2xl border text-center space-y-2 ${
                isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-800'
              }`}>
                <ShieldAlert className="w-8 h-8 mx-auto text-amber-500" />
                <div className="text-sm font-bold">No hospitals found within {radiusKm} km</div>
                <p className="text-xs text-slate-500">Try expanding the search radius slider or searching for a major district center.</p>
              </div>
            ) : (
              displayedHospitals.map((hosp, idx) => {
                const isSelected = selectedHospital?.id === hosp.id;
                const isDisqualified = !!hosp.disqualified_reason;
                const icuFree = hosp.icu_beds_free ?? 0;
                const genFree = hosp.available_general_beds ?? Math.max(0, hosp.total_beds - hosp.occupied_beds);
                const ambulances = hosp.ambulances_ready ?? 4;

                return (
                  <div
                    key={hosp.id}
                    onClick={() => { setSelectedHospital(hosp); playClick(); }}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer relative ${
                      isSelected
                        ? isLight
                          ? 'bg-red-50/70 border-red-500 shadow-md ring-2 ring-red-400'
                          : 'bg-red-950/20 border-red-500 shadow-lg shadow-red-500/10 ring-1 ring-red-400'
                        : isLight
                        ? 'bg-white border-slate-200 hover:border-red-200 hover:shadow-sm'
                        : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {/* Top Row: Rank & Suitability Score */}
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className={`w-5 h-5 rounded-full text-[11px] font-black flex items-center justify-center ${
                          idx === 0
                            ? 'bg-emerald-600 text-white'
                            : isLight ? 'bg-slate-200 text-slate-700' : 'bg-slate-800 text-slate-300'
                        }`}>
                          #{idx + 1}
                        </span>
                        <h3 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white leading-snug">
                          {hosp.name}
                        </h3>
                      </div>
                      
                      <div className="text-right shrink-0">
                        <span className="text-xs font-mono font-black text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800">
                          {hosp.suitability_score}% Match
                        </span>
                      </div>
                    </div>

                    {/* Address & Distance */}
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2.5">
                      <span className="truncate max-w-[200px]">{hosp.district || hosp.address}</span>
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                        {hosp.distance_km} km &bull; ~{hosp.travel_time_min}m
                      </span>
                    </div>

                    {/* Disqualification Alert if hard clinical constraint triggered */}
                    {isDisqualified && (
                      <div className="mb-2 p-2 rounded-lg bg-red-100 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-[10px] text-red-700 dark:text-red-400 font-bold flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{hosp.disqualified_reason}</span>
                      </div>
                    )}

                    {/* Telemetry Metrics Grid */}
                    <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-100 dark:border-slate-800/80 text-center">
                      <div className="p-1 rounded-lg bg-slate-50 dark:bg-slate-950/40">
                        <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                          <Bed className="w-3 h-3 text-blue-500" /> General
                        </div>
                        <div className="font-mono font-bold text-xs text-slate-800 dark:text-slate-200">
                          {genFree} free
                        </div>
                      </div>

                      <div className={`p-1 rounded-lg ${
                        icuFree >= 10
                          ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                          : icuFree > 0
                          ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300'
                          : 'bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400'
                      }`}>
                        <div className="text-[10px] flex items-center justify-center gap-1">
                          <Activity className="w-3 h-3" /> ICU Beds
                        </div>
                        <div className="font-mono font-bold text-xs">
                          {icuFree} available
                        </div>
                      </div>

                      <div className="p-1 rounded-lg bg-slate-50 dark:bg-slate-950/40">
                        <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                          <Ambulance className="w-3 h-3 text-red-500" /> Fleet
                        </div>
                        <div className="font-mono font-bold text-xs text-slate-800 dark:text-slate-200">
                          {ambulances} ready
                        </div>
                      </div>
                    </div>

                    {/* Operational Badges & Call */}
                    <div className="mt-2.5 flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          hosp.operational_status === 'AT_CAPACITY'
                            ? 'bg-red-100 text-red-700 dark:bg-red-950/80 dark:text-red-300'
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                        }`}>
                          {hosp.operational_status || 'OPERATIONAL'}
                        </span>
                        {hosp.has_trauma_center && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300">
                            Trauma L1
                          </span>
                        )}
                      </div>

                      <a
                        href={`tel:${hosp.contact}`}
                        onClick={(e) => e.stopPropagation()}
                        className="text-slate-500 hover:text-red-600 flex items-center gap-1 font-mono text-[10px]"
                      >
                        <PhoneCall className="w-3 h-3" />
                        <span>{hosp.contact}</span>
                      </a>
                    </div>

                    {/* Action Bar when Selected */}
                    {isSelected && (
                      <div className="mt-3 pt-2.5 border-t border-red-200 dark:border-red-900/50 flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono text-red-600 dark:text-red-400 font-bold">
                          Selected for Dispatch
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleProceedToEmergency();
                          }}
                          className="px-3 py-1.5 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl text-xs shadow-md shadow-red-600/30 flex items-center gap-1.5 transition-all"
                        >
                          <span>Dispatch Corridor</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

        </div>

      </div>
    </div>
  );
};
