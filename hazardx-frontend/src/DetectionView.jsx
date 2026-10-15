import { useState, useRef, useEffect } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { 
  Upload, 
  MapPin, 
  Crosshair, 
  AlertTriangle, 
  CheckCircle2, 
  FileCheck, 
  Cpu, 
  RefreshCw, 
  Save, 
  Layers,
  ArrowRight,
  ShieldAlert,
  Info,
  Award,
  UserCheck,
  Camera,
  Maximize2,
  Sliders,
  ChevronDown,
  ChevronUp,
  GitMerge
} from 'lucide-react';
import { runDetectionInference, linkHazardObservation, createCanonicalHazard } from './api';
import CameraModal from './CameraModal';
import LocationPickerModal from './LocationPickerModal';
import DuplicateReviewModal from './components/DuplicateReviewModal';
import { useTheme } from './context/ThemeContext';

// Fix Leaflet icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

function DetectionView({ onSaveReport, onNavigateToMap, currentUser, onUserStatsUpdate, onOpenAuth }) {
  const { isDark } = useTheme();
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [latitude, setLatitude] = useState(13.2916);
  const [longitude, setLongitude] = useState(77.7340);
  const [roadName, setRoadName] = useState('NH-44 (Bellary Road / Airport Corridor)');
  
  const [isLocating, setIsLocating] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState('');
  const [result, setResult] = useState(null);
  const [isSaved, setIsSaved] = useState(false);

  // Duplicate detection & observation linking state
  const [isDuplicateModalOpen, setIsDuplicateModalOpen] = useState(false);
  const [isLinkedObservation, setIsLinkedObservation] = useState(false);
  const [linkedDetails, setLinkedDetails] = useState(null);

  // Modals state
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);
  const [showManualCoords, setShowManualCoords] = useState(false);

  const fileInputRef = useRef(null);
  const mobileCameraInputRef = useRef(null);
  const imageElementRef = useRef(null);

  // Mini Map Refs
  const miniMapContainerRef = useRef(null);
  const miniMapInstanceRef = useRef(null);
  const miniMarkerRef = useRef(null);

  // Sample road test presets
  const samplePresets = [
    {
      name: 'NH-44 Pothole Cluster',
      url: 'http://127.0.0.1:8000/uploaded_images/381e5c47-4f4e-4643-82ef-2fb80513db72.jpg',
      lat: 13.2916,
      lng: 77.7340,
      road: 'NH-44 (Bellary Road, KM 14.2)'
    },
    {
      name: 'Outer Ring Road Sub-base Cavity',
      url: 'http://127.0.0.1:8000/uploaded_images/335f1f93-a294-4f5a-82ab-9687a4884ce2.jpg',
      lat: 12.9786,
      lng: 77.3640,
      road: 'Outer Ring Road (ORR - Hebbal)'
    },
    {
      name: 'Devanahalli Asphalt Edge Failure',
      url: 'http://127.0.0.1:8000/uploaded_images/6a6c91c7-4623-4ece-a93b-2f5bbe91968b.jpg',
      lat: 13.2336,
      lng: 77.7099,
      road: 'Devanahalli Arterial Bypass (SH-104)'
    }
  ];

  // Helper: Reverse Geocode via Nominatim
  const reverseGeocode = async (latVal, lngVal) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latVal}&lon=${lngVal}`,
        { headers: { 'Accept-Language': 'en' } }
      );
      if (!res.ok) return;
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
      console.warn('Geocoding lookup error:', err);
    }
  };

  // Create mini marker pin
  const createMiniPinIcon = () => {
    return L.divIcon({
      className: 'mini-gis-pin',
      html: `
        <div style="position: relative; width: 24px; height: 24px; display: flex; align-items: center; justify-content: center;">
          <div style="
            width: 18px;
            height: 18px;
            border-radius: 50%;
            background: #0284c7;
            border: 2px solid #ffffff;
            box-shadow: 0 1px 4px rgba(0,0,0,0.4);
            display: flex;
            align-items: center;
            justify-content: center;
          ">
            <div style="width: 5px; height: 5px; background: #ffffff; border-radius: 50%;"></div>
          </div>
        </div>
      `,
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    });
  };

  // Initialize and keep Mini Map in sync
  useEffect(() => {
    if (!miniMapContainerRef.current) return;

    if (!miniMapInstanceRef.current) {
      const map = L.map(miniMapContainerRef.current, {
        zoomControl: false,
        attributionControl: false,
      }).setView([latitude, longitude], 13);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19
      }).addTo(map);

      const marker = L.marker([latitude, longitude], {
        icon: createMiniPinIcon()
      }).addTo(map);

      // Clicking on mini map updates pin location
      map.on('click', (e) => {
        const newLat = Number(e.latlng.lat.toFixed(5));
        const newLng = Number(e.latlng.lng.toFixed(5));
        setLatitude(newLat);
        setLongitude(newLng);
        marker.setLatLng([newLat, newLng]);
        map.setView([newLat, newLng]);
        reverseGeocode(newLat, newLng);
      });

      miniMapInstanceRef.current = map;
      miniMarkerRef.current = marker;

      setTimeout(() => {
        if (miniMapInstanceRef.current) {
          miniMapInstanceRef.current.invalidateSize();
        }
      }, 150);
    } else {
      miniMapInstanceRef.current.setView([latitude, longitude]);
      if (miniMarkerRef.current) {
        miniMarkerRef.current.setLatLng([latitude, longitude]);
      }
    }
  }, [latitude, longitude]);

  // Cleanup Mini Map
  useEffect(() => {
    return () => {
      if (miniMapInstanceRef.current) {
        miniMapInstanceRef.current.remove();
        miniMapInstanceRef.current = null;
        miniMarkerRef.current = null;
      }
    };
  }, []);

  const handleFileSelect = (file) => {
    if (!file || !file.type.startsWith('image/')) {
      alert('Please select a valid raster image format (JPEG, PNG, WEBP).');
      return;
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setResult(null);
    setIsSaved(false);
  };

  const handleCameraCapture = (file, url) => {
    setSelectedFile(file);
    setPreviewUrl(url);
    setResult(null);
    setIsSaved(false);
  };

  const handleMapLocationConfirm = (newLat, newLng, newRoad) => {
    setLatitude(newLat);
    setLongitude(newLng);
    if (newRoad) {
      setRoadName(newRoad);
    }
    setIsSaved(false);
  };

  const handlePresetSelect = async (preset) => {
    setLoading(true);
    setLoadingStep('Retrieving field sample image...');
    setLatitude(preset.lat);
    setLongitude(preset.lng);
    setRoadName(preset.road);
    setIsSaved(false);

    try {
      const response = await fetch(preset.url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      const file = new File([blob], 'field_survey_sample.jpg', { type: blob.type || 'image/jpeg' });
      setSelectedFile(file);
      setPreviewUrl(preset.url);
      setResult(null);
    } catch (err) {
      console.warn('Could not fetch preset as blob, using preview URL directly:', err);
      setSelectedFile(null);
      setPreviewUrl(preset.url);
      setResult(null);
    } finally {
      setLoading(false);
      setLoadingStep('');
    }
  };

  const handleAutoGPS = () => {
    if (!navigator.geolocation) {
      alert('Geolocation API unavailable in this browser session.');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const newLat = Number(pos.coords.latitude.toFixed(5));
        const newLng = Number(pos.coords.longitude.toFixed(5));
        setLatitude(newLat);
        setLongitude(newLng);
        reverseGeocode(newLat, newLng);
        setIsLocating(false);
      },
      (err) => {
        alert('GPS acquisition error: ' + err.message);
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleRunInference = async () => {
    if (!selectedFile && !previewUrl) {
      alert('Please load an inspection image first.');
      return;
    }

    setLoading(true);
    setLoadingStep('Executing YOLOv8.3 convolutional neural network inference...');
    setResult(null);

    try {
      let fileToUpload = selectedFile;
      if (!fileToUpload && previewUrl) {
        try {
          const res = await fetch(previewUrl);
          const blob = await res.blob();
          fileToUpload = new File([blob], 'inspection_sample.jpg', { type: blob.type || 'image/jpeg' });
          setSelectedFile(fileToUpload);
        } catch (e) {
          console.warn('Could not construct blob from previewUrl:', e);
        }
      }

      if (!fileToUpload || fileToUpload.size === 0) {
        throw new Error('Please select or capture a valid image file before executing inference.');
      }

      const formData = new FormData();
      formData.append('file', fileToUpload, fileToUpload.name || 'inspect.jpg');
      formData.append('latitude', latitude);
      formData.append('longitude', longitude);
      formData.append('road_name', roadName);

      const data = await runDetectionInference(formData);
      setResult(data);
      setIsLinkedObservation(false);
      setLinkedDetails(null);

      // If duplicate candidate is identified (likely or possible duplicate):
      if (data.duplicate_check && data.duplicate_check.outcome !== 'new_pothole' && data.duplicate_check.top_candidate) {
        setIsDuplicateModalOpen(true);
      }

      if (data.user_stats && onUserStatsUpdate) {
        onUserStatsUpdate(data.user_stats);
      }
    } catch (err) {
      console.error('Backend inference failed:', err);
      const isVerificationIssue = err.message?.toLowerCase().includes('verification') || err.message?.includes('403');
      const isNetworkIssue = err.message?.includes('Failed to fetch') || err.message?.includes('NetworkError');

      let displayMessage = err.message || 'Detection service encountered an error.';
      if (isNetworkIssue) {
        displayMessage = 'Cannot connect to HazardX backend API at http://127.0.0.1:8000. Please verify that the backend server is running.';
      }

      setResult({
        error: true,
        model_available: false,
        isVerificationError: isVerificationIssue,
        isNetworkError: isNetworkIssue,
        message: displayMessage,
        hazard_count: 0,
        detections: []
      });
    } finally {
      setLoading(false);
      setLoadingStep('');
    }
  };

  const handleConfirmLink = async (candidate) => {
    if (!result) return;
    try {
      const linkData = {
        hazard_id: candidate.id,
        submission_id: result.submission_id,
        latitude,
        longitude,
        confidence: result.detections?.[0]?.confidence || 0.8,
        severity: result.detections?.[0]?.severity || 'MODERATE',
        image_path: result.image_path,
        crop_path: result.crop_path,
        similarity_score: candidate.visual_similarity,
        distance_meters: candidate.distance_meters,
        match_type: candidate.outcome === 'likely_duplicate' ? 'auto_duplicate' : 'confirmed_duplicate',
        notes: `Linked via detection lab with ${Math.round((candidate.visual_similarity || 0) * 100)}% match at ${candidate.distance_meters}m.`
      };

      const response = await linkHazardObservation(linkData);
      setIsLinkedObservation(true);
      setLinkedDetails({
        hazardId: candidate.id,
        distanceMeters: candidate.distance_meters,
        observationCount: response.observation_count
      });
      setIsDuplicateModalOpen(false);
      setIsSaved(true);

      if (onSaveReport && response.hazard) {
        onSaveReport({
          ...response.hazard,
          idFormatted: `PTH-${String(response.hazard.id).slice(-4).padStart(4, '0')}`,
          roadName: response.hazard.road_name || roadName,
          reportedAtFormatted: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
        });
      }
    } catch (err) {
      alert(`Could not link observation: ${err.message}`);
    }
  };

  const handleConfirmSeparate = async () => {
    if (!result) return;
    try {
      const canonicalData = {
        submission_id: result.submission_id,
        hazard_type: result.detections?.[0]?.class || 'pothole',
        confidence: result.detections?.[0]?.confidence || 0.8,
        latitude,
        longitude,
        severity: result.detections?.[0]?.severity || 'MODERATE',
        road_name: roadName,
        image_path: result.image_path,
        crop_path: result.crop_path
      };

      const response = await createCanonicalHazard(canonicalData);
      setIsDuplicateModalOpen(false);
      setIsSaved(true);

      const reportId = response.id || result.submission_id;
      const newReport = {
        id: reportId,
        idFormatted: `PTH-${String(reportId).slice(-4).padStart(4, '0')}`,
        roadName: roadName.trim() || 'Unassigned Survey Corridor',
        latitude,
        longitude,
        confidence: result.detections?.[0]?.confidence || 0,
        severity: result.detections?.[0]?.severity || (result.hazard_count > 0 ? 'CRITICAL' : 'NONE'),
        status: 'detected',
        reported_at: new Date().toISOString(),
        reportedAtFormatted: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        image_path: result.image_path || previewUrl,
        image_url: result.image_url || previewUrl,
        observation_count: 1
      };

      if (onSaveReport) {
        onSaveReport(newReport);
      }
    } catch (err) {
      alert(`Could not create separate report: ${err.message}`);
    }
  };

  const handleSaveReport = () => {
    if (!result) return;
    const reportId = result.created_hazard_ids?.[0] || result.submission_id || Date.now();
    const newReport = {
      id: reportId,
      idFormatted: `PTH-${String(reportId).slice(-4).padStart(4, '0')}`,
      roadName: roadName.trim() || 'Unassigned Survey Corridor',
      latitude,
      longitude,
      confidence: result.detections?.[0]?.confidence || 0,
      severity: result.detections?.[0]?.severity || (result.hazard_count > 0 ? 'CRITICAL' : 'NONE'),
      status: 'detected',
      reported_at: new Date().toISOString(),
      reportedAtFormatted: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      image_path: result.image_path || previewUrl,
      image_url: result.image_url || previewUrl
    };

    if (onSaveReport) {
      onSaveReport(newReport);
    }
    setIsSaved(true);
  };

  return (
    <div className="page-container">
      {/* View Title */}
      <div className="section-header">
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Computer Vision Detection Lab</h2>
          <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
            Automated road surface defect detection using YOLOv8 deep learning model.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <span className="operational-pill">
            <Cpu size={13} color="var(--accent-primary)" />
            <span>Engine: YOLOv8.3-RoadDefect (TensorRT FP16)</span>
          </span>
        </div>
      </div>

      <div className="detection-lab-grid">
        {/* Left Column: Image Canvas & Bounding Box Viewport */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {!previewUrl ? (
            <div
              className={`dropzone-technical ${isDragging ? 'is-dragging' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files?.[0]) handleFileSelect(e.dataTransfer.files[0]);
              }}
            >
              {/* Hidden file inputs */}
              <input
                type="file"
                ref={fileInputRef}
                style={{ display: 'none' }}
                accept="image/*"
                onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
              />
              <input
                type="file"
                ref={mobileCameraInputRef}
                style={{ display: 'none' }}
                accept="image/*"
                capture="environment"
                onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
              />

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '10px',
                    background: 'rgba(2, 132, 199, 0.12)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#0284c7'
                  }}
                >
                  <Camera size={24} />
                </div>
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '10px',
                    background: 'var(--bg-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--text-muted)'
                  }}
                >
                  <Upload size={24} />
                </div>
              </div>

              <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)' }}>
                Import or Capture Road Inspection Imagery
              </div>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)', maxWidth: '420px', lineHeight: '1.4' }}>
                Take a photo directly with your camera or select high-angle forward survey photos from disk (JPEG, PNG, WEBP).
              </p>

              {/* Action Buttons: Camera vs File Upload */}
              <div style={{ display: 'flex', gap: '10px', marginTop: '6px', flexWrap: 'wrap', justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '9px 18px', fontSize: '12.5px', fontWeight: 600 }}
                  onClick={() => setIsCameraModalOpen(true)}
                >
                  <Camera size={16} />
                  <span>Take Photo from Camera</span>
                </button>

                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '9px 16px', fontSize: '12.5px' }}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={15} />
                  <span>Select File from Disk</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="gov-card" style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Optical Inspection Viewport
                </span>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ fontSize: '11px', padding: '3px 8px', display: 'flex', alignItems: 'center', gap: '4px' }}
                    onClick={() => setIsCameraModalOpen(true)}
                    disabled={loading}
                    title="Take new photo from camera"
                  >
                    <Camera size={12} />
                    <span>Take New Photo</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ fontSize: '11px', padding: '3px 8px' }}
                    onClick={() => { setPreviewUrl(null); setSelectedFile(null); setResult(null); }}
                    disabled={loading}
                  >
                    Clear Image
                  </button>
                </div>
              </div>

              {/* Technical Canvas Viewport with Bounding Boxes */}
              <div className="canvas-inspection-viewport">
                <img 
                  ref={imageElementRef}
                  src={previewUrl} 
                  alt="Inspection Subject" 
                  className="viewport-image-enter"
                  onError={(e) => {
                    console.warn('Canvas image preview failed to load:', previewUrl);
                  }}
                />

                {/* Computer Vision Laser Scanning Line Overlay (Checklist Item 2) */}
                {loading && (
                  <div className="cv-scanner-overlay">
                    <div className="cv-scan-line"></div>
                    <div style={{
                      position: 'absolute',
                      bottom: '16px',
                      left: '50%',
                      transform: 'translateX(-50%)',
                      background: 'rgba(15, 23, 42, 0.88)',
                      color: '#38bdf8',
                      padding: '7px 16px',
                      borderRadius: '20px',
                      fontSize: '11.5px',
                      fontFamily: 'var(--font-mono)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      border: '1px solid rgba(56, 189, 248, 0.4)',
                      boxShadow: '0 4px 14px rgba(0,0,0,0.4)',
                      backdropFilter: 'blur(4px)',
                      whiteSpace: 'nowrap'
                    }}>
                      <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#38bdf8', animation: 'marker-pulse-critical 1s infinite' }} />
                      <span>SCANNING ROAD SURFACE: {loadingStep || 'ANALYZING TENSOR'}</span>
                    </div>
                  </div>
                )}

                {/* Drawn Bounding Box Overlays — Real Model Output & Bounding Box Animations (Checklist Items 2, 10, 13) */}
                {result && result.detections && result.detections.length > 0 && (
                  <svg
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: '100%',
                      pointerEvents: 'none'
                    }}
                    viewBox={`0 0 ${result.image_width || imageElementRef.current?.naturalWidth || 640} ${result.image_height || imageElementRef.current?.naturalHeight || 480}`}
                    preserveAspectRatio="none"
                  >
                    {result.detections.map((det, i) => {
                      if (!det.bbox || det.bbox.length < 4) return null;
                      const [x1, y1, x2, y2] = det.bbox;
                      const width = Math.max(x2 - x1, 5);
                      const height = Math.max(y2 - y1, 5);
                      const confPct = typeof det.confidence === 'number' ? (det.confidence * 100).toFixed(1) : '—';
                      const label = (det.class || 'POTHOLE').toUpperCase();

                      return (
                        <g key={i} className="detection-bbox-anim">
                          {/* Box Border */}
                          <rect
                            x={x1}
                            y={y1}
                            width={width}
                            height={height}
                            fill="rgba(220, 38, 38, 0.15)"
                            stroke="#dc2626"
                            strokeWidth="3"
                          />
                          {/* Label Chip */}
                          <rect
                            x={x1}
                            y={Math.max(y1 - 22, 0)}
                            width={160}
                            height="22"
                            fill="#dc2626"
                          />
                          <text
                            x={x1 + 6}
                            y={Math.max(y1 - 7, 15)}
                            fill="#ffffff"
                            fontSize="11"
                            fontFamily="IBM Plex Mono"
                            fontWeight="600"
                          >
                            {`${label} #${i + 1}: ${confPct}%`}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                )}

                {/* Detection Complete Genuine HUD Badge (Checklist Item 13) */}
                {result && !loading && result.hazard_count > 0 && (
                  <div style={{
                    position: 'absolute',
                    top: '12px',
                    right: '12px',
                    background: 'rgba(15, 23, 42, 0.88)',
                    border: '1px solid rgba(220, 38, 38, 0.6)',
                    borderRadius: '4px',
                    padding: '5px 10px',
                    color: '#fca5a5',
                    fontSize: '11px',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    backdropFilter: 'blur(3px)',
                    animation: 'image-preview-fade-in 0.3s ease-out'
                  }}>
                    <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#dc2626' }}></span>
                    <span>INFERENCE COMPLETE • {result.hazard_count} DEFECT(S) BOUNDED</span>
                  </div>
                )}

                {/* Email Verification Preview Banner */}
                {result && result.email_verification_required && (
                  <div style={{
                    position: 'absolute',
                    top: '12px',
                    left: '12px',
                    right: '12px',
                    background: 'rgba(120, 53, 15, 0.94)',
                    border: '1px solid #f59e0b',
                    borderRadius: '6px',
                    padding: '8px 12px',
                    color: '#fef3c7',
                    fontSize: '11.5px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    zIndex: 25,
                    backdropFilter: 'blur(3px)'
                  }}>
                    <AlertTriangle size={15} color="#fcd34d" style={{ flexShrink: 0 }} />
                    <span>
                      <strong>Surveyor Preview Mode: </strong>
                      Detections calculated by YOLOv8. Results were not committed to the database because your account is pending email confirmation.
                    </span>
                  </div>
                )}

                {/* Error / Status Notice Banner */}
                {result && (result.model_available === false || result.error) && (
                  <div style={{
                    position: 'absolute',
                    bottom: '12px',
                    left: '12px',
                    right: '12px',
                    background: 'rgba(15, 23, 42, 0.94)',
                    border: result.isVerificationError ? '1px solid #f59e0b' : '1px solid #ef4444',
                    borderRadius: '6px',
                    padding: '10px 14px',
                    color: '#fef3c7',
                    fontSize: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
                    zIndex: 25
                  }}>
                    <AlertTriangle size={16} color={result.isVerificationError ? "#f59e0b" : "#ef4444"} style={{ flexShrink: 0 }} />
                    <div style={{ flex: 1, lineHeight: '1.4' }}>
                      <strong style={{ color: result.isVerificationError ? "#fbbf24" : "#fca5a5" }}>
                        {result.isVerificationError ? 'Email Verification Required: ' : (result.isNetworkError ? 'Backend Connection Error: ' : 'Inference Notice: ')}
                      </strong>
                      <span>{result.message}</span>
                    </div>
                  </div>
                )}

                {/* Clear Road / 0 Detections Overlay */}
                {result && result.model_available !== false && result.detections && result.detections.length === 0 && (
                  <div style={{
                    position: 'absolute',
                    top: '12px',
                    left: '12px',
                    background: 'rgba(22, 101, 52, 0.9)',
                    color: '#ffffff',
                    borderRadius: '4px',
                    padding: '6px 12px',
                    fontSize: '11.5px',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}>
                    <CheckCircle2 size={14} color="#ffffff" />
                    <span>0 Potholes Detected • Road Surface Clear</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Field Preset Samplers */}
          <div className="gov-card" style={{ padding: '14px' }}>
            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
              Field Test Image Presets (Sample Road Imagery):
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
              {samplePresets.map((preset, idx) => (
                <button
                  key={idx}
                  className="btn btn-secondary"
                  style={{
                    padding: '8px 10px',
                    textAlign: 'left',
                    justifyContent: 'flex-start',
                    fontSize: '11.5px',
                    lineHeight: '1.3'
                  }}
                  onClick={() => handlePresetSelect(preset)}
                >
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{preset.name}</div>
                    <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>{preset.road}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Parameters & Detection Telemetry */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Spatial Metadata Input Card */}
          <div className="gov-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <MapPin size={15} color="var(--accent-primary)" />
                <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Geospatial Registration
                </span>
              </div>
              <span className="status-pill status-healthy" style={{ fontSize: '10.5px', padding: '2px 8px' }}>
                GPS Pinned
              </span>
            </div>

            {/* Road Corridor Name */}
            <div>
              <label style={{ fontSize: '11.5px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px', fontWeight: 500 }}>
                Road Corridor Designation:
              </label>
              <input
                type="text"
                className="gov-input"
                value={roadName}
                placeholder="e.g. NH-44 (Bellary Road, KM 14.2)"
                onChange={(e) => setRoadName(e.target.value)}
              />
            </div>

            {/* Interactive Mini Map Widget */}
            <div style={{
              position: 'relative',
              width: '100%',
              height: '160px',
              borderRadius: 'var(--radius-md)',
              overflow: 'hidden',
              border: '1px solid var(--border-subtle)'
            }}>
              <div ref={miniMapContainerRef} style={{ width: '100%', height: '100%' }} />

              {/* Expand Full Map Button */}
              <button
                type="button"
                className="btn btn-secondary"
                style={{
                  position: 'absolute',
                  top: '8px',
                  right: '8px',
                  zIndex: 500,
                  background: 'rgba(255, 255, 255, 0.95)',
                  padding: '4px 8px',
                  fontSize: '11px',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
                onClick={() => setIsMapModalOpen(true)}
                title="Open Interactive Map Picker"
              >
                <Maximize2 size={12} />
                <span>Full Map</span>
              </button>

              {/* Interactive click hint badge */}
              <div style={{
                position: 'absolute',
                bottom: '6px',
                left: '6px',
                zIndex: 500,
                background: 'rgba(15, 23, 42, 0.8)',
                color: '#ffffff',
                fontSize: '10px',
                padding: '3px 7px',
                borderRadius: '3px',
                backdropFilter: 'blur(3px)'
              }}>
                Click map to reposition pin
              </div>
            </div>

            {/* Coordinates Badge */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '7px 10px',
              background: 'var(--bg-subtle)',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)',
              fontSize: '11.5px'
            }}>
              <span style={{ color: 'var(--text-muted)' }}>Pinned Coordinates:</span>
              <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--text-primary)' }}>
                {latitude.toFixed(5)}° N, {longitude.toFixed(5)}° E
              </span>
            </div>

            {/* Primary Location Picker Actions */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{
                  fontSize: '12px',
                  padding: '8px 10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  fontWeight: 600
                }}
                onClick={() => setIsMapModalOpen(true)}
              >
                <MapPin size={13} />
                <span>Pick on Map</span>
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                style={{
                  fontSize: '12px',
                  padding: '8px 10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
                onClick={handleAutoGPS}
                disabled={isLocating}
              >
                <Crosshair size={13} className={isLocating ? 'animate-spin' : ''} />
                <span>{isLocating ? 'Acquiring...' : 'Device GPS'}</span>
              </button>
            </div>

            {/* Collapsible Manual Coordinates Accordion (For advanced fine-tuning) */}
            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '6px', marginTop: '2px' }}>
              <button
                type="button"
                className="btn btn-ghost"
                style={{
                  width: '100%',
                  fontSize: '11px',
                  color: 'var(--text-muted)',
                  justifyContent: 'space-between',
                  padding: '4px 2px'
                }}
                onClick={() => setShowManualCoords(!showManualCoords)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <Sliders size={12} />
                  <span>Manual GPS Coordinates Override</span>
                </div>
                {showManualCoords ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              </button>

              {showManualCoords && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '8px' }}>
                  <div>
                    <label style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: '3px' }}>
                      Latitude:
                    </label>
                    <input
                      type="number"
                      step="any"
                      className="gov-input mono"
                      style={{ fontSize: '12px', padding: '5px 8px' }}
                      value={latitude}
                      onChange={(e) => setLatitude(parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: '3px' }}>
                      Longitude:
                    </label>
                    <input
                      type="number"
                      step="any"
                      className="gov-input mono"
                      style={{ fontSize: '12px', padding: '5px 8px' }}
                      value={longitude}
                      onChange={(e) => setLongitude(parseFloat(e.target.value) || 0)}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Action Trigger */}
          <button
            className="btn btn-accent"
            style={{ padding: '10px', fontSize: '13px', fontWeight: 600 }}
            onClick={handleRunInference}
            disabled={(!selectedFile && !previewUrl) || loading}
          >
            {loading ? (
              <>
                <RefreshCw size={14} className="animate-spin" />
                <span>{loadingStep || 'Processing Image...'}</span>
              </>
            ) : (
              <>
                <Cpu size={14} />
                <span>Execute Pothole Inference</span>
              </>
            )}
          </button>

          {/* Detection Result Card */}
          {result && (
            <div className="gov-card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '8px' }}>
                <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Inference Output Metrics
                </span>
                <span className={`status-pill ${result.hazard_count > 0 ? 'status-critical' : 'status-healthy'}`}>
                  {result.hazard_count > 0 ? 'DEFECT DETECTED' : 'CLEAN ROAD'}
                </span>
              </div>

              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                {result.message}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '12px' }}>
                <div style={{ padding: '8px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-sm)' }}>
                  <div style={{ color: 'var(--text-muted)', fontSize: '10.5px' }}>Potholes Detected</div>
                  <div style={{ fontSize: '18px', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                    {result.hazard_count}
                  </div>
                </div>

                <div style={{ padding: '8px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-sm)' }}>
                  <div style={{ color: 'var(--text-muted)', fontSize: '10.5px' }}>Top Confidence</div>
                  <div style={{ fontSize: '18px', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                    {result.detections?.[0] ? `${(result.detections[0].confidence * 100).toFixed(1)}%` : '0%'}
                  </div>
                </div>
              </div>

              {/* Contributor Attribution Banner */}
              {(result.user_id || currentUser) ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 'var(--radius-sm)', fontSize: '11.5px', color: '#166534' }}>
                  <CheckCircle2 size={14} color="#16a34a" style={{ flexShrink: 0 }} />
                  <span>Defects saved to database under <strong>{currentUser?.display_name || `Contributor #${result.user_id}`}</strong>. Reliability: <strong>{result.user_stats?.reliability_score || currentUser?.stats?.reliability_score || 0}%</strong></span>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 'var(--radius-sm)', fontSize: '11.5px', color: '#92400e' }}>
                  <span>Unattributed submission. Sign in to link detections to your profile.</span>
                  {onOpenAuth && (
                    <button type="button" className="btn btn-secondary" style={{ padding: '2px 8px', fontSize: '11px' }} onClick={onOpenAuth}>
                      Sign In
                    </button>
                  )}
                </div>
              )}

              {/* Duplicate Detection Alert & Review Banner */}
              {isLinkedObservation ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 14px', background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 'var(--radius-sm)', fontSize: '12px', color: '#065f46' }}>
                  <GitMerge size={16} color="#059669" style={{ flexShrink: 0 }} />
                  <div>
                    <strong>🔗 Observation Linked:</strong> Photo evidence appended to physical hazard <strong>#PTH-{linkedDetails?.hazardId}</strong> ({linkedDetails?.distanceMeters}m away). Total observations: <strong>{linkedDetails?.observationCount}</strong>.
                  </div>
                </div>
              ) : result.duplicate_check && result.duplicate_check.outcome !== 'new_pothole' && result.duplicate_check.top_candidate ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', padding: '10px 14px', background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.35)', borderRadius: 'var(--radius-sm)', fontSize: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#f59e0b', fontWeight: 600 }}>
                    <AlertTriangle size={15} />
                    <span>
                      {result.duplicate_check.outcome === 'likely_duplicate' ? 'Likely Duplicate Pothole Detected' : 'Possible Pothole Match Found'}
                    </span>
                  </div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: '11.5px' }}>
                    Existing report #{result.duplicate_check.top_candidate.id} located {result.duplicate_check.top_candidate.distance_meters}m away with {Math.round((result.duplicate_check.top_candidate.visual_similarity || 0) * 100)}% visual match.
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ marginTop: '4px', fontSize: '11.5px', padding: '5px 10px', alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: '6px', borderColor: '#f59e0b', color: '#f59e0b' }}
                    onClick={() => setIsDuplicateModalOpen(true)}
                  >
                    <GitMerge size={13} />
                    <span>Review Suggested Match (#{result.duplicate_check.top_candidate.id})</span>
                  </button>
                </div>
              ) : null}

              {/* Save Button */}
              {result.email_verification_required ? (
                <button
                  className="btn btn-secondary"
                  style={{ padding: '9px', fontSize: '12px', marginTop: '6px', opacity: 0.8 }}
                  disabled={true}
                  title="Account email verification is required before persisting survey reports to the central database."
                >
                  <AlertTriangle size={14} color="#d97706" />
                  <span>Verify Email to Save to DB</span>
                </button>
              ) : (
                <button
                  className="btn btn-primary"
                  style={{ padding: '9px', fontSize: '12.5px', marginTop: '6px' }}
                  onClick={handleSaveReport}
                  disabled={isSaved}
                >
                  {isSaved ? (
                    <>
                      <CheckCircle2 size={14} color="#16a34a" />
                      <span>{isLinkedObservation ? 'Observation Linked to Pothole' : 'Report Saved to Database'}</span>
                    </>
                  ) : (
                    <>
                      <Save size={14} />
                      <span>Save Detection Report</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Optical Camera Viewfinder Modal */}
      <CameraModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        onCapture={handleCameraCapture}
      />

      {/* Interactive Map Location Picker Modal */}
      <LocationPickerModal
        isOpen={isMapModalOpen}
        onClose={() => setIsMapModalOpen(false)}
        initialLat={latitude}
        initialLng={longitude}
        initialRoadName={roadName}
        onConfirm={handleMapLocationConfirm}
      />

      {/* Duplicate Review & Report Linking Modal */}
      <DuplicateReviewModal
        isOpen={isDuplicateModalOpen}
        onClose={() => setIsDuplicateModalOpen(false)}
        duplicateData={result?.duplicate_check}
        newReportData={{
          previewUrl,
          image_path: result?.image_path,
          crop_path: result?.crop_path,
          latitude,
          longitude,
          roadName,
          detections: result?.detections,
          submission_id: result?.submission_id
        }}
        onConfirmLink={handleConfirmLink}
        onConfirmSeparate={handleConfirmSeparate}
      />
    </div>
  );
}

export default DetectionView;
