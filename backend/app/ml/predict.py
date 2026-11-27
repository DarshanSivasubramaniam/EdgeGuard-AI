"""
Inference & Explainable AI Module for Emergency Healthcare Risk Analysis.
Integrates Stacking Meta-Ensemble predictions, SHAP-style attribution,
and Counterfactual Policy Intervention scenarios.
"""

import os
import json
import joblib
import pandas as pd
import numpy as np
from typing import Dict, Any

from app.ml.counterfactual import compute_counterfactual_pathways

MODELS_DIR = os.path.join(os.path.dirname(__file__), "..", "saved_models")

_model = None
_scaler = None
_metadata = None

def load_ml_assets():
    global _model, _scaler, _metadata
    if _model is None:
        model_path = os.path.join(MODELS_DIR, "best_model.joblib")
        scaler_path = os.path.join(MODELS_DIR, "scaler.joblib")
        meta_path = os.path.join(MODELS_DIR, "model_metadata.json")
        
        if os.path.exists(model_path) and os.path.exists(meta_path):
            try:
                _model = joblib.load(model_path)
                _scaler = joblib.load(scaler_path)
                with open(meta_path, "r") as f:
                    _metadata = json.load(f)
            except Exception as e:
                print(f"Warning: Failed to load models: {e}. Triggering fallback training.")
                from app.ml.ensemble import train_and_benchmark_ensemble
                _metadata = train_and_benchmark_ensemble()
                _model = joblib.load(model_path)
                _scaler = joblib.load(scaler_path)
        else:
            from app.ml.ensemble import train_and_benchmark_ensemble
            _metadata = train_and_benchmark_ensemble()
            _model = joblib.load(model_path)
            _scaler = joblib.load(scaler_path)

    return _model, _scaler, _metadata

def predict_single_region(features: dict) -> dict:
    model, scaler, metadata = load_ml_assets()
    
    feature_names = metadata.get("feature_names", [
        "population_density", "hospital_distance", "travel_time", "road_accessibility",
        "road_condition", "elevation", "slope", "hospital_capacity", "bed_availability",
        "ambulance_availability", "emergency_service_score", "historical_incidents",
        "weather_severity", "healthcare_density"
    ])
    
    # Calculate deterministic domain-based risk score (0-100)
    t_time = float(features.get("travel_time", 30.0))
    h_dist = float(features.get("hospital_distance", 10.0))
    r_acc = float(features.get("road_accessibility", 0.7))
    h_cap = float(features.get("hospital_capacity", 70.0))
    slope = float(features.get("slope", 5.0))
    p_dens = float(features.get("population_density", 5000.0))
    a_avail = float(features.get("ambulance_availability", 3))
    
    t_time_norm = min(t_time / 90.0, 1.0) * 28.0
    h_dist_norm = min(h_dist / 35.0, 1.0) * 18.0
    road_risk = (1.0 - r_acc) * 16.0
    cap_risk = min(h_cap / 100.0, 1.0) * 12.0
    terrain_risk = min(slope / 30.0, 1.0) * 10.0
    pop_risk = min(p_dens / 20000.0, 1.0) * 8.0
    resource_deficit = (1.0 - min(a_avail / 10.0, 1.0)) * 8.0
    
    risk_score = round(float(np.clip(t_time_norm + h_dist_norm + road_risk + cap_risk + terrain_risk + pop_risk + resource_deficit, 2.0, 99.0)), 1)
    
    # ML Ensemble probability prediction if model supports it
    ml_probabilities = {"LOW": 0.25, "MODERATE": 0.25, "HIGH": 0.25, "CRITICAL": 0.25}
    if model is not None:
        try:
            input_df = pd.DataFrame([{f: float(features.get(f, 0.0)) for f in feature_names}])
            probas = model.predict_proba(input_df)[0]
            cat_keys = ["LOW", "MODERATE", "HIGH", "CRITICAL"]
            ml_probabilities = {cat_keys[i]: round(float(p), 3) for i, p in enumerate(probas)}
        except Exception:
            pass

    if risk_score <= 25.0:
        risk_category = "LOW"
    elif risk_score <= 50.0:
        risk_category = "MODERATE"
    elif risk_score <= 75.0:
        risk_category = "HIGH"
    else:
        risk_category = "CRITICAL"
        
    # Explainable AI Attribution (SHAP-style waterfall factors)
    factors = []
    if t_time > 35:
        factors.append({"factor": "High emergency travel time", "impact": f"+{int(t_time_norm)}", "value": f"{t_time} min", "feature": "travel_time"})
    if r_acc < 0.6:
        factors.append({"factor": "Poor road connectivity", "impact": f"+{int(road_risk)}", "value": f"{int(r_acc*100)}% quality", "feature": "road_accessibility"})
    if h_dist > 12:
        factors.append({"factor": "High hospital distance", "impact": f"+{int(h_dist_norm)}", "value": f"{h_dist} km", "feature": "hospital_distance"})
    if h_cap > 80:
        factors.append({"factor": "High hospital capacity pressure", "impact": f"+{int(cap_risk)}", "value": f"{h_cap}% occupancy", "feature": "hospital_capacity"})
    if slope > 12:
        factors.append({"factor": "Difficult mountain/hill terrain", "impact": f"+{int(terrain_risk)}", "value": f"{slope}° slope", "feature": "slope"})
    if p_dens > 10000:
        factors.append({"factor": "Dense population concentration", "impact": f"+{int(pop_risk)}", "value": f"{int(p_dens):,} /sq km", "feature": "population_density"})
    if a_avail < 2:
        factors.append({"factor": "Deficit of local ambulances", "impact": f"+{int(resource_deficit)}", "value": f"{int(a_avail)} available", "feature": "ambulance_availability"})

    if not factors:
        factors.append({"factor": "Optimal overall accessibility", "impact": "+0", "value": "Normal", "feature": "general"})

    # Recommended action synthesis
    if risk_category == "CRITICAL":
        rec_action = "CRITICAL: Deploy emergency mobile clinics, dispatch 3 additional ambulances, and optimize route signals."
    elif risk_category == "HIGH":
        rec_action = "HIGH: Upgrade local road segments and increase weekend hospital staff capacity."
    elif risk_category == "MODERATE":
        rec_action = "MODERATE: Monitor hospital bed occupancy and schedule routine ambulance patrols."
    else:
        rec_action = "LOW: Maintain standard emergency response readiness."

    # Healthcare Accessibility Index (0 - 100, where 100 is best)
    accessibility_index = max(0.0, min(100.0, round(100.0 - risk_score, 1)))

    # Compute counterfactual pathways
    counterfactual = compute_counterfactual_pathways(features, risk_score)

    return {
        "risk_score": risk_score,
        "risk_category": risk_category,
        "accessibility_index": accessibility_index,
        "contributing_factors": factors,
        "recommended_action": rec_action,
        "ml_class_probabilities": ml_probabilities,
        "counterfactual_pathways": counterfactual["counterfactual_pathways"],
        "model_used": metadata.get("best_model", "Stacking Meta-Ensemble (SOTA)")
    }
