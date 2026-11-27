"""
Dataset Generator for Emergency Healthcare Risk Analysis
Generates 10,000 realistic geospatial records with emergency healthcare,
topographic, road, population, and capacity metrics.
"""

import os
import json
import numpy as np
import pandas as pd

def generate_emergency_dataset(num_records: int = 10000, seed: int = 42) -> pd.DataFrame:
    np.random.seed(seed)
    
    # Sub-regions/districts with distinct geographic & demographic profiles
    districts_config = [
        {"name": "Central Metro Core", "lat_center": 13.0827, "lon_center": 80.2707, "base_pop": 18000, "base_hosp_dist": 2.5, "base_elev": 10, "base_slope": 2, "base_road": 0.85},
        {"name": "North Industrial Belt", "lat_center": 13.1500, "lon_center": 80.2200, "base_pop": 12000, "base_hosp_dist": 6.0, "base_elev": 15, "base_slope": 3, "base_road": 0.70},
        {"name": "South Tech Corridor", "lat_center": 12.9200, "lon_center": 80.2300, "base_pop": 14000, "base_hosp_dist": 4.0, "base_elev": 18, "base_slope": 4, "base_road": 0.90},
        {"name": "West Suburb Foothills", "lat_center": 13.0500, "lon_center": 80.1200, "base_pop": 7500,  "base_hosp_dist": 9.5, "base_elev": 65, "base_slope": 12, "base_road": 0.65},
        {"name": "Thiruvallur Rural West", "lat_center": 13.1200, "lon_center": 79.9000, "base_pop": 2200,  "base_hosp_dist": 18.0, "base_elev": 110, "base_slope": 18, "base_road": 0.45},
        {"name": "Kanchipuram South Hinterland", "lat_center": 12.8300, "lon_center": 79.7000, "base_pop": 1800,  "base_hosp_dist": 24.0, "base_elev": 140, "base_slope": 22, "base_road": 0.40},
        {"name": "Chengalpattu Coastal South", "lat_center": 12.6900, "lon_center": 80.0000, "base_pop": 3100,  "base_hosp_dist": 15.0, "base_elev": 25, "base_slope": 6, "base_road": 0.55},
        {"name": "Western Ghats Border Ridge", "lat_center": 13.2200, "lon_center": 79.6000, "base_pop": 850,   "base_hosp_dist": 32.0, "base_elev": 320, "base_slope": 28, "base_road": 0.30},
    ]

    records_per_district = num_records // len(districts_config)
    extra_records = num_records % len(districts_config)

    data = []
    rec_counter = 1

    for idx, dist in enumerate(districts_config):
        n = records_per_district + (extra_records if idx == 0 else 0)
        
        # Spatial jitter around center
        lats = dist["lat_center"] + np.random.normal(0, 0.08, n)
        lons = dist["lon_center"] + np.random.normal(0, 0.08, n)
        
        # Demographic & Healthcare parameters with realistic correlation
        pop_density = np.clip(np.random.normal(dist["base_pop"], dist["base_pop"] * 0.4, n), 150, 25000)
        hosp_distance = np.clip(np.random.normal(dist["base_hosp_dist"], dist["base_hosp_dist"] * 0.35, n), 0.5, 48.0)
        
        # Terrain
        elevation = np.clip(np.random.normal(dist["base_elev"], dist["base_elev"] * 0.3, n), 2, 450)
        slope = np.clip(np.random.normal(dist["base_slope"], dist["base_slope"] * 0.35, n), 0, 35)
        
        # Road condition & accessibility
        road_accessibility = np.clip(np.random.normal(dist["base_road"], 0.15, n), 0.1, 0.98)
        road_condition = np.clip(np.round(road_accessibility * 5 + np.random.normal(0, 0.5, n)), 1, 5).astype(int)
        
        # Travel time is non-linearly affected by distance, slope, road quality, and traffic
        traffic_factor = np.clip(pop_density / 15000.0, 0.8, 2.2)
        terrain_penalty = 1.0 + (slope / 40.0) ** 1.5
        road_penalty = 1.0 + (1.0 - road_accessibility) * 1.8
        
        # Speed base in km/h
        base_speed = 40.0 / (traffic_factor * road_penalty * terrain_penalty)
        travel_time = np.clip((hosp_distance / np.maximum(base_speed, 8.0)) * 60 + np.random.normal(0, 3, n), 4, 135)
        
        # Hospital capacity and resources
        hospital_capacity = np.clip(np.random.normal(68, 18, n), 15, 99) # % occupancy
        bed_availability = np.clip(np.round((100 - hospital_capacity) * np.random.uniform(0.5, 1.8, n)), 0, 140).astype(int)
        ambulance_availability = np.clip(np.round((1.0 - (hosp_distance / 50.0)) * 10 + np.random.normal(0, 1.5, n)), 0, 14).astype(int)
        
        emergency_service_score = np.clip(
            (road_accessibility * 3.5 + (14 - np.minimum(hosp_distance, 14)) * 0.35 + (ambulance_availability / 14) * 3.0),
            0.5, 10.0
        )
        
        historical_incidents = np.clip(np.round((pop_density / 1000) * 12 + np.random.poisson(15, n)), 3, 480).astype(int)
        weather_severity = np.clip(np.random.beta(2, 5, n), 0.05, 0.95)
        
        healthcare_density = np.clip((12.0 / np.maximum(hosp_distance, 1.0)) * np.random.uniform(0.6, 1.4, n), 0.1, 9.5)
        
        for i in range(n):
            rid = f"REG_{rec_counter:05d}"
            rec_counter += 1
            
            p_dens = float(pop_density[i])
            h_dist = float(hosp_distance[i])
            t_time = float(travel_time[i])
            r_acc = float(road_accessibility[i])
            r_cond = int(road_condition[i])
            elev = float(elevation[i])
            slp = float(slope[i])
            h_cap = float(hospital_capacity[i])
            b_avail = int(bed_availability[i])
            a_avail = int(ambulance_availability[i])
            e_score = float(emergency_service_score[i])
            incidents = int(historical_incidents[i])
            w_sev = float(weather_severity[i])
            h_dens = float(healthcare_density[i])
            
            # Formula for synthetic ground truth risk score (0 to 100)
            # High risk: high travel time, high hospital distance, poor road accessibility, high hospital capacity, high slope, low ambulance avail, high weather severity
            t_time_norm = min(t_time / 90.0, 1.0) * 28.0
            h_dist_norm = min(h_dist / 35.0, 1.0) * 18.0
            road_risk = (1.0 - r_acc) * 16.0
            cap_risk = min(h_cap / 100.0, 1.0) * 12.0
            terrain_risk = min(slp / 30.0, 1.0) * 10.0
            pop_risk = min(p_dens / 20000.0, 1.0) * 8.0
            resource_deficit = (1.0 - min(a_avail / 10.0, 1.0)) * 8.0
            
            # Combine components with realistic noise
            raw_risk = t_time_norm + h_dist_norm + road_risk + cap_risk + terrain_risk + pop_risk + resource_deficit + np.random.normal(0, 2.5)
            risk_score = round(float(np.clip(raw_risk, 2.0, 99.0)), 1)
            
            if risk_score <= 25.0:
                risk_cat = "LOW"
            elif risk_score <= 50.0:
                risk_cat = "MODERATE"
            elif risk_score <= 75.0:
                risk_cat = "HIGH"
            else:
                risk_cat = "CRITICAL"
                
            data.append({
                "region_id": rid,
                "district_name": dist["name"],
                "latitude": round(float(lats[i]), 5),
                "longitude": round(float(lons[i]), 5),
                "population_density": round(p_dens, 1),
                "hospital_distance": round(h_dist, 2),
                "travel_time": round(t_time, 1),
                "road_accessibility": round(r_acc, 3),
                "road_condition": r_cond,
                "elevation": round(elev, 1),
                "slope": round(slp, 1),
                "hospital_capacity": round(h_cap, 1),
                "bed_availability": b_avail,
                "ambulance_availability": a_avail,
                "emergency_service_score": round(e_score, 2),
                "historical_incidents": incidents,
                "weather_severity": round(w_sev, 2),
                "healthcare_density": round(h_dens, 2),
                "risk_score": risk_score,
                "risk_category": risk_cat
            })

    df = pd.DataFrame(data)
    return df

if __name__ == "__main__":
    output_dir = os.path.join(os.path.dirname(__file__), "..", "data")
    os.makedirs(output_dir, exist_ok=True)
    csv_path = os.path.join(output_dir, "emergency_dataset.csv")
    print("Generating 10,000 synthetic emergency healthcare spatial records...")
    df = generate_emergency_dataset(10000)
    df.to_csv(csv_path, index=False)
    print(f"Saved dataset to {csv_path} with {len(df)} records.")
    print("Risk Category breakdown:")
    print(df["risk_category"].value_counts())
