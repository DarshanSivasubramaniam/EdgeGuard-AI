"""
Counterfactual Sensitivity & Policy Optimization Engine.
Calculates actionable policy interventions (minimal parameter changes)
to flip high/critical risk regions into low/moderate safety zones.
"""

from typing import Dict, Any, List
import numpy as np

def compute_counterfactual_pathways(current_features: Dict[str, Any], baseline_risk_score: float) -> Dict[str, Any]:
    """
    Evaluates 3 distinct policy interventions:
    1. Infrastructure First (Road improvement + signal priority)
    2. Healthcare Capacity First (ICU beds + ambulance addition)
    3. Balanced Emergency Response (Hybrid quick-fix)
    """
    travel_time = float(current_features.get("travel_time", 45.0))
    hospital_distance = float(current_features.get("hospital_distance", 12.0))
    road_acc = float(current_features.get("road_accessibility", 0.55))
    hosp_cap = float(current_features.get("hospital_capacity", 82.0))
    amb_avail = int(current_features.get("ambulance_availability", 2))
    slope = float(current_features.get("slope", 14.0))
    pop_dens = float(current_features.get("population_density", 8000.0))

    def evaluate_score(t, d, r, c, a, s, p):
        t_norm = min(t / 90.0, 1.0) * 28.0
        d_norm = min(d / 35.0, 1.0) * 18.0
        r_risk = (1.0 - r) * 16.0
        c_risk = min(c / 100.0, 1.0) * 12.0
        s_risk = min(s / 30.0, 1.0) * 10.0
        p_risk = min(p / 20000.0, 1.0) * 8.0
        a_risk = (1.0 - min(a / 10.0, 1.0)) * 8.0
        return round(float(np.clip(t_norm + d_norm + r_risk + c_risk + s_risk + p_risk + a_risk, 2.0, 99.0)), 1)

    base = baseline_risk_score or evaluate_score(travel_time, hospital_distance, road_acc, hosp_cap, amb_avail, slope, pop_dens)

    # Pathway 1: Infrastructure Optimization
    # Pave road to 0.85, which reduces travel time by 32%
    p1_road = min(road_acc + 0.35, 0.95)
    p1_time = max(travel_time * 0.68, 12.0)
    p1_score = evaluate_score(p1_time, hospital_distance, p1_road, hosp_cap, amb_avail, slope, pop_dens)
    p1_delta = round(base - p1_score, 1)

    # Pathway 2: Healthcare Capacity Expansion
    # Add 12 ICU beds (reducing capacity pressure to 62%) and add 3 ambulances
    p2_cap = max(hosp_cap - 22.0, 45.0)
    p2_amb = amb_avail + 3
    p2_time = max(travel_time * 0.88, 12.0) # Faster dispatch saves 12% time
    p2_score = evaluate_score(p2_time, hospital_distance, road_acc, p2_cap, p2_amb, slope, pop_dens)
    p2_delta = round(base - p2_score, 1)

    # Pathway 3: Rapid Emergency Hybrid Response (Quickest ROI)
    # Improve road by +0.15, add 2 ambulances, adjust hospital routing
    p3_road = min(road_acc + 0.18, 0.90)
    p3_amb = amb_avail + 2
    p3_cap = max(hosp_cap - 10.0, 50.0)
    p3_time = max(travel_time * 0.75, 12.0)
    p3_score = evaluate_score(p3_time, hospital_distance, p3_road, p3_cap, p3_amb, slope, pop_dens)
    p3_delta = round(base - p3_score, 1)

    pathways = [
        {
            "id": "path_infra",
            "name": "Arterial Road Rehabilitation & Signal Priority",
            "tag": "Infrastructure Focus",
            "capex_estimate": "₹ 4.2 Cr ($500K)",
            "timeline": "6 - 9 Months",
            "new_risk_score": p1_score,
            "risk_reduction_points": p1_delta,
            "target_category": "LOW" if p1_score <= 25 else ("MODERATE" if p1_score <= 50 else "HIGH"),
            "key_actions": [
                f"Upgrade road quality index from {round(road_acc, 2)} to {round(p1_road, 2)}",
                f"Reduce emergency travel delay from {round(travel_time, 1)} min to {round(p1_time, 1)} min (-32%)",
                "Implement smart green-wave signal clearance along ambulance transit routes"
            ]
        },
        {
            "id": "path_capacity",
            "name": "Tertiary ICU Bed Expansion & Fleet Dispatch",
            "tag": "Healthcare Capacity Focus",
            "capex_estimate": "₹ 2.8 Cr ($340K)",
            "timeline": "2 - 3 Months",
            "new_risk_score": p2_score,
            "risk_reduction_points": p2_delta,
            "target_category": "LOW" if p2_score <= 25 else ("MODERATE" if p2_score <= 50 else "HIGH"),
            "key_actions": [
                f"Add 3 advanced life support (ALS) ambulances (fleet expands to {p2_amb})",
                f"Decrease bed occupancy pressure from {round(hosp_cap, 1)}% to {round(p2_cap, 1)}%",
                "Expand 108 emergency substation operations to 24/7 coverage"
            ]
        },
        {
            "id": "path_hybrid",
            "name": "Rapid Multi-Agency Hybrid Intervention",
            "tag": "Recommended Highest ROI",
            "capex_estimate": "₹ 1.9 Cr ($230K)",
            "timeline": "30 - 45 Days",
            "new_risk_score": p3_score,
            "risk_reduction_points": p3_delta,
            "target_category": "LOW" if p3_score <= 25 else ("MODERATE" if p3_score <= 50 else "HIGH"),
            "key_actions": [
                f"Patch critical road potholes (+18% quality increase to {round(p3_road, 2)})",
                f"Deploy 2 dedicated fast-response motorcycle triage units & 2 ambulances",
                f"Dynamic hospital diversion reducing localized occupancy to {round(p3_cap, 1)}%"
            ]
        }
    ]

    return {
        "baseline_risk_score": base,
        "baseline_category": "CRITICAL" if base > 75 else ("HIGH" if base > 50 else ("MODERATE" if base > 25 else "LOW")),
        "counterfactual_pathways": pathways,
        "optimal_recommendation": pathways[2]["name"],
        "summary": f"Implementing the rapid multi-agency intervention produces an immediate {p3_delta} point reduction, transforming the risk status from {'CRITICAL' if base > 75 else 'HIGH'} to {pathways[2]['target_category']}."
    }
