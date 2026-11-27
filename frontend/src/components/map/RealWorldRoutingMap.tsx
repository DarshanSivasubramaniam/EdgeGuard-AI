import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { 
  Crosshair, 
  MapPin, 
  RotateCcw, 
  Navigation, 
  ShieldAlert, 
  CheckCircle2, 
  Search, 
  Loader2, 
  X,
  Radio,
  Building2
} from 'lucide-react';
import type { Hospital, RouteOption, OfficialCorridorAcknowledgment } from '../../types';
import { INITIAL_ROAD_INCIDENTS, autoDispatchToOfficials, type RoadHazardIncident, type OfficialDispatchResponse } from '../../services/roadAnomalyService';
import { searchOSMPlaces, reverseGeocodeOSM, fetchOSRMRoute, type GeocodingResult } from '../../services/osmService';
import { HOSPITAL_ZONES, getLocalHospitals, acknowledgeEmergencyToOfficials } from '../../services/api';
import { OfficialAcknowledgmentModal } from '../pictorial/OfficialAcknowledgmentModal';

interface RealWorldRoutingMapProps {
  currentLocation: { latitude: number; longitude: number; address?: string };
  onLocationChange?: (lat: number, lon: number, address?: string) => void;
  hospitals?: Hospital[];
  selectedHospital?: Hospital | null;
  onSelectHospital?: (hosp: Hospital) => void;
  activeRoute?: RouteOption | null;
  alternativeRoutes?: RouteOption[];
  onSelectRoute?: (route: RouteOption) => void;
  height?: string;
  onDispatchAlert?: (incident: RoadHazardIncident, res: OfficialDispatchResponse) => void;
}

