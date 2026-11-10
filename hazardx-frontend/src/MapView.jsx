import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
// import 'leaflet.heat';
import { 
  Layers, 
  MapPin, 
  Flame, 
  Crosshair, 
  Filter, 
  ExternalLink, 
  Search, 
  CheckCircle2, 
  AlertTriangle,
  ShieldAlert,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import { getHazardImageUrl } from './utils/imageUtils';
import { useTheme } from './context/ThemeContext';

// Fix Leaflet icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Clean GIS Basemaps with Full Attribution & Usage Compliance
const GIS_LAYERS = {
  roads: {
    name: 'Road Network (OSM Standard)',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    subdomains: ['a', 'b', 'c'],
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  },
  dark_esri: {
    name: 'Dark Gray Canvas (Esri Night - No API Key)',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    referenceUrl: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    subdomains: ['server'],
    maxZoom: 16,
    attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
    isDark: true
  },
  dark_osm: {
    name: 'Night Mode (OSM Inverted - No API Key)',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    subdomains: ['a', 'b', 'c'],
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    isDark: true,
    isDarkInverted: true
  },
  dark_carto: {
    name: 'CartoDB Dark Matter (Requires CARTO API Key)',
    url: import.meta.env.VITE_CARTO_API_KEY
      ? `https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png?api_key=${import.meta.env.VITE_CARTO_API_KEY}`
      : 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    subdomains: ['a', 'b', 'c', 'd'],
    maxZoom: 20,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    isDark: true
  },
  satellite: {
    name: 'Satellite Ortho (Esri)',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    subdomains: ['server'],
    maxZoom: 18,
    attribution: 'Tiles &copy; Esri World Imagery'
  },
  topo: {
    name: 'Terrain Topography',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    subdomains: ['a', 'b', 'c'],
    maxZoom: 17,
    attribution: '&copy; OpenTopoMap'
  }
};

function createTileLayer(layerConfig) {
  if (layerConfig.referenceUrl) {
    const base = L.tileLayer(layerConfig.url, {
      subdomains: layerConfig.subdomains,
      maxZoom: layerConfig.maxZoom,
      attribution: layerConfig.attribution,
    });
    const ref = L.tileLayer(layerConfig.referenceUrl, {
      subdomains: layerConfig.subdomains,
      maxZoom: layerConfig.maxZoom,
    });
    return L.layerGroup([base, ref]);
  }
  return L.tileLayer(layerConfig.url, {
    subdomains: layerConfig.subdomains,
    maxZoom: layerConfig.maxZoom,
    attribution: layerConfig.attribution,
  });
}

function MapView({ 
  hazards = [], 
  selectedPothole = null, 
  onSelectPothole, 
  initialFocus = null, 
  isMini = false 
}) {
  const { isDark } = useTheme();
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);
  const heatLayerRef = useRef(null);
  const userMarkerRef = useRef(null);
  const activeTileLayerRef = useRef(null);

  const [activeLayerKey, setActiveLayerKey] = useState(isDark ? 'dark_esri' : 'roads');
  const [viewMode, setViewMode] = useState('markers'); // 'markers' or 'heatmap'
  const [severityFilter, setSeverityFilter] = useState('ALL'); // ALL, CRITICAL, HIGH, MODERATE, RESOLVED
  const [searchQuery, setSearchQuery] = useState('');

  // Automatically adapt default basemap style when dark/light mode toggles
  useEffect(() => {
    if (isDark && activeLayerKey === 'roads') {
      setActiveLayerKey('dark_esri');
    } else if (!isDark && (activeLayerKey === 'dark_esri' || activeLayerKey === 'dark_carto' || activeLayerKey === 'dark_osm')) {
      setActiveLayerKey('roads');
    }
  }, [isDark]);

  // Filter hazards
  const filteredHazards = hazards.filter(h => {
    const sev = h.severity || (h.confidence >= 0.8 ? 'CRITICAL' : 'MODERATE');
    if (severityFilter !== 'ALL' && sev !== severityFilter && !(severityFilter === 'RESOLVED' && h.status === 'resolved')) {
      return false;
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchId = (h.idFormatted || String(h.id)).toLowerCase().includes(q);
      const matchRoad = (h.roadName || '').toLowerCase().includes(q);
      const matchCoords = `${h.latitude},${h.longitude}`.includes(q);
      return matchId || matchRoad || matchCoords;
    }
    return true;
  });

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const centerLat = hazards.length > 0 ? hazards[0].latitude : 13.2916;
      const centerLng = hazards.length > 0 ? hazards[0].longitude : 77.7340;

      const map = L.map(mapContainerRef.current, {
        zoomControl: false,
        attributionControl: !isMini,
        preferCanvas: true,
        fadeAnimation: true,
        markerZoomAnimation: true,
      }).setView([centerLat, centerLng], isMini ? 11 : 12);

      if (!isMini) {
        L.control.zoom({ position: 'bottomright' }).addTo(map);
      }

      // Add default GIS tile layer based on active theme
      const initialKey = isDark ? 'dark_esri' : 'roads';
      const layerConfig = GIS_LAYERS[initialKey] || GIS_LAYERS.roads;
      const tileLayer = createTileLayer(layerConfig).addTo(map);

      activeTileLayerRef.current = tileLayer;
      markersLayerRef.current = L.layerGroup().addTo(map);
      mapInstanceRef.current = map;

      if (mapContainerRef.current) {
        mapContainerRef.current.classList.toggle('osm-layer-active', initialKey === 'roads');
        mapContainerRef.current.classList.toggle('native-dark-active', initialKey === 'dark_esri' || initialKey === 'dark_carto');
        mapContainerRef.current.classList.toggle('dark-invert-always', initialKey === 'dark_osm');
        mapContainerRef.current.classList.toggle('satellite-layer-active', initialKey === 'satellite');
        mapContainerRef.current.classList.toggle('topo-layer-active', initialKey === 'topo');
      }

      // Smooth debounced resize handling for mobile orientation and responsive layout
      let resizeTimer = null;
      const resizeObserver = new ResizeObserver(() => {
        if (resizeTimer) cancelAnimationFrame(resizeTimer);
        resizeTimer = requestAnimationFrame(() => {
          if (mapInstanceRef.current) {
            mapInstanceRef.current.invalidateSize({ pan: false });
          }
        });
      });
      if (mapContainerRef.current) {
        resizeObserver.observe(mapContainerRef.current);
      }

      setTimeout(() => {
        if (mapInstanceRef.current) {
          mapInstanceRef.current.invalidateSize({ pan: false });
        }
      }, 150);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Handle Layer change (preserves markers, popups, filters, heatmap, and zoom/position)
  useEffect(() => {
    if (!mapInstanceRef.current) return;

    if (mapContainerRef.current) {
      mapContainerRef.current.classList.toggle('osm-layer-active', activeLayerKey === 'roads');
      mapContainerRef.current.classList.toggle('native-dark-active', activeLayerKey === 'dark_esri' || activeLayerKey === 'dark_carto');
      mapContainerRef.current.classList.toggle('dark-invert-always', activeLayerKey === 'dark_osm');
      mapContainerRef.current.classList.toggle('satellite-layer-active', activeLayerKey === 'satellite');
      mapContainerRef.current.classList.toggle('topo-layer-active', activeLayerKey === 'topo');
    }

    if (activeTileLayerRef.current) {
      mapInstanceRef.current.removeLayer(activeTileLayerRef.current);
    }

    const layerConfig = GIS_LAYERS[activeLayerKey] || GIS_LAYERS.roads;
    const newLayer = createTileLayer(layerConfig).addTo(mapInstanceRef.current);

    activeTileLayerRef.current = newLayer;
  }, [activeLayerKey]);

  // Render Markers or Heatmap
  useEffect(() => {
    if (!mapInstanceRef.current) return;

    if (markersLayerRef.current) {
      markersLayerRef.current.clearLayers();
    }
    if (heatLayerRef.current) {
      mapInstanceRef.current.removeLayer(heatLayerRef.current);
      heatLayerRef.current = null;
    }

    if (filteredHazards.length === 0) return;

    if (viewMode === 'markers') {
      let pulseCount = 0;
      filteredHazards.forEach(hazard => {
        const isRepaired = hazard.status === 'resolved';
        const sev = hazard.severity || (hazard.confidence >= 0.8 ? 'CRITICAL' : 'MODERATE');

        let markerColor = '#d97706'; // default amber
        if (isRepaired) markerColor = '#16a34a';
        else if (sev === 'CRITICAL') markerColor = '#dc2626';
        else if (sev === 'HIGH') markerColor = '#ea580c';
        else if (sev === 'LOW') markerColor = '#ca8a04';

        const isSelected = selectedPothole && (selectedPothole.id === hazard.id);
        const shouldPulse = sev === 'CRITICAL' && !isRepaired && pulseCount < 4;
        if (shouldPulse) pulseCount++;
        const pulseClass = (shouldPulse && !isMini) ? 'marker-critical-pulse' : '';
        const size = isMini ? 16 : (isSelected ? 26 : 22);

        const customIcon = L.divIcon({
          className: 'civic-gis-pin',
          html: `
            <div style="position: relative; display: flex; align-items: center; justify-content: center;">
              ${isSelected ? `<div class="map-selection-ripple"></div>` : ''}
              <div class="hazard-marker-pin ${pulseClass}" style="
                width: ${size}px;
                height: ${size}px;
                border-radius: 50%;
                background: ${markerColor};
                border: ${isSelected ? '3px solid #f59e0b' : '2px solid #ffffff'};
                box-shadow: ${isSelected ? '0 0 10px rgba(245, 158, 11, 0.8), 0 2px 6px rgba(0,0,0,0.4)' : '0 1px 4px rgba(0,0,0,0.4)'};
                display: flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.2s ease;
                transform: ${isSelected ? 'scale(1.15)' : 'scale(1)'};
              ">
                <div style="width: ${isSelected ? '8px' : '6px'}; height: ${isSelected ? '8px' : '6px'}; background: #ffffff; border-radius: 50%;"></div>
              </div>
            </div>
          `,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });

        const marker = L.marker([hazard.latitude, hazard.longitude], { icon: customIcon });

        if (!isMini) {
          const popupImgUrl = getHazardImageUrl(hazard.image_path);
          const thumbnailSection = popupImgUrl ? `
            <div style="width: 100%; height: 90px; border-radius: 4px; overflow: hidden; margin-bottom: 8px; background: #0f172a; border: 1px solid #cbd5e1;">
              <img src="${popupImgUrl}" alt="Defect Photographic Evidence" style="width: 100%; height: 100%; object-fit: cover; display: block;" onerror="this.parentElement.style.display='none';" />
            </div>
          ` : '';

          const popupHtml = `
            <div style="font-family: 'IBM Plex Sans', sans-serif; font-size: 12px; min-width: 220px;">
              <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 8px;">
                <span style="font-family: 'IBM Plex Mono', monospace; font-weight: 700; color: #1e293b;">
                  ${hazard.idFormatted || `PTH-${hazard.id}`}
                </span>
                <span style="
                  padding: 2px 6px;
                  border-radius: 3px;
                  font-size: 10px;
                  font-weight: 700;
                  background: ${isRepaired ? '#f0fdf4' : (sev === 'CRITICAL' ? '#fef2f2' : '#fff7ed')};
                  color: ${isRepaired ? '#166534' : (sev === 'CRITICAL' ? '#991b1b' : '#9a3412')};
                  border: 1px solid ${isRepaired ? '#bbf7d0' : (sev === 'CRITICAL' ? '#fecaca' : '#fed7aa')};
                  text-transform: uppercase;
                ">
                  ${isRepaired ? 'RESOLVED' : sev}
                </span>
              </div>
              ${thumbnailSection}
              <div style="font-weight: 600; color: #0f172a; margin-bottom: 4px;">
                ${hazard.roadName || 'Road Segment'}
              </div>
              <div style="font-family: 'IBM Plex Mono', monospace; font-size: 11px; color: #64748b; margin-bottom: 6px;">
                GPS: ${Number(hazard.latitude).toFixed(5)}, ${Number(hazard.longitude).toFixed(5)}
              </div>
              <div style="display: flex; justify-content: space-between; font-size: 11px; color: #475569; margin-bottom: 6px;">
                <span>Conf: ${(hazard.confidence * 100).toFixed(1)}%</span>
                <span style="background: rgba(245, 158, 11, 0.15); color: #b45309; padding: 1px 5px; border-radius: 3px; font-weight: 600;">
                  ${hazard.observation_count || 1} Report${(hazard.observation_count || 1) !== 1 ? 's' : ''}
                </span>
              </div>
              <div style="font-size: 10.5px; color: #64748b; margin-bottom: 10px;">
                Date: ${hazard.reportedAtFormatted || 'Recent'}
              </div>
              <button 
                id="popup-inspect-btn-${hazard.id}" 
                style="
                  width: 100%;
                  padding: 6px 8px;
                  background: #1e293b;
                  color: #ffffff;
                  border: none;
                  border-radius: 4px;
                  font-size: 11.5px;
                  font-weight: 600;
                  cursor: pointer;
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  gap: 4px;
                "
              >
                <span>Inspect Defect Record</span> &rarr;
              </button>
            </div>
          `;

          marker.bindPopup(popupHtml);

          marker.on('popupopen', () => {
            const btn = document.getElementById(`popup-inspect-btn-${hazard.id}`);
            if (btn && onSelectPothole) {
              btn.onclick = () => onSelectPothole(hazard);
            }
          });

          marker.on('click', () => {
            if (onSelectPothole) onSelectPothole(hazard);
          });
        }

        marker.addTo(markersLayerRef.current);
      });
    } else {
      // Density Heatmap
      const heatPoints = filteredHazards.map(h => [
        h.latitude, 
        h.longitude, 
        Math.max(h.confidence, 0.4)
      ]);

      heatLayerRef.current = L.heatLayer(heatPoints, {
        radius: isMini ? 18 : 26,
        blur: 18,
        maxZoom: 16,
        gradient: {
          0.3: '#ca8a04',
          0.6: '#ea580c',
          0.9: '#dc2626'
        }
      }).addTo(mapInstanceRef.current);
    }
  }, [filteredHazards, viewMode, isMini]);

  // Center on initial focus if requested
  useEffect(() => {
    if (initialFocus && mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([initialFocus.latitude, initialFocus.longitude], 15, { duration: 1.2 });
    }
  }, [initialFocus]);

  // Center on selected pothole
  useEffect(() => {
    if (selectedPothole && mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([selectedPothole.latitude, selectedPothole.longitude], 15, { duration: 1.2 });
    }
  }, [selectedPothole]);

  // Geolocation
  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not available on this browser or device.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        if (mapInstanceRef.current) {
          mapInstanceRef.current.flyTo([latitude, longitude], 15, { duration: 1 });

          if (userMarkerRef.current) {
            mapInstanceRef.current.removeLayer(userMarkerRef.current);
          }

          const userIcon = L.divIcon({
            html: `
              <div style="position: relative; display: flex; align-items: center; justify-content: center;">
                <div class="map-selection-ripple" style="border-color: #0284c7; background: rgba(2, 132, 199, 0.25);"></div>
                <div style="width:14px;height:14px;border-radius:50%;background:#0284c7;border:2px solid #fff;box-shadow:0 0 8px #0284c7;"></div>
              </div>
            `,
            iconSize: [14, 14],
            iconAnchor: [7, 7]
          });

          userMarkerRef.current = L.marker([latitude, longitude], { icon: userIcon })
            .bindPopup('<b>Current Location</b>')
            .addTo(mapInstanceRef.current)
            .openPopup();
        }
      },
      (err) => alert('GPS acquisition error: ' + err.message)
    );
  };

  const jumpToHotspot = (lat, lng, zoom = 14) => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([lat, lng], zoom, { duration: 1 });
    }
  };

  return (
    <div className="gis-map-viewport" style={isMini ? { minHeight: '100%', height: '100%' } : {}}>
      {/* Top Map Operational Toolbar */}
      {!isMini && (
        <div className="gis-map-toolbar">
          <div className="gis-toolbar-group">
            {/* Basemap Layer Select */}
            <select
              className="gov-select basemap-select"
              style={{ minWidth: '150px', maxWidth: '240px', flex: '1 1 auto', padding: '5px 8px', fontSize: '12px' }}
              value={activeLayerKey}
              onChange={(e) => setActiveLayerKey(e.target.value)}
              title="Select GIS Basemap Layer"
            >
              <option value="roads">Layer: Road Network (OSM Standard)</option>
              <option value="dark_esri">Layer: Dark Mode (Esri Night - No API Key)</option>
              <option value="dark_osm">Layer: Dark Mode (OSM Inverted - No API Key)</option>
              <option value="dark_carto">Layer: CartoDB Dark {import.meta.env.VITE_CARTO_API_KEY ? '' : '(API Key Required)'}</option>
              <option value="satellite">Layer: Satellite Ortho (Esri)</option>
              <option value="topo">Layer: Terrain Topography (OTM)</option>
            </select>

            {/* View Mode Toggle */}
            <div style={{ display: 'flex', border: '1px solid var(--border-medium)', borderRadius: 'var(--radius-sm)', overflow: 'hidden' }}>
              <button
                className={`btn ${viewMode === 'markers' ? 'btn-primary' : 'btn-ghost'}`}
                style={{ padding: '4px 10px', fontSize: '12px', borderRadius: 0 }}
                onClick={() => setViewMode('markers')}
              >
                <MapPin size={13} />
                <span>Markers ({filteredHazards.length})</span>
              </button>
              <button
                className={`btn ${viewMode === 'heatmap' ? 'btn-primary' : 'btn-ghost'}`}
                style={{ padding: '4px 10px', fontSize: '12px', borderRadius: 0 }}
                onClick={() => setViewMode('heatmap')}
              >
                <Flame size={13} />
                <span>Density Heatmap</span>
              </button>
            </div>

            {/* Severity Filter Chips */}
            <div style={{ display: 'flex', gap: '4px' }}>
              {['ALL', 'CRITICAL', 'HIGH', 'MODERATE', 'RESOLVED'].map(chip => (
                <button
                  key={chip}
                  className={`gis-filter-chip ${severityFilter === chip ? 'active' : ''}`}
                  onClick={() => setSeverityFilter(chip)}
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          <div className="gis-toolbar-group">
            {/* Quick Hotspot Fly-to */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>Hotspots:</span>
              <button
                className="btn btn-secondary"
                style={{ padding: '3px 8px', fontSize: '11px' }}
                onClick={() => jumpToHotspot(13.2916, 77.7340, 14)}
              >
                NH-44 Devanahalli
              </button>
              <button
                className="btn btn-secondary"
                style={{ padding: '3px 8px', fontSize: '11px' }}
                onClick={() => jumpToHotspot(12.9786, 77.3640, 13)}
              >
                ORR Corridor
              </button>
            </div>

            <button
              className="btn btn-secondary"
              style={{ padding: '4px 10px', fontSize: '12px' }}
              onClick={handleLocateMe}
              title="Acquire current coordinates"
            >
              <Crosshair size={13} />
              GPS
            </button>
          </div>
        </div>
      )}

      {/* Map Canvas */}
      <div className="gis-map-canvas" ref={mapContainerRef}>
        {/* CartoDB API Key Notice Banner */}
        {activeLayerKey === 'dark_carto' && !import.meta.env.VITE_CARTO_API_KEY && (
          <div style={{
            position: 'absolute',
            top: '12px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'var(--bg-surface)',
            border: '1px solid var(--accent-border, #fcd34d)',
            borderRadius: 'var(--radius-md, 6px)',
            padding: '8px 14px',
            zIndex: 1000,
            boxShadow: 'var(--shadow-md)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            maxWidth: '92%',
            fontSize: '12px',
            color: 'var(--text-primary)'
          }}>
            <ShieldAlert size={16} color="#f59e0b" style={{ flexShrink: 0 }} />
            <span>
              CartoDB requires an API key to remove its watermark. Add <code>VITE_CARTO_API_KEY</code> in <code>.env</code> or switch to <strong>Esri Night</strong> (free, no key required).
            </span>
            <button
              className="btn btn-primary"
              style={{ padding: '3px 10px', fontSize: '11px', whiteSpace: 'nowrap' }}
              onClick={() => setActiveLayerKey('dark_esri')}
            >
              Switch to Esri Dark Mode
            </button>
          </div>
        )}
        {/* Empty State Overlay */}
        {filteredHazards.length === 0 && (
          <div style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-medium)',
            borderRadius: '6px',
            padding: '16px 24px',
            zIndex: 1000,
            boxShadow: 'var(--shadow-md)',
            textAlign: 'center',
            color: 'var(--text-secondary)',
            fontSize: '13px',
            pointerEvents: 'none'
          }}>
            <MapPin size={24} color="var(--text-muted)" style={{ margin: '0 auto 6px' }} />
            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>No pothole detections available yet.</div>
            <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
              Upload imagery in the Detection Lab to populate map markers.
            </div>
          </div>
        )}

        {/* Telemetry Strip on Bottom-Left */}
        {!isMini && (
          <div className="map-telemetry-strip">
            <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
              GIS Telemetry:
            </span>
            <div className="legend-item">
              <span className="legend-dot" style={{ background: '#dc2626' }}></span>
              <span>Critical (&ge;82%)</span>
            </div>
            <div className="legend-item">
              <span className="legend-dot" style={{ background: '#ea580c' }}></span>
              <span>High (70–82%)</span>
            </div>
            <div className="legend-item">
              <span className="legend-dot" style={{ background: '#d97706' }}></span>
              <span>Moderate (&lt;70%)</span>
            </div>
            <div className="legend-item">
              <span className="legend-dot" style={{ background: '#16a34a' }}></span>
              <span>Resolved</span>
            </div>
            <span>|</span>
            <span style={{ fontFamily: 'var(--font-mono)' }}>EPSG:4326 (WGS84)</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default MapView;
