# HazardX — AI Road Hazard Intelligence Platform

[![Release](https://img.shields.io/badge/Release-v1.0.8-00f2fe?style=for-the-badge&logo=github)](https://github.com/Akaash-8/HazardX/releases/tag/v1.0.8)
[![Python](https://img.shields.io/badge/Python-3.10%2B-blue?style=for-the-badge&logo=python)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?style=for-the-badge&logo=fastapi)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-19-61dafb?style=for-the-badge&logo=react)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-6.2-646cff?style=for-the-badge&logo=vite)](https://vitejs.dev)
[![Ultralytics YOLOv8](https://img.shields.io/badge/YOLOv8-Computer_Vision-FF6F00?style=for-the-badge&logo=yolo)](https://ultralytics.com)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-336791?style=for-the-badge&logo=postgresql)](https://www.postgresql.org)
[![Security](https://img.shields.io/badge/Auth-Argon2id_%2B_zxcvbn-green?style=for-the-badge&logo=security)](https://owasp.org)
[![License](https://img.shields.io/badge/License-MIT-purple?style=for-the-badge)](LICENSE)

---

## 🌟 Executive Overview

**HazardX** is a next-generation civic road intelligence and infrastructure maintenance platform engineered to detect, classify, track, deduplicate, and analyze roadway surface defects (specifically potholes, cavities, and structural road hazards) across urban and highway transit corridors.

By combining deep learning computer vision (**Ultralytics YOLOv8**), multi-modal perceptual deduplication (**Haversine + CLAHE + 64-bit dHash + 3D HSV + ORB**), high-performance browser GIS cartography (**Leaflet + Leaflet.heat**), and enterprise-grade cryptographic security (**Argon2id + Resend OTP**), HazardX bridges citizen crowdsourcing with municipal public works workflows.

```
                                  +-----------------------------------------------+
                                  |            Client Browser Devices             |
                                  |   (Desktop Displays, Tablets, Mobile Phones)  |
                                  +-----------------------------------------------+
                                             |                            ^
                                HTTP/REST    |                            | Static Assets & Imagery
                                Form-Data    v                            | (CORS Enabled)
                                  +-----------------------------------------------+
                                  |         FastAPI REST Service (:8000)          |
                                  |      (main.py - CORS, Auth Dependencies)      |
                                  +-----------------------------------------------+
                                      |                |                   |
             +------------------------+                |                   +------------------------+
             |                                         |                                            |
             v                                         v                                            v
  +-----------------------+                 +-----------------------+                    +-----------------------+
  |   Auth & Security     |                 |  YOLOv8 & Perceptual  |                    |  Database Persistence |
  |  - Argon2id / bcrypt  |                 |   Duplicate Engine    |                    |   (SQLAlchemy ORM)    |
  |  - JWT Bearer Tokens  |                 |  - best.pt Weights    |                    |  - PostgreSQL 18      |
  |  - Resend Mail API    |                 |  - Haversine Filter   |                    |  - 7 Tabular Models   |
  |  - Brute-force Guards |                 |  - dHash / HSV / ORB  |                    |  - Row Locking        |
  +-----------------------+                 +-----------------------+                    +-----------------------+
              |                                         |                                            |
              v                                         v                                            v
     [Resend Cloud SMTP]                    [Local Storage Engine]                       [PostgreSQL 18 DB]
     - OTP Password Reset                   - uploaded_images/*.jpg                      - users, submissions
     - Email Verification                   - uploaded_images/crops/*                    - hazards, observations
     - Security Advisories                  - StaticFiles Mounting                       - resets, tokens, logs
```

---

## ✨ Core Features & Highlights

### 1. 🔍 Real-Time AI Detection Lab
- **Multi-Source Ingestion:** Accepts drag-and-drop file uploads, image selection, live WebRTC camera capture (with front/rear lens switching), and pre-calibrated highway corridor test presets.
- **Deep Learning Inference:** YOLOv8 deep learning model trained on roadway surface defects, returning bounding boxes, confidence percentages, and dynamic severity classifications (`CRITICAL`, `HIGH`, `MODERATE`).
- **Telemetry Acquisition:** Automatic GPS coordinate detection via HTML5 Geolocation API, interactive pin dragging, and reverse geocoding via OpenStreetMap Nominatim.

### 2. 🧠 Multi-Modal Spatial & Perceptual Deduplication Engine
HazardX prevents redundant work orders and map clutter through a 4-stage hybrid verification pipeline:
1. **Haversine Spatial Filtering:** Filters candidate hazards within a 25-meter radius bounding box.
2. **CLAHE LAB Preprocessing:** Contrast Limited Adaptive Histogram Equalization normalizes dynamic lighting, wet pavement, and harsh shadows.
3. **Perceptual Difference Hashing (dHash):** Computes 64-bit structural gradients with Hamming distance comparison.
4. **3D HSV Histogram & ORB Descriptors:** Evaluates color distribution and invariant keypoints to classify reports as `likely_duplicate`, `possible_duplicate`, or `new_pothole`.

### 3. 🗺️ Advanced GIS Cartography & Heatmaps
- **6 Dynamic Basemaps:** OpenStreetMap Standard, Esri Night Canvas, OSM Inverted Dark, CartoDB Dark Matter, Esri Satellite Ortho, and OpenTopoMap.
- **Spatial Heatmaps:** Integrated `leaflet.heat` density layer rendering real-time defect concentration gradients across transit corridors.
- **Visual Alert States:** Clustered pins with pulsing radar halos for critical hazards and interactive selection drawers.

### 4. 🔒 Enterprise Security & Identity
- **Modern Password Hashing:** Argon2id primary hashing ($t=3, m=64\text{MB}, p=4$) with automatic transparent upgrade for legacy bcrypt hashes.
- **Entropy & Policy Enforcement:** Client and server-side password scoring via `zxcvbn`, enforcing NIST SP 800-63B standards (12-character minimum, passphrase support).
- **Brute-Force & Timing Mitigation:** 5-attempt rate-limit lockout with 5-minute cooldown; constant-time dummy hashing on invalid email lookups.
- **Cryptographic Email Workflows:** Resend-powered 6-digit OTP delivery for secure password resets and email verification tokens.

### 5. 👥 Civic Contributor Reliability Ranking
- Public transparency leaderboard with tier badges (`Diamond Scout`, `Gold Surveyor`, `Silver Auditor`, `Bronze Scout`).
- Empirical mathematical scoring model weighting total submissions, ground-truth verification rate, and bounding-box precision:
  $$\text{Score} = (\text{Total Submissions} \times 10) + (\text{Verified Rate} \times 50) + (\text{High Confidence} \times 20)$$

### 6. 📊 Analytics, Corridor Risk & Data Export
- Comprehensive defect ledger with multi-column filtering, search, and pagination.
- Monitored corridor derivation (e.g., NH-44, Outer Ring Road, Devanahalli Arterials) calculating road risk scores and resolution timelines.
- One-click **CSV Data Export** for municipal reporting and external GIS analysis.

---

## 🛠️ Technology Stack

| Layer | Technologies Used | Description |
|---|---|---|
| **Frontend Framework** | **React 19** + **Vite 6** | High-performance single page application with modern JSX transform and Rollup bundling |
| **Styling & Design** | **CSS3 Modern Design Tokens** | Glassmorphic HUD, dark obsidian / civil light modes, responsive mobile bottom dock |
| **GIS & Mapping** | **Leaflet 1.9.4** + **Leaflet.heat** | Hardware-accelerated maps, custom SVG markers, density heatmap layer |
| **Iconography** | **Lucide React** | Clean, accessible vector icons across all views |
| **Client Security** | **zxcvbn** | Real-time client-side password strength estimation |
| **Backend Framework** | **FastAPI 0.115+** (Python 3.10+) | Asynchronous, high-throughput REST API with automatic OpenAPI / Swagger docs |
| **ASGI Web Server** | **Uvicorn Standard** | Event-loop ASGI production server |
| **Database & ORM** | **PostgreSQL 18** + **SQLAlchemy 2.0** | Relational schemas, transactional integrity, indexed geospatial coordinates |
| **Object Detection AI** | **Ultralytics YOLOv8** | Neural network weights fine-tuned on road defect datasets |
| **Perceptual CV** | **OpenCV (`cv2`)** + **Pillow** + **NumPy** | CLAHE, 64-bit dHash, HSV histogram correlation, ORB keypoint extraction |
| **Auth Cryptography** | **Argon2-cffi** + **PyJWT** + **Passlib** | Argon2id password hashing, constant-time checks, signed bearer tokens |
| **Email Service** | **Resend Python SDK** + REST Fallback | Cloud transactional delivery of verification emails and cryptographic OTP codes |

---

## 📂 Project Directory Structure

```
HazardX - Project/
├── README.md                             # Repository documentation and setup guide
├── DEVELOPMENT_LOG.md                    # Chronological engineering log and git milestones
├── PROJECT_REPORT.md                     # Comprehensive technical audit report (v1.0.8)
├── help.txt                              # Quickstart cheatsheet and operational guide
├── .gitignore                            # Git exclusion rules (caches, models, venvs)
│
├── HazardX/                              # Backend FastAPI Application
│   ├── .env.example                      # Environment variables template
│   ├── Start-Backend.bat                 # One-click Windows launch script
│   ├── requirements.txt                  # Python dependencies
│   ├── main.py                           # FastAPI application, routes, and YOLO loader
│   ├── database.py                       # SQLAlchemy models & connection pool
│   ├── auth.py                           # Argon2id, JWT, lockout guards, reliability scoring
│   ├── duplicate_detection.py            # Spatial Haversine & visual perceptual deduplication
│   ├── email_service.py                  # Resend transactional email client & templates
│   ├── init_db.py                        # Database migration & table initialization
│   ├── inspect_db.py                     # Database diagnostic inspector
│   ├── seed_users.py                     # Contributor seed dataset
│   ├── verify_user.py                    # User verification helper
│   ├── normalize_image_paths.py          # Filesystem path separator normalizer
│   ├── check_model.py                    # Model integrity verification
│   ├── map_test.html                     # Standalone Leaflet map debug viewer
│   ├── backups/                          # Seed data backups (hazards_backup.json)
│   └── test_*.py                         # 9 automated unit, integration, and E2E test suites
│
└── hazardx-frontend/                     # Frontend React + Vite Application
    ├── .env.example                      # Frontend environment template
    ├── Start-Frontend.bat                # One-click Windows launch script
    ├── package.json                      # NPM dependencies and scripts
    ├── vite.config.js                    # Vite bundler configuration & code-splitting
    ├── index.html                        # HTML5 document root with meta viewport
    └── src/
        ├── main.jsx                      # React application bootstrap
        ├── App.jsx                       # Master layout, router, keyboard shortcuts
        ├── App.css                       # Layout stylesheets and responsive breakpoints
        ├── index.css                     # Global styles, CSS variables, glassmorphic themes
        ├── api.js                        # Unified Axios/Fetch API client
        ├── Dashboard.jsx                 # Operations hub, KPI cards, recent defects
        ├── DetectionView.jsx             # AI Detection Lab, WebRTC camera capture, mini map
        ├── MapView.jsx                   # Fullscreen Leaflet GIS map with 6 tile layers
        ├── ReportsView.jsx               # Tabular defect register with CSV export
        ├── RoadNetworkView.jsx           # Monitored corridor registry and hazard density
        ├── AnalyticsView.jsx             # Defect severity charts and deduplication stats
        ├── ContributorsView.jsx          # Public civic contributor reliability leaderboard
        ├── ProfileView.jsx               # Authenticated contributor dossier & submissions
        ├── SettingsView.jsx              # System preferences & detection sensitivity
        ├── AuthModal.jsx                 # Modal for Login, Register, OTP Reset, and Verify
        ├── CameraModal.jsx               # HTML5 WebRTC live camera modal
        ├── LocationPickerModal.jsx       # Interactive fullscreen GIS coordinate picker
        ├── PotholeDetailDrawer.jsx       # Slide-in defect inspector with observation timeline
        ├── components/                   # Modular UI components (Toast, Mascot, Modals)
        ├── context/                      # ThemeContext provider
        ├── data/                         # Infrastructure corridor derivation logic
        └── utils/                        # Image path resolution and password strength utilities
```

---

## 🚀 Quick Start Guide

### Prerequisites
- **Python 3.10+** (with `pip` and virtual environment support)
- **Node.js 18+** & **npm**
- **PostgreSQL 14+** (recommended: PostgreSQL 18 running locally on port 5432)

---

### Step 1: Database Setup
1. Create a PostgreSQL database named `hazardx`:
   ```sql
   CREATE DATABASE hazardx;
   ```
2. Verify credentials (default connection string configured in `.env.example`: `postgresql://postgres:postgres@localhost:5432/hazardx`).

---

### Step 2: Backend Setup (`HazardX/`)

1. Open a terminal in the `HazardX` directory:
   ```bash
   cd HazardX
   ```

2. Create and activate a Python virtual environment:
   ```bash
   # Windows (PowerShell)
   python -m venv hazardx-env
   .\hazardx-env\Scripts\activate

   # Linux / macOS
   python3 -m venv hazardx-env
   source hazardx-env/bin/activate
   ```

3. Install required Python packages:
   ```bash
   pip install -r requirements.txt
   ```

4. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   *Edit `.env` to configure your `DATABASE_URL`, `JWT_SECRET`, and optional `RESEND_API_KEY`.*

5. Initialize database tables and seed initial data:
   ```bash
   python init_db.py
   python seed_users.py
   ```

6. Start the FastAPI ASGI server:
   ```bash
   uvicorn main:app --reload --host 127.0.0.1 --port 8000
   ```
   *(Or double-click `Start-Backend.bat` on Windows)*

7. The API is now live at:
   - **Interactive API Documentation:** [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
   - **Alternative ReDoc UI:** [http://127.0.0.1:8000/redoc](http://127.0.0.1:8000/redoc)
   - **API Health Check:** [http://127.0.0.1:8000/](http://127.0.0.1:8000/)

---

### Step 3: Frontend Setup (`hazardx-frontend/`)

1. Open a new terminal in the `hazardx-frontend` directory:
   ```bash
   cd hazardx-frontend
   ```

2. Install Node dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables (optional):
   ```bash
   cp .env.example .env
   ```

4. Launch the Vite development server:
   ```bash
   npm run dev
   ```
   *(Or double-click `Start-Frontend.bat` on Windows)*

5. Open your browser and navigate to:
   - **HazardX Web Console:** [http://localhost:5173](http://localhost:5173)

---

## 📡 API Reference Overview

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/` | System status, API version, and loaded model metadata | Public |
| `POST` | `/detect` | Ingest road imagery, run YOLOv8, execute deduplication | Verified Contributor |
| `GET` | `/hazards` | Retrieve all canonical hazards with observation records | Public |
| `GET` | `/hazards/{id}` | Inspect a single hazard with complete observation history | Public |
| `POST` | `/hazards/link-observation` | Link a new observation to an existing canonical hazard | Verified Contributor |
| `POST` | `/hazards/create-canonical` | Force creation of a distinct canonical hazard | Verified Contributor |
| `PATCH` | `/hazards/{id}/status` | Update hazard maintenance status (`detected`, `verified`, `resolved`) | Verified Contributor |
| `GET` | `/analytics/duplicate-stats` | Retrieve deduplication engine performance metrics | Public |
| `POST` | `/auth/register` | Register new contributor with password entropy check | Public |
| `POST` | `/auth/login` | Authenticate with Argon2id and receive JWT Bearer token | Public |
| `GET` | `/auth/me` | Fetch authenticated user profile and submission history | Bearer Token |
| `PUT` | `/auth/me` | Update contributor display name and bio | Bearer Token |
| `POST` | `/auth/forgot-password` | Request a 6-digit cryptographic OTP password reset | Public |
| `POST` | `/auth/verify-reset-code` | Verify 6-digit OTP code validity | Public |
| `POST` | `/auth/reset-password` | Set new password with verified OTP token | Public |
| `GET` | `/auth/contributors` | Public leaderboard of verified contributors | Public |

---

## 🧪 Verification & Test Suites

The platform includes 9 automated test suites in `HazardX/`:

```bash
cd HazardX
.\hazardx-env\Scripts\activate

# Run security and authentication test suite
python test_auth_security.py

# Run multi-modal perceptual deduplication test suite
python test_duplicate_detection.py

# Run end-to-end duplicate linking workflow test
python test_e2e_duplicate_flow.py

# Run image persistence and static mounting test
python test_e2e_image_persistence.py

# Run password reset and OTP lifecycle test
python test_password_reset.py

# Run API endpoint integration tests
python test_api.py
python test_detect_endpoint.py
python test_unverified_detect.py
python test_presets_inference.py
```

---

## 📄 License & Attribution

This project is licensed under the **MIT License**.

- **Detection Model:** YOLOv8 neural network architecture by [Ultralytics](https://ultralytics.com).
- **Mapping:** Tiles provided by OpenStreetMap contributors, CartoDB, and Esri.
- **Iconography:** Lucide Icons.
- **Created & Maintained By:** Akaash-8 & the HazardX Engineering Team.

