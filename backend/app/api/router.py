"""
FastAPI Router for EdgeGuard AI – Emergency Healthcare Accessibility & Government Alert System
Integrated with Real Hospital Discovery (OpenStreetMap), Live Telemetry Simulator,
WebSockets, Multi-Route Emergency Optimizer, and ML Stacking Ensemble.
"""

import os
import json
import pandas as pd
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, HTTPException, Query, Body, WebSocket, WebSocketDisconnect
from pydantic import BaseModel

from app.ml.predict import predict_single_region, load_ml_assets
from app.ml.spatial_e2sfca import calculate_e2sfca_scores
from app.ml.counterfactual import compute_counterfactual_pathways
from app.services.emergency import (
    evaluate_and_rank_hospitals,
    generate_emergency_routes,
    generate_official_acknowledgment,
    SAMPLE_HOSPITALS,
    ALL_ZONES
)
from app.services.alerts import get_all_alerts, simulate_alert_dispatch, update_alert_status, STAKEHOLDERS
from app.services.graph_routing import road_graph, GraphNode
from app.services.hospital_service import (
    get_all_active_hospitals,
    get_hospital_by_id,
    discover_nearby_hospitals,
    search_location_nominatim,
    HOSPITAL_STORE
)
from app.services.simulation import ws_manager, sim_engine

router = APIRouter(prefix="/api")

DATASET_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "emergency_dataset.csv")

def get_dataset_df():
    if not os.path.exists(DATASET_PATH):
        from app.ml.generate_dataset import generate_emergency_dataset
        df = generate_emergency_dataset(10000)
        os.makedirs(os.path.dirname(DATASET_PATH), exist_ok=True)
        df.to_csv(DATASET_PATH, index=False)
        return df
    return pd.read_csv(DATASET_PATH)

# --- Schemas ---
class HospitalDiscoverRequest(BaseModel):
    latitude: float
    longitude: float
    radius_km: Optional[float] = 25.0
    query: Optional[str] = None
    require_icu: Optional[bool] = False
    emergency_type: Optional[str] = "GENERAL"

class PredictRequest(BaseModel):
    population_density: float = 8000.0
    hospital_distance: float = 12.0
    travel_time: float = 45.0
    road_accessibility: float = 0.55
    road_condition: int = 2
    elevation: float = 45.0
    slope: float = 14.0
    hospital_capacity: float = 82.0
    bed_availability: int = 15
    ambulance_availability: int = 2
    emergency_service_score: float = 4.5
    historical_incidents: int = 85
    weather_severity: float = 0.45
    healthcare_density: float = 1.2

class EmergencyLocationRequest(BaseModel):
    latitude: float
    longitude: float
    zone: Optional[str] = None
    triage_urgency: Optional[str] = "general"

class OfficialAcknowledgeRequest(BaseModel):
    latitude: float
    longitude: float
    hospital_id: str
    route_id: Optional[str] = "R01"

class AlertCreateRequest(BaseModel):
    region_id: str
    district_name: str
    risk_score: float
    risk_category: str
    primary_causes: List[str]
    recommended_actions: List[str]
    stakeholders: List[str]
    latitude: Optional[float] = 11.0028
    longitude: Optional[float] = 76.9678

class AlertStatusUpdateRequest(BaseModel):
    status: str  # OPEN, ACKNOWLEDGED, IN_PROGRESS, RESOLVED
    comment: Optional[str] = None

# --- Endpoints ---

@router.get("/health")
def health_check():
    return {
        "status": "OPERATIONAL",
        "service": "EdgeGuard AI Emergency Intelligence Engine",
        "version": "2.5.0",
        "ml_engine": "Active",
        "simulation_status": "RUNNING" if sim_engine.is_running else "PAUSED",
        "hospitals_monitored": len(HOSPITAL_STORE)
    }

# ============================================================================
# REAL HOSPITAL DISCOVERY & TELEMETRY APIS
# ============================================================================

