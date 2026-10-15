import { useState, useRef, useEffect } from 'react';
import { Camera, X, RefreshCw, FlipHorizontal, Check, AlertTriangle, VideoOff, Sliders } from 'lucide-react';

function CameraModal({ isOpen, onClose, onCapture }) {
  const [stream, setStream] = useState(null);
  const [videoDevices, setVideoDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [facingMode, setFacingMode] = useState('environment'); // 'environment' (back) or 'user' (front)
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [capturedDataUrl, setCapturedDataUrl] = useState(null);
  const [capturedBlob, setCapturedBlob] = useState(null);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileFallbackRef = useRef(null);

  // Stop current stream helper
  const stopStream = () => {
    if (stream) {
      stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch (e) {
          // ignore
        }
      });
      setStream(null);
    }
  };

  // Enumerate video devices
  const enumerateCameras = async () => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === 'videoinput');
      setVideoDevices(videoInputs);
    } catch (e) {
      console.warn('Could not enumerate cameras:', e);
    }
  };

  // Start camera stream
  const startCamera = async (overrideFacing = facingMode, deviceId = selectedDeviceId) => {
    stopStream();
    setError('');
    setLoading(true);
    setCapturedDataUrl(null);
    setCapturedBlob(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera API is not supported in this browser environment. You can still use the system camera file picker below.');
      setLoading(false);
      return;
    }

    try {
      let constraints = {
        audio: false,
        video: {
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        }
      };

      if (deviceId) {
        constraints.video.deviceId = { exact: deviceId };
      } else {
        constraints.video.facingMode = { ideal: overrideFacing };
      }

      let activeStream;
      try {
        activeStream = await navigator.mediaDevices.getUserMedia(constraints);
      } catch (err) {
        // Fallback with basic constraints if resolution/facingMode was overconstrained
        console.warn('High-spec camera constraints failed, attempting basic video fallback:', err);
        activeStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }

      setStream(activeStream);
      if (videoRef.current) {
        videoRef.current.srcObject = activeStream;
        await videoRef.current.play().catch(() => {});
      }
      await enumerateCameras();
    } catch (err) {
      console.error('Camera stream error:', err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setError('Camera permission denied. Please allow camera access in your browser settings or select an image from your files.');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setError('No active camera device detected on this system.');
      } else {
        setError(`Unable to access camera (${err.message || 'Unknown device error'}). You can use the device camera app below.`);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      startCamera();
    } else {
      stopStream();
      setCapturedDataUrl(null);
      setCapturedBlob(null);
      setError('');
    }

    return () => {
      stopStream();
    };
  }, [isOpen]);

  // Flip camera between front and back
  const handleToggleFacingMode = () => {
    const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextFacing);
    setSelectedDeviceId('');
    startCamera(nextFacing, '');
  };

  // Device selection change
  const handleDeviceChange = (e) => {
    const newId = e.target.value;
    setSelectedDeviceId(newId);
    startCamera(facingMode, newId);
  };

  // Shutter capture action
  const handleCaptureSnapshot = () => {
    const video = videoRef.current;
    if (!video || !stream) return;

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;

    const canvas = canvasRef.current || document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    // Mirror if user facing
    if (facingMode === 'user' && !selectedDeviceId) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, width, height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError('Failed to capture snapshot from video canvas.');
          return;
        }
        const previewUrl = URL.createObjectURL(blob);
        setCapturedDataUrl(previewUrl);
        setCapturedBlob(blob);
      },
      'image/jpeg',
      0.95
    );
  };

  // Retake photo
  const handleRetake = () => {
    if (capturedDataUrl) {
      URL.revokeObjectURL(capturedDataUrl);
    }
    setCapturedDataUrl(null);
    setCapturedBlob(null);
    if (videoRef.current && stream) {
      videoRef.current.play().catch(() => {});
    } else {
      startCamera();
    }
  };

  // Confirm and deliver captured photo
  const handleConfirmPhoto = () => {
    if (!capturedBlob) return;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const file = new File([capturedBlob], `survey-photo-${timestamp}.jpg`, {
      type: 'image/jpeg',
      lastModified: Date.now()
    });

    stopStream();
    onCapture(file, capturedDataUrl);
    onClose();
  };

  // Native fallback file capture
  const handleFallbackFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      stopStream();
      onCapture(file, url);
      onClose();
    }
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
        backgroundColor: 'rgba(15, 23, 42, 0.85)',
        backdropFilter: 'blur(6px)',
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopStream();
          onClose();
        }
      }}
    >
      <div
        className="gov-card"
        style={{
          width: '100%',
          maxWidth: '680px',
          background: '#0f172a',
          color: '#f8fafc',
          borderRadius: '12px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          border: '1px solid #334155'
        }}
      >
        {/* Header Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            borderBottom: '1px solid #1e293b',
            background: '#1e293b'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '6px',
                background: 'rgba(59, 130, 246, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#38bdf8'
              }}
            >
              <Camera size={16} />
            </div>
            <div>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#f8fafc', letterSpacing: '0.02em' }}>
                Field Survey Optical Camera
              </div>
              <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                Live road surface capture & defect detection
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {/* Camera Switcher if multiple devices */}
            {videoDevices.length > 1 && !capturedDataUrl && (
              <select
                className="gov-input"
                style={{
                  background: '#0f172a',
                  color: '#e2e8f0',
                  borderColor: '#334155',
                  fontSize: '11.5px',
                  padding: '4px 8px',
                  maxWidth: '160px'
                }}
                value={selectedDeviceId}
                onChange={handleDeviceChange}
              >
                {videoDevices.map((d, i) => (
                  <option key={d.deviceId || i} value={d.deviceId}>
                    {d.label || `Camera #${i + 1}`}
                  </option>
                ))}
              </select>
            )}

            {!capturedDataUrl && (
              <button
                type="button"
                className="btn btn-secondary"
                style={{
                  background: '#0f172a',
                  borderColor: '#334155',
                  color: '#e2e8f0',
                  padding: '5px 8px',
                  fontSize: '11.5px'
                }}
                onClick={handleToggleFacingMode}
                title="Switch front/rear camera"
              >
                <FlipHorizontal size={14} />
                <span>{facingMode === 'environment' ? 'Rear' : 'Front'}</span>
              </button>
            )}

            <button
              type="button"
              className="btn btn-ghost"
              style={{ color: '#94a3b8', padding: '6px' }}
              onClick={() => {
                stopStream();
                onClose();
              }}
              title="Close Camera"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Viewfinder Area */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: 'min(420px, 50vh)',
            background: '#020617',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden'
          }}
        >
          {/* Loading Indicator */}
          {loading && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', color: '#94a3b8' }}>
              <RefreshCw size={24} className="animate-spin" color="#38bdf8" />
              <span style={{ fontSize: '12px' }}>Initializing video stream hardware...</span>
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div
              style={{
                padding: '24px',
                textAlign: 'center',
                maxWidth: '440px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '12px'
              }}
            >
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '50%',
                  background: 'rgba(239, 68, 68, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#ef4444'
                }}
              >
                <VideoOff size={22} />
              </div>
              <div style={{ fontSize: '13.5px', fontWeight: 600, color: '#fca5a5' }}>
                Camera Hardware Unavailable
              </div>
              <p style={{ fontSize: '12px', color: '#cbd5e1', lineHeight: '1.4' }}>
                {error}
              </p>

              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ fontSize: '12px', padding: '7px 14px' }}
                  onClick={() => fileFallbackRef.current?.click()}
                >
                  <Camera size={14} />
                  <span>Open System Camera App</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ background: '#1e293b', borderColor: '#334155', color: '#e2e8f0', fontSize: '12px' }}
                  onClick={() => startCamera()}
                >
                  <RefreshCw size={13} />
                  <span>Retry</span>
                </button>
              </div>

              {/* Hidden Native Mobile Camera Input */}
              <input
                type="file"
                ref={fileFallbackRef}
                accept="image/*"
                capture="environment"
                style={{ display: 'none' }}
                onChange={handleFallbackFileSelect}
              />
            </div>
          )}

          {/* Live Video Feed */}
          {!capturedDataUrl && !error && (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  transform: facingMode === 'user' && !selectedDeviceId ? 'scaleX(-1)' : 'none'
                }}
              />

              {/* Inspection Reticle HUD Overlay */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  pointerEvents: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                {/* Center target rectangle */}
                <div
                  style={{
                    width: '68%',
                    height: '62%',
                    border: '1.5px dashed rgba(56, 189, 248, 0.45)',
                    borderRadius: '8px',
                    position: 'relative'
                  }}
                >
                  {/* Corner marks */}
                  <div style={{ position: 'absolute', top: '-2px', left: '-2px', width: '16px', height: '16px', borderTop: '3px solid #38bdf8', borderLeft: '3px solid #38bdf8' }} />
                  <div style={{ position: 'absolute', top: '-2px', right: '-2px', width: '16px', height: '16px', borderTop: '3px solid #38bdf8', borderRight: '3px solid #38bdf8' }} />
                  <div style={{ position: 'absolute', bottom: '-2px', left: '-2px', width: '16px', height: '16px', borderBottom: '3px solid #38bdf8', borderLeft: '3px solid #38bdf8' }} />
                  <div style={{ position: 'absolute', bottom: '-2px', right: '-2px', width: '16px', height: '16px', borderBottom: '3px solid #38bdf8', borderRight: '3px solid #38bdf8' }} />
                  
                  <div
                    style={{
                      position: 'absolute',
                      top: '8px',
                      left: '10px',
                      fontSize: '10px',
                      color: 'rgba(56, 189, 248, 0.85)',
                      fontFamily: 'IBM Plex Mono, monospace',
                      fontWeight: 600,
                      letterSpacing: '0.04em'
                    }}
                  >
                    TARGET ROAD AREA
                  </div>
                </div>

                {/* Status chip */}
                <div
                  style={{
                    position: 'absolute',
                    top: '12px',
                    left: '12px',
                    background: 'rgba(15, 23, 42, 0.75)',
                    padding: '4px 8px',
                    borderRadius: '4px',
                    fontSize: '11px',
                    color: '#38bdf8',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    border: '1px solid rgba(56, 189, 248, 0.3)'
                  }}
                >
                  <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#22c55e', animation: 'pulse 1.5s infinite' }} />
                  <span>OPTICAL FEED ACTIVE</span>
                </div>
              </div>
            </>
          )}

          {/* Captured Snapshot Preview */}
          {capturedDataUrl && (
            <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <img
                src={capturedDataUrl}
                alt="Captured Snapshot"
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
              <div
                style={{
                  position: 'absolute',
                  top: '12px',
                  left: '12px',
                  background: 'rgba(22, 101, 52, 0.9)',
                  color: '#ffffff',
                  padding: '4px 10px',
                  borderRadius: '4px',
                  fontSize: '11px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <Check size={13} />
                <span>SNAPSHOT CAPTURED</span>
              </div>
            </div>
          )}

          <canvas ref={canvasRef} style={{ display: 'none' }} />
        </div>

        {/* Footer Controls */}
        <div
          style={{
            padding: '16px 20px',
            background: '#1e293b',
            borderTop: '1px solid #334155',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          {!capturedDataUrl ? (
            <>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ background: '#0f172a', borderColor: '#334155', color: '#cbd5e1', fontSize: '12px' }}
                onClick={() => {
                  stopStream();
                  onClose();
                }}
              >
                Cancel
              </button>

              {/* Shutter Button */}
              <button
                type="button"
                disabled={loading || !!error || !stream}
                onClick={handleCaptureSnapshot}
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  background: error ? '#475569' : '#ffffff',
                  border: '4px solid #38bdf8',
                  boxShadow: '0 0 15px rgba(56, 189, 248, 0.5)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: error || loading ? 'not-allowed' : 'pointer',
                  transition: 'transform 0.15s ease',
                  outline: 'none'
                }}
                title="Capture Inspection Photo"
                onMouseDown={(e) => (e.currentTarget.style.transform = 'scale(0.92)')}
                onMouseUp={(e) => (e.currentTarget.style.transform = 'scale(1)')}
              >
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '50%',
                    background: error ? '#64748b' : '#0284c7'
                  }}
                />
              </button>

              <div style={{ fontSize: '11.5px', color: '#94a3b8', textAlign: 'right', minWidth: '100px' }}>
                Center pothole inside target box
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ background: '#0f172a', borderColor: '#334155', color: '#cbd5e1', fontSize: '12px' }}
                onClick={handleRetake}
              >
                <RefreshCw size={13} />
                <span>Retake Photo</span>
              </button>

              <button
                type="button"
                className="btn btn-primary"
                style={{
                  background: '#0284c7',
                  borderColor: '#0369a1',
                  color: '#ffffff',
                  fontSize: '12.5px',
                  padding: '8px 18px',
                  fontWeight: 600
                }}
                onClick={handleConfirmPhoto}
              >
                <Check size={15} />
                <span>Use This Photo</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default CameraModal;
