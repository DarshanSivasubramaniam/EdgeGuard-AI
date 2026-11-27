"""
Hospital Data Models & Schemas
Adheres strictly to the EdgeGuard AI Hospital Data Model specifications.
"""

from typing import Optional, List
from pydantic import BaseModel, Field
from datetime import datetime

class HospitalBase(BaseModel):
    id: str
    name: str
    latitude: float
    longitude: float
    address: str
    district: str
    zone: str = "Tamil Nadu Space"
    category: str = "Tertiary Care Hospital"
    total_beds: int = 500
    occupied_beds: int = 380
    available_beds: int = 120
    total_icu_beds: int = 40
    occupied_icu_beds: int = 32
    available_icu_beds: int = 8
    total_ambulances: int = 10
    available_ambulances: int = 4
    emergency_department_status: str = "Normal"  # Optimal, Normal, High Load, Severe Overload, Diverting
    has_trauma_center: bool = True
    has_helipad: bool = False
    trauma_level: str = "Level 1 Apex"
    emergency_service_score: float = 4.5
    operational_status: str = "Operational"  # Operational, Advisory, Critical Surge, Full Divert
    data_source: str = "REAL_OSM_AND_SIMULATED"  # REAL_OSM, SIMULATED, LIVE, CACHED
    last_updated: str = Field(default_factory=lambda: datetime.utcnow().isoformat() + "Z")
    contact: str = "+91 422 222 0000"
    specialties: List[str] = ["Emergency & Trauma", "Cardiology", "Neurology", "Intensive Care"]

class HospitalFactorScores(BaseModel):
    transit_time_score: float
    icu_readiness_score: float
    capacity_headroom_score: float
    trauma_capability_score: float
    traffic_clearance_score: float
    overall_match_percentage: float

class HospitalRanked(HospitalBase):
    distance_km: float = 0.0
    travel_time_min: float = 0.0
    road_accessibility: str = "Arterial Highway"
    suitability_score: float = 85.0
    factors: Optional[HospitalFactorScores] = None
    is_recommended: bool = False
    recommendation_reason: Optional[str] = None
    is_icu_eligible: bool = True

class HospitalTelemetryUpdate(BaseModel):
    hospital_id: str
    occupied_beds: int
    available_beds: int
    capacity_percentage: float
    occupied_icu_beds: int
    available_icu_beds: int
    available_ambulances: int
    emergency_department_status: str
    operational_status: str
    last_updated: str

class HospitalDiscoverRequest(BaseModel):
    latitude: float
    longitude: float
    radius_km: float = 25.0
    query: Optional[str] = None
    require_icu: bool = False
    emergency_type: Optional[str] = "general"

class AlertStatusUpdate(BaseModel):
    alert_id: str
    status: str  # OPEN, ACKNOWLEDGED, IN_PROGRESS, RESOLVED
    comment: Optional[str] = None
