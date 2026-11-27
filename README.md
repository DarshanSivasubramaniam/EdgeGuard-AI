# Emergency Healthcare Accessibility & Government Alert System
> **AI-Powered Geospatial Risk Analysis for Proactive Emergency Healthcare Planning**

---

## 🌟 Executive Summary & Project Vision

The **Emergency Healthcare Intelligence System** is an enterprise-grade academic demonstration platform designed as a **3D Digital Twin** for government disaster management and health infrastructure planning authorities. 

By unifying **Machine Learning (Logistic Regression, Random Forest, XGBoost)**, **Geospatial GIS Data (Terrain Elevation, Slope, Road Accessibility)**, and **Healthcare Facility Capacity**, the platform generates an **Emergency Healthcare Risk Score (0-100)** across geographical grid regions.

---

## 📐 System Architecture

```
                                    +-----------------------------------------+
                                    |        3D Digital Twin GIS Map          |
                                    |    (React + MapLibre / Canvas 3D)       |
                                    +--------------------+--------------------+
                                                         |
                                                         v
                                    +--------------------+--------------------+
                                    |         FastAPI REST Backend            |
                                    |       (Python 3.11 / Uvicorn)           |
                                    +---------+---------------------+---------+
                                              |                     |
                                              v                     v
                        +---------------------+-----+   +-----------+-------------+
                        |  XGBoost ML Pipeline       |   | Hospital & Routing Engine   |
                        |  - 14 Spatial Features    |   | - Proximity & Bed Capacity  |
                        |  - SHAP Explainable AI     |   | - Multi-Route Optimizer     |
                        +---------------------------+   +-------------------------+
```

---

## 🚀 Major Application Pages

| Route | Page Title | Key Capabilities |
| :--- | :--- | :--- |
| `/dashboard` | **Emergency Command Dashboard** | Live KPI counters, 3D Risk Map preview, Underserved region table, Hospital capacity tracker |
| `/risk-map` | **3D Geographical Risk Map** | Interactive 3D terrain elevation mesh, extruded colored risk polygons, drawer analysis |
| `/healthcare-access` | **Healthcare Access Index** | Regional accessibility scoring (0-100) & prioritized underserved district rankings |
| `/emergency` | **Emergency Mode Dispatch** | Live incident origin picker, hospital suitability ranking, 3D route comparison (Fastest, Safest, Alternative) |
| `/hospitals` | **Hospital Capacity Tracker** | Real-time bed occupancy %, ICU free beds, ambulance fleet, trauma rating |
| `/routes` | **Road Quality Analyzer** | Road surface quality index, terrain slope friction, congestion bottleneck reports |
| `/alerts` | **Government Alert System** | Multi-stakeholder risk alert ticket generation & simulated notification dispatch |
| `/analytics` | **Analytics Intelligence** | Recharts visual analytics (Risk distribution pie, district risk comparison, travel time delay line chart) |
| `/ml-model` | **ML Model Monitoring & XAI** | Model comparison (Logistic Regression, Random Forest, XGBoost), feature importances, SHAP factor breakdown |
| `/data-sources` | **Data Source Registry** | DEM elevation, census demographics, OSM road network integration logs with DEMO DATA badges |
| `/settings` | **System Settings** | Offline mode fallback toggles, model retraining controls, 3D exaggeration scale |

---

## 📊 Risk Score Calculation & Categories

$$\text{Risk Score} \in [0, 100]$$

- **0 - 25 = LOW** (Green `#10B981`) - Optimal emergency healthcare access
- **26 - 50 = MODERATE** (Yellow `#F59E0B`) - Adequate coverage, monitor peak congestion
- **51 - 75 = HIGH** (Orange `#F97316`) - Substantial travel delays, road quality deficits
- **76 - 100 = CRITICAL** (Dark Red `#DC2626`) - Severe healthcare deficit, immediate government intervention required

---

## 🛠️ Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons, Recharts, Canvas 3D GIS Engine
- **Backend**: Python 3.13 / FastAPI, Pandas, NumPy, Scikit-learn, XGBoost, Joblib, Pytest
- **Database**: PostgreSQL / PostGIS (or fallback SQLite/GeoJSON)
- **Containerization**: Docker, Docker Compose

---

## 💻 Quick Start & Running Instructions

### 1. Prerequisites
- Node.js (v18+) & npm
- Python (3.10+)

### 2. Run Backend (FastAPI + ML Pipeline)

```bash
cd backend
python -m pip install -r requirements.txt

# Generate 10,000 spatial dataset records
python app/ml/generate_dataset.py

# Train Logistic Regression, Random Forest & XGBoost models
python app/ml/pipeline.py

# Start FastAPI server (runs on http://localhost:8000)
python app/main.py
```

### 3. Run Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
# Application opens on http://localhost:3000
```

---

## 🐳 Docker Setup

To run the complete stack using Docker Compose:

```bash
docker compose up --build
```

Access points:
- **Frontend Command Center**: `http://localhost:3000`
- **FastAPI Backend API**: `http://localhost:8000/docs`
- **PostGIS Database**: `localhost:5432`

---

## 🧪 Unit Testing

Run unit tests for dataset generation, ML inference, hospital ranking, and route recommendation:

```bash
python -m pytest backend/tests/test_ml.py
```

---

## ⏱️ 5-Minute Academic Project Demonstration Script

Follow this step-by-step walkthrough during your project demonstration:

1. **STEP 1: Open Command Center Dashboard (`/dashboard`)**
   - Show the 6 main KPI counters (10,000 Regions Monitored, 2,183 High Risk, 995 Critical).
   - Point out the OPERATIONAL status badge and real-time data update clock.

2. **STEP 2: Inspect 3D Geographical Digital Twin (`/risk-map`)**
   - Click **3D Risk Map** in the sidebar. Adjust pitch/rotation sliders to rotate the 3D terrain elevation mesh.
   - Show how critical regions appear as extruded colored blocks (Green = Low, Red = Critical).
   - Toggle heatmap metrics (Travel Time, Hospital Capacity, Road Quality).

3. **STEP 3: Select a Critical Region & Inspect Explainable AI (XAI)**
   - Click a red grid block on the map.
   - Show the slide-in **Region Analysis Drawer** displaying the **Risk Score (e.g. 84.1 / 100 CRITICAL)**.
   - Read out the dynamic **Recommended Government Action**.

4. **STEP 4: Review Machine Learning Model Benchmarks (`/ml-model`)**
   - Open **ML Model & XAI**.
   - Show the model comparison table evaluating **Logistic Regression**, **Random Forest**, and **XGBoost**.
   - Point out feature importances (**Travel Time**, **Hospital Distance**, **Terrain Slope**).
   - Use the interactive SHAP slider to demonstrate real-time feature attribution.

5. **STEP 5: Trigger Emergency Mode & Hospital Recommendation (`/emergency`)**
   - Click **ACTIVATE EMERGENCY MODE**.
   - Click an incident location on the map.
   - Show how the AI ranks nearby hospitals and awards the **RECOMMENDED** badge with detailed rationale.

6. **STEP 6: Route Optimization & Multi-Agency Government Alert (`/alerts`)**
   - Compare the 3 route choices (**Route 1 Fastest**, **Route 2 Safest**, **Route 3 Alternative**).
   - Click **RUN SIMULATED GOVERNMENT ALERT DISPATCH**.
   - Demonstrate multi-departmental delivery receipts (District Admin, Emergency Healthcare Ops, Ambulance Command).
