"""
Unit tests for Stacking Meta-Ensemble, E2SFCA Spatial Accessibility,
and Counterfactual Optimization Engine.
"""

import pytest
import sys
import os

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.ml.spatial_e2sfca import calculate_e2sfca_scores, get_decay_weight
from app.ml.counterfactual import compute_counterfactual_pathways
from app.ml.predict import predict_single_region
from app.services.emergency import SAMPLE_HOSPITALS

def test_decay_weight_curve():
    assert get_decay_weight(10.0) == 1.00 # Immediate catchment
    assert get_decay_weight(25.0) == 0.68 # Intermediate catchment
    assert get_decay_weight(45.0) == 0.22 # Sub-critical catchment
    assert get_decay_weight(80.0) == 0.04 # Remote catchment

def test_e2sfca_spatial_accessibility():
    sample_demand = [
        {"region_id": "R1", "latitude": 13.06, "longitude": 80.24, "population_density": 5000, "road_accessibility": 0.8},
        {"region_id": "R2", "latitude": 12.90, "longitude": 80.10, "population_density": 8000, "road_accessibility": 0.5},
    ]
    scored, summary = calculate_e2sfca_scores(sample_demand, SAMPLE_HOSPITALS)
    assert len(scored) == 2
    assert "e2sfca_score" in scored[0]
    assert 0 <= scored[0]["e2sfca_score"] <= 100
    assert summary["gini_inequity_coefficient"] >= 0.0
    assert summary["total_hospitals_evaluated"] == len(SAMPLE_HOSPITALS)

def test_counterfactual_sensitivity():
    sample_features = {
        "travel_time": 68.0,
        "hospital_distance": 25.0,
        "road_accessibility": 0.38,
        "hospital_capacity": 88.0,
        "ambulance_availability": 1,
        "slope": 16.0,
        "population_density": 12000.0
    }
    res = compute_counterfactual_pathways(sample_features, 84.5)
    assert "counterfactual_pathways" in res
    assert len(res["counterfactual_pathways"]) == 3
    for p in res["counterfactual_pathways"]:
        assert "risk_reduction_points" in p
        assert p["risk_reduction_points"] > 0
        assert p["new_risk_score"] < 84.5

def test_predict_with_counterfactuals_and_ensemble():
    sample_features = {
        "population_density": 10000.0,
        "hospital_distance": 15.0,
        "travel_time": 48.0,
        "road_accessibility": 0.5,
        "road_condition": 2,
        "elevation": 50.0,
        "slope": 10.0,
        "hospital_capacity": 80.0,
        "bed_availability": 12,
        "ambulance_availability": 2,
        "emergency_service_score": 4.0,
        "historical_incidents": 90,
        "weather_severity": 0.4,
        "healthcare_density": 1.1
    }
    pred = predict_single_region(sample_features)
    assert "risk_score" in pred
    assert "counterfactual_pathways" in pred
    assert len(pred["counterfactual_pathways"]) == 3
    assert "ml_class_probabilities" in pred
    assert "model_used" in pred
