"""
Emergency Healthcare Intelligence Engine Backend
FastAPI Main Entrypoint with Async Hospital Telemetry Simulation Engine & WebSockets
"""

import os
import sys
from contextlib import asynccontextmanager
import pandas as pd

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from app.api.router import router
from app.services.simulation import sim_engine, ws_manager
from app.services.hospital_service import get_all_active_hospitals

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Start live hospital telemetry simulation
    print("[EdgeGuard AI] Starting Real-Time Hospital Telemetry Simulator...")
    await sim_engine.start()
    yield
    # Shutdown: Stop simulator and persist state
    print("[EdgeGuard AI] Stopping Simulator and persisting telemetry state...")
    await sim_engine.stop()

app = FastAPI(
    title="EdgeGuard AI – Emergency Healthcare Accessibility & Government Alert System",
    description="Enterprise AI-Powered Geospatial Risk Analysis, Real-Time Hospital Discovery & Telemetry Simulation Engine",
    version="2.5.0",
    lifespan=lifespan
)

# Enable CORS for local dev & production preview
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)

@app.get("/health")
def root_health():
    return {"status": "OPERATIONAL", "service": "EdgeGuard AI Emergency Intelligence Engine", "version": "2.5.0"}

@app.websocket("/ws/telemetry")
async def root_websocket_telemetry(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        active_hosp = get_all_active_hospitals()
        # Create map of hospital_id -> telemetry dict
        hosp_map = {}
        for h in active_hosp:
            hosp_map[h.get("id")] = {
                "hospital_id": h.get("id"),
                "name": h.get("name"),
                "occupied_general_beds": h.get("occupied_general_beds", h.get("occupied_beds", 50)),
                "available_general_beds": h.get("available_general_beds", 20),
                "occupied_icu_beds": h.get("occupied_icu_beds", 10),
                "available_icu_beds": h.get("available_icu_beds", h.get("icu_beds_free", 5)),
                "available_ambulances": h.get("available_ambulances", h.get("ambulances_ready", 4)),
                "emergency_department_status": h.get("emergency_department_status", "NORMAL"),
                "operational_status": h.get("operational_status", "OPERATIONAL"),
                "capacity_percentage": h.get("capacity_percentage", 75.0),
                "last_updated": pd.Timestamp.now().isoformat() + "Z",
                "data_source": "SIMULATED_TELEMETRY"
            }
        initial_data = {
            "type": "INITIAL_SNAPSHOT",
            "event": "INITIAL_TELEMETRY_SNAPSHOT",
            "timestamp": pd.Timestamp.now().isoformat() + "Z",
            "data": hosp_map,
            "hospitals": active_hosp
        }
        await websocket.send_json(initial_data)
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception:
        ws_manager.disconnect(websocket)

@app.get("/")
def root():
    return {
        "title": "EdgeGuard AI – Emergency Healthcare Intelligence System API",
        "version": "2.5.0",
        "docs_url": "/docs",
        "health_check": "/api/health",
        "websocket_telemetry": "/ws/telemetry"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
