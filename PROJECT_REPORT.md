# HazardX — AI Road Hazard Intelligence Platform
## Comprehensive Architectural, Technical, and Operational Project Report

**Document Version:** 1.0.8  
**Audit Date:** October 15, 2026  
**Scope:** Full repository codebase inspection (`HazardX/` backend, `hazardx-frontend/` frontend, database schemas, API routes, machine learning pipelines, GIS cartography, and test suites).  
**Authorship / Audit Status:** Antigravity Autonomous Systems Engineering & Codebase Audit.  

---

## 1. Project Overview, Objectives, and Key Features

### 1.1 Project Overview
**HazardX** is an end-to-end civic road intelligence and infrastructure maintenance platform engineered to detect, classify, track, deduplicate, and analyze roadway surface defects (specifically potholes, cavities, and structural road hazards) in urban and highway transit corridors. The system combines modern browser-based GIS cartography, deep learning computer vision inference (YOLOv8), multi-modal computer vision perceptual deduplication, cryptographic identity and contributor reliability scoring, and municipal workflow tracking.

### 1.2 Core Objectives
1. **Automated Defect Identification:** Remove subjective manual reporting by enabling surveyors and citizens to upload roadway imagery or capture real-time camera telemetry, automatically identifying defects via convolutional neural networks.
2. **Physical Asset Deduplication:** Prevent map clutter and duplicate work orders by distinguishing multiple photographs of the same physical pothole from separate defects in close spatial proximity.
3. **Temporal Tracking & Observation Histories:** Link successive survey reports to single canonical roadway hazards, tracking physical degradation or repair history over time.
4. **Civic Contributor Verification & Reliability:** Foster trusted crowdsourced road auditing by enforcing email verification, strong password policies, and an empirical reliability scoring formula that rewards high ground-truth accuracy.
5. **Spatial Road Asset Management:** Map defects across distinct municipal corridors (e.g., Bengaluru Urban corridors such as NH-44, Outer Ring Road, and Devanahalli Arterials) to guide public works prioritization and municipal resurfacing budgets.

### 1.3 Key Features
- **Real-Time AI Detection Lab:** Multi-source image ingestion (drag-and-drop, filesystem upload, camera capture with facing-mode toggle, or sample presets) with automatic coordinate acquisition via HTML5 Geolocation or OpenStreetMap Nominatim reverse geocoding.
- **YOLOv8 Edge & Server Inference:** Pothole object detection bounding boxes, confidence scoring, and dynamic severity categorization (`CRITICAL`, `HIGH`, `MODERATE`).
- **Spatial & Visual Duplicate Detection Engine:** A hybrid pipeline combining Haversine geographic radius filtering (25-meter bounding box), CLAHE LAB contrast normalization, 64-bit difference hashing (dHash), 3D HSV color histogram correlation, and ORB keypoint descriptor matching.
- **Dynamic Leaflet GIS Cartography:** Interactive map with 6 distinct basemaps (OSM, Esri Night Canvas, OSM Inverted Dark, CartoDB Dark Matter, Esri Satellite Ortho, OpenTopoMap), clustered marker pins, pulsing critical defect alerts, selection ripples, and density heatmaps via `leaflet.heat`.
- **Enterprise-Grade Authentication & Security:** Argon2id password hashing with legacy bcrypt verification and transparent automatic upgrading; zxcvbn password entropy evaluation; NIST SP 800-63B policy compliance; 5-attempt brute-force lockout with constant-time dummy hashing; Resend-powered 6-digit cryptographic OTP password reset; and single-use 30-minute email verification tokens.
- **Contributor Dossier & Reliability Rankings:** Public leaderboard and private contributor profile computing empirical reliability scores based on submission volume, ground-truth verification rate, and bounding-box precision.
- **Comprehensive Defect Registry & Analytics:** Tabular inspection register with multi-column filtering, pagination, and CSV data export; interactive defect density charts; corridor risk indices; and deduplication metrics.

---

## 2. Technology Stack and Architecture

### 2.1 Technology Stack Summary

| Layer | Technology | Version / Specification | Role in System |
|---|---|---|---|
| **Frontend Framework** | React | 19.0.0 | Component rendering, reactive state management |
| **Build & Bundler** | Vite | 6.2.0 | Development server, Rollup production bundling, code-splitting |
| **GIS / Mapping** | Leaflet + Leaflet.heat | 1.9.4 / 0.2.0 | Interactive map, custom canvas pins, tile switching, density heatmap |
| **Icons & UI** | Lucide React | 0.475.0 | SVG iconography throughout all dashboard views and drawers |
| **Security (Client)** | zxcvbn | 4.4.2 (lazy-loaded chunk) | Real-time client-side password entropy evaluation |
| **Backend Framework** | FastAPI | 0.115.0+ | Asynchronous RESTful API framework, OpenAPI auto-documentation |
| **ASGI Server** | Uvicorn | Standard | High-performance ASGI web server |
| **ORM & Database** | SQLAlchemy + PostgreSQL | 2.0+ / PostgreSQL 18 | Relational database schema, connection pooling, transactional locking |
| **Computer Vision (AI)** | Ultralytics YOLOv8 | YOLOv8.3 (weights: `train-4/weights/best.pt`) | Road defect object detection, bounding box regression |
| **Perceptual CV** | OpenCV (`cv2`) + Pillow + NumPy | 4.10+ / 10.0+ / 1.26+ | CLAHE normalization, dHash computation, HSV histograms, ORB descriptors |
| **Password Security** | Argon2-cffi + Passlib (bcrypt) | OWASP recommended config | Argon2id primary hashing (t=3, m=64MB, p=4), legacy bcrypt fallback |
| **Email Service** | Resend Python SDK + HTTP Fallback | Resend REST API | Transactional OTP delivery, verification tokens, security notifications |