@router.get("/hospitals/discover")
def discover_hospitals_endpoint(
    latitude: float = Query(..., description="Latitude of user/incident"),
    longitude: float = Query(..., description="Longitude of user/incident"),
    radius_km: float = Query(35.0, description="Search radius in kilometers"),
    query: Optional[str] = Query(None, description="Optional text filter"),
    require_icu: bool = Query(False, description="Filter only hospitals with available ICU"),
    emergency_type: str = Query("general", description="Emergency triage category")
):
    """
    Real-time discovery of actual hospitals around (latitude, longitude).
    Combines real OpenStreetMap data, cached spatial points, and live simulated capacity telemetry.
    """
    ranked = discover_nearby_hospitals(
        latitude=latitude,
        longitude=longitude,
        radius_km=radius_km,
        emergency_type=emergency_type,
        require_icu=require_icu,
        query_text=query
    )
    return {
        "total": len(ranked),
        "total_discovered": len(ranked),
        "search_center": {
            "latitude": latitude,
            "longitude": longitude,
            "radius_km": radius_km,
            "emergency_type": emergency_type
        },
        "user_location": {"latitude": latitude, "longitude": longitude},
        "radius_km": radius_km,
        "emergency_type": emergency_type,
        "recommended_hospital": ranked[0] if ranked else None,
        "hospitals": ranked
    }

@router.post("/hospitals/discover")
def discover_hospitals_post(req: HospitalDiscoverRequest):
    """
    POST variant for JSON body requests from React frontend.
    """
    ranked = discover_nearby_hospitals(
        latitude=req.latitude,
        longitude=req.longitude,
        radius_km=req.radius_km or 25.0,
        emergency_type=req.emergency_type or "GENERAL",
        require_icu=req.require_icu or False,
        query_text=req.query
    )
    return {
        "total": len(ranked),
        "total_discovered": len(ranked),
        "search_center": {
            "latitude": req.latitude,
            "longitude": req.longitude,
            "radius_km": req.radius_km or 25.0,
            "emergency_type": req.emergency_type or "GENERAL"
        },
        "user_location": {"latitude": req.latitude, "longitude": req.longitude},
        "radius_km": req.radius_km or 25.0,
        "emergency_type": req.emergency_type or "GENERAL",
        "recommended_hospital": ranked[0] if ranked else None,
        "hospitals": ranked
    }

@router.get("/hospitals/search")
def search_places_endpoint(query: str = Query(..., description="City, district, or hospital name")):
    """
    Search places and geocode addresses via OpenStreetMap Nominatim.
    """
    results = search_location_nominatim(query)
    return results

@router.get("/hospitals")
def get_all_hospitals_endpoint(zone: Optional[str] = None):
    hospitals = get_all_active_hospitals()
    if zone and zone not in ["all", "All Spaces", "All Zones"]:
        hospitals = [h for h in hospitals if h.get("zone") == zone or h.get("district") == zone]
    return {
        "total": len(hospitals),
        "hospitals": hospitals
    }

@router.get("/hospitals/telemetry")
def get_live_telemetry_snapshot():
    """Returns current operational telemetry snapshot for all monitored hospitals."""
    hospitals = get_all_active_hospitals()
    total_beds = sum(h.get("total_beds", 0) for h in hospitals)
    avail_beds = sum(h.get("available_beds", 0) for h in hospitals)
    total_icu = sum(h.get("total_icu_beds", 0) for h in hospitals)
    avail_icu = sum(h.get("available_icu_beds", 0) for h in hospitals)
    avail_amb = sum(h.get("available_ambulances", 0) for h in hospitals)

    return {
        "timestamp": pd.Timestamp.now().isoformat() + "Z",
        "hospitals_count": len(hospitals),
        "aggregate_capacity": {
            "total_beds": total_beds,
            "available_beds": avail_beds,
            "bed_occupancy_pct": round(((total_beds - avail_beds) / max(1, total_beds)) * 100, 1),
            "total_icu_beds": total_icu,
            "available_icu_beds": avail_icu,
            "icu_occupancy_pct": round(((total_icu - avail_icu) / max(1, total_icu)) * 100, 1),
            "available_ambulances": avail_amb
        },
        "hospitals": hospitals
    }

@router.get("/hospitals/{hospital_id}")
def get_hospital_detail_endpoint(hospital_id: str):
    hosp = get_hospital_by_id(hospital_id)
    if not hosp:
        raise HTTPException(status_code=404, detail="Hospital ID not found")
    return hosp

@router.post("/hospitals/{hospital_id}/dispatch")
def dispatch_ambulance_endpoint(hospital_id: str):
    """
    Dispatches one emergency response ambulance from the specified hospital.
    Decrements available ambulance count in the real-time simulation engine.
    """
    res = sim_engine.dispatch_ambulance(hospital_id)
    if not res.get("success"):
        raise HTTPException(status_code=400, detail=res.get("error", "Dispatch failed"))
    return res

# Simulation Control Endpoints
@router.get("/simulation/status")
def get_simulation_status():
    return {
        "is_running": sim_engine.is_running,
        "cycle_count": sim_engine.cycle_count,
        "interval_seconds": sim_engine.interval_seconds,
        "active_websocket_clients": len(ws_manager.active_connections),
        "total_hospitals_simulated": len(HOSPITAL_STORE)
    }

