import React, { useState } from 'react';
import { 
  AlertTriangle, 
  CheckCircle2, 
  MapPin, 
  Link2, 
  ExternalLink, 
  X, 
  Calendar, 
  ShieldAlert, 
  Layers, 
  Eye, 
  ArrowRight,
  GitMerge
} from 'lucide-react';
import { HazardImageThumbnail } from '../utils/imageUtils';

export default function DuplicateReviewModal({
  isOpen,
  onClose,
  duplicateData,
  newReportData,
  onConfirmLink,
  onConfirmSeparate,
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedCandidateIndex, setSelectedCandidateIndex] = useState(0);

  if (!isOpen || !duplicateData) return null;

  const candidates = duplicateData.candidates && duplicateData.candidates.length > 0 
    ? duplicateData.candidates 
    : (duplicateData.top_candidate ? [duplicateData.top_candidate] : []);

  const currentCandidate = candidates[selectedCandidateIndex] || duplicateData.top_candidate;

  if (!currentCandidate) return null;

  const isLikely = duplicateData.outcome === 'likely_duplicate';
  const matchPercent = Math.round((currentCandidate.visual_similarity || 0) * 100);
  const distanceMeters = currentCandidate.distance_meters != null 
    ? Number(currentCandidate.distance_meters).toFixed(1) 
    : 'Unknown';

  const handleLinkClick = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onConfirmLink(currentCandidate);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSeparateClick = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onConfirmSeparate();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} style={{ zIndex: 9999 }}>
      <div 
        className="modal-container"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '780px',
          width: '95%',
          backgroundColor: 'var(--bg-surface)',
          borderRadius: '12px',
          border: '1px solid var(--border-medium)',
          boxShadow: '0 20px 40px rgba(0, 0, 0, 0.6)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '90vh'
        }}
      >
        {/* Header */}
        <div style={{
          padding: '16px 20px',
          borderBottom: '1px solid var(--border-subtle, #2e3444)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: isLikely 
            ? 'linear-gradient(90deg, rgba(245, 158, 11, 0.12) 0%, rgba(30, 34, 45, 0.6) 100%)' 
            : 'linear-gradient(90deg, rgba(59, 130, 246, 0.12) 0%, rgba(30, 34, 45, 0.6) 100%)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              backgroundColor: isLikely ? 'rgba(245, 158, 11, 0.2)' : 'rgba(59, 130, 246, 0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: isLikely ? '#f59e0b' : '#3b82f6'
            }}>
              {isLikely ? <GitMerge size={20} /> : <AlertTriangle size={20} />}
            </div>
            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: 'var(--text-primary, #ffffff)' }}>
                {isLikely ? 'Likely Duplicate Pothole Detected' : 'Potential Matching Hazard Found'}
              </h3>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary, #94a3b8)', margin: '2px 0 0 0' }}>
                Distance: <strong style={{ color: '#ffffff' }}>{distanceMeters}m away</strong> • Visual Alignment: <strong style={{ color: '#ffffff' }}>{matchPercent}%</strong>
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="btn-ghost"
            style={{ padding: '6px', borderRadius: '6px', cursor: 'pointer' }}
            title="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div style={{ padding: '20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          {/* Explanation Alert */}
          <div style={{
            padding: '12px 14px',
            borderRadius: '8px',
            backgroundColor: 'rgba(245, 158, 11, 0.08)',
            border: '1px solid rgba(245, 158, 11, 0.25)',
            fontSize: '12.5px',
            lineHeight: 1.5,
            color: 'var(--text-secondary, #cbd5e1)'
          }}>
            <strong style={{ color: '#f59e0b' }}>Civic Roadway Intelligence: </strong>
            Two photos of the same physical defect should be linked to build cumulative observation history.
            If this photo captures the same pothole from another angle, link it to the existing report. If this is an adjacent separate pothole, report it as a distinct defect.
          </div>

          {/* Candidate selector if multiple spatial candidates found */}
          {candidates.length > 1 && (
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <span style={{ fontSize: '11px', textTransform: 'uppercase', color: 'var(--text-secondary)', fontWeight: 600 }}>
                Nearby Candidates ({candidates.length}):
              </span>
              <div style={{ display: 'flex', gap: '6px', overflowX: 'auto' }}>
                {candidates.map((cand, idx) => (
                  <button
                    key={cand.id}
                    onClick={() => setSelectedCandidateIndex(idx)}
                    style={{
                      padding: '4px 8px',
                      fontSize: '11px',
                      borderRadius: '4px',
                      border: idx === selectedCandidateIndex ? '1px solid #f59e0b' : '1px solid var(--border-subtle, #334155)',
                      backgroundColor: idx === selectedCandidateIndex ? 'rgba(245, 158, 11, 0.2)' : 'transparent',
                      color: idx === selectedCandidateIndex ? '#f59e0b' : 'var(--text-secondary)',
                      cursor: 'pointer'
                    }}
                  >
                    #{cand.id} ({cand.distance_meters}m • {Math.round((cand.visual_similarity || 0) * 100)}%)
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Side-by-Side Comparison */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '16px',
          }}>
            {/* Left: Newly Uploaded Image */}
            <div style={{
              backgroundColor: 'var(--bg-subtle)',
              borderRadius: '8px',
              border: '1px solid var(--border-subtle)',
              padding: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  Newly Captured Photo
                </span>
                <span style={{ 
                  fontSize: '10.5px', 
                  padding: '2px 6px', 
                  borderRadius: '4px', 
                  backgroundColor: 'rgba(59, 130, 246, 0.2)', 
                  color: '#60a5fa' 
                }}>
                  Pending Submission
                </span>
              </div>

              {/* Thumbnail Container */}
              <div style={{ 
                height: '180px', 
                borderRadius: '6px', 
                overflow: 'hidden', 
                backgroundColor: '#0a0d14',
                position: 'relative'
              }}>
                <HazardImageThumbnail 
                  imagePath={newReportData?.image_path || newReportData?.previewUrl}
                  altText="Newly captured road survey"
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Telemetry Details */}
              <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Coordinates:</span>
                  <span style={{ fontFamily: 'monospace', color: '#ffffff' }}>
                    {newReportData?.latitude?.toFixed(5)}, {newReportData?.longitude?.toFixed(5)}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Corridor:</span>
                  <span style={{ color: '#ffffff' }}>{newReportData?.roadName || 'Surveyed Corridor'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Inference Confidence:</span>
                  <span style={{ color: '#10b981', fontWeight: 600 }}>
                    {Math.round((newReportData?.detections?.[0]?.confidence || 0) * 100)}%
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Existing Canonical Record */}
            <div style={{
              backgroundColor: 'var(--bg-subtle)',
              borderRadius: '8px',
              border: '1px solid rgba(245, 158, 11, 0.35)',
              padding: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  Existing Report #{currentCandidate.id}
                </span>
                <span style={{ 
                  fontSize: '10.5px', 
                  padding: '2px 6px', 
                  borderRadius: '4px', 
                  backgroundColor: 'rgba(245, 158, 11, 0.2)', 
                  color: '#f59e0b',
                  fontWeight: 600
                }}>
                  {currentCandidate.observation_count || 1} Community Report{(currentCandidate.observation_count || 1) !== 1 ? 's' : ''}
                </span>
              </div>

              {/* Thumbnail Container */}
              <div style={{ 
                height: '180px', 
                borderRadius: '6px', 
                overflow: 'hidden', 
                backgroundColor: '#0a0d14',
                position: 'relative'
              }}>
                <HazardImageThumbnail 
                  imagePath={currentCandidate.image_path}
                  altText={`Existing report #${currentCandidate.id}`}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Existing Record Details */}
              <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Recorded Corridor:</span>
                  <span style={{ color: '#ffffff' }}>{currentCandidate.road_name || 'Corridor'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Reported Date:</span>
                  <span style={{ color: '#ffffff' }}>
                    {currentCandidate.reported_at ? new Date(currentCandidate.reported_at).toLocaleDateString('en-GB') : 'Prior Record'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Physical Distance:</span>
                  <span style={{ color: '#f59e0b', fontWeight: 600 }}>{distanceMeters} meters away</span>
                </div>
              </div>
            </div>
          </div>

          {/* Metric Comparison Badges */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '8px',
            backgroundColor: 'rgba(0, 0, 0, 0.25)',
            padding: '10px',
            borderRadius: '6px'
          }}>
            <div style={{ textAlign: 'center' }}>
              <span style={{ fontSize: '10.5px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                Spatial Distance
              </span>
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#f59e0b', marginTop: '2px' }}>
                {distanceMeters} m
              </div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <span style={{ fontSize: '10.5px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                Visual Similarity
              </span>
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#10b981', marginTop: '2px' }}>
                {matchPercent}%
              </div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <span style={{ fontSize: '10.5px', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                Search Radius
              </span>
              <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '2px' }}>
                15.0 m
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div style={{
          padding: '14px 20px',
          borderTop: '1px solid var(--border-subtle, #2e3444)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: '10px',
          backgroundColor: 'rgba(0, 0, 0, 0.2)'
        }}>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="btn-secondary"
            style={{ padding: '8px 14px', fontSize: '12.5px', cursor: 'pointer' }}
          >
            Review Later / Cancel
          </button>

          <button
            type="button"
            onClick={handleSeparateClick}
            disabled={isSubmitting}
            className="btn-secondary"
            style={{ 
              padding: '8px 14px', 
              fontSize: '12.5px', 
              cursor: 'pointer',
              border: '1px solid var(--border-subtle, #334155)'
            }}
          >
            {isSubmitting ? 'Recording...' : 'Report as Different Pothole'}
          </button>

          <button
            type="button"
            onClick={handleLinkClick}
            disabled={isSubmitting}
            className="btn-primary"
            style={{
              padding: '8px 18px',
              fontSize: '12.5px',
              fontWeight: 600,
              backgroundColor: '#f59e0b',
              color: '#000000',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 2px 10px rgba(245, 158, 11, 0.3)'
            }}
          >
            <GitMerge size={14} />
            {isSubmitting ? 'Linking Observation...' : `Link to Existing #${currentCandidate.id}`}
          </button>
        </div>
      </div>
    </div>
  );
}
