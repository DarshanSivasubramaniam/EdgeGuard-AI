"""
Tests for ML Pipeline and Inference Engine
"""

import pytest
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.ml.generate_dataset import generate_emergency_dataset
from app.ml.pipeline import train_and_evaluate_pipeline
from app.ml.predict import predict_single_region
from app.services.emergency import evaluate_and_rank_hospitals, generate_emergency_routes

def test_dataset_generation():
    df = generate_emergency_dataset(100)
    assert len(df) == 100
    assert "risk_score" in df.columns
    assert "risk_category" in df.columns
    assert set(df["risk_category"].unique()).issubset({"LOW", "MODERATE", "HIGH", "CRITICAL"})

def test_ml_prediction_output():
    sample_features = {
        "population_density": 12000.0,
        "hospital_distance": 18.5,
        "travel_time": 55.0,
        "road_accessibility": 0.45,
        "road_condition": 2,
        "elevation": 120.0,
        "slope": 15.0,
        "hospital_capacity": 85.0,
        "bed_availability": 10,
        "ambulance_availability": 1,
        "emergency_service_score": 3.5,
        "historical_incidents": 120,
        "weather_severity": 0.6,
        "healthcare_density": 0.8
    }
    res = predict_single_region(sample_features)
    assert "risk_score" in res
    assert 0 <= res["risk_score"] <= 100
    assert res["risk_category"] in ["LOW", "MODERATE", "HIGH", "CRITICAL"]
    assert "contributing_factors" in res
    assert len(res["contributing_factors"]) > 0

def test_hospital_recommendation():
    user_lat = 13.0827
    user_lon = 80.2707
    ranked = evaluate_and_rank_hospitals(user_lat, user_lon)
    assert len(ranked) > 0
    assert ranked[0]["is_recommended"] is True
    assert "recommendation_reason" in ranked[0]

def test_route_generation():
    user_lat = 13.0827
    user_lon = 80.2707
    ranked = evaluate_and_rank_hospitals(user_lat, user_lon)
    routes = generate_emergency_routes(user_lat, user_lon, ranked[0])
    assert len(routes) == 3
    route_types = [r["type"] for r in routes]
    assert "Fastest" in route_types
    assert "Safest" in route_types
    assert "Alternative" in route_types