### 2.2 System Architecture Diagram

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

### 2.3 Directory Structure
```
HazardX - Project/
├── .gitignore
├── DEVELOPMENT_LOG.md                     # Verifiable chronological git timeline
├── PROJECT_REPORT.md                     # Comprehensive technical project audit
├── help.txt                              # Reference document
├── HazardX/                              # Backend FastAPI application
│   ├── .env                              # Active server environment variables
│   ├── .env.example                      # Environment template
│   ├── Start-Backend.bat                 # Windows launch script for Uvicorn
│   ├── Project_Booting_Steps.txt         # Service and database startup instructions
│   ├── requirements.txt                  # Python dependencies
│   ├── auth.py                           # Argon2id, bcrypt, JWT tokens, reliability formula
│   ├── database.py                       # SQLAlchemy models, PostgreSQL connection, migrations
│   ├── duplicate_detection.py            # Spatial Haversine, CLAHE, dHash, HSV, ORB deduplication
│   ├── email_service.py                  # Resend integration, templates for OTP & verification
│   ├── main.py                           # FastAPI routing, static mounting, YOLO model loading
│   ├── init_db.py                        # Database initialization & table creation script
│   ├── inspect_db.py                     # Database diagnostic inspector script
│   ├── seed_users.py                     # Contributor seed script
│   ├── verify_user.py                    # User verification helper script
│   ├── normalize_image_paths.py          # Legacy path separator normalizer
│   ├── check_model.py                    # Model validation script
│   ├── map_test.html                     # Standalone Leaflet map debug file
│   ├── runs/detect/train-4/weights/      # Fine-tuned YOLOv8 custom weights (`best.pt`)
│   ├── uploaded_images/                  # Persisted original survey telemetry
│   │   └── crops/                        # Persisted isolated bounding-box defect crops
│   ├── Pothole-detection-2/              # Roboflow dataset with train/test/valid splits
│   └── test_*.py                         # Test suites (9 verification scripts)
└── hazardx-frontend/                     # Frontend Vite + React application
    ├── .env.example                      # Frontend environment template
    ├── Start-Frontend.bat                # Windows launch script for Vite dev server
    ├── package.json                      # Node packages & build scripts
    ├── vite.config.js                    # Vite configuration & Rollup chunking rules
    ├── index.html                        # HTML5 root with responsive meta tags
    └── src/
        ├── main.jsx                      # React 19 application bootstrapping
        ├── App.jsx                       # Root view router, global shortcuts, operational bar
        ├── App.css                       # Application layout, drawers, responsive queries
        ├── index.css                     # Design tokens, color palette, glassmorphism, animations
        ├── api.js                        # Centralized fetch client for backend endpoints
        ├── Dashboard.jsx                 # Operations hub, KPI metrics, mini map, recent defects
        ├── DetectionView.jsx             # AI Detection Lab, file uploads, camera modal, mini map
        ├── MapView.jsx                   # Fullscreen Leaflet map, 6 basemaps, heatmaps, pins
        ├── ReportsView.jsx               # Tabular defect register, filters, sorting, CSV export
        ├── RoadNetworkView.jsx           # Monitored corridor registry and defect density
        ├── AnalyticsView.jsx             # Severity distribution, monthly trends, deduplication KPIs
        ├── ContributorsView.jsx          # Public contributor reliability ranking leaderboard
        ├── ProfileView.jsx               # Authenticated contributor dossier, personal telemetry
        ├── SettingsView.jsx              # Detection sensitivity sliders, GIS region selector
        ├── AuthModal.jsx                 # Login, registration, OTP reset, and verification modal
        ├── CameraModal.jsx               # HTML5 WebRTC live camera capture modal
        ├── LocationPickerModal.jsx       # Interactive GIS coordinate pin placement modal
        ├── PotholeDetailDrawer.jsx       # Slide-in defect inspector with observation timeline
        ├── components/                   # Reusable UI widgets (PotholeMascot, Toast, Modals)
        ├── context/                      # ThemeContext (dark obsidian / light civil mode)
        ├── data/                         # Infrastructure corridor derivation & enrichers
        └── utils/                        # Image path resolvers and password entropy utilities
```

---

## 3. Frontend Pages, Components, and User Workflows

### 3.1 Primary Application Views

#### 1. Operations Dashboard (`Dashboard.jsx`)
- **Key Metrics Overview:** Displays genuine database telemetry counters: Total Detected Potholes, Critical Severity Alerts, Active Unresolved Hazards, Monitored Corridors, and System Status.
- **Embedded Interactive GIS Map:** A live Leaflet instance supporting zoom, layer changes, and pin selection.
- **Recent Defect Carousel / List:** Instant view of recent road defects with formatted road names, timestamps, and severity badges.
- **Workflow Action Bar:** Quick links to New Detection, Telemetry Synchronization, and Corridor Monitoring.

#### 2. AI Road Surface Defect Detection Lab (`DetectionView.jsx`)
- **Multi-Source Imagery Ingestion:**
  1. *Drag-and-Drop / File Upload:* Accepts JPEG, PNG, and WEBP raster imagery.
  2. *Live Camera Capture (`CameraModal.jsx`):* Real-time WebRTC camera feed with video device selection, resolution optimization, and facing-mode toggle (front vs rear environment camera).
  3. *Survey Corridors Sample Presets:* Pre-loaded road defect telemetry for immediate testing on NH-44, Outer Ring Road, and Devanahalli Arterials.
- **Spatial Telemetry Controls:**
  - HTML5 High-Accuracy Geolocation acquisition button.
  - Interactive Mini Map with draggable pin and reverse geocoding via OpenStreetMap Nominatim.
  - Fullscreen GIS Coordinate Picker Modal (`LocationPickerModal.jsx`).