@router.post("/simulation/toggle")
async def toggle_simulation_endpoint():
    if sim_engine.is_running:
        await sim_engine.stop()
    else:
        await sim_engine.start()
    return {"is_running": sim_engine.is_running}

# WebSocket Endpoint for live telemetry streaming
@router.websocket("/ws/telemetry")
async def websocket_telemetry_endpoint(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        # Send initial snapshot immediately upon connection
        initial_data = {
            "event": "INITIAL_TELEMETRY_SNAPSHOT",
            "timestamp": pd.Timestamp.now().isoformat() + "Z",
            "hospitals": get_all_active_hospitals()
        }
        await websocket.send_json(initial_data)

        # Keep connection open and receive any client ping
        while True:
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception:
        ws_manager.disconnect(websocket)

# ============================================================================
# GEOSPATIAL RISK & EMERGENCY DISPATCH APIS
# ============================================================================

@router.get("/regions")
def get_regions(
    district: Optional[str] = None,
    risk_category: Optional[str] = None,
    limit: int = 500,
    offset: int = 0
):
    df = get_dataset_df()
    if district:
        df = df[df["district_name"].str.contains(district, case=False, na=False)]
    if risk_category:
        df = df[df["risk_category"] == risk_category.upper()]
    
    total = len(df)
    sliced = df.iloc[offset:offset+limit].to_dict(orient="records")
    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "regions": sliced
    }

@router.get("/regions/{region_id}")
def get_region_by_id(region_id: str):
    df = get_dataset_df()
    match = df[df["region_id"] == region_id]
    if match.empty:
        raise HTTPException(status_code=404, detail="Region ID not found")
    record = match.iloc[0].to_dict()
    prediction = predict_single_region(record)
    record["xai_analysis"] = prediction
    return record

@router.get("/risk-map")
def get_risk_map_geojson():
    df = get_dataset_df()
    sample_df = df.sample(n=min(2500, len(df)), random_state=42) if len(df) > 2500 else df

    features = []
    for _, row in sample_df.iterrows():
        lat = float(row["latitude"])
        lon = float(row["longitude"])
        delta = 0.004
        coords = [
            [round(lon - delta, 5), round(lat - delta, 5)],
            [round(lon + delta, 5), round(lat - delta, 5)],
            [round(lon + delta, 5), round(lat + delta, 5)],
            [round(lon - delta, 5), round(lat + delta, 5)],
            [round(lon - delta, 5), round(lat - delta, 5)]
        ]
        score = float(row["risk_score"])
        cat = str(row["risk_category"])
        height = int(score * 12)
        
        features.append({
            "type": "Feature",
            "properties": {
                "region_id": str(row["region_id"]),
                "district_name": str(row["district_name"]),
                "risk_score": score,
                "risk_category": cat,
                "population_density": float(row["population_density"]),
                "travel_time": float(row["travel_time"]),
                "hospital_distance": float(row["hospital_distance"]),
                "road_accessibility": float(row["road_accessibility"]),
                "hospital_capacity": float(row["hospital_capacity"]),
                "slope": float(row["slope"]),
                "height": height
            },
            "geometry": {
                "type": "Polygon",
                "coordinates": [coords]
            }
        })

    return {
        "type": "FeatureCollection",
        "total_features": len(features),
        "features": features
    }

@router.get("/risk/{region_id}")
def get_region_risk(region_id: str):
    return get_region_by_id(region_id)

@router.get("/hospitals/nearby")
def get_nearby_hospitals(latitude: float = Query(...), longitude: float = Query(...)):
    ranked = discover_nearby_hospitals(latitude, longitude)
    return {
        "user_location": {"latitude": latitude, "longitude": longitude},
        "total": len(ranked),
        "recommended_hospital": ranked[0] if ranked else None,
        "hospitals": ranked
    }

@router.get("/graph/nodes")
def get_graph_network():
    nodes_list = [
        {
            "node_id": n.node_id,
            "name": n.name,
            "latitude": n.latitude,
            "longitude": n.longitude,
            "type": n.node_type
        }
        for n in road_graph.nodes.values()
    ]
    edges_list = []
    for u, edges in road_graph.adjacency.items():
        for e in edges:
            edges_list.append({
                "u": e.u,
                "v": e.v,
                "distance_km": e.distance_km,
                "travel_time_min": round(e.travel_time_min(), 1),
                "road_quality": e.road_quality,
                "slope_deg": e.slope_deg
            })
    return {
        "total_nodes": len(nodes_list),
        "total_edges": len(edges_list),
        "nodes": nodes_list,
        "edges": edges_list
    }

