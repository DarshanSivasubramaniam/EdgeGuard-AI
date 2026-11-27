"""
Government Alert & Emergency Stakeholder Notification Service
Handles emergency risk trigger alerts, multi-agency notifications,
and lifecycle status tracking (OPEN, ACKNOWLEDGED, IN_PROGRESS, RESOLVED).
"""

from typing import List, Dict, Any, Optional
from datetime import datetime

STAKEHOLDERS = [
    {"id": "STK_01", "name": "District Administration Office", "category": "Government", "channel": "Secure API / Automated Dispatch", "status": "Ready"},
    {"id": "STK_02", "name": "State Emergency Healthcare Ops", "category": "Healthcare", "channel": "Direct Command Feed", "status": "Ready"},
    {"id": "STK_03", "name": "Regional Hospital Network", "category": "Hospitals", "channel": "HL7 / Telemetry Alert", "status": "Ready"},
    {"id": "STK_04", "name": "EMRI 108 Ambulance Command", "category": "Ambulance", "channel": "VHF Radio & Mobile Dispatch", "status": "Ready"},
    {"id": "STK_05", "name": "State Disaster Response Force", "category": "Fire & Rescue", "channel": "Emergency Broadcast", "status": "Ready"},
    {"id": "STK_06", "name": "Traffic Police Control Room", "category": "Police", "channel": "Signal Priority Override", "status": "Ready"},
    {"id": "STK_07", "name": "Highways & Infrastructure Dept (PWD)", "category": "Infrastructure", "channel": "Priority Task Ticket", "status": "Ready"},
    {"id": "STK_08", "name": "Local Community First Responders", "category": "Community", "channel": "SMS / Broadcast Mesh", "status": "Ready"},
]

# In-memory government alerts registry
ACTIVE_ALERTS: List[Dict[str, Any]] = [
    {
        "alert_id": "ALT-2026-0901",
        "region_id": "REG_00412",
        "district_name": "Thiruvallur Rural West",
        "latitude": 13.1425,
        "longitude": 79.9102,
        "risk_score": 89.4,
        "risk_category": "CRITICAL",
        "priority": "P1 - Urgent",
        "primary_causes": [
            "High emergency travel time (68 min)",
            "Poor road connectivity (0.32 quality score)",
            "High hospital capacity pressure (88%)"
        ],
        "recommended_actions": [
            "Deploy 3 additional ambulances to West Substation",
            "Prepare tertiary trauma beds at Government Medical Center",
            "Inspect and repair unpaved road segment on Corridor 4"
        ],
        "notified_stakeholders": ["District Administration", "Emergency Healthcare", "Hospital Network", "Ambulance Teams"],
        "timestamp": "2026-10-04 11:30:00",
        "status": "OPEN",
        "sla_hours_remaining": 1.5,
        "audit_log": [
            {"time": "2026-10-04 11:30:00", "action": "ALERT_TRIGGERED", "actor": "Automated ML Risk Engine"}
        ]
    },
    {
        "alert_id": "ALT-2026-0884",
        "region_id": "REG_00781",
        "district_name": "Western Ghats Border Ridge",
        "latitude": 10.9520,
        "longitude": 76.7820,
        "risk_score": 93.1,
        "risk_category": "CRITICAL",
        "priority": "P1 - Urgent",
        "primary_causes": [
            "Steep mountain terrain slope (28°)",
            "Extreme hospital distance (34 km)",
            "Monsoon weather severity index 0.82"
        ],
        "recommended_actions": [
            "Deploy 4WD mountain emergency medical vehicles",
            "Establish temporary medical stabilization tent at Block B",
            "Alert regional air-ambulance helicopter squad"
        ],
        "notified_stakeholders": ["State Disaster Response Force", "EMRI 108 Ambulance Command", "Traffic Police"],
        "timestamp": "2026-10-04 09:15:00",
        "status": "IN_PROGRESS",
        "sla_hours_remaining": 0.8,
        "audit_log": [
            {"time": "2026-10-04 09:15:00", "action": "ALERT_TRIGGERED", "actor": "Automated ML Risk Engine"},
            {"time": "2026-10-04 09:40:12", "action": "STATUS_CHANGED", "actor": "Disaster Response Officer", "note": "4WD medical units dispatched"}
        ]
    },
    {
        "alert_id": "ALT-2026-0752",
        "region_id": "REG_00234",
        "district_name": "Kinathukadavu Rural Corridor",
        "latitude": 10.8228,
        "longitude": 77.0182,
        "risk_score": 78.6,
        "risk_category": "HIGH",
        "priority": "P2 - High",
        "primary_causes": [
            "High road congestion on NH 209 bypass",
            "Limited local ICU availability (< 4 free beds)",
            "High population density influx"
        ],
        "recommended_actions": [
            "Activate Green Wave signal pre-emption on NH 209",
            "Coordinate mutual aid patient diversion to CMCH Coimbatore",
            "Place 2 rapid response motorcycle paramedics on patrol"
        ],
        "notified_stakeholders": ["Traffic Police Control Room", "EMRI 108 Ambulance Command", "Highways & Infrastructure Dept (PWD)"],
        "timestamp": "2026-10-04 08:00:00",
        "status": "ACKNOWLEDGED",
        "sla_hours_remaining": 3.2,
        "audit_log": [
            {"time": "2026-10-04 08:00:00", "action": "ALERT_TRIGGERED", "actor": "Automated ML Risk Engine"},
            {"time": "2026-10-04 08:15:20", "action": "STATUS_CHANGED", "actor": "Traffic Control Desk", "note": "Signal pre-emption initialized"}
        ]
    }
]

