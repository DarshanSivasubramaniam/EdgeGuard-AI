import React from 'react';
import { Database, CheckCircle2, Server } from 'lucide-react';

export const DataSourcesPage: React.FC = () => {
  const sources = [
    { name: "SRTM 30m Terrain Elevation Mesh", category: "Satellite / DEM", records: "10,000 grids", updated: "2026-10-29", quality: "98.5%", status: "Active Stream" },
    { name: "Census Population Density Grid", category: "Demographics", records: "10,000 records", updated: "2026-10-29", quality: "96.8%", status: "Active Stream" },
    { name: "OpenStreetMap Road Network GIS", category: "Road Transport", records: "1,240 km segments", updated: "2026-10-29", quality: "95.2%", status: "Active Stream" },
    { name: "State Healthcare Facility Registry", category: "Hospital HL7", records: "7 Tertiary Centers", updated: "2026-10-29", quality: "100%", status: "Active Stream" },
    { name: "Open-Meteo Weather Severity Log", category: "Climate / Flood", records: "24h Forecast Mesh", updated: "2026-10-29", quality: "94.0%", status: "Active Stream" },
    { name: "108 Emergency Incident Log", category: "Historical Incidents", records: "10,000 events", updated: "2026-10-29", quality: "97.5%", status: "Active Stream" },
  ];

  return (
    <div className="space-y-6">
      <div className="card-premium p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-l-4 border-l-cyan-500">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Database className="w-5 h-5 text-cyan-400" />
            Geospatial Data Source Registry & Telemetry Feeds
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time synchronization status of DEM elevation, demographic population, vector transport, and hospital streams.
          </p>
        </div>

        <div className="bg-cyan-500/10 border border-cyan-500/30 px-3.5 py-2 rounded-xl text-xs font-mono font-bold text-cyan-300 flex items-center gap-2">
          <Server className="w-4 h-4 text-cyan-400" />
          <span>DATA PIPELINE ACTIVE // 6 SOURCES SYNCED</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {sources.map((src, i) => (
          <div key={i} className="card-premium p-5 space-y-3.5 hover:border-cyan-500/40 transition-all">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-mono font-bold text-cyan-400 uppercase tracking-wider">{src.category}</span>
                <h2 className="font-bold text-white text-sm mt-0.5">{src.name}</h2>
              </div>
              <span className="bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full">
                SYNCED
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
              <div>
                <span className="text-slate-400 text-[11px]">Records:</span>
                <div className="font-mono font-bold text-white mt-0.5">{src.records}</div>
              </div>
              <div>
                <span className="text-slate-400 text-[11px]">Quality Score:</span>
                <div className="font-mono font-bold text-emerald-400 mt-0.5">{src.quality}</div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs text-slate-400">
              <span className="font-mono text-[11px]">Updated: {src.updated}</span>
              <span className="text-emerald-400 font-semibold flex items-center gap-1 text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5" /> {src.status}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
