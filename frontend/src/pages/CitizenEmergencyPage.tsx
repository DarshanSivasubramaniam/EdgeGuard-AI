import React, { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
import { 
  Crosshair, 
  MapPin, 
  Navigation, 
  PhoneCall, 
  Share2, 
  ShieldAlert, 
  HeartPulse, 
  ChevronRight, 
  CheckCircle2, 
  Compass, 
  ArrowLeft,
  Search,
  Loader2,
  X,
  Building2,
  Radio,
  SlidersHorizontal
} from 'lucide-react';
import { MOCK_HOSPITALS, analyzeEmergency, HOSPITAL_ZONES, acknowledgeEmergencyToOfficials } from '../services/api';
import { autoDispatchToOfficials, type RoadHazardIncident } from '../services/roadAnomalyService';
import { searchOSMPlaces, reverseGeocodeOSM, fetchOSRMRoute, type GeocodingResult } from '../services/osmService';
import type { Hospital, RouteOption, OfficialCorridorAcknowledgment } from '../types';
import { OfficialAcknowledgmentModal } from '../components/pictorial/OfficialAcknowledgmentModal';

interface CitizenEmergencyPageProps {
  onBackToAdmin?: () => void;
}

export type EmergencyNeedType = 'CARDIAC' | 'TRAUMA_ACCIDENT' | 'STROKE' | 'RESPIRATORY' | 'GENERAL_ER';

export const CitizenEmergencyPage: React.FC<CitizenEmergencyPageProps> = ({ onBackToAdmin }) => {
  // Real Location State
  const [userLocation, setUserLocation] = useState<{ lat: number; lon: number; address: string }>({
    lat: 13.0827,
    lon: 80.2707,
    address: 'Chennai Central Station Area, Park Town'
  });
  const [isLocating, setIsLocating] = useState(false);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(12); // meters

  // Emergency Triage
  const [selectedEmergency, setSelectedEmergency] = useState<EmergencyNeedType>('CARDIAC');

  // Space Selection (Locate hospitals in all spaces: Delhi NCR, Mumbai, Bengaluru, etc.)
  const [selectedZone, setSelectedZone] = useState<string>('All Spaces');

  // Navigation State
  const [hospitals, setHospitals] = useState<Hospital[]>(MOCK_HOSPITALS);
  const [selectedHospital, setSelectedHospital] = useState<Hospital>(MOCK_HOSPITALS[0]);
  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [activeRoute, setActiveRoute] = useState<RouteOption | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  // Official Inter-Agency Acknowledgment State
  const [officialAck, setOfficialAck] = useState<OfficialCorridorAcknowledgment | null>(null);
  const [showOfficialAckModal, setShowOfficialAckModal] = useState<boolean>(false);
  const [isAcknowledging, setIsAcknowledging] = useState<boolean>(false);

  const handleAcknowledgeOfficials = async () => {
    if (!selectedHospital) return;
    setIsAcknowledging(true);
    try {
      const ack = await acknowledgeEmergencyToOfficials(
        userLocation.lat,
        userLocation.lon,
        selectedHospital.id,
        activeRoute?.route_id || 'R01'
      );
      setOfficialAck(ack);
      setShowOfficialAckModal(true);
    } finally {
      setIsAcknowledging(false);
    }
  };

  // Free OpenStreetMap Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GeocodingResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResultsDropdown, setShowResultsDropdown] = useState(false);
  const searchTimeoutRef = useRef<any>(null);

  // Real OSRM Road Route
  const [osrmRoute, setOsrmRoute] = useState<{
    coordinates: [number, number][];
    distance_km: number;
    duration_min: number;
    isRealOSRM: boolean;
  } | null>(null);

  // Road Obstruction Quick Report
  const [showObstructionModal, setShowObstructionModal] = useState(false);
  const [obstructionReported, setObstructionReported] = useState(false);
  const [shareSuccess, setShareSuccess] = useState(false);

  // Leaflet Map Refs
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const hospMarkerRef = useRef<L.Marker | null>(null);
  const routePolylineRef = useRef<L.Polyline | null>(null);
  const glowPolylineRef = useRef<L.Polyline | null>(null);

  // Simulated Navigation Turn-by-Turn Steps
  const turnSteps = [
    { instruction: 'Head North on Grand Trunk Rd toward EVR Periyar Salai', distance: '350 m', icon: '⬆️' },
    { instruction: 'Turn right onto Poonamallee High Rd (Priority Green Wave Corrdior)', distance: '1.2 km', icon: '↗️' },
    { instruction: 'Continue straight past Medical College Flyover', distance: '900 m', icon: '⬆️' },
    { instruction: 'Take slight right toward Hospital Emergency Trauma Bay', distance: '400 m', icon: '↘️' },
    { instruction: 'Arrive at Emergency Bay & Ambulance Bay Entrance on Left', distance: '50 m', icon: '🏥' }
  ];

  // Auto-Detect Real GPS Location on Mount
  useEffect(() => {
    detectRealLocation();
  }, []);

  const detectRealLocation = () => {
    setIsLocating(true);
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lon = pos.coords.longitude;
          const accuracy = Math.round(pos.coords.accuracy || 15);
          setGpsAccuracy(accuracy);
          setIsLocating(false);

          // Reverse geocode via OpenStreetMap Nominatim
          const address = await reverseGeocodeOSM(lat, lon);
          setUserLocation({ lat, lon, address });

          if (mapInstanceRef.current) {
            mapInstanceRef.current.flyTo([lat, lon], 14, { duration: 1.5 });
          }
        },
        () => {
          // Fallback to high-accuracy Chennai Metro Central
          setIsLocating(false);
          setUserLocation({
            lat: 13.0827,
            lon: 80.2707,
            address: 'Chennai Central Station Junction (GPS Fallback)'
          });
        },
        { enableHighAccuracy: true, timeout: 6000 }
      );
    } else {
      setIsLocating(false);
    }
  };

  // Re-calculate Routes & Optimal Hospital whenever location, triage type, or zone changes
  useEffect(() => {
    const fetchOptimalRoute = async () => {
      try {
        const res = await analyzeEmergency(userLocation.lat, userLocation.lon, selectedZone, selectedEmergency);
        if (res.hospital_options && res.hospital_options.length > 0) {
          setHospitals(res.hospital_options);
          setSelectedHospital(res.hospital_options[0]);
        }
        if (res.all_routes && res.all_routes.length > 0) {
          setRoutes(res.all_routes);
          setActiveRoute(res.all_routes[0]);
        }
      } catch (err) {
        console.error('Error fetching emergency route:', err);
      }
    };
    fetchOptimalRoute();
  }, [userLocation.lat, userLocation.lon, selectedEmergency, selectedZone]);

  // Real OSRM Road Route Calculation
  useEffect(() => {
    let isCancelled = false;
    async function calculateOSRM() {
      if (!selectedHospital) return;
      const res = await fetchOSRMRoute(
        userLocation.lat,
        userLocation.lon,
        selectedHospital.latitude,
        selectedHospital.longitude
      );
      if (!isCancelled) {
        setOsrmRoute(res);
      }
    }
    calculateOSRM();
    return () => {
      isCancelled = true;
    };
  }, [userLocation.lat, userLocation.lon, selectedHospital.id]);

  const handleSearchChange = (text: string) => {
    setSearchQuery(text);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    if (text.trim().length < 2) {
      setSearchResults([]);
      setShowResultsDropdown(false);
      return;
    }
    setIsSearching(true);
    searchTimeoutRef.current = setTimeout(async () => {
      const results = await searchOSMPlaces(text);
      setSearchResults(results);
      setIsSearching(false);
      setShowResultsDropdown(results.length > 0);
    }, 400);
  };

  const handleSelectSearchResult = (res: GeocodingResult) => {
    const lat = parseFloat(res.lat);
    const lon = parseFloat(res.lon);
    setShowResultsDropdown(false);
    setSearchQuery('');
    setUserLocation({
      lat,
      lon,
      address: res.display_name.split(', ').slice(0, 3).join(', '),
    });
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([lat, lon], 14, { duration: 1.5 });
    }
  };

  // Initialize Real Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [userLocation.lat, userLocation.lon],
      zoom: 14,
      zoomControl: false,
    });

    // 100% Free OpenStreetMap & ESRI World Street Map (Zero API Key, Zero Watermarks)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // Map click allows dragging / custom real point
    map.on('click', (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      setUserLocation({
        lat,
        lon: lng,
        address: `Custom Picked Location (${lat.toFixed(4)}°, ${lng.toFixed(4)}°)`
      });
    });

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Update Markers & Polylines on Map
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // 1. User Location Marker with Pulsing Red Radar
    if (userMarkerRef.current) map.removeLayer(userMarkerRef.current);
    if (accuracyCircleRef.current) map.removeLayer(accuracyCircleRef.current);

    const userIcon = L.divIcon({
      className: 'user-gps-marker',
      html: `
        <div style="position: relative; width: 36px; height: 36px; display: flex; items-center; justify-content: center;">
          <div style="position: absolute; width: 36px; height: 36px; border-radius: 50%; background: rgba(220, 38, 38, 0.25); animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
          <div style="width: 22px; height: 22px; border-radius: 50%; background: #DC2626; border: 3.5px solid #FFFFFF; box-shadow: 0 4px 14px rgba(220, 38, 38, 0.6); display: flex; align-items: center; justify-content: center;">
            <div style="width: 6px; height: 6px; border-radius: 50%; background: #FFFFFF;"></div>
          </div>
        </div>
      `,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
    });

    userMarkerRef.current = L.marker([userLocation.lat, userLocation.lon], { icon: userIcon })
      .bindPopup(`
        <div style="font-family: inherit; padding: 4px;">
          <div style="font-size: 11px; font-weight: 800; color: #DC2626;">📍 YOUR REAL LOCATION</div>
          <div style="font-size: 13px; font-weight: 700; color: #0F172A; margin-top: 2px;">${userLocation.address}</div>
          <div style="font-size: 10px; color: #059669; font-weight: 600; margin-top: 4px;">✓ GPS Signal Accuracy: ±${gpsAccuracy || 15}m</div>
        </div>
      `)
      .addTo(map);

    if (gpsAccuracy) {
      accuracyCircleRef.current = L.circle([userLocation.lat, userLocation.lon], {
        radius: gpsAccuracy,
        color: '#DC2626',
        fillColor: '#EF4444',
        fillOpacity: 0.1,
        weight: 1,
      }).addTo(map);
    }

    // 2. Hospital Destination Marker
    if (hospMarkerRef.current) map.removeLayer(hospMarkerRef.current);
    if (selectedHospital) {
      const hospIcon = L.divIcon({
        className: 'dest-hosp-marker',
        html: `
          <div style="
            background: #DC2626;
            color: #FFFFFF;
            border: 2px solid #FFFFFF;
            border-radius: 10px;
            padding: 5px 8px;
            box-shadow: 0 6px 18px rgba(220, 38, 38, 0.35);
            font-size: 12px;
            font-weight: 800;
            display: flex;
            align-items: center;
            gap: 5px;
            white-space: nowrap;
          ">
            <span>🏥</span>
            <span>${selectedHospital.name}</span>
            <span style="background: rgba(255,255,255,0.25); padding: 1px 4px; border-radius: 4px; font-size: 10px; font-family: monospace;">
              ${(selectedHospital as any).available_icu_beds ?? selectedHospital.icu_beds_free ?? 12} ICU
            </span>
          </div>
        `,
        iconSize: [160, 32],
        iconAnchor: [80, 16],
      });

      hospMarkerRef.current = L.marker([selectedHospital.latitude, selectedHospital.longitude], { icon: hospIcon })
        .bindPopup(`
          <div style="font-family: inherit; padding: 4px;">
            <div style="font-size: 13px; font-weight: 800; color: #0F172A;">${selectedHospital.name}</div>
            <div style="font-size: 11px; color: #64748B;">${selectedHospital.district}</div>
            <div style="font-size: 11px; color: #DC2626; font-weight: 700; margin-top: 4px;">
              Emergency Direct Line: ${selectedHospital.contact}
            </div>
          </div>
        `)
        .addTo(map);
    }

    // 3. Clear Road Routing Polyline (Prefer real OSRM road geometry)
    if (glowPolylineRef.current) map.removeLayer(glowPolylineRef.current);
    if (routePolylineRef.current) map.removeLayer(routePolylineRef.current);

    const latlngs: [number, number][] =
      osrmRoute && osrmRoute.coordinates.length > 0
        ? osrmRoute.coordinates
        : activeRoute?.coordinates || [];

    if (latlngs.length > 0) {
      glowPolylineRef.current = L.polyline(latlngs, {
        color: '#EF4444',
        weight: 10,
        opacity: 0.3,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(map);

      routePolylineRef.current = L.polyline(latlngs, {
        color: '#DC2626',
        weight: 5.5,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(map);

      try {
        map.fitBounds(routePolylineRef.current.getBounds(), { padding: [60, 60], maxZoom: 15 });
      } catch (e) {
        // bounds error fallback
      }
    }
  }, [userLocation, selectedHospital, activeRoute, osrmRoute, gpsAccuracy]);

  // Turn-by-Turn Simulation Timer
  useEffect(() => {
    let interval: any = null;
    if (isNavigating) {
      interval = setInterval(() => {
        setCurrentStepIndex((prev) => (prev < turnSteps.length - 1 ? prev + 1 : prev));
      }, 5000);
    } else {
      setCurrentStepIndex(0);
    }
    return () => clearInterval(interval);
  }, [isNavigating]);

  // Handle Quick Obstruction Report to Police
  const handleReportObstruction = (type: string) => {
    const mockIncident: RoadHazardIncident = {
      id: `CITIZEN-${Date.now()}`,
      type: type === 'PARKING' ? 'ILLEGAL_PARKING_OBSTRUCTION' : 'POTHOLE_CRUST_COLLAPSE',
      title: type === 'PARKING' ? 'Live Road Obstruction Reported by Ambulance Route User' : 'Severe Road Damage / Pothole on Emergency Route',
      severity: 'CRITICAL',
      locationName: `Near ${userLocation.address}`,
      latitude: userLocation.lat,
      longitude: userLocation.lon,
      description: 'Citizen driver on emergency transit reported vehicle/hazard obstructing green wave path.',
      legalSection: 'Section 194E Motor Vehicles Act - Clearance Ordered',
      responsibleAgency: 'Traffic Police Patrol Squad & GCC Flying Wing',
      status: 'DISPATCHED_TO_OFFICIALS',
      ticketId: `CIT-POL-${Math.floor(1000 + Math.random() * 9000)}`,
      etaMinutes: 4,
      detectedAt: 'Just now'
    };

    autoDispatchToOfficials(mockIncident);
    setObstructionReported(true);
    setTimeout(() => {
      setShowObstructionModal(false);
      setObstructionReported(false);
    }, 2500);
  };

  // Handle Share Location
  const handleShareLocation = () => {
    const url = `https://maps.google.com/?q=${userLocation.lat},${userLocation.lon}`;
    navigator.clipboard?.writeText(url);
    setShareSuccess(true);
    setTimeout(() => setShareSuccess(false), 3000);
  };

  return (
    <div className="min-h-screen bg-[#FAFAFC] text-slate-900 flex flex-col font-sans antialiased pb-12">
      {/* 1. Citizen Mobile/Desktop Navigation Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-red-100 shadow-sm px-4 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-red-600 to-rose-600 text-white flex items-center justify-center shadow-md shadow-red-600/30">
              <HeartPulse className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-slate-900 text-base tracking-tight">
                  Emergency Hospital Navigator
                </span>
                <span className="bg-red-600 text-white text-[9px] font-mono font-black px-2 py-0.5 rounded-full">
                  USER SOS MODE
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Direct Civilian Emergency Routing & 108 Priority Corridor
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Call 108 / 112 Emergency Button */}
            <a
              href="tel:108"
              className="bg-red-600 hover:bg-red-700 text-white font-black px-3.5 py-2 rounded-xl text-xs shadow-md shadow-red-600/25 flex items-center gap-1.5 transition-all hover:scale-105 active:scale-95"
            >
              <PhoneCall className="w-4 h-4 animate-bounce" />
              <span>Call 108 SOS</span>
            </a>

            {/* Back to Admin Control Button */}
            {onBackToAdmin && (
              <button
                onClick={onBackToAdmin}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs transition-all flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Admin Deck</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl w-full mx-auto px-4 py-5 space-y-5 flex-1">
        {/* 2. Real Location Pinpoint Card with GPS Auto-Detect */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-red-100 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-3 bg-red-50 text-red-600 rounded-xl border border-red-100 shrink-0">
              <MapPin className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold text-red-600 uppercase tracking-wider">
                  Real GPS Incident Origin
                </span>
                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.2 rounded-full border border-emerald-200">
                  Accuracy ±{gpsAccuracy || 15}m
                </span>
              </div>
              <h2 className="text-base font-black text-slate-900 mt-0.5">
                {userLocation.address}
              </h2>
              <p className="text-xs text-slate-500 font-mono mt-0.5">
                {userLocation.lat.toFixed(5)}° N, {userLocation.lon.toFixed(5)}° E &bull; Click anywhere on real map to change
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <button
              onClick={detectRealLocation}
              disabled={isLocating}
              className="flex-1 md:flex-initial px-4 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs border border-red-200 transition-all flex items-center justify-center gap-1.5"
            >
              <Crosshair className={`w-4 h-4 ${isLocating ? 'animate-spin' : ''}`} />
              <span>{isLocating ? 'Detecting GPS...' : 'Refetch My Location'}</span>
            </button>

            <button
              onClick={handleShareLocation}
              className="px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs border border-slate-200 transition-all flex items-center justify-center gap-1.5"
              title="Share GPS Coordinates with Family / Responders"
            >
              <Share2 className="w-4 h-4" />
              <span className="hidden sm:inline">{shareSuccess ? 'Link Copied!' : 'Share SOS Link'}</span>
            </button>
          </div>
        </div>

        {/* 3. City Zone Hospital Locator Ribbon */}
        <div className="bg-white rounded-2xl p-4 border border-red-100 shadow-md space-y-2.5">
          <div className="text-xs font-bold text-slate-800 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-red-700">
              <Building2 className="w-4 h-4" />
              Locate All Hospitals Across City & Regional Zones:
            </span>
            <span className="text-[10px] text-slate-500 font-mono">
              {hospitals.length} Facilities Active
            </span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
            {HOSPITAL_ZONES.map((zone) => {
              const isSelected = selectedZone === zone;
              return (
                <button
                  key={zone}
                  onClick={() => setSelectedZone(zone)}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-red-600 text-white shadow-md shadow-red-600/30'
                      : 'bg-slate-50 hover:bg-red-50 text-slate-700 border border-slate-200 hover:border-red-200'
                  }`}
                >
                  <span>{zone}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Emergency Medical Need Quick Triage */}
        <div className="bg-white rounded-2xl p-4 border border-red-100 shadow-md space-y-3">
          <div className="text-xs font-bold text-slate-800 flex items-center justify-between">
            <span>Select Nature of Medical Emergency (AI Matches Specialized Facility):</span>
            <span className="text-[10px] text-red-600 font-bold">1-Click Triage</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {[
              { id: 'CARDIAC', label: 'Heart Attack / Cardiac', icon: '🫀', color: 'red' },
              { id: 'TRAUMA_ACCIDENT', label: 'Severe Road Accident', icon: '🚨', color: 'rose' },
              { id: 'STROKE', label: 'Brain Stroke / Neuro', icon: '🧠', color: 'purple' },
              { id: 'RESPIRATORY', label: 'Oxygen / Breathing', icon: '🫁', color: 'blue' },
              { id: 'GENERAL_ER', label: 'General Emergency ICU', icon: '🏥', color: 'emerald' },
            ].map((triage) => {
              const isSelected = selectedEmergency === triage.id;
              return (
                <button
                  key={triage.id}
                  onClick={() => setSelectedEmergency(triage.id as EmergencyNeedType)}
                  className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                    isSelected
                      ? 'border-red-600 bg-red-50/90 shadow-md ring-2 ring-red-400'
                      : 'border-slate-200 bg-white hover:border-red-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xl mb-1.5">{triage.icon}</div>
                  <div className={`text-xs font-bold leading-tight ${isSelected ? 'text-red-950' : 'text-slate-800'}`}>
                    {triage.label}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Real Street Map Viewport with Turn-by-Turn GPS Navigation HUD */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Main Leaflet Real Map (8 cols) */}
          <div className="lg:col-span-8 bg-white rounded-2xl p-4 border border-red-100 shadow-md space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Navigation className="w-4 h-4 text-red-600" />
                  Real Street Navigation to {selectedHospital.name}
                </h3>
                <p className="text-[11px] text-slate-500">
                  OpenStreetMap road grid with live green wave transit polyline.
                </p>
              </div>

              {/* Start Live GPS Navigation Button */}
              <button
                onClick={() => setIsNavigating(!isNavigating)}
                className={`px-4 py-2 rounded-xl text-xs font-black shadow-md flex items-center gap-1.5 transition-all ${
                  isNavigating
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white animate-pulse'
                    : 'bg-red-600 hover:bg-red-700 text-white'
                }`}
              >
                <Compass className="w-4 h-4" />
                <span>{isNavigating ? 'LIVE NAVIGATION ACTIVE' : 'START TURN-BY-TURN'}</span>
              </button>
            </div>

            {/* Free OpenStreetMap Nominatim Live Search Bar */}
            <div className="relative">
              <div className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-red-200">
                <Search className="w-4 h-4 text-red-600 shrink-0" />
                <input
                  type="text"
                  placeholder="Search any street, area, or landmark in OpenStreetMap..."
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  onFocus={() => {
                    if (searchResults.length > 0) setShowResultsDropdown(true);
                  }}
                  className="w-full text-xs text-slate-800 placeholder-slate-400 bg-transparent border-none focus:outline-none"
                />
                {isSearching && <Loader2 className="w-3.5 h-3.5 text-red-600 animate-spin shrink-0" />}
                {searchQuery && !isSearching && (
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setSearchResults([]);
                      setShowResultsDropdown(false);
                    }}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Suggestions Dropdown */}
              {showResultsDropdown && searchResults.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-xl border border-red-100 shadow-xl overflow-hidden z-[1100] max-h-52 overflow-y-auto">
                  <div className="px-3 py-1 bg-red-50 text-[10px] font-mono font-bold text-red-700">
                    OPENSTREETMAP PLACES FOUND:
                  </div>
                  {searchResults.map((res) => (
                    <button
                      key={res.place_id}
                      onClick={() => handleSelectSearchResult(res)}
                      className="w-full px-3 py-2 text-left text-xs border-b border-slate-100 hover:bg-red-50/60 transition-colors flex items-start gap-2"
                    >
                      <MapPin className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                      <div className="truncate">
                        <div className="font-bold text-slate-900 truncate">
                          {res.display_name.split(',')[0]}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">{res.display_name}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Turn-by-turn Navigation Banner when Active */}
            {isNavigating && (
              <div className="bg-slate-900 text-white rounded-xl p-3.5 flex items-center justify-between gap-3 shadow-lg animate-in slide-in-from-top-2">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{turnSteps[currentStepIndex].icon}</span>
                  <div>
                    <div className="text-[10px] text-red-400 font-mono font-bold uppercase">
                      NEXT TURN IN {turnSteps[currentStepIndex].distance}
                    </div>
                    <div className="text-xs font-bold text-white">
                      {turnSteps[currentStepIndex].instruction}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[10px] text-slate-400">ETA</div>
                  <div className="text-base font-black text-red-400">
                    {Math.max(1, (activeRoute?.travel_time_min || 12) - currentStepIndex * 2)}m
                  </div>
                </div>
              </div>
            )}

            {/* Real Map Container */}
            <div ref={mapContainerRef} style={{ height: '480px', width: '100%' }} className="rounded-xl overflow-hidden border border-slate-200" />

            {/* Alternative Corridors Pill Selector */}
            {routes.length > 1 && (
              <div className="flex items-center gap-2 pt-1 text-xs overflow-x-auto pb-1">
                <span className="text-[10px] text-slate-500 font-bold uppercase shrink-0">Available Corridors:</span>
                {routes.map((rt) => (
                  <button
                    key={rt.route_id}
                    onClick={() => setActiveRoute(rt)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all shrink-0 ${
                      activeRoute?.route_id === rt.route_id
                        ? 'bg-red-600 text-white shadow-sm'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    {rt.name} &bull; {rt.travel_time_min} min
                  </button>
                ))}
              </div>
            )}

            {/* Route Summary Footer */}
            {activeRoute && (
              <div className="bg-red-50/70 p-3 rounded-xl border border-red-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse"></span>
                  <span className="font-bold text-red-950">
                    Active Corridor: {activeRoute.name} ({activeRoute.type})
                  </span>
                </div>
                <div className="flex items-center gap-4 font-mono">
                  <span>Time: <strong className="text-red-700 text-sm">{activeRoute.travel_time_min} min</strong></span>
                  <span>Distance: <strong className="text-slate-800">{activeRoute.distance_km} km</strong></span>
                  <span>Traffic: <strong className="text-emerald-700 capitalize">{activeRoute.traffic_level}</strong></span>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Nearest Emergency Hospitals & 1-Tap Obstruction Report (4 cols) */}
          <div className="lg:col-span-4 space-y-4">
            {/* Top Recommended Hospital Card */}
            <div className="bg-white rounded-2xl p-5 border border-red-200 shadow-md space-y-3 relative overflow-hidden">
              <div className="absolute top-0 right-0 bg-red-600 text-white text-[9px] font-black px-3 py-1 rounded-bl-xl font-mono">
                TOP AI RECOMMENDATION
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold text-red-600 uppercase tracking-wider">
                    Optimal Emergency Facility
                  </span>
                  <span className="text-[10px] bg-red-100 text-red-700 px-2 py-0.5 rounded-md font-bold">
                    {selectedHospital.zone || selectedHospital.district}
                  </span>
                </div>
                <h3 className="text-base font-black text-slate-900 mt-0.5">
                  {selectedHospital.name}
                </h3>
                <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                  <span className="text-emerald-700 font-bold">✓ {selectedHospital.trauma_level || 'Level 1 Apex Trauma'}</span>
                  <span>&bull;</span>
                  <span>{selectedHospital.ambulances_ready || 6} Ambulances Standby</span>
                </p>
              </div>

              {/* Bed & ICU Stats */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-red-50 p-2.5 rounded-xl border border-red-100">
                  <div className="text-[10px] text-red-700 font-bold">READY ICU BEDS</div>
                  <div className="text-lg font-black text-red-800 mt-0.5 font-mono">
                    {(selectedHospital as any)?.available_icu_beds ?? selectedHospital?.icu_beds_free ?? 12} BEDS
                  </div>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                  <div className="text-[10px] text-slate-500 font-bold">ESTIMATED ETA</div>
                  <div className="text-lg font-black text-slate-900 mt-0.5 font-mono">
                    {activeRoute?.travel_time_min || 12} MIN
                  </div>
                </div>
              </div>

              {/* Multi-Factor AI Score Breakdown */}
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-1.5 text-xs">
                <div className="flex items-center justify-between font-bold">
                  <span className="text-[10px] uppercase tracking-wider text-slate-600 flex items-center gap-1">
                    <SlidersHorizontal className="w-3 h-3 text-red-600" />
                    Multi-Factor Suitability Index
                  </span>
                  <span className="text-red-700 font-black font-mono">
                    {selectedHospital.factors?.overall_match_percentage || selectedHospital.suitability_score || 94.5}% Match
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1 text-[9px] font-mono text-center">
                  <div className="bg-white p-1 rounded border border-slate-100">
                    <span className="text-slate-400 block">TRANSIT</span>
                    <span className="font-bold text-slate-800">{selectedHospital.factors?.transit_time_score || 32}/35</span>
                  </div>
                  <div className="bg-white p-1 rounded border border-slate-100">
                    <span className="text-slate-400 block">ICU BEDS</span>
                    <span className="font-bold text-emerald-700">{selectedHospital.factors?.icu_readiness_score || 24}/25</span>
                  </div>
                  <div className="bg-white p-1 rounded border border-slate-100">
                    <span className="text-slate-400 block">TRAUMA</span>
                    <span className="font-bold text-red-700">{selectedHospital.factors?.trauma_capability_score || 15}/15</span>
                  </div>
                  <div className="bg-white p-1 rounded border border-slate-100">
                    <span className="text-slate-400 block">TRAFFIC</span>
                    <span className="font-bold text-blue-700">{selectedHospital.factors?.traffic_clearance_score || 9}/10</span>
                  </div>
                </div>
              </div>

              <div className="pt-2 space-y-2">
                {/* Official Inter-Agency Handover Button */}
                <button
                  onClick={handleAcknowledgeOfficials}
                  disabled={isAcknowledging}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-red-700 hover:from-red-700 hover:to-rose-800 text-white font-black text-xs flex items-center justify-center gap-2 shadow-md shadow-red-600/30 transition-all hover:scale-[1.02] active:scale-[0.98]"
                >
                  <Radio className={`w-4 h-4 ${isAcknowledging ? 'animate-spin' : 'animate-pulse'}`} />
                  <span>{isAcknowledging ? 'Broadcasting Handover...' : 'Acknowledge to Officials (Green Wave)'}</span>
                </button>

                <a
                  href={`tel:${selectedHospital.contact}`}
                  className="w-full py-2.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-800 font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-all"
                >
                  <PhoneCall className="w-4 h-4 text-red-600" />
                  <span>Call Hospital ER Bay ({selectedHospital.contact})</span>
                </a>

                <button
                  onClick={() => setIsNavigating(true)}
                  className="w-full py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold text-xs flex items-center justify-center gap-2 transition-all"
                >
                  <Navigation className="w-4 h-4 text-red-600" />
                  <span>Navigate to Emergency Bay Now</span>
                </button>
              </div>
            </div>

            {/* Other Nearby Hospitals across active Zone */}
            <div className="bg-white rounded-2xl p-4 border border-red-100 shadow-md space-y-3">
              <div className="text-xs font-bold text-slate-800 flex items-center justify-between">
                <span>Facilities in {selectedZone}:</span>
                <span className="text-[10px] text-slate-500">Tap to Switch</span>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {hospitals
                  .filter(h => h.id !== selectedHospital.id)
                  .map((hosp) => (
                    <button
                      key={hosp.id}
                      onClick={() => setSelectedHospital(hosp)}
                      className="w-full p-2.5 rounded-xl border border-slate-200 hover:border-red-200 bg-white hover:bg-slate-50 text-left transition-all flex items-center justify-between text-xs group"
                    >
                      <div>
                        <div className="font-bold text-slate-900 group-hover:text-red-700 transition-colors">
                          {hosp.name}
                        </div>
                        <div className="text-[10px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <span className="bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded font-mono">
                            {hosp.zone || hosp.district}
                          </span>
                          <span>&bull;</span>
                          <span>{hosp.distance_km || 4.2} km</span>
                          <span>&bull;</span>
                          <span className="text-emerald-700 font-bold">{(hosp as any).available_icu_beds ?? hosp.icu_beds_free ?? 12} ICU free</span>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-red-600 transition-colors" />
                    </button>
                  ))}
              </div>
            </div>

            {/* 1-Tap Road Obstruction Reporter for Drivers */}
            <div className="bg-gradient-to-br from-amber-500 to-orange-600 text-white rounded-2xl p-4 shadow-md space-y-2">
              <div className="flex items-center gap-2 font-bold text-xs">
                <ShieldAlert className="w-4 h-4" />
                <span>Road Blocked or Vehicle Refusing to Yield?</span>
              </div>
              <p className="text-[11px] text-amber-100 leading-relaxed">
                Report parked trucks, wrong-way drivers, or deep road damage on your route. Directly dispatches Traffic Police.
              </p>
              <button
                onClick={() => setShowObstructionModal(true)}
                className="w-full py-2 bg-white text-amber-900 font-bold text-xs rounded-xl shadow transition-all hover:bg-amber-50 flex items-center justify-center gap-1.5"
              >
                <span>Report Road Obstruction to Police</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Obstruction Reporting Modal */}
      {showObstructionModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-red-200 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-red-100 text-red-600 flex items-center justify-center">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Report Road Hazard Ahead</h3>
                  <p className="text-[11px] text-slate-500">Immediate dispatch to Greater Chennai Traffic Police</p>
                </div>
              </div>
              <button
                onClick={() => setShowObstructionModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            {obstructionReported ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <div className="font-bold text-emerald-900 text-sm">Police Patrol Dispatched!</div>
                <p className="text-xs text-emerald-700">
                  Traffic Interceptor assigned to clear the corridor. Thank you for keeping emergency lanes clear.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs">
                <button
                  onClick={() => handleReportObstruction('PARKING')}
                  className="w-full p-3 rounded-xl border border-slate-200 hover:border-red-500 hover:bg-red-50/50 text-left transition-all"
                >
                  <div className="font-bold text-slate-900">🚗 Illegal Parking / Vehicle Blocking Ambulance</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Triggers Section 194E violation ticket & immediate tow interceptor.
                  </div>
                </button>

                <button
                  onClick={() => handleReportObstruction('POTHOLE')}
                  className="w-full p-3 rounded-xl border border-slate-200 hover:border-amber-500 hover:bg-amber-50/50 text-left transition-all"
                >
                  <div className="font-bold text-slate-900">🕳️ Severe Pothole / Road Cave-in Ahead</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Alerts PWD emergency repair team and notifies following EMS units.
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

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