def get_all_alerts(status_filter: Optional[str] = None) -> List[Dict[str, Any]]:
    if status_filter and status_filter.upper() != "ALL":
        return [a for a in ACTIVE_ALERTS if a.get("status", "").upper() == status_filter.upper()]
    return ACTIVE_ALERTS

def update_alert_status(alert_id: str, new_status: str, comment: Optional[str] = None) -> Optional[Dict[str, Any]]:
    for a in ACTIVE_ALERTS:
        if a["alert_id"] == alert_id:
            old = a["status"]
            a["status"] = new_status.upper()
            now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            log_entry = {
                "time": now_str,
                "action": f"STATUS_CHANGED_{old}_TO_{new_status.upper()}",
                "actor": "Healthcare Operations Officer",
                "note": comment or f"Status updated to {new_status.upper()}"
            }
            a.setdefault("audit_log", []).append(log_entry)
            return a
    return None

def simulate_alert_dispatch(alert_data: Dict[str, Any]) -> Dict[str, Any]:
    # Check deduplication
    region_id = alert_data.get("region_id", "REG_MANUAL")
    for existing in ACTIVE_ALERTS:
        if existing["region_id"] == region_id and existing["status"] in ["OPEN", "ACKNOWLEDGED", "IN_PROGRESS"]:
            return existing  # Return existing without duplicating

    alert_id = f"ALT-2026-{len(ACTIVE_ALERTS) + 101:04d}"
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    
    selected_stakeholders = alert_data.get("stakeholders", [s["name"] for s in STAKEHOLDERS[:4]])
    
    dispatch_logs = [
        {"agency": s, "status": "DELIVERED", "latency": "95ms", "confirmed": True}
        for s in selected_stakeholders
    ]
    
    new_alert = {
        "alert_id": alert_id,
        "region_id": region_id,
        "district_name": alert_data.get("district_name", "Selected Region"),
        "latitude": alert_data.get("latitude", 11.0028),
        "longitude": alert_data.get("longitude", 76.9678),
        "risk_score": alert_data.get("risk_score", 85.0),
        "risk_category": alert_data.get("risk_category", "CRITICAL"),
        "priority": "P1 - Urgent" if alert_data.get("risk_score", 85.0) > 80 else "P2 - High",
        "primary_causes": alert_data.get("primary_causes", ["Excessive travel time", "Inadequate hospital capacity"]),
        "recommended_actions": alert_data.get("recommended_actions", ["Mobilize ambulance units", "Activate emergency diversion"]),
        "notified_stakeholders": selected_stakeholders,
        "dispatch_logs": dispatch_logs,
        "timestamp": now_str,
        "status": "OPEN",
        "sla_hours_remaining": 4.0,
        "is_simulation": True,
        "audit_log": [
            {"time": now_str, "action": "ALERT_DISPATCHED", "actor": "Automated Multi-Agency Dispatcher"}
        ]
    }
    
    ACTIVE_ALERTS.insert(0, new_alert)
    return new_alert
