import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.heat';

function MapView() {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const markersLayer = useRef(null);
  const heatLayer = useRef(null);
  const [hazards, setHazards] = useState([]);
  const [viewMode, setViewMode] = useState('pins'); // 'pins' or 'heatmap'

  useEffect(() => {
    if (!mapInstance.current) {
      mapInstance.current = L.map(mapRef.current).setView([12.9716, 77.5946], 5);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
      }).addTo(mapInstance.current);

      markersLayer.current = L.layerGroup().addTo(mapInstance.current);
    }

    fetch('http://127.0.0.1:8000/hazards')
      .then(response => response.json())
      .then(data => {
        setHazards(data);
      });
  }, []);

  // Re-render markers/heatmap whenever hazards data or viewMode changes
  useEffect(() => {
    if (!mapInstance.current || hazards.length === 0) return;

    // Clear existing layers
    markersLayer.current.clearLayers();
    if (heatLayer.current) {
      mapInstance.current.removeLayer(heatLayer.current);
      heatLayer.current = null;
    }

    if (viewMode === 'pins') {
      hazards.forEach(hazard => {
        L.marker([hazard.latitude, hazard.longitude])
          .bindPopup(`<b>${hazard.hazard_type}</b><br>Confidence: ${(hazard.confidence * 100).toFixed(1)}%`)
          .addTo(markersLayer.current);
      });
    } else {
      const heatPoints = hazards.map(h => [h.latitude, h.longitude, h.confidence]);
      heatLayer.current = L.heatLayer(heatPoints, { radius: 25, blur: 20 }).addTo(mapInstance.current);
    }
  }, [hazards, viewMode]);

  return (
    <div>
      <div style={{ textAlign: 'center', marginBottom: '10px' }}>
        <button onClick={() => setViewMode('pins')} disabled={viewMode === 'pins'}>
          Pin View
        </button>
        <button onClick={() => setViewMode('heatmap')} disabled={viewMode === 'heatmap'} style={{ marginLeft: '10px' }}>
          Heatmap View
        </button>
      </div>
      <div ref={mapRef} style={{ height: '75vh', width: '100%' }}></div>
      <p style={{ textAlign: 'center' }}>{hazards.length} hazards reported</p>
    </div>
  );
}

export default MapView;