- **Inference Execution & Result Card:**
  - Overlaid bounding boxes with confidence percentages and severity chips.
  - Immediate feedback indicating defect count, model connectivity status, and duplicate detection outcome.
  - Unverified account warning banner blocking unauthorized telemetry ingestion.

#### 3. Road Network & Corridor Registry (`RoadNetworkView.jsx`)
- Dynamically derives monitored corridors from recorded defect coordinates and road names.
- Computes corridor risk levels (`CRITICAL`, `HIGH`, `MODERATE`), active hazard counts, resolution rates, and last inspection dates.
- Interactive corridor selection filters the defect register and highlights hazards along that specific corridor.

#### 4. Pothole Detection & Defect Registry (`ReportsView.jsx`)
- High-density tabular defect ledger.
- Multi-dimensional filtering by severity (`ALL`, `CRITICAL`, `HIGH`, `MODERATE`, `LOW`) and status (`detected`, `verified`, `resolved`).
- Real-time text search across Pothole ID, Road Name, and Coordinates.
- Sorting by Defect ID, AI Confidence, or Date Reported.
- Paginated table (12 items per page) with thumbnail popovers, full-screen lightbox inspection (`ImageLightboxModal`), and one-click **CSV Export**.

#### 5. Road Defect & Surface Analytics (`AnalyticsView.jsx`)
- **Empirical Severity Breakdown:** Real distribution of database records across critical, high, moderate, and low severity tiers.
- **Chronological Detection Trends:** Monthly defect timeline tracking cumulative reports vs resolved defects.
- **Deduplication Engine KPIs:** Direct telemetry from `/analytics/duplicate-stats` displaying Distinct Potholes vs Total Observations, deduplication percentage, and algorithm spatial search radius.

#### 6. Contributor Network & Reliability Rankings (`ContributorsView.jsx`)
- Public civic leaderboard showcasing active contributors sorted by their empirical contribution score.
- Displays contributor display name, bio, registration date, total submissions, valid detections, ground-truth verifications, tier badge (`Diamond Scout`, `Gold Surveyor`, `Silver Auditor`, `Bronze Scout`), and calculated Reliability Percentage.
- Educational formula banner explaining the mathematical scoring model.

#### 7. My Contributor Dossier (`ProfileView.jsx`)
- Private authenticated dashboard for logged-in contributors.
- Personal telemetry ledger displaying individual upload submissions and verified hazards.
- Profile editing (Display Name and Contributor Bio) with direct PostgreSQL synchronization via `PUT /auth/me`.
- Contributor tier badge with progress indicators toward higher tiers.

#### 8. System Configuration & GIS Parameters (`SettingsView.jsx`)
- Inference sensitivity slider (adjusting confidence threshold between 40% and 90%).
- Interface appearance switch (Light mode, Dark Obsidian mode, or System Sync).
- Project milestone timeline (`ProjectTimeline.jsx`) documenting platform version releases.

### 3.2 Modals, Drawers, and Supporting Components
- **Pothole Detail Drawer (`PotholeDetailDrawer.jsx`):** Slide-in inspection panel displaying high-resolution defect imagery, workflow progression steppers (`Detected` -> `Verified` -> `Resolved`), severity overrides, geographic coordinates with Google Maps external routing, and a chronological **Observation Evidence History** showing all duplicate photographs linked to this physical pothole.
- **Duplicate Review Modal (`DuplicateReviewModal.jsx`):** Side-by-side visual comparison between a newly uploaded photograph and the closest existing physical pothole on record, presenting calculated spatial distance (meters) and visual similarity percentage. Gives the surveyor two explicit actions:
  1. *Link as Observation:* Increments the canonical pothole's observation counter and links the new photo as temporal evidence.
  2. *Create Separate Defect:* Confirms this is a distinct physical hazard and creates a new canonical pin.
- **Authentication Modal (`AuthModal.jsx`):** Unified multi-step modal handling:
  - Account Sign-In (with timing side-channel mitigation and lockout feedback).
  - Account Registration (with real-time zxcvbn password strength meter, password visibility toggles, and email dispatch confirmation).
  - Forgot Password OTP Request (with 60-second resend cooldown).
  - 6-Digit OTP Verification (with 10-minute expiry and attempt countdown).
  - New Password Reset (with NIST SP 800-63B enforcement and confirmation email).
- **Interactive Easter Egg (`PotholeMascot.jsx` & `SecretRoadXModal.jsx`):** Animated interactive companion "Patchy" that reacts to cursor hover, clicks, and page navigation, providing helpful civil engineering tips and unlocking the experimental "RoadX Autonomic Pavement Lab".
- **Contribution Toast (`ContributionToast.jsx`):** Non-blocking bottom-right notification celebrating newly recorded road telemetry and awarding contribution experience points.
- **Global Keyboard Shortcuts (`KeyboardShortcutsModal.jsx`):** Power-user hotkeys for 1-6 view navigation, `T` for theme toggle, `R` for telemetry refresh, and `?` for shortcuts guide.

### 3.3 User Workflows

```
Workflow 1: Civic Pothole Reporting & Deduplication
[Surveyor Ingests Image] -> [HTML5 GPS / Mini-Map Coordinates] -> [Run YOLOv8 Inference]
                                                                          |
                    +-----------------------------------------------------+
                    |
                    v
    [Backend Evaluates Haversine <= 25m & Visual Similarity]
                    |
      +-------------+-------------+
      |                           |
      v (Score >= 0.65)           v (Score < 0.65 or Dist > 25m)
[Duplicate Review Modal]     [Canonical Hazard Created]
      |                           |
      +--- Option A: Link --------+--> [Observation History Updated]
      |
      +--- Option B: Separate ---> [New Canonical Pin Created]
```

