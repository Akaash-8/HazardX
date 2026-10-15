import { 
  X, 
  MapPin, 
  Calendar, 
  CheckCircle2, 
  AlertTriangle, 
  ShieldCheck, 
  ExternalLink,
  Camera,
  ZoomIn,
  GitMerge,
  Layers,
  User
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { updateHazardStatusOnServer, fetchHazardObservations } from './api';
import { getHazardImageUrl, ImageLightboxModal, HazardImageThumbnail } from './utils/imageUtils';

const WORKFLOW_STEPS = [
  { key: 'detected', label: 'Detected' },
  { key: 'verified', label: 'Verified' },
  { key: 'resolved', label: 'Resolved' }
];

function PotholeDetailDrawer({ 
  pothole, 
  onClose, 
  onUpdatePothole, 
  onViewOnMap 
}) {
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [lightboxImg, setLightboxImg] = useState(null);
  const [imgLoadError, setImgLoadError] = useState(false);
  const [observations, setObservations] = useState(pothole?.observations || []);

  useEffect(() => {
    if (pothole?.id) {
      setObservations(pothole.observations || []);
      fetchHazardObservations(pothole.id)
        .then(res => {
          if (res?.observations) {
            setObservations(res.observations);
          }
        })
        .catch(err => console.debug('Could not fetch observations:', err));
    }
  }, [pothole?.id]);

  if (!pothole) return null;

  // Determine current workflow step index
  const currentStepIdx = WORKFLOW_STEPS.findIndex(s => s.key === pothole.status);
  const activeIdx = currentStepIdx === -1 ? 0 : currentStepIdx;

  const handleStatusChange = async (newStatus) => {
    try {
      await updateHazardStatusOnServer(pothole.id, newStatus, pothole.severity);
    } catch (err) {
      console.warn('Backend status update warning:', err);
    }
    if (onUpdatePothole) {
      onUpdatePothole({
        ...pothole,
        status: newStatus
      });
    }
  };

  const handleSeverityChange = async (newSeverity) => {
    try {
      await updateHazardStatusOnServer(pothole.id, pothole.status, newSeverity);
    } catch (err) {
      console.warn('Backend severity update warning:', err);
    }
    if (onUpdatePothole) {
      onUpdatePothole({
        ...pothole,
        severity: newSeverity
      });
    }
  };

  const resolvedImgUrl = getHazardImageUrl(pothole.image_path);
  const isResolved = pothole.status === 'resolved';

  return (
    <div className="pothole-drawer-panel" style={{ height: '100%' }}>
      {/* Drawer Header */}
      <div className="drawer-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="drawer-title-id">
            {pothole.idFormatted || `POTHOLE #${pothole.id}`}
          </span>
          <span className={`status-pill ${
            isResolved ? 'status-healthy' : 
            (pothole.severity === 'CRITICAL' ? 'status-critical' : 
             (pothole.severity === 'HIGH' ? 'status-warning' : 'status-caution'))
          }`}>
            {isResolved ? 'RESOLVED' : pothole.severity}
          </span>
          <span style={{
            fontSize: '11px',
            padding: '2px 7px',
            borderRadius: '4px',
            backgroundColor: 'rgba(245, 158, 11, 0.15)',
            color: '#f59e0b',
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            fontWeight: 600
          }}>
            <GitMerge size={11} />
            <span>{pothole.observation_count || Math.max(1, observations.length)} obs</span>
          </span>
        </div>
        <button
          className="btn btn-ghost"
          style={{ padding: '4px', color: 'var(--text-muted)' }}
          onClick={onClose}
        >
          <X size={16} />
        </button>
      </div>

      <div className="drawer-body">
        {/* Detection Photographic Evidence */}
        <div className="drawer-image-box" style={{ position: 'relative' }}>
          {!resolvedImgUrl ? (
            <div
              style={{
                height: '180px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'var(--surface-sunken, #f1f5f9)',
                color: 'var(--text-muted, #64748b)',
                gap: '8px',
                fontSize: '12px'
              }}
            >
              <Camera size={24} strokeWidth={1.5} />
              <span>No Photographic Evidence Recorded</span>
            </div>
          ) : imgLoadError ? (
            <div
              style={{
                height: '180px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                background: '#fff1f2',
                color: '#e11d48',
                gap: '8px',
                padding: '16px',
                textAlign: 'center',
                fontSize: '12px'
              }}
            >
              <AlertTriangle size={24} strokeWidth={1.5} />
              <span>Photo Evidence Unavailable</span>
              <span style={{ fontSize: '11px', color: '#9f1239' }}>File reference exists but could not be loaded from storage.</span>
            </div>
          ) : (
            <div
              style={{ position: 'relative', cursor: 'pointer', height: '180px', overflow: 'hidden' }}
              onClick={() => setIsLightboxOpen(true)}
              title="Click to view full-size original evidence"
            >
              <img 
                src={resolvedImgUrl} 
                alt="Pothole Detection"
                onError={() => setImgLoadError(true)}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
              <div
                style={{
                  position: 'absolute',
                  bottom: '8px',
                  right: '8px',
                  background: 'rgba(15, 23, 42, 0.8)',
                  color: '#ffffff',
                  borderRadius: '4px',
                  padding: '4px 8px',
                  fontSize: '11px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  backdropFilter: 'blur(3px)'
                }}
              >
                <ZoomIn size={12} />
                <span>Inspect Full Photo</span>
              </div>
            </div>
          )}
        </div>

        {/* Technical Detection Metadata Matrix */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12.5px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border-subtle)' }}>
            <span style={{ color: 'var(--text-muted)' }}>Road Corridor:</span>
            <span style={{ fontWeight: 600, color: 'var(--text-primary)', textAlign: 'right' }}>
              {pothole.road_name || pothole.roadName || 'Unassigned Survey Route'}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border-subtle)' }}>
            <span style={{ color: 'var(--text-muted)' }}>Detection Confidence:</span>
            <span style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
              {(pothole.confidence * 100).toFixed(1)}% (YOLOv8)
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border-subtle)' }}>
            <span style={{ color: 'var(--text-muted)' }}>GPS Location:</span>
            <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
              {Number(pothole.latitude).toFixed(5)}, {Number(pothole.longitude).toFixed(5)}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border-subtle)' }}>
            <span style={{ color: 'var(--text-muted)' }}>Detected Date:</span>
            <span style={{ color: 'var(--text-secondary)' }}>
              {pothole.reportedAtFormatted || (pothole.reported_at ? new Date(pothole.reported_at).toLocaleDateString('en-GB') : 'Recent')}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border-subtle)' }}>
            <span style={{ color: 'var(--text-muted)' }}>Current Status:</span>
            <span style={{ fontWeight: 600, color: isResolved ? '#16a34a' : 'var(--text-primary)', textTransform: 'capitalize' }}>
              {pothole.status || 'Detected'}
            </span>
          </div>
        </div>

        {/* Linked Community Observations History */}
        {observations && observations.length > 0 && (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            padding: '10px 12px',
            background: 'var(--bg-subtle, rgba(0, 0, 0, 0.2))',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border-subtle)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <GitMerge size={13} color="#f59e0b" />
                <span>Field Evidence History ({observations.length})</span>
              </span>
              <span style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                Linked Survey Telemetry
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(70px, 1fr))', gap: '6px' }}>
              {observations.map((obs, idx) => {
                const obsImgUrl = getHazardImageUrl(obs.image_path);
                return (
                  <div
                    key={obs.id || idx}
                    onClick={() => {
                      if (obsImgUrl) {
                        setLightboxImg(obsImgUrl);
                        setIsLightboxOpen(true);
                      }
                    }}
                    style={{
                      height: '62px',
                      borderRadius: '4px',
                      overflow: 'hidden',
                      cursor: obsImgUrl ? 'pointer' : 'default',
                      position: 'relative',
                      border: '1px solid var(--border-subtle)',
                      backgroundColor: '#0a0d14'
                    }}
                    title={`Obs #${obs.id} by ${obs.contributor_name || 'Surveyor'} (${obs.created_at ? new Date(obs.created_at).toLocaleDateString() : 'Recorded'})`}
                  >
                    <HazardImageThumbnail
                      imagePath={obs.image_path}
                      altText={`Obs #${obs.id}`}
                      className="w-full h-full object-cover"
                    />
                    <div style={{
                      position: 'absolute',
                      bottom: 0,
                      left: 0,
                      right: 0,
                      background: 'rgba(0,0,0,0.7)',
                      fontSize: '9px',
                      color: '#ffffff',
                      textAlign: 'center',
                      padding: '1px',
                      fontWeight: 600
                    }}>
                      {obs.match_type === 'original' ? 'Original' : `${obs.distance_meters != null ? Math.round(obs.distance_meters) + 'm' : 'Linked'}`}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Verification Status Stepper */}
        <div className="workflow-stepper">
          <div className="workflow-label">Status Progression</div>
          <div className="workflow-steps-row">
            {WORKFLOW_STEPS.map((step, idx) => {
              const isPassed = idx < activeIdx;
              const isCurrent = idx === activeIdx;
              return (
                <div 
                  key={step.key}
                  className={`workflow-step-pill ${isPassed ? 'completed' : (isCurrent ? 'current' : '')}`}
                  title={`Step ${idx + 1}: ${step.label}`}
                >
                  {step.label}
                </div>
              );
            })}
          </div>
        </div>

        {/* Operational Actions Matrix */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: 'auto', paddingTop: '10px' }}>
          <div style={{ fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
            Actions
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <button
              className="btn btn-secondary"
              style={{ padding: '7px 8px', fontSize: '12px' }}
              onClick={() => handleStatusChange('verified')}
              disabled={pothole.status === 'verified' || pothole.status === 'resolved'}
            >
              <ShieldCheck size={13} color="#16a34a" />
              <span>Verify Report</span>
            </button>

            <button
              className={`btn ${isResolved ? 'btn-secondary' : 'btn-accent'}`}
              style={{ padding: '7px 8px', fontSize: '12px' }}
              onClick={() => handleStatusChange(isResolved ? 'verified' : 'resolved')}
            >
              <CheckCircle2 size={13} />
              <span>{isResolved ? 'Reopen Report' : 'Mark Resolved'}</span>
            </button>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <select
              className="gov-select"
              style={{ flex: 1, padding: '6px 8px', fontSize: '11.5px' }}
              value={pothole.severity}
              onChange={(e) => handleSeverityChange(e.target.value)}
              title="Change Severity Classification"
            >
              <option value="CRITICAL">Severity: CRITICAL</option>
              <option value="HIGH">Severity: HIGH</option>
              <option value="MODERATE">Severity: MODERATE</option>
              <option value="LOW">Severity: LOW</option>
            </select>
          </div>

          <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
            {onViewOnMap && (
              <button
                className="btn btn-secondary"
                style={{ flex: 1, padding: '7px', fontSize: '12px' }}
                onClick={() => onViewOnMap(pothole)}
              >
                <MapPin size={13} />
                <span>Center on Map</span>
              </button>
            )}

            <a
              href={`https://www.google.com/maps?q=${pothole.latitude},${pothole.longitude}`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-ghost"
              style={{ padding: '7px 10px', fontSize: '12px', border: '1px solid var(--border-subtle)' }}
              title="Open Location in Google Maps"
            >
              <ExternalLink size={13} />
            </a>
          </div>
        </div>
      </div>

      {/* Lightbox Modal for high-res photo audit */}
      <ImageLightboxModal
        isOpen={isLightboxOpen}
        imageUrl={lightboxImg || resolvedImgUrl}
        metadata={pothole}
        onClose={() => {
          setIsLightboxOpen(false);
          setLightboxImg(null);
        }}
      />
    </div>
  );
}

export default PotholeDetailDrawer;
