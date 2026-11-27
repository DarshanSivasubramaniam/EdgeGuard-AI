import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, ZoomIn, ZoomOut, Play, Pause, Crosshair } from 'lucide-react';
import type { RegionData, Hospital, RouteOption, RiskCategory } from '../../types';
import { useTheme } from '../../context/ThemeContext';

interface RiskMap3DProps {
  features?: any[];
  hospitals?: Hospital[];
  routes?: RouteOption[];
  selectedRegion?: RegionData | null;
  onSelectRegion?: (region: RegionData) => void;
  activeLayers?: {
    terrain: boolean;
    riskZones: boolean;
    hospitals: boolean;
    roads: boolean;
    population: boolean;
    emergencyRoutes: boolean;
    weather: boolean;
    ambulances: boolean;
  };
  onToggleLayer?: (layerKey: string) => void;
  height?: string;
  emergencyLocation?: { latitude: number; longitude: number } | null;
  onMapClick?: (lat: number, lon: number) => void;
}

export const RiskMap3D: React.FC<RiskMap3DProps> = ({
  features = [],
  hospitals = [],
  routes = [],
  onSelectRegion,
  activeLayers = {
    terrain: true,
    riskZones: true,
    hospitals: true,
    roads: true,
    population: false,
    emergencyRoutes: true,
    weather: false,
    ambulances: true,
  },
  onToggleLayer,
  height = "560px",
  emergencyLocation,
  onMapClick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pitch, setPitch] = useState(45);
  const [rotation, setRotation] = useState(25);
  const [zoom, setZoom] = useState(1.1);
  const [showLayerMenu, setShowLayerMenu] = useState(false);
  const [isOrbiting, setIsOrbiting] = useState(false);
  const [mouseCoords, setMouseCoords] = useState<{ lat: number; lon: number; elev: number } | null>(null);

  const { theme, playRadar, playClick } = useTheme();
  const isDark = theme !== 'executive';

  // Animation frame reference for smooth drone orbit and moving ambulances
  const animationFrameRef = useRef<number | null>(null);
  const animTimeRef = useRef<number>(0);

  // Center coordinate around Chennai metro region (lat 13.05, lon 80.15)
  const centerLat = 13.05;
  const centerLon = 80.15;

  // Project lat/lon to 3D canvas isometric space
  const project = (lat: number, lon: number, elev: number = 0) => {
    const width = canvasRef.current?.width || 900;
    const height = canvasRef.current?.height || 560;

    const scale = 2300 * zoom;
    const radRot = (rotation * Math.PI) / 180;
    const radPitch = (pitch * Math.PI) / 180;

    const dx = (lon - centerLon) * scale;
    const dy = (centerLat - lat) * scale;

    const rotX = dx * Math.cos(radRot) - dy * Math.sin(radRot);
    const rotY = dx * Math.sin(radRot) + dy * Math.cos(radRot);

    const projectedX = width / 2 + rotX;
    const projectedY = height / 2 + rotY * Math.cos(radPitch) - (elev * 0.45 * zoom);

    return { x: projectedX, y: projectedY };
  };

  // Continuous animation loop for cinematic rotation and animated moving patrols
  useEffect(() => {
    const render = () => {
      animTimeRef.current += 0.016;
      if (isOrbiting) {
        setRotation((prev) => (prev + 0.18) % 360);
      }
      drawScene();
      animationFrameRef.current = requestAnimationFrame(render);
    };

    animationFrameRef.current = requestAnimationFrame(render);
    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [isOrbiting, pitch, rotation, zoom, features, hospitals, routes, activeLayers, emergencyLocation, isDark]);

  function drawScene() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    if (canvas.width !== rect.width * window.devicePixelRatio || canvas.height !== rect.height * window.devicePixelRatio) {
      canvas.width = rect.width * window.devicePixelRatio;
      canvas.height = rect.height * window.devicePixelRatio;
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    }

    const w = rect.width;
    const h = rect.height;

    ctx.clearRect(0, 0, w, h);

    // 1. Draw 3D Base Terrain Surface
    if (activeLayers.terrain) {
      const gradient = ctx.createLinearGradient(0, 0, w, h);
      if (isDark) {
        gradient.addColorStop(0, '#060B14');
        gradient.addColorStop(0.5, '#0B1222');
        gradient.addColorStop(1, '#080E1B');
      } else {
        gradient.addColorStop(0, '#F8FAFC');
        gradient.addColorStop(0.5, '#E2E8F0');
        gradient.addColorStop(1, '#CBD5E1');
      }
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);

      // Draw Glowing Tactical Grid Lines
      ctx.strokeStyle = isDark ? 'rgba(6, 182, 212, 0.12)' : 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1;

      const step = 0.04;
      for (let lat = centerLat - 0.28; lat <= centerLat + 0.28; lat += step) {
        ctx.beginPath();
        for (let lon = centerLon - 0.38; lon <= centerLon + 0.38; lon += step) {
          const elev = Math.sin((lon - centerLon) * 20) * 35 + Math.cos((lat - centerLat) * 25) * 45;
          const p = project(lat, lon, elev);
          if (lon === centerLon - 0.38) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = isDark ? '#070B14' : '#F8FAFC';
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Draw Extruded 3D Volumetric Risk Polygons
    if (activeLayers.riskZones && features.length > 0) {
      features.forEach((feat) => {
        const props = feat.properties;
        const coords = feat.geometry.coordinates[0];
        const riskCategory: RiskCategory = props.risk_category || 'LOW';

        let baseColor = 'rgba(16, 185, 129, 0.3)';
        let topColor = '#10B981';
        let glowBorder = '#34D399';

        if (riskCategory === 'MODERATE') {
          baseColor = 'rgba(245, 158, 11, 0.35)';
          topColor = '#F59E0B';
          glowBorder = '#FBBF24';
        } else if (riskCategory === 'HIGH') {
          baseColor = 'rgba(249, 115, 22, 0.45)';
          topColor = '#F97316';
          glowBorder = '#FB923C';
        } else if (riskCategory === 'CRITICAL') {
          baseColor = 'rgba(244, 63, 94, 0.6)';
          topColor = '#F43F5E';
          glowBorder = '#FDA4AF';
        }

        const elevHeight = (props.height || props.risk_score * 8) * 0.22;
        const basePts = coords.map((c: number[]) => project(c[1], c[0], 0));
        const topPts = coords.map((c: number[]) => project(c[1], c[0], elevHeight));

        // Draw side faces for 3D extrusion depth
        for (let i = 0; i < basePts.length - 1; i++) {
          ctx.beginPath();
          ctx.moveTo(basePts[i].x, basePts[i].y);
          ctx.lineTo(basePts[i + 1].x, basePts[i + 1].y);
          ctx.lineTo(topPts[i + 1].x, topPts[i + 1].y);
          ctx.lineTo(topPts[i].x, topPts[i].y);
          ctx.closePath();
          ctx.fillStyle = baseColor;
          ctx.fill();
          ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.15)' : 'rgba(0, 0, 0, 0.08)';
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }

        // Draw Glowing Top Cap
        ctx.beginPath();
        topPts.forEach((pt: any, idx: number) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.closePath();
        ctx.fillStyle = topColor;
        ctx.globalAlpha = 0.85;
        ctx.fill();
        ctx.strokeStyle = glowBorder;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.globalAlpha = 1.0;
      });
    }

    // 3. Draw Roads & Network Corridors
    if (activeLayers.roads) {
      const roadSegments = [
        [{ lat: 13.0604, lon: 80.2496 }, { lat: 13.0722, lon: 80.2311 }],
        [{ lat: 13.0722, lon: 80.2311 }, { lat: 13.0232, lon: 80.1852 }],
        [{ lat: 13.0232, lon: 80.1852 }, { lat: 13.0360, lon: 80.1444 }],
        [{ lat: 13.0604, lon: 80.2496 }, { lat: 12.9030, lon: 80.2088 }],
        [{ lat: 12.9030, lon: 80.2088 }, { lat: 12.9698, lon: 80.1449 }],
        [{ lat: 13.0360, lon: 80.1444 }, { lat: 13.1394, lon: 80.2518 }],
      ];

      roadSegments.forEach((seg) => {
        const p1 = project(seg[0].lat, seg[0].lon, 2);
        const p2 = project(seg[1].lat, seg[1].lon, 2);

        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(37, 99, 235, 0.3)';
        ctx.lineWidth = 3;
        ctx.stroke();
      });
    }

    // 4. Draw Active Emergency Route Lines with Glowing Pulses
    if (activeLayers.emergencyRoutes && routes.length > 0) {
      routes.forEach((rt, idx) => {
        if (!rt.coordinates || rt.coordinates.length < 2) return;
        const isFastest = idx === 0;

        ctx.beginPath();
        rt.coordinates.forEach((c: number[], cIdx: number) => {
          const p = project(c[0], c[1], 15);
          if (cIdx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });

        // Glowing outer stroke
        ctx.strokeStyle = isFastest ? 'rgba(6, 182, 212, 0.3)' : 'rgba(16, 185, 129, 0.2)';
        ctx.lineWidth = isFastest ? 7 : 4;
        ctx.stroke();

        // Solid inner line
        ctx.strokeStyle = isFastest ? '#06B6D4' : '#10B981';
        ctx.lineWidth = isFastest ? 3 : 2;
        ctx.stroke();
      });
    }

    // 5. Draw Animated Moving Ambulance Patrols along corridors
    if (activeLayers.ambulances) {
      const patrolSpeed = animTimeRef.current * 0.4;
      const tNorm = (patrolSpeed % 1);

      // Patrol path
      const pStart = { lat: 13.0604, lon: 80.2496 };
      const pEnd = { lat: 13.0232, lon: 80.1852 };
      const curLat = pStart.lat + (pEnd.lat - pStart.lat) * tNorm;
      const curLon = pStart.lon + (pEnd.lon - pStart.lon) * tNorm;

      const pAmb = project(curLat, curLon, 12);

      // Glowing radar pulse around ambulance
      const pulseRadius = 8 + (Math.sin(animTimeRef.current * 8) + 1) * 4;
      ctx.beginPath();
      ctx.arc(pAmb.x, pAmb.y, pulseRadius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(6, 182, 212, 0.25)';
      ctx.fill();

      // Ambulance beacon dot
      ctx.beginPath();
      ctx.arc(pAmb.x, pAmb.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#06B6D4';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Light trail
      const pTail = project(
        pStart.lat + (pEnd.lat - pStart.lat) * Math.max(0, tNorm - 0.08),
        pStart.lon + (pEnd.lon - pStart.lon) * Math.max(0, tNorm - 0.08),
        10
      );
      ctx.beginPath();
      ctx.moveTo(pAmb.x, pAmb.y);
      ctx.lineTo(pTail.x, pTail.y);
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.6)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // 6. Draw Hospital Beacons with Pulsating Rings
    if (activeLayers.hospitals && hospitals.length > 0) {
      hospitals.forEach((hosp) => {
        const p = project(hosp.latitude, hosp.longitude, 20);

        // Pulsating beacon circle
        ctx.beginPath();
        ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
        ctx.fillStyle = hosp.is_recommended ? 'rgba(6, 182, 212, 0.25)' : 'rgba(16, 185, 129, 0.2)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
        ctx.fillStyle = hosp.is_recommended ? '#06B6D4' : '#10B981';
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Label
        ctx.fillStyle = isDark ? '#F1F5F9' : '#0F172A';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(hosp.name.split(' ')[0], p.x, p.y - 12);
      });
    }

    // 7. Draw Emergency Location Marker (SOS)
    if (emergencyLocation) {
      const ep = project(emergencyLocation.latitude, emergencyLocation.longitude, 25);

      ctx.beginPath();
      ctx.arc(ep.x, ep.y, 20, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(ep.x, ep.y, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#F43F5E';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SOS', ep.x, ep.y);
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const w = rect.width;
    const h = rect.height;
    const dx = clickX - w / 2;
    const dy = clickY - h / 2;

    const scale = 2300 * zoom;
    const radRot = (rotation * Math.PI) / 180;

    const lon = centerLon + (dx * Math.cos(radRot) + dy * Math.sin(radRot)) / scale;
    const lat = centerLat - (-dx * Math.sin(radRot) + dy * Math.cos(radRot)) / scale;
    const elev = Math.round(Math.sin((lon - centerLon) * 20) * 35 + Math.cos((lat - centerLat) * 25) * 45 + 30);

    setMouseCoords({ lat, lon, elev });
  };

  const handleCanvasClick = () => {
    if (!mouseCoords) return;
    playClick();
    if (onMapClick) onMapClick(mouseCoords.lat, mouseCoords.lon);

    if (features.length > 0 && onSelectRegion) {
      let closest = features[0];
      let minD = 999;
      features.forEach((f) => {
        const c = f.geometry.coordinates[0][0];
        const dist = Math.hypot(c[1] - mouseCoords.lat, c[0] - mouseCoords.lon);
        if (dist < minD) {
          minD = dist;
          closest = f;
        }
      });
      onSelectRegion(closest.properties);
    }
  };

  return (
    <div className="relative rounded-2xl border border-slate-800 bg-slate-950 shadow-2xl overflow-hidden group select-none" style={{ height }}>
      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        onMouseMove={handleCanvasMouseMove}
        onMouseLeave={() => setMouseCoords(null)}
        className="w-full h-full cursor-crosshair block"
      />

      {/* Top Left Live Telemetry & GPS Lock HUD */}
      <div className="absolute top-3 left-3 bg-slate-900/90 backdrop-blur-md px-3.5 py-2 rounded-xl border border-cyan-500/30 text-xs text-white shadow-xl flex items-center gap-2.5">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-400"></span>
        </span>
        <span className="font-mono text-[11px] font-bold text-cyan-300">
          3D DIGITAL TWIN // 60 FPS
        </span>
        <span className="text-slate-500">|</span>
        <span className="text-[10px] text-slate-400 hidden sm:inline">
          Azimuth: {Math.round(rotation)}° | Tilt: {pitch}°
        </span>
      </div>

      {/* Bottom Left Cursor GPS Coordinates HUD */}
      {mouseCoords && (
        <div className="absolute bottom-3 left-3 bg-slate-900/90 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-800 text-[11px] text-slate-300 font-mono flex items-center gap-3">
          <Crosshair className="w-3.5 h-3.5 text-cyan-400" />
          <span>{mouseCoords.lat.toFixed(4)}° N, {mouseCoords.lon.toFixed(4)}° E</span>
          <span className="text-cyan-400 font-bold">+{mouseCoords.elev}m AMSL</span>
        </div>
      )}

      {/* Top Right Cinematic Camera Controls */}
      <div className="absolute top-3 right-3 flex flex-col gap-2 z-10">
        <div className="flex bg-slate-900/90 backdrop-blur-md rounded-xl border border-slate-800 shadow-xl overflow-hidden text-slate-300">
          <button
            onClick={() => {
              setIsOrbiting(!isOrbiting);
              playRadar();
            }}
            title={isOrbiting ? "Pause Drone Orbit" : "Start Cinematic Drone Orbit"}
            className={`p-2.5 transition-all border-r border-slate-800 ${
              isOrbiting ? 'bg-cyan-500/30 text-cyan-300 animate-pulse' : 'hover:bg-slate-800 text-slate-300'
            }`}
          >
            {isOrbiting ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setZoom((z) => Math.min(2.5, z + 0.2))}
            title="Zoom In"
            className="p-2.5 hover:bg-slate-800 border-r border-slate-800"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <button
            onClick={() => setZoom((z) => Math.max(0.6, z - 0.2))}
            title="Zoom Out"
            className="p-2.5 hover:bg-slate-800 border-r border-slate-800"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              setPitch(45);
              setRotation(25);
              setZoom(1.1);
              setIsOrbiting(false);
              playClick();
            }}
            title="Reset View"
            className="p-2.5 hover:bg-slate-800"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* Camera Preset Quick Buttons */}
        <div className="flex bg-slate-900/90 backdrop-blur-md p-1 rounded-xl border border-slate-800 gap-1 text-[10px] font-bold">
          <button
            onClick={() => { setPitch(85); setRotation(0); playClick(); }}
            className="px-2 py-1 rounded bg-slate-800 text-slate-300 hover:text-white"
          >
            SATELLITE
          </button>
          <button
            onClick={() => { setPitch(35); setRotation(45); playClick(); }}
            className="px-2 py-1 rounded bg-slate-800 text-slate-300 hover:text-white"
          >
            OBLIQUE
          </button>
          <button
            onClick={() => setShowLayerMenu(!showLayerMenu)}
            className="px-2 py-1 rounded bg-cyan-950 text-cyan-300 border border-cyan-800"
          >
            LAYERS
          </button>
        </div>

        {/* Layer Toggle Menu Dropdown */}
        {showLayerMenu && (
          <div className="bg-slate-900/95 backdrop-blur-xl border border-slate-800 rounded-xl p-3 shadow-2xl text-xs space-y-2 w-48 text-white animate-in fade-in zoom-in-95 duration-150">
            <div className="font-bold text-[11px] text-cyan-400 border-b border-slate-800 pb-1.5 flex justify-between items-center">
              <span>GIS Layer Control</span>
              <button onClick={() => setShowLayerMenu(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            {Object.entries(activeLayers).map(([key, val]) => (
              <label key={key} className="flex items-center justify-between cursor-pointer text-slate-300 hover:text-white">
                <span className="capitalize">{key.replace(/([A-Z])/g, ' $1')}</span>
                <input
                  type="checkbox"
                  checked={val}
                  onChange={() => onToggleLayer && onToggleLayer(key)}
                  className="rounded accent-cyan-400"
                />
              </label>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
