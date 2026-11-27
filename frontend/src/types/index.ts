export type RiskCategory = 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';

export interface RegionData {
  region_id: string;
  district_name: string;
  latitude: number;
  longitude: number;
  population_density: number;
  hospital_distance: number;
  travel_time: number;
  road_accessibility: number;
  road_condition: number;
  elevation: number;
  slope: number;
  hospital_capacity: number;
  bed_availability: number;
  ambulance_availability: number;
  emergency_service_score: number;
  historical_incidents: number;
  weather_severity: number;
  healthcare_density: number;
  risk_score: number;
  risk_category: RiskCategory;
}

export interface ContributingFactor {
  factor: string;
  impact: string;
  value: string;
}

export interface XAIAnalysis {
  risk_score: number;
  risk_category: RiskCategory;
  accessibility_index: number;
  contributing_factors: ContributingFactor[];
  recommended_action: string;
  model_used: string;
}

export interface HospitalFactorScores {
  transit_time_score: number;
  icu_readiness_score: number;
  capacity_headroom_score: number;
  trauma_capability_score: number;
  traffic_clearance_score: number;
  overall_match_percentage: number;
}

export type HospitalEmergencyStatus = 'NORMAL' | 'BUSY' | 'CRITICAL' | 'OVERLOADED';
export type HospitalOperationalStatus = 'OPERATIONAL' | 'DIVERTING' | 'AT_CAPACITY';
export type HospitalDataSource = 'REAL_GEOGRAPHICAL' | 'SIMULATED_TELEMETRY' | 'AUTHENTICATED_LIVE';

export interface HospitalTelemetryUpdate {
  hospital_id: string;
  name?: string;
  occupied_general_beds: number;
  available_general_beds: number;
  occupied_icu_beds: number;
  available_icu_beds: number;
  available_ambulances: number;
  emergency_department_status: HospitalEmergencyStatus;
  operational_status: HospitalOperationalStatus;
  capacity_percentage: number;
  last_updated: string;
  data_source: HospitalDataSource;
}

export interface Hospital {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  district: string;
  zone?: string;
  address?: string;
  category?: string;
  total_beds: number;
  occupied_beds: number;
  capacity_percentage: number;
  icu_beds_free: number;
  ambulances_ready: number;
  has_trauma_center: boolean;
  has_helipad: boolean;
  emergency_rating: number;
  trauma_level?: string;
  trauma_care_level?: string;
  specialties?: string[];
  contact: string;
  distance_km?: number;
  travel_time_min?: number;
  road_accessibility?: string;
  suitability_score?: number;
  rank?: number;
  is_recommended?: boolean;
  recommendation_reason?: string;
  suitability_reasons?: string[];
  disqualified_reason?: string | null;
  factors?: HospitalFactorScores;
  emergency_department_status?: HospitalEmergencyStatus;
  operational_status?: HospitalOperationalStatus;
  data_source?: HospitalDataSource;
  last_updated?: string;
  total_general_beds?: number;
  available_general_beds?: number;
  total_icu_beds?: number;
  available_icu_beds?: number;
  total_ambulances?: number;
  available_ambulances?: number;
}

export interface HospitalRanked extends Hospital {
  distance_km: number;
  travel_time_min: number;
  suitability_score: number;
  rank: number;
  is_recommended: boolean;
  suitability_reasons: string[];
  disqualified_reason?: string | null;
}

export interface OfficialAgencyAck {
  agency: string;
  status: string;
  token: string;
  officer_desk: string;
  radio_channel: string;
  action: string;
}

export interface OfficialCorridorAcknowledgment {
  acknowledgment_id: string;
  timestamp: string;
  status: string;
  origin_location: { latitude: number; longitude: number };
  target_hospital: {
    name: string;
    zone: string;
    trauma_level: string;
    icu_free: number;
    contact: string;
  };
  corridor_type: string;
  estimated_arrival_min: number;
  inter_agency_acknowledgments: OfficialAgencyAck[];
  legal_jurisdiction: string;
  official_seal: string;
}

export interface RouteOption {
  route_id: string;
  name: string;
  type: 'Fastest' | 'Safest' | 'Alternative';
  distance_km: number;
  travel_time_min: number;
  road_condition: string;
  traffic_level: string;
  terrain_difficulty: string;
  coordinates: [number, number][];
  is_recommended: boolean;
  color: string;
}

export type AlertStatus = 'OPEN' | 'ACTIVE' | 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'DISPATCHED' | 'RESOLVED';

export interface AlertAuditItem {
  timestamp: string;
  action: string;
  actor: string;
  notes?: string;
}

export interface Alert {
  alert_id: string;
  region_id: string;
  district_name: string;
  risk_score: number;
  risk_category: RiskCategory;
  primary_causes: string[];
  recommended_actions: string[];
  notified_stakeholders: string[];
  timestamp: string;
  status: AlertStatus;
  acknowledgements?: number;
  dispatch_logs?: { agency: string; status: string; latency: string; confirmed: boolean }[];
  is_simulation?: boolean;
  sla_minutes_remaining?: number;
  assigned_to?: string;
  history?: AlertAuditItem[];
}

export interface MLModelMetrics {
  accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
  roc_auc: number;
  confusion_matrix: number[][];
}

export interface MLMetadata {
  dataset_size: number;
  train_size: number;
  test_size: number;
  num_features: number;
  feature_names: string[];
  best_model: string;
  model_comparison: Record<string, MLModelMetrics>;
  feature_importances: { feature: string; importance: number }[];
  top_factor: string;
  summary_explanation: string;
}

export type RoadAnomalyType = 
  | 'ILLEGAL_PARKING_OBSTRUCTION' 
  | 'FAILURE_TO_YIELD' 
  | 'POTHOLE_CRUST_COLLAPSE' 
  | 'WATERLOGGING_SUBMERGENCE' 
  | 'ROAD_BLOCKAGE' 
  | 'RECKLESS_GRIDLOCK';

export interface RoadHazardIncident {
  id: string;
  type: RoadAnomalyType;
  title: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  locationName: string;
  latitude: number;
  longitude: number;
  description: string;
  legalSection?: string;
  responsibleAgency: string;
  status: 'DETECTED' | 'DISPATCHED_TO_OFFICIALS' | 'ACKNOWLEDGED' | 'ACTION_UNDERWAY';
  ticketId: string;
  etaMinutes: number;
  detectedAt: string;
  evidenceUrl?: string;
}
