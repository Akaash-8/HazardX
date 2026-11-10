# HazardX Frontend — React 19 GIS & AI Road Hazard Web Console

[![Version](https://img.shields.io/badge/Version-v1.0.8-00f2fe?style=flat-square)](https://github.com/Akaash-8/HazardX/releases/tag/v1.0.8)
[![React](https://img.shields.io/badge/React-19.2-61dafb?style=flat-square&logo=react)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-6.2-646cff?style=flat-square&logo=vite)](https://vitejs.dev)
[![Leaflet](https://img.shields.io/badge/Leaflet-1.9.4-199900?style=flat-square&logo=leaflet)](https://leafletjs.com)
[![Lucide](https://img.shields.io/badge/Lucide-Icons-orange?style=flat-square)](https://lucide.dev)

The user-facing web client for the **HazardX Road Hazard Intelligence Platform**. Built with React 19, Vite, and Leaflet, it provides an operations command center for municipal road maintenance and citizen crowdsourcing.

---

## 🚀 Features

- **8 Modular Views:**
  1. `Dashboard.jsx`: Operations hub, real-time KPI counters, recent defects feed.
  2. `DetectionView.jsx`: AI Detection Lab with drag-drop, file upload, preset corridors, and live WebRTC camera capture.
  3. `MapView.jsx`: Full-screen Leaflet GIS map with 6 selectable tile layers, density heatmaps (`leaflet.heat`), custom status markers, and defect inspection drawers.
  4. `RoadNetworkView.jsx`: Monitored road corridors (e.g. NH-44, Outer Ring Road) with aggregated defect density and risk levels.
  5. `ReportsView.jsx`: High-density defect register with search, status filters, image popovers, pagination, and one-click CSV export.
  6. `AnalyticsView.jsx`: Defect severity distributions, monthly reporting timelines, and deduplication engine metrics.
  7. `ContributorsView.jsx`: Public civic leaderboard displaying contributor reliability scores and badges.
  8. `ProfileView.jsx`: Authenticated user dossier, telemetry submission history, and profile customization.

- **Dynamic Workflows & Modals:**
  - `AuthModal.jsx`: Login, registration, 6-digit cryptographic OTP password reset, and verification flows.
  - `CameraModal.jsx`: Live camera capture with WebRTC, video device selector, and facing mode toggle (front/rear).
  - `LocationPickerModal.jsx`: Interactive map pin placement with reverse geocoding via OpenStreetMap Nominatim.
  - `DuplicateReviewModal.jsx`: Side-by-side visual comparison drawer for resolving detected duplicate hazards.
  - `PotholeDetailDrawer.jsx`: Slide-in drawer with complete defect observation timeline and status transition controls.

- **Ergonomics & Responsive Design:**
  - Theme toggling (Dark Obsidian / Civil Light Mode) via `ThemeContext`.
  - Responsive mobile bottom dock for handheld field surveying.
  - Global keyboard shortcuts (`?`, `1-8`, `Escape`, `T`).
  - Interactive "Patchy" mascot companion with helpful operational tips.

---

## 🛠️ Getting Started

### Prerequisites
- Node.js 18+ (tested on Node 20 / 22)
- npm or yarn

### Installation
```bash
# Navigate to the frontend directory
cd hazardx-frontend

# Install dependencies
npm install
```

### Environment Configuration
Copy `.env.example` to `.env` (optional):
```bash
cp .env.example .env
```
*(CartoDB Dark Matter basemap works out of the box with Esri Night Canvas fallback without requiring an API key).*

### Running the Development Server
```bash
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

### Building for Production
```bash
npm run build
```
Production assets are generated in `hazardx-frontend/dist/`.

---

## 📂 Source Code Layout

```
src/
├── main.jsx                     # Application entry point
├── App.jsx                      # Master layout, router, keyboard shortcuts
├── App.css                      # Master layout and responsive stylesheets
├── index.css                    # Design tokens, CSS variables, glassmorphism
├── api.js                       # Centralized API fetch client
├── Dashboard.jsx                # Operations hub view
├── DetectionView.jsx            # Road hazard detection lab
├── MapView.jsx                  # GIS map and heatmap view
├── RoadNetworkView.jsx          # Monitored corridor registry
├── ReportsView.jsx              # Tabular reports and CSV export
├── AnalyticsView.jsx            # Defect distribution and stats
├── ContributorsView.jsx         # Contributor leaderboard
├── ProfileView.jsx              # User dossier & profile
├── SettingsView.jsx             # System settings & preferences
├── AuthModal.jsx                # Authentication and OTP modal
├── CameraModal.jsx              # WebRTC camera capture modal
├── LocationPickerModal.jsx      # Interactive coordinate picker
├── PotholeDetailDrawer.jsx      # Hazard inspection drawer
├── components/                  # Reusable UI widgets
├── context/ThemeContext.jsx     # Dark/light theme state provider
├── data/infrastructureData.js   # Road corridor geometries & data
└── utils/                       # Image and password helper functions
```
