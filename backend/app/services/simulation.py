"""
Real-Time Hospital Telemetry Simulation Engine
Asynchronously simulates realistic operational shifts (admissions, discharges,
ICU events, ambulance movements) and broadcasts via WebSockets.
"""

import asyncio
import random
import json
import os
from datetime import datetime
from typing import List, Dict, Any, Set
from fastapi import WebSocket

from app.services.hospital_service import HOSPITAL_STORE

STATE_FILE = os.path.join(os.path.dirname(__file__), "..", "data", "hospital_telemetry_state.json")

class WebSocketManager:
    """Manages active WebSocket connections for live telemetry broadcast."""
    def __init__(self):
        self.active_connections: Set[WebSocket] = set()

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.add(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.discard(websocket)

    async def broadcast(self, message: Dict[str, Any]):
        dead = []
        for conn in list(self.active_connections):
            try:
                await conn.send_json(message)
            except Exception:
                dead.append(conn)
        for d in dead:
            self.active_connections.discard(d)

ws_manager = WebSocketManager()

class HospitalSimulationEngine:
    def __init__(self, interval_seconds: float = 12.0):
        self.interval_seconds = interval_seconds
        self.is_running = False
        self._task: Optional[asyncio.Task] = None
        self.cycle_count = 0
        self.load_persisted_state()

    def load_persisted_state(self):
        """Loads state from disk if available to ensure data persistence across restarts."""
        if os.path.exists(STATE_FILE):
            try:
                with open(STATE_FILE, "r", encoding="utf-8") as f:
                    saved = json.load(f)
                    for h_id, data in saved.items():
                        if h_id in HOSPITAL_STORE:
                            HOSPITAL_STORE[h_id].update(data)
            except Exception as e:
                print(f"[SimEngine] Error loading state from {STATE_FILE}: {e}")

    def persist_state(self):
        """Saves current telemetry state to disk."""
        try:
            os.makedirs(os.path.dirname(STATE_FILE), exist_ok=True)
            snapshot = {}
            for h_id, h in HOSPITAL_STORE.items():
                snapshot[h_id] = {
                    "occupied_beds": h.get("occupied_beds"),
                    "available_beds": h.get("available_beds"),
                    "occupied_icu_beds": h.get("occupied_icu_beds"),
                    "available_icu_beds": h.get("available_icu_beds"),
                    "available_ambulances": h.get("available_ambulances"),
                    "capacity_percentage": h.get("capacity_percentage"),
                    "operational_status": h.get("operational_status"),
                    "emergency_department_status": h.get("emergency_department_status"),
                    "last_updated": h.get("last_updated")
                }
            with open(STATE_FILE, "w", encoding="utf-8") as f:
                json.dump(snapshot, f, indent=2)
        except Exception as e:
            print(f"[SimEngine] Error persisting state: {e}")

    async def start(self):
        if self.is_running:
            return
        self.is_running = True
        self._task = asyncio.create_task(self._run_loop())
        print(f"[SimEngine] Hospital Telemetry Simulator active (cycle: {self.interval_seconds}s)")

    async def stop(self):
        self.is_running = False
        if self._task:
            self._task.cancel()
            self._task = None
        self.persist_state()
        print("[SimEngine] Hospital Telemetry Simulator paused.")

    async def _run_loop(self):
        while self.is_running:
            try:
                await asyncio.sleep(self.interval_seconds)
                updated_hospitals = self.step_simulation()
                self.cycle_count += 1

                # Broadcast live telemetry event
                payload = {
                    "type": "HOSPITAL_TELEMETRY_UPDATE",
                    "event": "TELEMETRY_UPDATE",
                    "timestamp": datetime.utcnow().isoformat() + "Z",
                    "cycle": self.cycle_count,
                    "updated_count": len(updated_hospitals),
                    "hospitals": updated_hospitals
                }
                await ws_manager.broadcast(payload)

                # Persist every 5 cycles
                if self.cycle_count % 5 == 0:
                    self.persist_state()

            except asyncio.CancelledError:
                break
            except Exception as e:
                print(f"[SimEngine] Simulation error in loop: {e}")
                await asyncio.sleep(2)

    def step_simulation(self) -> List[Dict[str, Any]]:
        """
        Executes one realistic simulation step across hospitals.
        Respects all capacity bounds and maintains strict consistency.
        """
        updated = []
        now_str = datetime.utcnow().isoformat() + "Z"

        for h_id, h in HOSPITAL_STORE.items():
            tot_beds = int(h.get("total_beds", 500))
            occ_beds = int(h.get("occupied_beds", 380))
            tot_icu = int(h.get("total_icu_beds", 40))
            occ_icu = int(h.get("occupied_icu_beds", 32))
            tot_amb = int(h.get("total_ambulances", 10))
            avail_amb = int(h.get("available_ambulances", 4))

            # 1. General bed drift (-2 to +2 beds)
            bed_delta = random.choice([-2, -1, 0, 0, 1, 2])
            new_occ_beds = max(0, min(tot_beds, occ_beds + bed_delta))
            avail_beds = tot_beds - new_occ_beds

            # 2. ICU bed drift (-1, 0, +1)
            icu_delta = random.choice([-1, 0, 0, 0, 1])
            new_occ_icu = max(0, min(tot_icu, occ_icu + icu_delta))
            avail_icu = tot_icu - new_occ_icu

            # 3. Ambulance dispatch/return
            amb_delta = random.choice([-1, 0, 0, 1])
            new_avail_amb = max(0, min(tot_amb, avail_amb + amb_delta))

            # 4. Capacity percentage
            cap_pct = round((new_occ_beds / max(1, tot_beds)) * 100, 1)

            # 5. Operational Status
            if cap_pct >= 92.0 or avail_icu <= 1:
                op_status = "AT_CAPACITY"
                ed_status = "CRITICAL"
            elif cap_pct >= 82.0 or avail_icu <= 4:
                op_status = "DIVERTING"
                ed_status = "BUSY"
            else:
                op_status = "OPERATIONAL"
                ed_status = "NORMAL"

            h["occupied_beds"] = new_occ_beds
            h["available_beds"] = avail_beds
            h["available_general_beds"] = avail_beds
            h["occupied_icu_beds"] = new_occ_icu
            h["available_icu_beds"] = avail_icu
            h["icu_beds_free"] = avail_icu
            h["available_ambulances"] = new_avail_amb
            h["ambulances_ready"] = new_avail_amb
            h["capacity_percentage"] = cap_pct
            h["operational_status"] = op_status
            h["emergency_department_status"] = ed_status
            h["last_updated"] = now_str
            h["data_source"] = "SIMULATED_TELEMETRY"

            updated.append({
                "id": h_id,
                "hospital_id": h_id,
                "name": h["name"],
                "occupied_beds": new_occ_beds,
                "occupied_general_beds": new_occ_beds,
                "available_beds": avail_beds,
                "available_general_beds": avail_beds,
                "total_beds": tot_beds,
                "occupied_icu_beds": new_occ_icu,
                "available_icu_beds": avail_icu,
                "icu_beds_free": avail_icu,
                "total_icu_beds": tot_icu,
                "available_ambulances": new_avail_amb,
                "ambulances_ready": new_avail_amb,
                "total_ambulances": tot_amb,
                "capacity_percentage": cap_pct,
                "operational_status": op_status,
                "emergency_department_status": ed_status,
                "last_updated": now_str,
                "data_source": "SIMULATED_TELEMETRY"
            })

        return updated

    def dispatch_ambulance(self, hospital_id: str) -> Dict[str, Any]:
        """Manually dispatches an ambulance from a hospital, decrementing available count."""
        h = HOSPITAL_STORE.get(hospital_id)
        if not h:
            return {"success": False, "error": "Hospital not found"}
        
        current_avail = int(h.get("available_ambulances", 0))
        if current_avail <= 0:
            return {"success": False, "error": "No ambulances available at this facility"}
        
        h["available_ambulances"] = current_avail - 1
        h["ambulances_ready"] = current_avail - 1
        h["last_updated"] = datetime.utcnow().isoformat() + "Z"
        self.persist_state()

        return {
            "success": True,
            "hospital_id": hospital_id,
            "hospital_name": h["name"],
            "remaining_ambulances": h["available_ambulances"],
            "total_ambulances": h["total_ambulances"]
        }

# Global instance of simulation engine
sim_engine = HospitalSimulationEngine(interval_seconds=12.0)