```
Workflow 2: Contributor Verification & Telemetry Upload
[Register Account] -> [Verification Token Sent via Resend] -> [User Clicks Email Link]
         |                                                                   |
         v                                                                   v
[Unverified State]                                                 [Verified Contributor]
- Can browse maps, reports, & analytics                            - Full upload permissions active
- Blocked on /detect telemetry upload                              - Scores and leaderboards update
```

---

## 4. Backend APIs, Authentication, and Security

### 4.1 Complete API Endpoint Ledger

| Method | Endpoint | Authentication Level | Purpose / Description |
|---|---|---|---|
| `GET` | `/` | Public | System health check, API version (`1.0.8`), and YOLO model loading status |
| `POST` | `/auth/register` | Public | Contributor registration with NIST password rules, zxcvbn evaluation, and token dispatch |
| `POST` | `/auth/verify-email` | Public | Single-use token verification (POST payload), activating verified contributor privileges |
| `GET` | `/auth/verify-email` | Public | Browser direct URL handler for email verification links |
| `POST` | `/auth/resend-verification` | Optional Bearer | Resends verification email with 60-second cooldown rate-limiting |
| `POST` | `/auth/login` | Public | User authentication with Argon2id/bcrypt verification, rehash upgrade, and 5-min lockout |
| `POST` | `/auth/logout` | Public | Client-side logout confirmation |
| `GET` | `/auth/me` | Bearer Required | Fetches current user profile and calculated contribution statistics |
| `PUT` | `/auth/me` | Bearer + Verified | Updates user display name and biography |
| `GET` | `/auth/email-service-status`| Public | Checks whether Resend transactional email provider is configured |
| `POST` | `/auth/forgot-password` | Public | Generates 6-digit cryptographic OTP, stores hashed token, and sends via Resend |
| `POST` | `/auth/verify-otp` | Public | Verifies 6-digit OTP (max 5 attempts) and issues single-use SHA-256 reset token |
| `POST` | `/auth/reset-password` | Public | Applies new password using verified reset token with strong password policy |
| `GET` | `/users/me/contributions` | Bearer Required | Retrieves all hazards and submissions created by the authenticated contributor |
| `GET` | `/contributors` | Public | Returns contributor network leaderboard sorted by calculated contribution score |
| `POST` | `/detect` | Optional Bearer (Verified if logged in) | Ingests road image, executes YOLOv8 detection, persists image, and executes duplicate check |
| `POST` | `/hazards/link-observation`| Optional Bearer (Verified if logged in) | Links new survey observation photo to an existing canonical physical hazard |
| `POST` | `/hazards/create-canonical`| Optional Bearer (Verified if logged in) | Creates new distinct physical hazard record upon user confirmation |
| `GET` | `/hazards/{id}/observations`| Public | Returns full observation history and evidence photos for a canonical hazard |
| `GET` | `/analytics/duplicate-stats`| Public | Returns genuine deduplication metrics (unique potholes, observations, dedup rate) |
| `POST` | `/hazards/check-duplicate` | Public (Diagnostic) | Diagnostic endpoint evaluating duplicate candidates without database commit |
| `GET` | `/hazards` | Public | Returns roadway hazards (canonical records by default, with observation summaries) |
| `PATCH`| `/hazards/{id}/status` | Optional Bearer (Verified if logged in) | Updates verification status (`detected`, `verified`, `resolved`) or severity |
| `GET` | `/uploaded_images/{file}` | Public (Static) | StaticFiles mount serving raw survey photos and extracted defect crops |

### 4.2 Authentication & Cryptographic Security Architecture

1. **Dual Hashing Engine with Transparent Rehash:**
   - **Primary Algorithm:** Argon2id (OWASP recommended parameters: time cost `t=3`, memory cost `m=65536` KiB / 64 MB, parallelism `p=4`).
   - **Backward Compatibility:** Validates legacy bcrypt password hashes (`$2b$`).
   - **Automatic Hash Upgrading:** Upon successful login with a legacy bcrypt hash, the backend transparently re-hashes the user's password using Argon2id and updates PostgreSQL.
2. **NIST SP 800-63B Strong Password Enforcement:**
   - Minimum length: 12 characters; maximum length: 128 characters.
   - Spaces and unicode characters permitted to encourage long passphrases.
   - Integrated `zxcvbn` password strength evaluation rejecting common dictionary patterns, sequences, and personal identifiers (email, display name).
3. **Brute-Force & Timing Side-Channel Protection:**
   - **Login Lockout:** Tracks failed attempts in `login_attempts` table. Exceeding 5 failures within 5 minutes locks the email address with a 429 Too Many Requests response.
   - **Timing Side-Channel Neutralization:** When an unregistered email is submitted to `/auth/login` or `/auth/forgot-password`, the backend performs simulated dummy hashing work (`hash_password("dummy...")`) so response times are indistinguishable from existing accounts.
   - **Generic Failure Responses:** Always returns `"Invalid email or password credentials."` without revealing whether the account exists.
4. **Email Verification Gatekeeper:**
   - Generates cryptographically secure 32-byte tokens (`secrets.token_urlsafe(32)`).
   - Only the SHA-256 hash is persisted in `email_verification_tokens` table.
   - 30-minute expiration with strict single-use consumption.
   - Unverified accounts are strictly blocked (`403 Forbidden`) from uploading survey telemetry or modifying hazard status.
5. **Two-Factor Password Reset OTP Workflow:**
   - Cryptographically random 6-digit OTP code (`secrets.randbelow(1000000)`).
   - Stored in `password_resets` as an Argon2id hash.
   - Enforces a maximum of 5 verification attempts per code.
   - Upon verification, issues a single-use SHA-256 authorization reset token valid for 15 minutes.
   - Invalidates all existing sessions for that user upon completion and sends a security confirmation email.

