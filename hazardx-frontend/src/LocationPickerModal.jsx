import { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { 
  MapPin, 
  X, 
  Search, 
  Crosshair, 
  Layers, 
  Check, 
  RefreshCw, 
  Navigation,
  AlertCircle
} from 'lucide-react';
import { useTheme } from './context/ThemeContext';

// Fix Leaflet marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const TILE_LAYERS = {
  roads: {
    name: 'Road Network',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
  },
  dark_esri: {
    name: 'Dark Gray Canvas',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    referenceUrl: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
    maxZoom: 16,
    isDark: true
  },
  satellite: {
    name: 'Satellite Ortho',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
    maxZoom: 18
  }
};

function createPickerTileLayer(config) {
  if (config.referenceUrl) {
    const base = L.tileLayer(config.url, {
      attribution: config.attribution,
      maxZoom: config.maxZoom || 16
    });
    const ref = L.tileLayer(config.referenceUrl, {
      maxZoom: config.maxZoom || 16
    });
    return L.layerGroup([base, ref]);
  }
  return L.tileLayer(config.url, {
    attribution: config.attribution,
    maxZoom: config.maxZoom || 19
  });
}

function LocationPickerModal({
  isOpen,
  onClose,
  initialLat = 13.2916,
  initialLng = 77.7340,
  initialRoadName = '',
  onConfirm
}) {
  const { isDark } = useTheme();
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);
  const activeTileLayerRef = useRef(null);

  const [lat, setLat] = useState(initialLat);
  const [lng, setLng] = useState(initialLng);
  const [roadName, setRoadName] = useState(initialRoadName);
  const [activeLayer, setActiveLayer] = useState(isDark ? 'dark_esri' : 'roads');

  // Sync active basemap with app theme
  useEffect(() => {
    if (isDark && activeLayer === 'roads') {
      setActiveLayer('dark_esri');
    } else if (!isDark && activeLayer === 'dark_esri') {
      setActiveLayer('roads');
    }
  }, [isDark]);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);

  // Sync initial values when modal opens
  useEffect(() => {
    if (isOpen) {
      setLat(initialLat || 13.2916);
      setLng(initialLng || 77.7340);
      setRoadName(initialRoadName || '');
      setSearchQuery('');
      setSearchResults([]);
    }
  }, [isOpen, initialLat, initialLng, initialRoadName]);

  // Reverse Geocoding via Nominatim
  const reverseGeocode = async (latitude, longitude) => {
    setIsReverseGeocoding(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`,
        {
          headers: {
            'Accept-Language': 'en'
          }
        }
      );
      if (!res.ok) throw new Error('Geocoding service unavailable');
      const data = await res.json();
      
      const addr = data.address || {};
      const road = addr.road || addr.highway || addr.pedestrian || addr.suburb || addr.neighbourhood || addr.village || addr.city || '';
      const locality = addr.suburb || addr.city_district || addr.county || addr.city || '';
      
      let computedRoad = '';
      if (road && locality && road !== locality) {
        computedRoad = `${road} (${locality})`;
      } else if (road) {
        computedRoad = road;
      } else if (data.display_name) {
        computedRoad = data.display_name.split(',').slice(0, 2).join(',').trim();
      }

      if (computedRoad) {
        setRoadName(computedRoad);
      }
    } catch (err) {
      console.warn('Reverse geocoding error:', err);
    } finally {
      setIsReverseGeocoding(false);
    }
  };

  // Custom Pin Icon
  const createPickerIcon = () => {
    return L.divIcon({
      className: 'picker-gis-pin',
      html: `
        <div style="position: relative; width: 34px; height: 34px; display: flex; align-items: center; justify-content: center;">
          <div style="
            position: absolute;
            width: 32px;
            height: 32px;
            border-radius: 50%;
            background: rgba(2, 132, 199, 0.25);
            animation: pulse 1.8s infinite;
          "></div>
          <div style="
            width: 22px;
            height: 22px;
            border-radius: 50%;
            background: #0284c7;
            border: 3px solid #ffffff;
            box-shadow: 0 2px 8px rgba(0,0,0,0.45);
            display: flex;
            align-items: center;
            justify-content: center;
          ">
            <div style="width: 6px; height: 6px; background: #ffffff; border-radius: 50%;"></div>
          </div>
          <div style="
            position: absolute;
            bottom: -6px;
            width: 0; 
            height: 0; 
            border-left: 5px solid transparent;
            border-right: 5px solid transparent;
            border-top: 6px solid #0284c7;
          "></div>
        </div>
      `,
      iconSize: [34, 38],
      iconAnchor: [17, 34]
    });
  };

  // Initialize Leaflet Map
  useEffect(() => {
    if (!isOpen || !mapContainerRef.current) return;

    // Small delay to ensure modal DOM is visible before Leaflet calculates bounds
    const timer = setTimeout(() => {
      if (!mapContainerRef.current) return;

      const currentLat = lat || 13.2916;
      const currentLng = lng || 77.7340;

      if (!mapInstanceRef.current) {
        const map = L.map(mapContainerRef.current, {
          zoomControl: false
        }).setView([currentLat, currentLng], 14);

        L.control.zoom({ position: 'bottomright' }).addTo(map);

        const tileConfig = TILE_LAYERS[activeLayer];
        const tileLayer = createPickerTileLayer(tileConfig).addTo(map);
        activeTileLayerRef.current = tileLayer;

        // Add Draggable Marker
        const marker = L.marker([currentLat, currentLng], {
          icon: createPickerIcon(),
          draggable: true
        }).addTo(map);

        marker.on('dragend', (e) => {
          const pos = e.target.getLatLng();
          const newLat = Number(pos.lat.toFixed(5));
          const newLng = Number(pos.lng.toFixed(5));
          setLat(newLat);
          setLng(newLng);
          reverseGeocode(newLat, newLng);
        });

        markerRef.current = marker;

        // Click anywhere to move marker
        map.on('click', (e) => {
          const newLat = Number(e.latlng.lat.toFixed(5));
          const newLng = Number(e.latlng.lng.toFixed(5));
          marker.setLatLng([newLat, newLng]);
          setLat(newLat);
          setLng(newLng);
          reverseGeocode(newLat, newLng);
        });

        mapInstanceRef.current = map;
      } else {
        mapInstanceRef.current.setView([currentLat, currentLng], 14);
        if (markerRef.current) {
          markerRef.current.setLatLng([currentLat, currentLng]);
        }
      }

      mapInstanceRef.current.invalidateSize();
    }, 120);

    return () => {
      clearTimeout(timer);
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
        activeTileLayerRef.current = null;
      }
    };
  }, [isOpen]);

  // Handle Layer Switch
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    if (mapContainerRef.current) {
      mapContainerRef.current.classList.toggle('osm-layer-active', activeLayer === 'roads');
      mapContainerRef.current.classList.toggle('native-dark-active', activeLayer === 'dark_esri');
      mapContainerRef.current.classList.toggle('satellite-layer-active', activeLayer === 'satellite');
    }
    if (activeTileLayerRef.current) {
      mapInstanceRef.current.removeLayer(activeTileLayerRef.current);
    }
    const tileConfig = TILE_LAYERS[activeLayer] || TILE_LAYERS.roads;
    const newLayer = createPickerTileLayer(tileConfig).addTo(mapInstanceRef.current);
    activeTileLayerRef.current = newLayer;
  }, [activeLayer]);

  // Search Address / Road via Nominatim
  const handleSearchSubmit = async (e) => {
    e?.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=5`,
        {
          headers: { 'Accept-Language': 'en' }
        }
      );
      if (!res.ok) throw new Error('Search failed');
      const data = await res.json();
      setSearchResults(data);
    } catch (err) {
      console.warn('Search query error:', err);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectSearchResult = (result) => {
    const newLat = Number(parseFloat(result.lat).toFixed(5));
    const newLng = Number(parseFloat(result.lon).toFixed(5));
    setLat(newLat);
    setLng(newLng);

    const displayName = result.display_name.split(',').slice(0, 2).join(',').trim();
    setRoadName(displayName || result.display_name);

    if (mapInstanceRef.current && markerRef.current) {
      mapInstanceRef.current.flyTo([newLat, newLng], 16, { duration: 1.2 });
      markerRef.current.setLatLng([newLat, newLng]);
    }
    setSearchResults([]);
  };

  // Device GPS Acquisition
  const handleAcquireDeviceGPS = () => {
    if (!navigator.geolocation) {
      alert('Geolocation API not supported in your browser.');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const newLat = Number(pos.coords.latitude.toFixed(5));
        const newLng = Number(pos.coords.longitude.toFixed(5));
        setLat(newLat);
        setLng(newLng);
        if (mapInstanceRef.current && markerRef.current) {
          mapInstanceRef.current.flyTo([newLat, newLng], 16, { duration: 1.2 });
          markerRef.current.setLatLng([newLat, newLng]);
        }
        reverseGeocode(newLat, newLng);
        setIsLocating(false);
      },
      (err) => {
        alert('Could not acquire GPS position: ' + err.message);
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleConfirm = () => {
    onConfirm(lat, lng, roadName || `Survey Point (${lat}, ${lng})`);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
        backdropFilter: 'blur(5px)',
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="gov-card"
        style={{
          width: '100%',
          maxWidth: '880px',
          height: '85vh',
          maxHeight: '740px',
          background: 'var(--bg-surface)',
          borderRadius: '12px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          position: 'relative'
        }}
      >
        {/* Top Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 20px',
            borderBottom: '1px solid var(--border-subtle)',
            background: 'var(--bg-surface)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: 'rgba(2, 132, 199, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#0284c7'
              }}
            >
              <MapPin size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                Interactive Geographic Location Picker
              </h3>
              <p style={{ fontSize: '11.5px', color: 'var(--text-secondary)', margin: 0 }}>
                Click anywhere on the map or drag the pin to designate inspection coordinates
              </p>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-ghost"
            style={{ padding: '6px', color: 'var(--text-muted)' }}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        {/* Map Tooling Bar (Search & Layer Toggles) */}
        <div
          style={{
            padding: '10px 14px',
            background: 'var(--bg-subtle)',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            alignItems: 'center',
            position: 'relative',
            zIndex: 1000
          }}
        >
          {/* Search Box */}
          <form
            onSubmit={handleSearchSubmit}
            style={{ display: 'flex', flex: 1, position: 'relative' }}
          >
            <input
              type="text"
              className="gov-input"
              placeholder="Search road, junction, landmark or locality (e.g. Bellary Road, Hebbal, Indiranagar)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingRight: '75px', fontSize: '12px' }}
            />
            <button
              type="submit"
              className="btn btn-secondary"
              style={{
                position: 'absolute',
                right: '3px',
                top: '3px',
                bottom: '3px',
                padding: '0 10px',
                fontSize: '11.5px',
                display: 'flex',
                alignItems: 'center',
                gap: '4px'
              }}
              disabled={isSearching}
            >
              {isSearching ? <RefreshCw size={12} className="animate-spin" /> : <Search size={12} />}
              <span>Search</span>
            </button>

            {/* Search Dropdown Results */}
            {searchResults.length > 0 && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  marginTop: '4px',
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-strong)',
                  borderRadius: '6px',
                  boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                  zIndex: 2000,
                  maxHeight: '220px',
                  overflowY: 'auto'
                }}
              >
                {searchResults.map((item, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '8px 12px',
                      fontSize: '12px',
                      borderBottom: idx < searchResults.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-subtle)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    onClick={() => handleSelectSearchResult(item)}
                  >
                    <MapPin size={13} color="#0284c7" style={{ flexShrink: 0 }} />
                    <span style={{ color: 'var(--text-primary)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                      {item.display_name}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </form>

          {/* Quick GPS Button */}
          <button
            type="button"
            className="btn btn-secondary"
            style={{ fontSize: '11.5px', padding: '6px 12px', whiteSpace: 'nowrap' }}
            onClick={handleAcquireDeviceGPS}
            disabled={isLocating}
          >
            <Crosshair size={13} className={isLocating ? 'animate-spin' : ''} />
            <span>{isLocating ? 'Acquiring...' : 'My GPS'}</span>
          </button>

          {/* Layer Selector */}
          <div style={{ display: 'flex', borderRadius: '6px', overflow: 'hidden', border: '1px solid var(--border-medium)' }}>
            <button
              type="button"
              style={{
                padding: '5px 10px',
                fontSize: '11px',
                fontWeight: 600,
                background: activeLayer === 'roads' ? 'var(--accent-primary)' : 'var(--bg-surface)',
                color: activeLayer === 'roads' ? '#ffffff' : 'var(--text-secondary)',
                border: 'none',
                cursor: 'pointer'
              }}
              onClick={() => setActiveLayer('roads')}
            >
              Roads
            </button>
            <button
              type="button"
              style={{
                padding: '5px 10px',
                fontSize: '11px',
                fontWeight: 600,
                background: activeLayer === 'dark_esri' ? 'var(--accent-primary)' : 'var(--bg-surface)',
                color: activeLayer === 'dark_esri' ? '#ffffff' : 'var(--text-secondary)',
                border: 'none',
                borderLeft: '1px solid var(--border-subtle)',
                cursor: 'pointer'
              }}
              onClick={() => setActiveLayer('dark_esri')}
            >
              Dark
            </button>
            <button
              type="button"
              style={{
                padding: '5px 10px',
                fontSize: '11px',
                fontWeight: 600,
                background: activeLayer === 'satellite' ? 'var(--accent-primary)' : 'var(--bg-surface)',
                color: activeLayer === 'satellite' ? '#ffffff' : 'var(--text-secondary)',
                border: 'none',
                borderLeft: '1px solid var(--border-subtle)',
                cursor: 'pointer'
              }}
              onClick={() => setActiveLayer('satellite')}
            >
              Satellite
            </button>
          </div>
        </div>

        {/* Leaflet Map Canvas Viewport */}
        <div style={{ flex: 1, position: 'relative', width: '100%', minHeight: '340px' }}>
          <div ref={mapContainerRef} style={{ width: '100%', height: '100%', zIndex: 10 }} />

          {/* Floating Instructions Pill */}
          <div
            style={{
              position: 'absolute',
              top: '12px',
              left: '12px',
              zIndex: 500,
              background: 'rgba(15, 23, 42, 0.85)',
              color: '#ffffff',
              padding: '6px 12px',
              borderRadius: '20px',
              fontSize: '11.5px',
              backdropFilter: 'blur(4px)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 2px 6px rgba(0,0,0,0.2)'
            }}
          >
            <Navigation size={12} color="#38bdf8" />
            <span>Click map or drag pin to re-position</span>
          </div>

          {/* Reverse Geocode Loading Indicator */}
          {isReverseGeocoding && (
            <div
              style={{
                position: 'absolute',
                top: '12px',
                right: '12px',
                zIndex: 500,
                background: 'rgba(15, 23, 42, 0.85)',
                color: '#38bdf8',
                padding: '6px 12px',
                borderRadius: '20px',
                fontSize: '11px',
                backdropFilter: 'blur(4px)',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <RefreshCw size={11} className="animate-spin" />
              <span>Identifying road corridor...</span>
            </div>
          )}
        </div>

        {/* Bottom Location Confirmation Bar */}
        <div
          style={{
            padding: '12px 14px',
            borderTop: '1px solid var(--border-subtle)',
            background: 'var(--bg-surface)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px'
          }}
        >
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.04em' }}>
                Selected Road Corridor
              </span>
              <span
                style={{
                  fontFamily: 'IBM Plex Mono, monospace',
                  fontSize: '11px',
                  background: 'var(--bg-subtle)',
                  padding: '2px 6px',
                  borderRadius: '3px',
                  color: 'var(--text-secondary)'
                }}
              >
                LAT: {lat.toFixed(5)}, LNG: {lng.toFixed(5)}
              </span>
            </div>

            <input
              type="text"
              className="gov-input"
              style={{ fontSize: '13px', fontWeight: 600, padding: '6px 10px' }}
              value={roadName}
              placeholder="e.g. NH-44 (Bellary Road, KM 14.2)"
              onChange={(e) => setRoadName(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', paddingTop: '16px' }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ fontSize: '12.5px', padding: '8px 14px' }}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              style={{
                fontSize: '12.5px',
                padding: '8px 18px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
              onClick={handleConfirm}
            >
              <Check size={14} />
              <span>Confirm Location</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LocationPickerModal;
