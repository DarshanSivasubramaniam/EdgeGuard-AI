import type { RoadHazardIncident, RoadAnomalyType } from '../types';
export type { RoadHazardIncident, RoadAnomalyType };

export const INITIAL_ROAD_INCIDENTS: RoadHazardIncident[] = [
  {
    id: 'HAZ_001',
    type: 'ILLEGAL_PARKING_OBSTRUCTION',
    title: 'Commercial Trucks Blocking Emergency Corridor',
    severity: 'CRITICAL',
    locationName: 'Poonamallee High Rd - Kilpauk Medical Junction',
    latitude: 13.0815,
    longitude: 80.2450,
    description: '3 Heavy delivery vehicles parked across ambulance priority lane during peak hours. Causing 18-minute transit delay.',
    legalSection: 'Section 194E Motor Vehicles Act - Obstruction of Emergency Services (₹10,000 fine & impoundment)',
    responsibleAgency: 'Greater Chennai Traffic Police Control Room',
    status: 'DETECTED',
    ticketId: 'TN-POL-EMG-2026-891',
    etaMinutes: 6,
    detectedAt: '2 mins ago',
  },
  {
    id: 'HAZ_002',
    type: 'POTHOLE_CRUST_COLLAPSE',
    title: 'Severe Asphalt Pothole Cluster & Caved Manhole',
    severity: 'HIGH',
    locationName: 'Grand Southern Trunk (GST) Rd - Guindy Flyover Underpass',
    latitude: 13.0085,
    longitude: 80.2080,
    description: 'Deep 45cm asphalt collapse on middle lane. Ambulances forced to brake to 10 km/h with critical cardiac patients.',
    legalSection: 'Tamil Nadu Highways Public Safety Code - Emergency Priority Repair Order',
    responsibleAgency: 'State Highways & Municipal PWD Quick-Action Squad',
    status: 'DETECTED',
    ticketId: 'TN-PWD-REP-2026-442',
    etaMinutes: 14,
    detectedAt: '8 mins ago',
  },
  {
    id: 'HAZ_003',
    type: 'FAILURE_TO_YIELD',
    title: 'Private Commuters Failing to Yield to Siren 108',
    severity: 'CRITICAL',
    locationName: 'Anna Salai - Gemini Flyover Approach',
    latitude: 13.0535,
    longitude: 80.2520,
    description: 'Multiple private vehicles deliberately tailgating and refusing to clear green wave corridor for EMS Unit #07.',
    legalSection: 'Section 194E & 184 (Dangerous Driving) MV Act - Immediate E-Challan Issuance',
    responsibleAgency: 'Traffic Automated ANPR Camera Network & Patrol Interceptor',
    status: 'DETECTED',
    ticketId: 'TN-POL-CHAL-2026-103',
    etaMinutes: 4,
    detectedAt: 'Just now',
  },
  {
    id: 'HAZ_004',
    type: 'WATERLOGGING_SUBMERGENCE',
    title: 'Subway Inundation (Water Depth: 1.2ft)',
    severity: 'HIGH',
    locationName: 'Perambur Loco Subway Corridor',
    latitude: 13.1110,
    longitude: 80.2330,
    description: 'Sudden storm runoff waterlogging making low-floor EMS ambulances non-traversable. Alternate route diversion required.',
    legalSection: 'Greater Chennai Corporation Disaster Emergency Protocols',
    responsibleAgency: 'GCC Storm Water Drainage & Pumping Control Wing',
    status: 'DETECTED',
    ticketId: 'GCC-DRN-2026-902',
    etaMinutes: 20,
    detectedAt: '12 mins ago',
  }
];

export interface OfficialAlertPayload {
  incidentId: string;
  incidentTitle: string;
  location: string;
  latitude: number;
  longitude: number;
  violationType: string;
  legalAct?: string;
  assignedOfficials: string[];
  actionRequired: string;
  priorityLevel: 'IMMEDIATE_DISPATCH' | 'HIGH_PRIORITY' | 'ROUTINE';
}

export interface OfficialDispatchResponse {
  dispatchId: string;
  timestamp: string;
  status: 'DISPATCHED_TO_OFFICIALS';
  officialAgenciesNotified: {
    agency: string;
    contactChannel: string;
    acknowledged: boolean;
    dispatchUnit: string;
    etaMinutes: number;
  }[];
  smsBroadcastSummary: string;
  automatedEChallanGenerated: boolean;
  clearanceWindowEta: string;
}

export function autoDispatchToOfficials(incident: RoadHazardIncident): OfficialDispatchResponse {
  const now = new Date();
  const dispatchId = `DISPATCH-GOV-${Math.floor(100000 + Math.random() * 900000)}`;

  const isPoliceIssue = incident.type === 'ILLEGAL_PARKING_OBSTRUCTION' || incident.type === 'FAILURE_TO_YIELD' || incident.type === 'RECKLESS_GRIDLOCK';

  const agencies = isPoliceIssue
    ? [
        {
          agency: 'Traffic Police Control Room & Flying Squad',
          contactChannel: 'Tetra Radio Broadcast + Digital CAD API',
          acknowledged: true,
          dispatchUnit: 'Interceptor Patrol Alpha-4',
          etaMinutes: 5,
        },
        {
          agency: 'Integrated Command & Control Center (ICCC)',
          contactChannel: 'Automated CCTV ANPR Feed',
          acknowledged: true,
          dispatchUnit: 'CCTV Camera Pole #142 Lock',
          etaMinutes: 1,
        },
        {
          agency: 'EMRI 108 Emergency Ambulance Command',
          contactChannel: 'Telemetry Alert Sync',
          acknowledged: true,
          dispatchUnit: 'Corridor Reroute Advisory',
          etaMinutes: 2,
        }
      ]
    : [
        {
          agency: 'Highways & PWD Emergency Repair Wing',
          contactChannel: 'Government Priority E-Ticket System',
          acknowledged: true,
          dispatchUnit: 'Rapid Asphalt Patching Squad 2',
          etaMinutes: 15,
        },
        {
          agency: 'Traffic Police Traffic Diversion Cell',
          contactChannel: 'Direct Wireless Feed',
          acknowledged: true,
          dispatchUnit: 'Sector Traffic Marshals',
          etaMinutes: 8,
        },
        {
          agency: 'District Disaster Management Authority (DDMA)',
          contactChannel: 'Crisis Executive Dashboard',
          acknowledged: true,
          dispatchUnit: 'DDMA Incident Monitor',
          etaMinutes: 10,
        }
      ];

  return {
    dispatchId,
    timestamp: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    status: 'DISPATCHED_TO_OFFICIALS',
    officialAgenciesNotified: agencies,
    smsBroadcastSummary: `ALERT SENT: ${incident.title} at ${incident.locationName}. Interceptor & official response units deployed.`,
    automatedEChallanGenerated: isPoliceIssue,
    clearanceWindowEta: `${incident.etaMinutes} minutes`,
  };
}
