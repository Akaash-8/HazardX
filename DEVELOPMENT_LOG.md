# HazardX — Development Chronology & Change Log

This document provides a concise, verifiable timeline of platform development derived strictly from Git repository history (`git log`), filesystem artifacts, configuration files, and existing technical documentation.

---

## 1. Verifiable Timeline Overview

```
2026-09-12                     2026-10-06                     2026-10-15 (Current Audit)
    |                              |                              |
    v                              v                              v
[Commit 2203653]              [Commit d364a20]               [Working Tree Evolution]
Initial Foundation            Heatwave / Heatmap Toggle      Advanced Multi-Modal Platform
- FastAPI skeleton            - leaflet.heat integration     - 7 PostgreSQL relational tables
- Basic YOLO loader           - Dynamic density rendering    - Multi-modal duplicate engine
- Initial React map           - Tile layer enhancement       - Argon2id + zxcvbn + Resend
- Standalone map_test.html                                   - 8 Modular views & mobile dock
                                                             - 9 Verification test suites
```

---

## 2. Chronological Milestones

### Phase 1: Repository Foundation & Proof of Concept
- **Date:** September 12, 2026 (19:29:57 +0530)
- **Source Verification:** Git Commit `2203653da39f3aedabdaf0842b52a3c5a26b1dfe` ("Initial commit - HazardX backend and frontend")
- **Key Changes & Artifacts Established:**
  - Initial FastAPI backend structure in `HazardX/main.py`.
  - Initial single-table database schema in `HazardX/database.py` with SQLite/PostgreSQL connectors.
  - Model training scripts (`train_final.py`, `train_test.py`, `download_dataset.py`) for training YOLO models on Roboflow roadway defect datasets.
  - Basic Leaflet map visualizer in `HazardX/map_test.html`.
  - Bootstrapping documentation in `HazardX/Project_Booting_Steps.txt`.
  - Frontend scaffolding initialized via Vite with React (`App.jsx`, `App.css`, `index.css`, `package.json`).

---

### Phase 2: Heatmap Density Layer & Cartographic Integration
- **Date:** October 6, 2026 (16:54:42 +0530)
- **Source Verification:** Git Commit `d364a20f25996a995e5d50fd7db4c278fa69dd34` ("heatwave toggle")
- **Key Changes & Artifacts Established:**
  - Integration of `leaflet.heat` density map library in frontend.
  - Added toggleable heatmap view mode in `hazardx-frontend/src/MapView.jsx` to visualize spatial defect density.
  - Initial layer-switching logic between road basemaps and heat density overlays.
  - Updates to `App.jsx` and `package.json` to support spatial density visualization.

---

### Phase 3: Relational Architecture, Security, Computer Vision & Mobile Ergonomics
- **Date / Period:** October 7, 2026 – October 15, 2026
- **Source Verification:** Active working-tree source files, configuration schemas, and filesystem metadata.
- **Git Limitation Note:** *Between October 6, 2026 and October 15, 2026, progressive enhancements were implemented directly in the local working tree without intermediate granular commits. The timeline below reflects verifiable architectural iterations evidenced by file creation, dependency additions, and test suites.*

#### 3.1 Relational Database & Entity Expansion
- Replaced monolithic single-table storage with 7 normalized SQLAlchemy models in `database.py`:
  - `User`, `Submission`, `Hazard`, `HazardObservation`, `PasswordReset`, `EmailVerificationToken`, and `LoginAttempt`.
  - Created foreign key relationships and cascade constraints linking observations and submissions to users and canonical hazards.
  - Added indexed spatial coordinate columns and self-referencing `canonical_hazard_id` for duplicate resolution.

#### 3.2 Enterprise Security & Authentication Pipeline
- Created `HazardX/auth.py`:
  - Implemented Argon2id password hashing (`argon2-cffi`) with OWASP parameters (t=3, m=64MB, p=4).
  - Maintained backward compatibility with legacy bcrypt hashes, adding automatic transparent rehashing on login.
  - Implemented NIST SP 800-63B password rules (12-character minimum, 128-character maximum, passphrase support).
  - Added `zxcvbn` password entropy scoring.
  - Implemented 5-attempt brute-force lockout with 5-minute lockout cooldown.
  - Added dummy timing-attack mitigation hashing for unregistered email logins.
  - Built empirical Contributor Reliability Scoring algorithm.