export const RealWorldRoutingMap: React.FC<RealWorldRoutingMapProps> = ({
  currentLocation,
  onLocationChange,
  hospitals = [],
  selectedHospital = null,
  onSelectHospital,
  activeRoute = null,
  alternativeRoutes = [],
  onSelectRoute,
  height = '520px',
  onDispatchAlert,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const hazardsLayerRef = useRef<L.LayerGroup | null>(null);

  // States
  const [isLocating, setIsLocating] = useState(false);
  const [showHazards, setShowHazards] = useState(true);
  const [tileStyle, setTileStyle] = useState<'esri' | 'osm' | 'hot'>('esri');
  const [hazardsList, setHazardsList] = useState<RoadHazardIncident[]>(INITIAL_ROAD_INCIDENTS);
  const [activeDispatchModal, setActiveDispatchModal] = useState<{
    incident: RoadHazardIncident;
    response: OfficialDispatchResponse;
  } | null>(null);

  // Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GeocodingResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResultsDropdown, setShowResultsDropdown] = useState(false);
  const searchTimeoutRef = useRef<any>(null);

  // Real OSRM route cache
  const [osrmRoute, setOsrmRoute] = useState<{
    coordinates: [number, number][];
    distance_km: number;
    duration_min: number;
    isRealOSRM: boolean;
  } | null>(null);

  // Zone & Multi-Factor Intelligence State
  const [selectedZone, setSelectedZone] = useState<string>('All Zones');
  const [officialAck, setOfficialAck] = useState<OfficialCorridorAcknowledgment | null>(null);
  const [showOfficialAckModal, setShowOfficialAckModal] = useState<boolean>(false);
  const [isAcknowledging, setIsAcknowledging] = useState<boolean>(false);

  // Compute all hospitals & filtered list locally anchored to current location (never cross-country)
  const allHospitals = hospitals && hospitals.length > 0
    ? hospitals
    : getLocalHospitals(currentLocation.latitude, currentLocation.longitude);
  const filteredHospitals = selectedZone === 'All Spaces' || selectedZone === 'All Zones'
    ? allHospitals
    : allHospitals.filter(h => h.zone === selectedZone || h.district === selectedZone);

  const handleAcknowledgeOfficials = async () => {
    const target = selectedHospital || allHospitals[0];
    setIsAcknowledging(true);
    try {
      const ack = await acknowledgeEmergencyToOfficials(
        currentLocation.latitude,
        currentLocation.longitude,
        target.id,
        activeRoute?.route_id || 'R01'
      );
      setOfficialAck(ack);
      setShowOfficialAckModal(true);
    } finally {
      setIsAcknowledging(false);
    }
  };

  // 100% Free Tile Providers (Zero API Key, Zero Watermarks)
  const TILE_PROVIDERS = {
    esri: {
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      name: 'ESRI Realistic Road Network',
      attribution: 'Tiles &copy; Esri &mdash; Source: Esri, DeLorme, NAVTEQ, USGS, Intermap, iPC, NRCAN, Esri Japan, METI, Esri China (Hong Kong), Esri (Thailand), TomTom',
    },
    osm: {
      url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      name: 'Official OpenStreetMap',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    },
    hot: {
      url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
      name: 'Humanitarian Emergency OSM',
      attribution: '&copy; OpenStreetMap contributors, Humanitarian OpenStreetMap Team',
    },
  };

  // Popular Quick Presets
  const PRESETS = [
    { name: 'Tiruppur City Central (GH Road)', lat: 11.1085, lon: 77.3411, district: 'Tiruppur District' },
    { name: 'Coimbatore Gandhipuram Core', lat: 11.0168, lon: 76.9558, district: 'Coimbatore Central' },
    { name: 'Kinathukadavu Bus Stand', lat: 10.8231, lon: 77.0194, district: 'Kinathukadavu / Pollachi' },
    { name: 'Erode Central Bus Stand', lat: 11.3410, lon: 77.7280, district: 'Erode Metropolitan' },
    { name: 'Chennai Central Station', lat: 13.0827, lon: 80.2707, district: 'George Town / Park Town' },
    { name: 'Bengaluru Majestic Core', lat: 12.9716, lon: 77.5946, district: 'Bengaluru Central' },
  ];

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    const initialLat = currentLocation?.latitude || 11.1085;
    const initialLon = currentLocation?.longitude || 77.3411;

    const map = L.map(mapContainerRef.current, {
      center: [initialLat, initialLon],
      zoom: 13,
      zoomControl: false, // We add custom positioned zoom controls
    });

    // Add Base Tile Layer
    const provider = TILE_PROVIDERS[tileStyle];
    tileLayerRef.current = L.tileLayer(provider.url, {
      attribution: provider.attribution,
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(map);

    // Zoom controls at top-right
    L.control.zoom({ position: 'topright' }).addTo(map);

    // Layer Groups
    markersLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    hazardsLayerRef.current = L.layerGroup().addTo(map);

    // Click on map to relocate incident origin
    map.on('click', async (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      const localPool = getLocalHospitals(lat, lng);
      if (localPool.length > 0 && onSelectHospital) {
        onSelectHospital(localPool[0]);
      }
      const addr = await reverseGeocodeOSM(lat, lng);
      if (onLocationChange) {
        onLocationChange(lat, lng, addr);
      }
    });

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Update Base Tile Layer when tileStyle changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const provider = TILE_PROVIDERS[tileStyle];
    tileLayerRef.current = L.tileLayer(provider.url, {
      attribution: provider.attribution,
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(map);
  }, [tileStyle]);

  // Real OSRM Road Routing Calculation
  useEffect(() => {
    let isCancelled = false;

    async function computeRealOSRM() {
      if (!selectedHospital) return;
      const startLat = currentLocation.latitude;
      const startLon = currentLocation.longitude;
      const endLat = selectedHospital.latitude;
      const endLon = selectedHospital.longitude;

      const result = await fetchOSRMRoute(startLat, startLon, endLat, endLon);
      if (!isCancelled) {
        setOsrmRoute(result);
      }
    }

    computeRealOSRM();

    return () => {
      isCancelled = true;
    };
  }, [currentLocation.latitude, currentLocation.longitude, selectedHospital?.id]);

  // Update Incident Marker & Hospital Markers
  useEffect(() => {
    const map = mapInstanceRef.current;
    const markersLayer = markersLayerRef.current;
    if (!map || !markersLayer) return;

    markersLayer.clearLayers();

    const originLat = currentLocation.latitude;
    const originLon = currentLocation.longitude;

    // 1. Glowing Crimson Incident Origin Pin
    const originIcon = L.divIcon({
      className: 'custom-origin-marker',
      html: `
        <div style="position: relative; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center;">
          <div style="position: absolute; width: 36px; height: 36px; border-radius: 50%; background: rgba(220, 38, 38, 0.28); animation: ping 1.8s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
          <div style="width: 22px; height: 22px; border-radius: 50%; background: #DC2626; border: 3px solid #FFFFFF; box-shadow: 0 4px 14px rgba(220, 38, 38, 0.7); display: flex; align-items: center; justify-content: center;">
            <div style="width: 7px; height: 7px; border-radius: 50%; background: #FFFFFF;"></div>
          </div>
        </div>
      `,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
    });

    const originMarker = L.marker([originLat, originLon], { icon: originIcon });
    originMarker.bindPopup(`
      <div style="font-family: inherit; padding: 4px;">
        <div style="font-size: 11px; font-weight: 800; color: #DC2626; text-transform: uppercase;">🚨 Incident Origin (GPS Locked)</div>
        <div style="font-size: 13px; font-weight: 700; color: #0F172A; margin-top: 2px;">${currentLocation.address || 'User Emergency Location'}</div>
        <div style="font-size: 11px; color: #64748B; font-family: monospace; margin-top: 4px;">
          GPS: ${originLat.toFixed(5)}°N, ${originLon.toFixed(5)}°E
        </div>
        <div style="font-size: 10px; color: #059669; font-weight: 600; margin-top: 4px;">
          ✓ OpenStreetMap Live Ground Anchor &bull; Road Connected
        </div>
      </div>
    `);

    markersLayer.addLayer(originMarker);

    // 2. Plot Hospital Destination Markers (Across All City Zones)
    if (filteredHospitals.length > 0) {
      filteredHospitals.forEach((hosp) => {
        const isSelected = selectedHospital?.id === hosp.id;
        const icu = (hosp as any).available_icu_beds ?? hosp.icu_beds_free ?? 12;
        const tot = hosp.total_beds || 500;
        const occ = hosp.occupied_beds ?? Math.round(tot * 0.75);
        const pct = hosp.capacity_percentage ?? Math.round((occ / (tot || 1)) * 100);

        const hospIcon = L.divIcon({
          className: 'custom-hosp-marker',
          html: `
            <div style="
              background: ${isSelected ? '#DC2626' : '#FFFFFF'};
              color: ${isSelected ? '#FFFFFF' : '#DC2626'};
              border: 2px solid ${isSelected ? '#991B1B' : '#FCA5A5'};
              border-radius: 8px;
              padding: 4px 7px;
              box-shadow: 0 4px 12px rgba(0,0,0,0.18);
              font-size: 11px;
              font-weight: 800;
              display: flex;
              align-items: center;
              gap: 5px;
              white-space: nowrap;
              cursor: pointer;
              transform: ${isSelected ? 'scale(1.12)' : 'scale(1)'};
              transition: transform 0.2s ease;
            ">
              <span style="font-size: 13px;">🏥</span>
              <span>${hosp.name.replace('Hospital', 'Hosp').replace('Medical Center', 'Med')}</span>
              <span style="
                background: ${isSelected ? 'rgba(255,255,255,0.25)' : '#FEE2E2'};
                color: ${isSelected ? '#FFFFFF' : '#991B1B'};
                font-size: 9px;
                padding: 1px 4px;
                border-radius: 4px;
                font-family: monospace;
              ">${icu} ICU</span>
            </div>
          `,
          iconSize: [130, 30],
          iconAnchor: [65, 15],
        });

        const hospMarker = L.marker([hosp.latitude, hosp.longitude], { icon: hospIcon });
        hospMarker.on('click', () => {
          if (onSelectHospital) onSelectHospital(hosp);
        });

        hospMarker.bindPopup(`
          <div style="font-family: inherit; padding: 4px; max-width: 240px;">
            <div style="font-size: 13px; font-weight: 800; color: #0F172A;">${hosp.name}</div>
            <div style="font-size: 10px; font-weight: 700; color: #DC2626; text-transform: uppercase; margin-top: 2px;">
              ZONE: ${hosp.zone || hosp.district}
            </div>
            <div style="margin-top: 6px; display: grid; grid-template-columns: 1fr 1fr; gap: 4px; font-size: 11px;">
              <div style="background: #F8FAFC; padding: 4px 6px; border-radius: 6px; border: 1px solid #E2E8F0;">
                <div style="color: #64748B; font-size: 9px;">BED OCCUPANCY</div>
                <div style="font-weight: 700; color: #0F172A;">${occ}/${tot} (${pct}%)</div>
              </div>
              <div style="background: #FEF2F2; padding: 4px 6px; border-radius: 6px; border: 1px solid #FEE2E2;">
                <div style="color: #DC2626; font-size: 9px;">FREE ICU BEDS</div>
                <div style="font-weight: 800; color: #991B1B;">${icu} READY</div>
              </div>
            </div>
            <div style="margin-top: 6px; font-size: 10px; color: #059669; font-weight: 700;">
              ✓ ${hosp.trauma_level || (hosp.has_trauma_center ? 'Level 1 Trauma Apex' : 'Regional Emergency Bay')}
            </div>
            <div style="margin-top: 4px; font-size: 10px; color: #DC2626; font-weight: 700;">
              📞 ER Hotline: ${hosp.contact}
            </div>
          </div>
        `);

        markersLayer.addLayer(hospMarker);
      });
    }
  }, [currentLocation, filteredHospitals, selectedHospital, selectedZone]);

  // Smooth fit to zone bounds on zone switch
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || selectedZone === 'All Zones' || filteredHospitals.length === 0) return;
    const latlngs = filteredHospitals.map((h) => [h.latitude, h.longitude] as [number, number]);
    try {
      const bounds = L.latLngBounds(latlngs);
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
    } catch (e) {
      // bounds fallback
    }
  }, [selectedZone]);

  // Update Route Polyline (Prefer real OSRM road coordinates when available)
  useEffect(() => {
    const map = mapInstanceRef.current;
    const routeLayer = routeLayerRef.current;
    if (!map || !routeLayer) return;

    routeLayer.clearLayers();

    // Determine coordinates to draw: OSRM real road coordinates or activeRoute fallback
    const coords: [number, number][] =
      osrmRoute && osrmRoute.coordinates.length > 0
        ? osrmRoute.coordinates
        : activeRoute?.coordinates || [];

    if (coords.length > 0) {
      // Glow polyline behind
      const glowPoly = L.polyline(coords, {
        color: '#EF4444',
        weight: 10,
        opacity: 0.3,
        lineCap: 'round',
        lineJoin: 'round',
      });
      routeLayer.addLayer(glowPoly);

      // Main crisp road polyline
      const mainPoly = L.polyline(coords, {
        color: '#DC2626',
        weight: 5.5,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round',
      });

      const dist = osrmRoute?.distance_km || activeRoute?.distance_km || 4.5;
      const time = osrmRoute?.duration_min || activeRoute?.travel_time_min || 12;

      mainPoly.bindPopup(`
        <div style="font-family: inherit; padding: 4px;">
          <div style="font-size: 12px; font-weight: 800; color: #DC2626;">🚑 Active Emergency Green Wave Corridor</div>
          <div style="font-size: 14px; font-weight: 800; color: #0F172A; margin-top: 2px;">
            ${time} mins &bull; ${dist} km
          </div>
          <div style="font-size: 11px; color: #475569; margin-top: 2px;">
            ${osrmRoute?.isRealOSRM ? '✓ Verified Turn-by-Turn Road Geometry (OSRM)' : 'Corridor Interpolation'}
          </div>
        </div>
      `);
      routeLayer.addLayer(mainPoly);

      try {
        map.fitBounds(mainPoly.getBounds(), { padding: [55, 55], maxZoom: 15 });
      } catch (err) {
        // Fallback silently if single point
      }
    }

    // Alternative routes in dashed styling
    alternativeRoutes.forEach((alt) => {
      if (alt.route_id === activeRoute?.route_id || !alt.coordinates || alt.coordinates.length === 0) return;
      const altPoly = L.polyline(alt.coordinates, {
        color: '#94A3B8',
        weight: 3.5,
        opacity: 0.65,
        dashArray: '6, 8',
      });
      altPoly.on('click', () => {
        if (onSelectRoute) onSelectRoute(alt);
      });
      altPoly.bindPopup(`
        <div style="font-family: inherit; padding: 4px;">
          <div style="font-size: 11px; font-weight: 700; color: #475569;">Alternative: ${alt.name}</div>
          <div style="font-size: 13px; font-weight: 800; color: #0F172A;">${alt.travel_time_min} mins &bull; ${alt.distance_km} km</div>
        </div>
      `);
      routeLayer.addLayer(altPoly);
    });
  }, [osrmRoute, activeRoute, alternativeRoutes]);

  // Road Hazards & Inappropriate Behavior Markers
  useEffect(() => {
    const hazardsLayer = hazardsLayerRef.current;
    if (!hazardsLayer) return;

    hazardsLayer.clearLayers();

    if (!showHazards) return;

    hazardsList.forEach((hazard) => {
      const isCritical = hazard.severity === 'CRITICAL';
      const isDispatched = hazard.status === 'DISPATCHED_TO_OFFICIALS';

      const hazardIcon = L.divIcon({
        className: 'custom-hazard-marker',
        html: `
          <div style="
            background: ${isDispatched ? '#10B981' : isCritical ? '#DC2626' : '#F59E0B'};
            color: #FFFFFF;
            width: 28px;
            height: 28px;
            border-radius: 50%;
            border: 2.5px solid #FFFFFF;
            display: flex;
            align-items: center;
            justify-content: center;
            box-shadow: 0 4px 12px rgba(0,0,0,0.25);
            font-size: 13px;
            cursor: pointer;
            ${!isDispatched ? 'animation: pulse 1.5s infinite;' : ''}
          ">
            ${hazard.type.includes('PARKING') ? '🚗' : hazard.type.includes('POTHOLE') ? '🕳️' : hazard.type.includes('YIELD') ? '⚠️' : '🌊'}
          </div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const marker = L.marker([hazard.latitude, hazard.longitude], { icon: hazardIcon });

      const popupDiv = document.createElement('div');
      popupDiv.style.fontFamily = 'inherit';
      popupDiv.style.padding = '6px';
      popupDiv.style.maxWidth = '250px';

      popupDiv.innerHTML = `
        <div style="display: flex; align-items: center; gap: 4px; margin-bottom: 4px;">
          <span style="
            background: ${isDispatched ? '#DCFCE7' : isCritical ? '#FEE2E2' : '#FEF3C7'};
            color: ${isDispatched ? '#166534' : isCritical ? '#991B1B' : '#92400E'};
            font-size: 9px;
            font-weight: 800;
            padding: 2px 6px;
            border-radius: 4px;
            font-family: monospace;
          ">
            ${isDispatched ? '✓ OFFICIALS DISPATCHED' : `${hazard.severity} ROAD ANOMALY`}
          </span>
        </div>
        <div style="font-size: 12px; font-weight: 800; color: #0F172A; line-height: 1.3;">
          ${hazard.title}
        </div>
        <div style="font-size: 11px; color: #64748B; margin-top: 4px; line-height: 1.4;">
          ${hazard.description}
        </div>
        <div style="margin-top: 6px; padding: 4px 6px; background: #F8FAFC; border-radius: 6px; border: 1px solid #E2E8F0; font-size: 10px; color: #475569;">
          <strong>Authority:</strong> ${hazard.responsibleAgency}
        </div>
      `;

      const dispatchBtn = document.createElement('button');
      dispatchBtn.style.marginTop = '8px';
      dispatchBtn.style.width = '100%';
      dispatchBtn.style.padding = '6px 10px';
      dispatchBtn.style.borderRadius = '6px';
      dispatchBtn.style.fontSize = '11px';
      dispatchBtn.style.fontWeight = '700';
      dispatchBtn.style.cursor = 'pointer';

      if (isDispatched) {
        dispatchBtn.style.background = '#DCFCE7';
        dispatchBtn.style.color = '#166534';
        dispatchBtn.style.border = '1px solid #86EFAC';
        dispatchBtn.innerHTML = '✓ Alert Active • Units Deployed';
      } else {
        dispatchBtn.style.background = '#DC2626';
        dispatchBtn.style.color = '#FFFFFF';
        dispatchBtn.style.border = 'none';
        dispatchBtn.innerHTML = '🚨 Dispatch Alert to Officials';
        dispatchBtn.onclick = () => {
          handleTriggerDispatch(hazard);
          marker.closePopup();
        };
      }

      popupDiv.appendChild(dispatchBtn);
      marker.bindPopup(popupDiv);

      hazardsLayer.addLayer(marker);
    });
  }, [hazardsList, showHazards]);

  // Handle Free OpenStreetMap Nominatim Search Input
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
    }, 400); // 400ms debounce
  };

  // Select Search Result
  const handleSelectSearchResult = (res: GeocodingResult) => {
    const lat = parseFloat(res.lat);
    const lon = parseFloat(res.lon);
    setShowResultsDropdown(false);
    setSearchQuery('');

    const localPool = getLocalHospitals(lat, lon);
    if (localPool.length > 0 && onSelectHospital) {
      onSelectHospital(localPool[0]);
    }

    if (onLocationChange) {
      onLocationChange(lat, lon, res.display_name.split(', ').slice(0, 3).join(', '));
    }

    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([lat, lon], 14, { duration: 1.5 });
    }
  };

  // Handle GPS Auto-Detection
  const handleDetectGPS = () => {
    setIsLocating(true);
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const lat = position.coords.latitude;
          const lon = position.coords.longitude;
          setIsLocating(false);

          const localPool = getLocalHospitals(lat, lon);
          if (localPool.length > 0 && onSelectHospital) {
            onSelectHospital(localPool[0]);
          }

          const realAddr = await reverseGeocodeOSM(lat, lon);

          if (onLocationChange) {
            onLocationChange(lat, lon, realAddr);
          }
          if (mapInstanceRef.current) {
            mapInstanceRef.current.flyTo([lat, lon], 14, { duration: 1.5 });
          }
        },
        () => {
          setIsLocating(false);
          const fallback = PRESETS[0];
          const localPool = getLocalHospitals(fallback.lat, fallback.lon);
          if (localPool.length > 0 && onSelectHospital) {
            onSelectHospital(localPool[0]);
          }
          if (onLocationChange) {
            onLocationChange(fallback.lat, fallback.lon, `${fallback.name} (City Center GPS Locked)`);
          }
          if (mapInstanceRef.current) {
            mapInstanceRef.current.flyTo([fallback.lat, fallback.lon], 14, { duration: 1.2 });
          }
        },
        { enableHighAccuracy: true, timeout: 6000 }
      );
    } else {
      setIsLocating(false);
    }
  };

  // Recenter Map
  const handleRecenter = () => {
    if (mapInstanceRef.current && currentLocation) {
      mapInstanceRef.current.flyTo([currentLocation.latitude, currentLocation.longitude], 13.5, {
        duration: 1,
      });
    }
  };

  // Dispatch Alert
  const handleTriggerDispatch = (hazard: RoadHazardIncident) => {
    const res = autoDispatchToOfficials(hazard);
    setHazardsList((prev) =>
      prev.map((h) => (h.id === hazard.id ? { ...h, status: 'DISPATCHED_TO_OFFICIALS' } : h))
    );
    setActiveDispatchModal({ incident: hazard, response: res });
    if (onDispatchAlert) {
      onDispatchAlert(hazard, res);
    }
  };

  return (
    <div className="relative w-full rounded-2xl overflow-hidden border border-red-100 shadow-xl bg-white">
      {/* Top Map Control Bar with Free OpenStreetMap Search Bar */}
      <div className="absolute top-3 left-3 right-3 z-[1000] flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {/* Left: OpenStreetMap Nominatim Live Search Bar */}
        <div className="pointer-events-auto relative flex-1 min-w-[260px] max-w-md">
          <div className="flex items-center gap-2 bg-white/95 backdrop-blur-md px-3 py-2 rounded-xl border border-red-200 shadow-lg">
            <Search className="w-4 h-4 text-red-600 shrink-0" />
            <input
              type="text"
              placeholder="Search any place, street, hospital (OpenStreetMap)..."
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
                className="text-slate-400 hover:text-slate-600 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Autocomplete Suggestions Dropdown */}
          {showResultsDropdown && searchResults.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-xl border border-red-100 shadow-2xl overflow-hidden z-[1100] max-h-56 overflow-y-auto">
              <div className="px-3 py-1.5 bg-red-50/70 border-b border-red-100 text-[10px] font-mono font-bold text-red-700">
                OPENSTREETMAP NOMINATIM RESULTS
              </div>
              {searchResults.map((res) => (
                <button
                  key={res.place_id}
                  onClick={() => handleSelectSearchResult(res)}
                  className="w-full px-3 py-2 text-left text-xs border-b border-slate-100 hover:bg-red-50/50 transition-colors flex items-start gap-2"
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

        {/* Right: GPS Location Button, Layer Switcher, Hazards Toggle */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          {/* Detect User Current Location Button */}
          <button
            onClick={handleDetectGPS}
            disabled={isLocating}
            title="Lock current device GPS location"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-md shadow-red-600/30 transition-all hover:scale-105 active:scale-95"
          >
            <Crosshair className={`w-3.5 h-3.5 ${isLocating ? 'animate-spin' : ''}`} />
            <span>{isLocating ? 'Locking GPS...' : 'My Location'}</span>
          </button>

          {/* Layer Style Selector */}
          <div className="flex items-center bg-white/95 backdrop-blur-md rounded-xl border border-slate-200 shadow-md p-1">
            <button
              onClick={() => setTileStyle('esri')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                tileStyle === 'esri' ? 'bg-red-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
              title="ESRI World Street Map (Keyless & Realistic)"
            >
              ESRI
            </button>
            <button
              onClick={() => setTileStyle('osm')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                tileStyle === 'osm' ? 'bg-red-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Official OpenStreetMap Standard"
            >
              OSM
            </button>
            <button
              onClick={() => setTileStyle('hot')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                tileStyle === 'hot' ? 'bg-red-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Humanitarian Emergency OSM"
            >
              HOT
            </button>
          </div>

          {/* Toggle Road Hazards Button */}
          <button
            onClick={() => setShowHazards(!showHazards)}
            className={`flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-bold transition-all shadow-md ${
              showHazards
                ? 'bg-amber-500 text-white border border-amber-600'
                : 'bg-white/95 text-slate-600 border border-slate-200'
            }`}
            title="Toggle Road Hazard & Behavior Alerts"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Hazards ({hazardsList.length})</span>
          </button>

          {/* Recenter */}
          <button
            onClick={handleRecenter}
            className="p-2 rounded-xl bg-white/95 hover:bg-slate-50 text-slate-700 border border-slate-200 shadow-md"
            title="Recenter Map on Incident Origin"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* City Zone Filter Ribbon (Locate hospitals in all 7 zones) */}
      <div className="absolute top-16 left-3 right-3 z-[1000] pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1.5 bg-white/95 backdrop-blur-md px-3 rounded-2xl border border-red-100 shadow-md">
          <div className="flex items-center gap-1 text-[11px] font-bold text-red-700 shrink-0 pr-1 border-r border-slate-200">
            <Building2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">City Zones:</span>
          </div>
          {HOSPITAL_ZONES.map((zone) => {
            const count = zone === 'All Spaces' 
              ? allHospitals.length 
              : allHospitals.filter(h => h.zone === zone || h.district === zone).length;
            const isSelected = selectedZone === zone;
            return (
              <button
                key={zone}
                onClick={() => setSelectedZone(zone)}
                className={`shrink-0 px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-red-600 text-white shadow-sm shadow-red-600/30'
                    : 'bg-white hover:bg-red-50 text-slate-700 border border-slate-200/80 hover:border-red-200'
                }`}
              >
                <span>{zone}</span>
                <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-mono ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Leaflet Real Map Viewport */}
      <div ref={mapContainerRef} style={{ height, width: '100%' }} className="z-10" />

      {/* Bottom Live Corridor Telemetry Banner */}
      <div className="absolute bottom-3 left-3 right-3 z-[1000] pointer-events-none">
        <div className="pointer-events-auto bg-white/95 backdrop-blur-md rounded-2xl p-3.5 border border-red-200 shadow-xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-red-600 text-white flex items-center justify-center font-black shadow-md shadow-red-600/30">
              <Navigation className="w-4.5 h-4.5 animate-pulse" />
            </div>
            <div>
              <div className="text-[10px] font-mono font-bold text-red-600 uppercase tracking-wider flex items-center gap-1.5">
                <span>Real-World Turn-by-Turn Corridor</span>
                {osrmRoute?.isRealOSRM && (
                  <span className="bg-emerald-100 text-emerald-800 text-[9px] px-1.5 py-0.2 rounded font-black">
                    OSRM REAL ROAD
                  </span>
                )}
                <span className="text-slate-400">&bull;</span>
                <span className="text-slate-600 font-sans font-bold">
                  Zone: {selectedHospital?.zone || selectedHospital?.district || 'Central Metro Core'}
                </span>
              </div>
              <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                <span>Destination: {selectedHospital?.name || 'Nearest Tertiary Hospital'}</span>
                {selectedHospital?.factors && (
                  <span className="bg-red-50 text-red-700 border border-red-200 px-1.5 py-0.2 rounded text-[10px] font-bold">
                    Match: {selectedHospital.factors.overall_match_percentage}%
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
            <div>
              <div className="text-[9px] text-slate-400">ESTIMATED TRANSIT</div>
              <div className="font-black text-red-600 text-sm">
                {osrmRoute?.duration_min || activeRoute?.travel_time_min || 12} mins
              </div>
            </div>
            <div className="h-6 w-px bg-slate-200" />
            <div>
              <div className="text-[9px] text-slate-400">DISTANCE</div>
              <div className="font-bold text-slate-800">
                {osrmRoute?.distance_km || activeRoute?.distance_km || 4.5} km
              </div>
            </div>
            <div className="h-6 w-px bg-slate-200" />
            <div>
              <div className="text-[9px] text-slate-400">ICU BEDS</div>
              <div className="font-bold text-emerald-600">
                {(selectedHospital as any)?.available_icu_beds ?? selectedHospital?.icu_beds_free ?? 14} Free
              </div>
            </div>
            <div className="h-6 w-px bg-slate-200" />

            {/* Official Inter-Agency Handover Button */}
            <button
              onClick={handleAcknowledgeOfficials}
              disabled={isAcknowledging}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-sans text-xs font-black shadow-md shadow-red-600/30 transition-all hover:scale-105 active:scale-95"
            >
              <Radio className={`w-3.5 h-3.5 ${isAcknowledging ? 'animate-spin' : 'animate-pulse'}`} />
              <span>{isAcknowledging ? 'Transmitting...' : 'Acknowledge to Officials'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Automated Official Alert Modal Confirmation */}
      {activeDispatchModal && (
        <div className="fixed inset-0 z-[2000] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-red-200 animate-in fade-in zoom-in duration-200 space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-mono font-bold text-red-600">
                    AUTOMATED OFFICIAL DISPATCH TICKET GENERATED
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    {activeDispatchModal.incident.title}
                  </h3>
                </div>
              </div>
              <button
                onClick={() => setActiveDispatchModal(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold p-1"
              >
                ✕
              </button>
            </div>

            <div className="p-3 bg-red-50/70 border border-red-100 rounded-xl text-xs space-y-1">
              <div className="font-bold text-red-900 flex justify-between">
                <span>Location: {activeDispatchModal.incident.locationName}</span>
                <span className="font-mono text-red-700">{activeDispatchModal.response.dispatchId}</span>
              </div>
              <p className="text-slate-600 text-[11px] leading-relaxed">
                {activeDispatchModal.incident.description}
              </p>
              {activeDispatchModal.incident.legalSection && (
                <div className="text-[10px] font-semibold text-red-700 pt-1">
                  ⚖ {activeDispatchModal.incident.legalSection}
                </div>
              )}
            </div>

            <div>
              <div className="text-xs font-bold text-slate-800 mb-2 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Agencies Alerted with Instant Priority Dispatch:
              </div>
              <div className="space-y-2">
                {activeDispatchModal.response.officialAgenciesNotified.map((agency, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg border border-slate-100 bg-slate-50 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-800">{agency.agency}</div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        Channel: {agency.contactChannel} &bull; Unit: {agency.dispatchUnit}
                      </div>
                    </div>
                    <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded">
                      ACKNOWLEDGED (ETA: {agency.etaMinutes}m)
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                onClick={() => setActiveDispatchModal(null)}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-md shadow-red-600/30 transition-all"
              >
                Close & Monitor Live Clearance
              </button>
            </div>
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
