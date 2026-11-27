import React, { useState } from 'react';
import { Mountain, MapPin } from 'lucide-react';
import type { RouteOption } from '../../types';

interface RouteElevationProfileProps {
  route?: RouteOption | null;
}

export const RouteElevationProfile: React.FC<RouteElevationProfileProps> = ({ route }) => {
  const [hoveredPoint, setHoveredPoint] = useState<any | null>(null);

  // Generate elevation and slope profile points along route
  const distanceTotal = route?.distance_km || 16.5;

  const profilePoints = [
    { km: 0.0, elev: 18, slope: 2, quality: 0.92, speed: 65, note: "Incident Location (Urban Core)" },
    { km: 1.8, elev: 24, slope: 4, quality: 0.88, speed: 60, note: "Arterial Highway Junction" },
    { km: 3.5, elev: 45, slope: 8, quality: 0.75, speed: 48, note: "Outer Ring Interchange" },
    { km: 5.2, elev: 82, slope: 14, quality: 0.62, speed: 35, note: "Suburban Foothill Ascent" },
    { km: 7.0, elev: 140, slope: 19, quality: 0.45, speed: 22, note: "Mountain Pass Choke-Point" },
    { km: 9.1, elev: 175, slope: 16, quality: 0.52, speed: 28, note: "Ridge Highway Segment" },
    { km: 11.0, elev: 130, slope: 11, quality: 0.70, speed: 42, note: "Valley Descent" },
    { km: 12.8, elev: 85, slope: 7, quality: 0.82, speed: 52, note: "Secondary Connector" },
    { km: 14.5, elev: 42, slope: 3, quality: 0.90, speed: 60, note: "Hospital Approach Corridor" },
    { km: distanceTotal, elev: 25, slope: 1, quality: 0.95, speed: 65, note: "Tertiary Trauma Center Gate" }
  ];

  // SVG dimensions
  const svgWidth = 650;
  const svgHeight = 220;
  const paddingX = 40;
  const paddingY = 30;

  const maxElev = 220;
  const minElev = 0;

  const getX = (km: number) => paddingX + (km / distanceTotal) * (svgWidth - 2 * paddingX);
  const getY = (elev: number) => svgHeight - paddingY - ((elev - minElev) / (maxElev - minElev)) * (svgHeight - 2 * paddingY);

  // Path string for elevation area
  const pointsPath = profilePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${getX(p.km)} ${getY(p.elev)}`).join(' ');
  const areaPath = `${pointsPath} L ${getX(distanceTotal)} ${svgHeight - paddingY} L ${getX(0)} ${svgHeight - paddingY} Z`;

  return (
    <div className="card-premium p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-blue-500/20 text-blue-400 rounded-lg border border-blue-500/30">
            <Mountain className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">Pictorial Route Elevation & Terrain Friction Cross-Section</h3>
            <p className="text-[11px] text-slate-400">
              Topographical slope gradient and speed impedance along the emergency dispatch corridor
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
            <span className="text-slate-300 text-[11px]">Gentle (&lt;5°)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
            <span className="text-slate-300 text-[11px]">Moderate (5-12°)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
            <span className="text-slate-300 text-[11px]">Steep Friction (&gt;12°)</span>
          </div>
        </div>
      </div>

      {/* SVG Canvas Chart */}
      <div className="w-full overflow-x-auto">
        <div className="min-w-[580px] relative">
          <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-48 select-none">
            <defs>
              <linearGradient id="elevGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.45" />
                <stop offset="60%" stopColor="#06B6D4" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Grid horizontal lines */}
            {[50, 100, 150, 200].map((elev) => (
              <g key={elev}>
                <line
                  x1={paddingX}
                  y1={getY(elev)}
                  x2={svgWidth - paddingX}
                  y2={getY(elev)}
                  stroke="rgba(148, 163, 184, 0.15)"
                  strokeDasharray="4 4"
                />
                <text
                  x={paddingX - 8}
                  y={getY(elev) + 3}
                  textAnchor="end"
                  fill="#64748B"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {elev}m
                </text>
              </g>
            ))}

            {/* Bottom Ground Axis */}
            <line
              x1={paddingX}
              y1={svgHeight - paddingY}
              x2={svgWidth - paddingX}
              y2={svgHeight - paddingY}
              stroke="rgba(148, 163, 184, 0.3)"
            />

            {/* Elevation Area Fill */}
            <path d={areaPath} fill="url(#elevGradient)" />

            {/* Elevation Stroke Line */}
            <path
              d={pointsPath}
              fill="none"
              stroke="#06B6D4"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Profile Points & Slope coloring */}
            {profilePoints.map((pt, idx) => {
              const x = getX(pt.km);
              const y = getY(pt.elev);
              const color = pt.slope > 12 ? '#F43F5E' : pt.slope > 5 ? '#F59E0B' : '#10B981';

              return (
                <g
                  key={idx}
                  className="cursor-pointer group"
                  onMouseEnter={() => setHoveredPoint(pt)}
                  onMouseLeave={() => setHoveredPoint(null)}
                >
                  <circle
                    cx={x}
                    cy={y}
                    r="4.5"
                    fill={color}
                    stroke="#0B0F19"
                    strokeWidth="1.5"
                    className="transition-transform group-hover:scale-150"
                  />
                  {pt.slope > 12 && (
                    <circle
                      cx={x}
                      cy={y}
                      r="8"
                      fill="none"
                      stroke="#F43F5E"
                      strokeWidth="1"
                      className="animate-ping opacity-60"
                    />
                  )}
                  {/* Kilometer ticks */}
                  {idx % 2 === 0 && (
                    <text
                      x={x}
                      y={svgHeight - paddingY + 16}
                      textAnchor="middle"
                      fill="#64748B"
                      fontSize="9"
                      fontFamily="monospace"
                    >
                      {pt.km}km
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Hover Tooltip Overlay */}
          {hoveredPoint && (
            <div className="absolute top-2 right-4 bg-slate-900/95 border border-cyan-500/40 p-3 rounded-xl shadow-xl text-xs space-y-1 z-20 backdrop-blur-md animate-in fade-in duration-150">
              <div className="font-bold text-white flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                {hoveredPoint.note}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] pt-1 border-t border-slate-800">
                <span className="text-slate-400">Elevation:</span>
                <span className="font-mono text-cyan-300 font-bold">{hoveredPoint.elev} meters</span>
                <span className="text-slate-400">Slope Gradient:</span>
                <span className={`font-mono font-bold ${hoveredPoint.slope > 12 ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {hoveredPoint.slope}° {hoveredPoint.slope > 12 ? '(High Friction)' : ''}
                </span>
                <span className="text-slate-400">Road Quality:</span>
                <span className="font-mono text-slate-200">{Math.round(hoveredPoint.quality * 100)}%</span>
                <span className="text-slate-400">Transit Speed:</span>
                <span className="font-mono text-amber-300 font-bold">{hoveredPoint.speed} km/h</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Summary Footer */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs pt-1 border-t border-slate-800/80">
        <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-800">
          <div className="text-slate-400 text-[10px]">Peak Elevation</div>
          <div className="font-mono font-bold text-white mt-0.5">175m (Pass Choke)</div>
        </div>
        <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-800">
          <div className="text-slate-400 text-[10px]">Max Incline Slope</div>
          <div className="font-mono font-bold text-rose-400 mt-0.5">19° (Severe Grade)</div>
        </div>
        <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-800">
          <div className="text-slate-400 text-[10px]">Average Speed</div>
          <div className="font-mono font-bold text-cyan-400 mt-0.5">46.5 km/h</div>
        </div>
        <div className="bg-slate-900/60 p-2.5 rounded-lg border border-slate-800">
          <div className="text-slate-400 text-[10px]">Transit Impedance Delay</div>
          <div className="font-mono font-bold text-amber-400 mt-0.5">+8.5 min slope friction</div>
        </div>
      </div>
    </div>
  );
};