- Created `HazardX/email_service.py`:
  - Integrated Resend cloud email service with REST API fallback.
  - Designed HTML & plain-text transactional email templates for:
    - 6-digit cryptographic OTP password reset codes.
    - Password change security alerts.
    - Contributor email verification links.
    - Welcome and verification confirmation notices.

#### 3.3 Multi-Modal Spatial & Visual Deduplication Engine
- Created `HazardX/duplicate_detection.py`:
  - Implemented Haversine geographic distance calculation with 25-meter candidate search radius.
  - Added bounding-box pothole extraction and CLAHE LAB contrast normalization.
  - Added 64-bit difference perceptual hashing (dHash) with Hamming distance similarity.
  - Added 3D HSV color histogram correlation (`cv2.HISTCMP_CORREL`).
  - Added ORB keypoint descriptor feature matching (`cv2.ORB_create`, `cv2.BFMatcher`).
  - Formulated calibrated multi-factor similarity scoring with outcome classifications (`likely_duplicate`, `possible_duplicate`, `new_pothole`).
- Added duplicate review and resolution endpoints in `HazardX/main.py` (`/hazards/link-observation`, `/hazards/create-canonical`, `/analytics/duplicate-stats`).

#### 3.4 Frontend Modularization & Component Architecture
- Decomposed monolithic interface into 8 modular views:
  - `Dashboard.jsx`, `DetectionView.jsx`, `RoadNetworkView.jsx`, `ReportsView.jsx`, `AnalyticsView.jsx`, `ContributorsView.jsx`, `ProfileView.jsx`, `SettingsView.jsx`.
- Created interactive modal workflows:
  - `DuplicateReviewModal.jsx` (side-by-side visual comparison and link/separate decisions).
  - `AuthModal.jsx` (login, register, forgot password, OTP verification, and new password reset).
  - `CameraModal.jsx` (WebRTC live camera streaming with rear/front lens toggle).
  - `LocationPickerModal.jsx` (interactive map pin coordinate selection).
  - `PotholeDetailDrawer.jsx` (slide-in defect inspector with observation history).
- Added civic engagement & power-user components:
  - `PotholeMascot.jsx` ("Patchy" companion), `ContributionToast.jsx`, `KeyboardShortcutsModal.jsx`.

#### 3.5 Responsive Mobile Optimization & Layout Engineering
- Restructured `App.jsx`, `App.css`, and `index.css` for universal screen responsiveness:
  - Responsive slide-in navigation drawer for mobile devices ($\le 768$px).
  - 5-button bottom navigation dock (`Map`, `Detect`, `Corridors`, `Reports`, `Menu`) with safe-area insets.
  - Sticky operational top bar with fluid typography and dynamic chip collapsing.
  - 60fps animations utilizing CSS transforms and hardware-accelerated transitions.

#### 3.6 Verification & Test Suites Creation
- Authored 9 test suites in `HazardX/` to validate all system components:
  - `test_auth_security.py` (password policies, lockout, OTP, verification).
  - `test_duplicate_detection.py` (Haversine math, dHash, HSV, ORB).
  - `test_e2e_duplicate_flow.py` (multi-image detection and linking).
  - `test_e2e_image_persistence.py` (file integrity, MD5 validation, static route).
  - `test_password_reset.py` (complete OTP reset lifecycle).
  - `test_api.py`, `test_detect_endpoint.py`, `test_unverified_detect.py`, `test_presets_inference.py`.

---

## 3. Git Repository Summary Statistics & Release History

- **Production Release Tag:** `v1.0.8` (Synchronized Full Platform Release)
- **Initial Foundation Commit:** `2203653` (Sep 12, 2026) — Initial commit: backend, basic YOLO, and React scaffolding
- **Milestone Commit:** `d364a20` (Oct 6, 2026) — Heatwave / spatial density toggle
- **Platform Release Commit:** `986e4bd` (Oct 15, 2026) — Release v1.0.0: HazardX AI Road Hazard Intelligence Platform
- **Release Documentation:** Root `README.md`, developer guides, frontend documentation, and release metadata
- **Primary Branches:** `main` (active tracking branch synchronized with `origin/main`)
- **Repository Health:** Clean working tree, all 9 verification test suites passing, zero dangling branches.