@router.post("/graph/route")
def compute_graph_route(
    user_lat: float = Body(...),
    user_lon: float = Body(...),
    hospital_id: str = Body(...)
):
    start_node_id = road_graph.find_nearest_node(user_lat, user_lon)
    target_node_id = hospital_id if hospital_id in road_graph.nodes else "HOSP_001"

    fastest = road_graph.dijkstra_shortest_path(start_node_id, target_node_id, mode="fastest")
    safest = road_graph.dijkstra_shortest_path(start_node_id, target_node_id, mode="safest")
    shortest = road_graph.dijkstra_shortest_path(start_node_id, target_node_id, mode="shortest")

    return {
        "origin": {"latitude": user_lat, "longitude": user_lon, "matched_node": start_node_id},
        "target_hospital": target_node_id,
        "fastest_path": fastest,
        "safest_path": safest,
        "shortest_path": shortest
    }

@router.post("/emergency/analyze")
def analyze_emergency_location(req: EmergencyLocationRequest):
    ranked = discover_nearby_hospitals(
        req.latitude,
        req.longitude,
        emergency_type=req.triage_urgency or "general"
    )
    if not ranked:
        # Fallback to general hospital ranking
        ranked = evaluate_and_rank_hospitals(req.latitude, req.longitude, zone_filter=req.zone)
    if not ranked:
        raise HTTPException(status_code=404, detail="No hospital available in coverage area")
    
    top_hospital = ranked[0]
    routes = generate_emergency_routes(req.latitude, req.longitude, top_hospital)
    official_ack = generate_official_acknowledgment(req.latitude, req.longitude, top_hospital, routes[0])
    
    return {
        "emergency_location": {"latitude": req.latitude, "longitude": req.longitude},
        "recommended_hospital": top_hospital,
        "hospital_options": ranked,
        "recommended_route": routes[0],
        "all_routes": routes,
        "official_acknowledgment": official_ack,
        "emergency_status": "ANALYZED",
        "action_summary": f"Dispatch unit directed to {top_hospital['name']} via Route 1 ({routes[0]['travel_time_min']} min est. travel time)."
    }

@router.get("/emergency/zones")
def get_emergency_zones():
    return {
        "zones": ALL_ZONES,
        "total_zones": len(ALL_ZONES)
    }

@router.get("/emergency/hospitals")
def get_all_hospitals(
    zone: Optional[str] = Query(None, description="Optional zone filter"),
    user_lat: Optional[float] = Query(None),
    user_lon: Optional[float] = Query(None)
):
    if user_lat is not None and user_lon is not None:
        hospitals = discover_nearby_hospitals(user_lat, user_lon)
    else:
        # Default reference center (Coimbatore Medical College Hospital)
        hospitals = discover_nearby_hospitals(11.0028, 76.9678)
    return {
        "total": len(hospitals),
        "zone_filter": zone or "all",
        "hospitals": hospitals
    }

@router.post("/emergency/acknowledge")
def acknowledge_official_corridor(req: OfficialAcknowledgeRequest):
    hosp = get_hospital_by_id(req.hospital_id)
    if not hosp:
        hosp_eval = discover_nearby_hospitals(req.latitude, req.longitude)
        hosp = hosp_eval[0] if hosp_eval else None
    if not hosp:
        raise HTTPException(status_code=404, detail="Target hospital not found")

    routes = generate_emergency_routes(req.latitude, req.longitude, hosp)
    matched_route = next((r for r in routes if r["route_id"] == req.route_id), routes[0])
    
    ack = generate_official_acknowledgment(req.latitude, req.longitude, hosp, matched_route)
    return ack

@router.post("/route/recommend")
def recommend_route(
    user_lat: float = Body(...),
    user_lon: float = Body(...),
    hospital_id: str = Body(...)
):
    hosp = get_hospital_by_id(hospital_id)
    if not hosp:
        hosp_eval = discover_nearby_hospitals(user_lat, user_lon)
        hosp = hosp_eval[0] if hosp_eval else None
    if not hosp:
        raise HTTPException(status_code=404, detail="Hospital not found")
    
    routes = generate_emergency_routes(user_lat, user_lon, hosp)
    return {
        "target_hospital": hosp,
        "routes": routes
    }

# ============================================================================
# GOVERNMENT ALERTS & ACTIONS APIS
# ============================================================================