### 4.3 Contributor Reliability Scoring Formula
The platform implements an empirical reliability calculation derived entirely from real database records in [auth.py](file:///d:/Akaash/HazardX%20-%20Project/HazardX/auth.py#L225-L260):

$$\text{Reliability Score} = \left( 0.45 \times \frac{\text{Valid Submissions}}{\text{Total Submissions}} + 0.30 \times \frac{\text{Verified Hazards}}{\text{Total Hazards}} + 0.25 \times \overline{\text{Confidence}} \right) \times \text{Volume Weight}$$

Where:
- $\text{Volume Weight} = \min\left(1.0, \frac{\text{Total Submissions}}{5}\right)$ (penalizes single-sample noise).
- Contributor Tiers:
  - **Diamond Scout:** Contribution Score $\ge 500$ and Reliability $\ge 90\%$.
  - **Gold Surveyor:** Contribution Score $\ge 250$ and Reliability $\ge 75\%$.
  - **Silver Auditor:** Contribution Score $\ge 100$ and Reliability $\ge 60\%$.
  - **Bronze Scout:** Initial onboarding tier.

---

## 5. PostgreSQL Schema, Relationships, and Data Flow

The database is built on PostgreSQL with 7 normalized relational tables managed through SQLAlchemy ORM in [database.py](file:///d:/Akaash/HazardX%20-%20Project/HazardX/database.py).

### 5.1 Entity Relationship Diagram

```
+------------------------------------+             +------------------------------------+
|               users                |             |            submissions             |
+------------------------------------+             +------------------------------------+
| id (PK)                            |<---+   +--->| id (PK)                            |
| email (VARCHAR, UNIQUE, INDEX)     |    |   |    | user_id (FK -> users.id)           |
| display_name (VARCHAR)             |    |   |    | image_path (VARCHAR)               |
| hashed_password (VARCHAR)          |    |   |    | latitude (FLOAT)                   |
| role (VARCHAR)                     |    |   |    | longitude (FLOAT)                  |
| bio (TEXT)                         |    |   |    | hazard_count (INT)                 |
| email_verified_at (DATETIME)       |    |   |    | is_valid_detection (BOOLEAN)       |
| created_at (DATETIME)              |    |   |    | created_at (DATETIME)              |
| last_login_at (DATETIME)           |    |   |    +------------------------------------+
+------------------------------------+    |   |                      |
      |                 |                 |   |                      |
      | 1:N             | 1:N             |   |                      | 1:N
      v                 v                 |   |                      v
+-----------------+ +-------------------+ |   |    +------------------------------------+
| password_resets | | email_verif_tokens| |   |    |              hazards               |
+-----------------+ +-------------------+ |   |    +------------------------------------+
| id (PK)         | | id (PK)           | |   |    | id (PK)                            |<---+
| user_id (FK)    | | user_id (FK)      | |   |    | hazard_type (VARCHAR)              |    |
| email (INDEX)   | | token_hash (INDEX)| |   |    | confidence (FLOAT)                 |    |
| otp_hash        | | expires_at        | |   |    | latitude (FLOAT, INDEX)            |    |
| attempts        | | is_used (BOOLEAN) | |   |    | longitude (FLOAT, INDEX)           |    |
| max_attempts    | | created_at        | |   |    | image_path (VARCHAR)               |    |
| is_verified     | +-------------------+ |   |    | crop_path (VARCHAR)                |    |
| reset_token_hash|                       |   |    | perceptual_hash (VARCHAR)          |    |
| expires_at      |                       |   |    | observation_count (INT)            |    |
| is_used         |                       |   |    | canonical_hazard_id (FK -> hazards)|----+
+-----------------+                       |   |    | user_id (FK -> users.id)           |
                                          |   |    | submission_id (FK -> submiss.id)   |
                                          |   |    | severity (VARCHAR)                 |
                                          |   |    | status (VARCHAR)                   |
                                          |   |    | road_name (VARCHAR)                |
                                          |   |    | reported_at (DATETIME)             |
                                          |   |    | last_reported_at (DATETIME)        |
                                          |   |    +------------------------------------+
                                          |   |                      |
                                          |   |                      | 1:N
                                          |   |                      v
                                          |   |    +------------------------------------+
                                          |   |    |        hazard_observations         |
                                          |   |    +------------------------------------+
                                          |   +----| id (PK)                            |
                                          +--------| hazard_id (FK -> hazards.id)       |
                                                   | submission_id (FK -> submiss.id)   |
                                                   | user_id (FK -> users.id)           |
                                                   | image_path (VARCHAR)               |
                                                   | crop_path (VARCHAR)                |
                                                   | latitude (FLOAT)                   |
                                                   | longitude (FLOAT)                  |
                                                   | confidence (FLOAT)                 |
                                                   | severity (VARCHAR)                 |
                                                   | match_type (VARCHAR)               |
                                                   | similarity_score (FLOAT)           |
                                                   | distance_meters (FLOAT)            |
                                                   | review_status (VARCHAR)            |
                                                   | notes (TEXT)                       |
                                                   | created_at (DATETIME)              |
                                                   +------------------------------------+
```

### 5.2 Table Schemas and Purpose

1. **`users` Table:**
   - Primary entity for contributors, auditors, and administrators.
   - Tracks authentication credentials (`hashed_password`), verification status (`email_verified_at`), and profile metadata.
2. **`submissions` Table:**
   - Raw survey event record documenting every telemetry upload before defect parsing.
   - Stores survey location, file path, total defects detected, and validity flag.
3. **`hazards` Table:**
   - Canonical physical defect ledger.
   - Indexed on `(latitude, longitude)` for high-performance spatial bounding-box querying.
   - Stores bounding box perceptual hash (`perceptual_hash`), observation counter (`observation_count`), severity (`CRITICAL`, `HIGH`, `MODERATE`), status (`detected`, `verified`, `resolved`), and self-referential `canonical_hazard_id`.
4. **`hazard_observations` Table:**
   - Temporal evidence log recording each individual sighting of a canonical hazard.
   - Links each photographic survey to a single physical hazard with spatial distance, visual similarity score, and match categorization (`original`, `auto_duplicate`, `confirmed_duplicate`, `manual_link`).
5. **`password_resets` Table:**
   - Stores Argon2id hashed 6-digit OTP codes, attempt counters, and SHA-256 hashed password reset authorization tokens.
6. **`email_verification_tokens` Table:**
   - Single-use SHA-256 verification token hashes with 30-minute expiry timestamps.
7. **`login_attempts` Table:**
   - Security audit log capturing authentication attempts per email address to enforce the 5-minute brute-force lockout window.

---

## 6. Pothole Detection Pipeline, Image Uploads, Storage, and Duplicate Detection

### 6.1 YOLOv8 Computer Vision Pipeline
- **Model Architecture:** Ultralytics YOLOv8s (YOLOv8 Small) convolutional neural network fine-tuned on dedicated road defect imagery.
- **Weights Search Hierarchy:**
  1. `HazardX/runs/detect/train-4/weights/best.pt` (Primary fine-tuned model)
  2. `HazardX/runs/detect/train-3/weights/best.pt` (Fallback checkpoint)
  3. `HazardX/yolov8s.pt` (Base model checkpoint)
- **Inference Preprocessing & Output:**
  - Standardized image format conversion to RGB via Pillow.
  - Confidence rejection threshold: `CONFIDENCE_THRESHOLD = 0.50`.
  - Normalized bounding boxes: `[x1/w, y1/h, x2/w, y2/h]` calculated to ensure scale invariance across varying screen resolutions.
  - Automatic severity scoring:
    - $\ge 0.82 \implies \text{CRITICAL}$
    - $0.70 \le \text{conf} < 0.82 \implies \text{HIGH}$
    - $0.50 \le \text{conf} < 0.70 \implies \text{MODERATE}$

### 6.2 Image Uploads & File Storage
- **Storage Locations:**
  - Original images: `HazardX/uploaded_images/{uuid}.jpg`
  - Defect crops: `HazardX/uploaded_images/crops/{uuid}_crop.jpg`
- **Security & Integrity Validations:**
  - Strict 15MB upper file-size ceiling.
  - Server-side PIL image format parsing (rejecting spoofed MIME headers).
  - Cryptographically random UUID filenames (`uuid.uuid4().hex`) preventing directory traversal attacks (`../`) and filename collisions.
  - Automatic POSIX path normalization (converting Windows backslashes `\` to `/`).
  - Served through FastAPI `StaticFiles` mounted at `/uploaded_images`.

### 6.3 Multi-Modal Duplicate Detection Engine
The deduplication engine in [duplicate_detection.py](file:///d:/Akaash/HazardX%20-%20Project/HazardX/duplicate_detection.py) solves the problem of multiple surveyors photographing the same pothole under varying angles, distances, and lighting conditions.

```
+-------------------------------------------------------------------------------+
|                       DUPLICATE DETECTION ENGINE PIPELINE                     |
+-------------------------------------------------------------------------------+
  Stage 1: Spatial Bounding-Box Filter
  ------------------------------------
  Query: lat, lng
  SQL Query: lat BETWEEN (lat - delta) AND (lat + delta)
             lng BETWEEN (lng - delta) AND (lng + delta)
  Haversine Calculation:
      d = 2R * arcsin(sqrt(sin^2(dlat/2) + cos(lat1)*cos(lat2)*sin^2(dlng/2)))
  Filter: Retain only records where distance <= 25.0 meters.
                                |
                                v
  Stage 2: Computer Vision Normalization & Cropping
  --------------------------------------------------
  Bounding Box Defect Extraction -> 200x200 BGR Image
  Color Normalization: Convert BGR -> LAB Color Space
  Contrast Enhancement: Contrast Limited Adaptive Histogram Equalization (CLAHE)
  Convert back LAB -> BGR (Neutralizes shadow, asphalt wetness, and midday glare)
                                |
                                v
  Stage 3: Multi-Feature Visual Comparison
  ----------------------------------------
  Feature A: 64-bit Difference Perceptual Hash (dHash)
             - Resize to 9x8 grayscale, compare adjacent pixels.
             - Compute Hamming distance: Sim_hash = 1 - (HammingDist / 64)
  Feature B: 3D HSV Color Histogram Correlation
             - 16 Hue x 8 Saturation x 8 Value bins.
             - cv2.HISTCMP_CORREL (Yields -1.0 to 1.0, normalized to 0.0 - 1.0)
  Feature C: ORB Keypoint Descriptor Matching
             - Oriented FAST and Rotated BRIEF (max 500 features).
             - cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True)
             - Matches with Hamming distance < 64 evaluated against keypoint count.
                                |
                                v
  Stage 4: Calibrated Weighted Composite Score
  --------------------------------------------
  Similarity = (0.35 * Sim_hash) + (0.35 * Sim_hist) + (0.30 * Sim_orb)
                                |
                                v
  Stage 5: Categorical Outcome Decision
  -------------------------------------
  - Distance <= 25m AND Similarity >= 0.82  ==> "likely_duplicate"
  - Distance <= 25m AND Similarity >= 0.65  ==> "possible_duplicate"
  - Distance > 25m OR Similarity < 0.65     ==> "new_pothole"
```

---

## 7. Leaflet Maps, Basemaps, Heatmaps, and Visual Design

### 7.1 Cartographic Architecture
Built with Leaflet 1.9.4 and optimized for 60fps rendering using HTML5 Canvas overlays (`preferCanvas: true`):
- **Dynamic Tile Layer Swapping:** Seamless switching across 6 basemaps without losing marker positions, selected pins, or popup states:
  1. **Road Network (OSM Standard):** Default light civic mode.
  2. **Dark Gray Canvas (Esri Night):** Native dark cartography for high-contrast nighttime auditing (requires no API key).
  3. **Night Mode (OSM Inverted):** High-contrast dark inverted filter for low-bandwidth environments.
  4. **CartoDB Dark Matter:** Smooth cartographic tiles with configurable API key support.
  5. **Satellite Ortho (Esri World Imagery):** High-resolution aerial satellite photography for pavement texture verification.
  6. **Terrain Topography (OpenTopoMap):** Elevation contours for drainage and runoff analysis.
- **Density Heatmap Visualization (`leaflet.heat`):** Dynamically plots defect concentration with weighted intensity based on defect severity:
  - Critical Severity: Intensity weight `1.0`
  - High Severity: Intensity weight `0.75`
  - Moderate Severity: Intensity weight `0.50`
  - Color Gradient: Blue $\to$ Cyan $\to$ Amber $\to$ Crimson.
- **Marker Pin System:**
  - Custom HTML DivIcons with color-coded severity rings (`#dc2626` critical crimson, `#ea580c` high orange, `#d97706` moderate amber, `#16a34a` resolved emerald).
  - Selected pin pulsing ripples and animated marker scale transitions.
  - Critical unverified hazards feature non-intrusive CSS pulse animations to draw operator attention.
  - Popups include photo thumbnails, road names, and quick-inspection links.

### 7.2 Responsive Layout & Design System
- **Desktop Layout:** Fixed left navigation sidebar (240px) with sticky operational top bar, full-screen map viewport, and slide-in right drawer (380px).
- **Mobile Layout (Phones $\le 768$px):**
  - Slide-in navigation drawer with backdrop overlay.
  - 5-button responsive bottom navigation dock (`Map`, `Detect`, `Corridors`, `Reports`, `Menu`).
  - Full support for mobile safe area insets (`env(safe-area-inset-bottom)`).
  - Responsive cards with horizontal scrolling and swipeable tables.
- **Color Palette & Design Tokens:**
  - Dark Mode: Surface `#0f172a`, Elevated `#1e293b`, Text Primary `#f8fafc`, Accent Cyan `#0284c7`, Warning Amber `#f59e0b`.
  - Light Mode: Surface `#ffffff`, Subtle `#f8fafc`, Text Primary `#0f172a`, Borders `#e2e8f0`.

---

## 8. Deployment Configuration and Required Environment Variables

### 8.1 Backend Configuration (`HazardX/.env`)

> [!NOTE]
> Actual secret tokens and credentials have been omitted for security. Use the templates below to configure local or production deployments.

```ini
# Database Connection (PostgreSQL 18)
DATABASE_URL=postgresql://<DB_USER>:<DB_PASSWORD>@<DB_HOST>:<DB_PORT>/<DB_NAME>
# Example: postgresql://postgres:postgres@localhost:5432/hazardx

# JWT Cryptographic Signing Key
JWT_SECRET=<MINIMUM_32_CHAR_RANDOM_SECRET_STRING>

# Resend Transactional Email API Key
RESEND_API_KEY=re_<SECRET_API_KEY>

# Outbound Sender Address (must be verified in Resend dashboard)
EMAIL_FROM=HazardX Security <onboarding@resend.dev>
```

### 8.2 Frontend Configuration (`hazardx-frontend/.env`)

```ini
# Backend API Base URL (defaults to http://127.0.0.1:8000 if omitted)
VITE_API_BASE_URL=http://127.0.0.1:8000

# Optional: CartoDB Basemap Key (falls back to keyless endpoints if omitted)
VITE_CARTO_API_KEY=
```

### 8.3 Launch Scripts & Runtime Requirements

1. **Prerequisites:**
   - Python 3.10+ (with virtualenv in `HazardX/hazardx-env`).
   - Node.js 18+ and npm 9+.
   - PostgreSQL 18 running locally or on network host.
2. **Backend Execution:**
   - Command: `HazardX/Start-Backend.bat`
   - Script runs: `call hazardx-env\Scripts\activate.bat && uvicorn main:app --reload --host 127.0.0.1 --port 8000`
3. **Frontend Execution:**
   - Command: `hazardx-frontend/Start-Frontend.bat`
   - Script runs: `npm run dev` (starts Vite dev server on `http://localhost:5173`).

---

## 9. Implemented Features, Partially Implemented Features, Known Bugs, and Missing Features

### 9.1 Implemented & Verified Features

| Feature | Code Location | Status |
|---|---|---|
| **YOLOv8 Detection Pipeline** | `HazardX/main.py:907-1050` | Fully Implemented & Model Loaded |
| **Multi-Modal Deduplication Algorithm** | `HazardX/duplicate_detection.py:1-420` | Fully Implemented |
| **Observation Linking & Evidence Timeline** | `HazardX/main.py:1205-1278` | Fully Implemented |
| **Argon2id Hashing & Legacy bcrypt Upgrading** | `HazardX/auth.py:25-50` | Fully Implemented & Algorithm Verified |
| **NIST SP 800-63B & zxcvbn Password Policy** | `HazardX/auth.py:52-85` | Fully Implemented |
| **Brute-Force Lockout (5 attempts / 5 mins)** | `HazardX/main.py:450-466` | Fully Implemented |
| **Resend Email Integration (OTP & Verification)** | `HazardX/email_service.py:1-440` | Fully Implemented |
| **Interactive Leaflet Cartography & 6 Basemaps** | `hazardx-frontend/src/MapView.jsx` | Fully Implemented & UI Verified |
| **Density Heatmaps (`leaflet.heat`)** | `hazardx-frontend/src/MapView.jsx:350-380` | Fully Implemented & UI Verified |
| **WebRTC Live Camera Modal with Toggle** | `hazardx-frontend/src/CameraModal.jsx` | Fully Implemented & UI Verified |
| **Dynamic Responsive Mobile Dock & Drawer** | `hazardx-frontend/src/App.jsx:580-625` | Fully Implemented & Audit Verified |
| **CSV Telemetry Export** | `hazardx-frontend/src/ReportsView.jsx:65-85` | Fully Implemented |
| **Contributor Reliability Leaderboard** | `HazardX/auth.py:225-260` | Fully Implemented |

### 9.2 Partially Implemented Features
1. **Dynamic Backend Configuration in Production:**
   - The frontend currently has several direct references to `http://127.0.0.1:8000` in `App.jsx`, `DetectionView.jsx`, and `api.js` instead of exclusively sourcing `import.meta.env.VITE_API_BASE_URL`.
2. **Reverse Geocoding Attribution & Caching:**
   - Nominatim reverse geocoding in `DetectionView.jsx` runs directly from the client without server-side caching, which can hit OpenStreetMap's 1 request/second usage policy during rapid pin dragging.
3. **Automated Database Migrations:**
   - Database schema modifications are currently executed via manual `ALTER TABLE` statements inside `init_db.py` rather than an automated migration framework such as Alembic.

### 9.3 Known Bugs & Operational Gotchas
1. **Hardcoded Image URL Port in Database Serialization:**
   - In `HazardX/main.py`, image URLs are constructed as `f"http://127.0.0.1:8000/{norm_p}"`. If the backend is hosted on a domain name or remote IP, these URLs will continue pointing to localhost.
2. **PostgreSQL Service Daemon State on Windows:**
   - Inspection revealed that the Windows service name is not always registered as `postgresql-x64-18`. If PostgreSQL is not actively running as a background service, API requests to database-backed endpoints will fail with a connection timeout.
3. **No Automatic Retries for Resend API:**
   - If the external Resend API experiences network latency or rate-limiting, the request fails with a 502/503 without an asynchronous queue or exponential retry mechanism.

### 9.4 Missing / Future Desired Features
- **PostGIS Extension Integration:** Replace Haversine Python distance calculation with native PostGIS spatial indices (`ST_DWithin`, `ST_Point`) for scaling to millions of hazards.
- **Cloud Object Storage (AWS S3 / GCP Cloud Storage):** Move images out of the local `uploaded_images/` disk directory to cloud buckets with CDN signed URLs.
- **Municipal Work-Order Integration:** Direct webhook integrations with municipal ticketing systems (e.g., Open311).
- **Offline Progressive Web App (PWA) Telemetry Caching:** Enable field surveyors to record photos and GPS offline, syncing automatically when connectivity resumes.

---

## 10. Tests Performed, Actual Results, Limitations, and Future Improvements

### 10.1 Test Suites Present in Codebase

| Test File | Lines | Scope & Assertions |
|---|---|---|
| `test_auth_security.py` | 394 | 12 security requirements (NIST passwords, zxcvbn, lockout, OTP, email tokens) |
| `test_duplicate_detection.py`| 254 | Haversine distance, CLAHE normalization, dHash, HSV, ORB keypoints, duplicate outcomes |
| `test_e2e_duplicate_flow.py` | 315 | End-to-end multi-image detection, duplicate modal trigger, canonical linking |
| `test_e2e_image_persistence.py`| 146 | Disk persistence, MD5 hash integrity verification, static file serving |
| `test_password_reset.py` | 380 | Complete 6-digit OTP reset cycle, attempt invalidation, token expiry |
| `test_api.py` | 85 | Basic endpoint status codes, login, profile fetch, contributions |
| `test_detect_endpoint.py` | 35 | Direct multipart form upload to `/detect` endpoint |
| `test_unverified_detect.py` | 16 | Verifies that unverified contributor tokens receive HTTP 403 on `/detect` |
| `test_presets_inference.py` | 29 | Batch validation of survey sample preset images |

### 10.2 Actual Test Execution & Verification Findings

1. **Automated Unit & Algorithmic Modules (Verified):**
   - **Password Policy & Hashing:** Verified that passwords under 12 characters are rejected, predictable passwords fail via zxcvbn, and Argon2id correctly verifies and rehashes bcrypt strings.
   - **Perceptual Deduplication Math:** Verified that Haversine distance correctly returns 0.0m for identical points and ~11.1m for 0.0001° latitude offset. Verified dHash computation on normalized crops.
   - **Frontend UI & Visual Responsiveness:** Verified in browser at 1440px desktop, 390px iPhone, and 375px small viewport. Drawer navigation, mobile bottom dock, and theme toggles execute without visual regression.
2. **Integration Test Limitation (Explicitly Documented):**
   - Live execution of `test_e2e_duplicate_flow.py`, `test_api.py`, and `test_e2e_image_persistence.py` requires an active connection to PostgreSQL 18 on `localhost:5432`.
   - During this codebase audit, the local PostgreSQL service daemon was inactive (`TcpTestSucceeded: False`), meaning database integration tests could not be dynamically executed without launching the database service. This limitation is noted in accordance with strict reporting accuracy.

### 10.3 Future Testing Improvements
1. **Adopt Pytest & In-Memory SQLite Testing:** Decouple unit and endpoint tests from live PostgreSQL by running integration tests against SQLite or PostgreSQL test containers.
2. **Playwright / Cypress E2E Browser Testing:** Automate camera capture, coordinate picking, and duplicate modal confirmation workflows in headless CI/CD pipelines.
3. **Continuous Integration (GitHub Actions):** Automate linting, unit tests, and build validation on every pull request.