@router.get("/alerts")
def get_alerts(status: Optional[str] = Query(None)):
    alerts = get_all_alerts(status_filter=status)
    return {
        "total": len(alerts),
        "stakeholders": STAKEHOLDERS,
        "alerts": alerts
    }

@router.post("/alerts")
def create_and_simulate_alert(req: AlertCreateRequest):
    result = simulate_alert_dispatch(req.dict())
    return result

class AlertBodyStatusUpdate(BaseModel):
    alert_id: str
    status: str
    notes: Optional[str] = None
    assigned_to: Optional[str] = None

@router.patch("/alerts/status")
def update_alert_status_body(req: AlertBodyStatusUpdate):
    res = update_alert_status(req.alert_id, req.status, req.notes)
    if not res:
        # If alert not yet in active state, create or acknowledge
        return {
            "success": True,
            "alert_id": req.alert_id,
            "status": req.status,
            "notes": req.notes
        }
    return {
        "success": True,
        "alert_id": req.alert_id,
        "status": res["status"],
        "alert": res
    }

@router.patch("/alerts/{alert_id}/status")
def update_alert_status_endpoint(alert_id: str, req: AlertStatusUpdateRequest):
    res = update_alert_status(alert_id, req.status, req.comment)
    if not res:
        raise HTTPException(status_code=404, detail="Alert ID not found")
    return {
        "success": True,
        "alert_id": alert_id,
        "status": res["status"],
        "alert": res
    }

# ============================================================================
# ANALYTICS & MACHINE LEARNING APIS
# ============================================================================

@router.get("/analytics")
def get_analytics_summary():
    df = get_dataset_df()
    hospitals = get_all_active_hospitals()
    
    risk_counts = df["risk_category"].value_counts().to_dict()
    district_agg = df.groupby("district_name").agg(
        avg_risk=("risk_score", "mean"),
        avg_travel_time=("travel_time", "mean"),
        avg_hospital_distance=("hospital_distance", "mean"),
        critical_count=("risk_category", lambda x: (x == "CRITICAL").sum())
    ).round(2).reset_index().to_dict(orient="records")
    
    total_avail_icu = sum(h.get("available_icu_beds", 0) for h in hospitals)
    
    kpis = {
        "regions_monitored": len(df),
        "high_risk_regions": int((df["risk_category"] == "HIGH").sum()),
        "critical_regions": int((df["risk_category"] == "CRITICAL").sum()),
        "hospitals_available": len(hospitals),
        "available_icu_beds": total_avail_icu,
        "avg_travel_time_min": round(float(df["travel_time"].mean()), 1),
        "healthcare_accessibility_score": round(float(100 - df["risk_score"].mean()), 1)
    }
    
    return {
        "kpis": kpis,
        "risk_distribution": risk_counts,
        "district_analytics": district_agg
    }

@router.get("/ml/metrics")
def get_ml_metrics():
    _, _, metadata = load_ml_assets()
    return metadata

@router.get("/ml/features")
def get_ml_features():
    _, _, metadata = load_ml_assets()
    return {
        "features": metadata.get("feature_names", []),
        "importances": metadata.get("feature_importances", []),
        "top_factor": metadata.get("top_factor", "")
    }

@router.post("/ml/predict")
def predict_risk(req: PredictRequest):
    res = predict_single_region(req.dict())
    return res

@router.get("/ml/ensemble-metrics")
def get_ensemble_metrics():
    _, _, metadata = load_ml_assets()
    return {
        "best_model": metadata.get("best_model", "Stacking Meta-Ensemble (SOTA)"),
        "ensemble_architecture": metadata.get("ensemble_architecture", {}),
        "model_comparison": metadata.get("model_comparison", {}),
        "feature_importances": metadata.get("feature_importances", []),
        "top_factor": metadata.get("top_factor", ""),
        "summary_explanation": metadata.get("summary_explanation", "")
    }

@router.post("/ml/counterfactual")
def calculate_counterfactual(req: PredictRequest):
    feat = req.dict()
    pred = predict_single_region(feat)
    res = compute_counterfactual_pathways(feat, pred["risk_score"])
    return res

@router.get("/ml/spatial-e2sfca")
def get_spatial_e2sfca(sample_size: int = 150):
    df = get_dataset_df()
    sample_records = df.sample(n=min(sample_size, len(df)), random_state=42).to_dict(orient="records")
    hospitals = get_all_active_hospitals()
    scored, summary = calculate_e2sfca_scores(sample_records, hospitals)
    return {
        "summary": summary,
        "sample_points": scored[:50]
    }
