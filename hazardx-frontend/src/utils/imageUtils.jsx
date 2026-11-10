import React, { useState } from 'react';
import { Camera, AlertTriangle, Eye, X, ZoomIn } from 'lucide-react';
import { API_BASE } from '../api';

export const BACKEND_URL = API_BASE;

/**
 * Normalizes any database image_path or URL into a valid, reachable browser URL.
 * Handles Windows backslashes, relative paths, blob URLs, and prevents double-prefixing.
 */
export function getHazardImageUrl(imagePath) {
  if (!imagePath || typeof imagePath !== 'string') return null;

  const trimmed = imagePath.trim();
  if (!trimmed) return null;

  // Local object URL (preview session)
  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:')) {
    return trimmed;
  }

  // Already an absolute HTTP(S) URL
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    // Check if accidentally doubled up (e.g., http://127.0.0.1:8000/http://...)
    if (trimmed.includes('http://127.0.0.1:8000/http')) {
      const parts = trimmed.split('http://127.0.0.1:8000/');
      return parts[parts.length - 1];
    }
    // Check if prepended to a blob: (e.g., http://127.0.0.1:8000/blob:...)
    if (trimmed.includes('/blob:')) {
      return trimmed.substring(trimmed.indexOf('blob:'));
    }
    return trimmed;
  }

  // Relative storage path: normalize all backslashes to forward slashes
  const normalized = trimmed.replace(/\\/g, '/').replace(/^\/+/, '');
  return `${BACKEND_URL}/${normalized}`;
}

/**
 * Standardized Photo Thumbnail with honest state handling:
 * - Genuine Photo: Renders crisp, cropped thumbnail with click-to-enlarge.
 * - No Photo: Honest deliberate "No Photo" state (never stock photos).
 * - Load Error: Distinctive, honest "Unavailable" state (never stock photos).
 */
export function HazardImageThumbnail({
  imagePath,
  alt = 'Road Defect Evidence',
  width = '38px',
  height = '38px',
  borderRadius = 'var(--radius-sm, 4px)',
  onEnlarge = null,
  showZoomIcon = false,
  className = ''
}) {
  const [loadError, setLoadError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  const resolvedUrl = getHazardImageUrl(imagePath);

  // Honest Empty State (No image was ever associated with this record)
  if (!resolvedUrl) {
    return (
      <div
        className={`hazard-img-empty ${className}`}
        style={{
          width,
          height,
          minWidth: width,
          borderRadius,
          background: 'var(--surface-sunken, #f1f5f9)',
          border: '1px solid var(--border-subtle, #e2e8f0)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-muted, #94a3b8)',
          fontSize: '9px',
          userSelect: 'none'
        }}
        title="No photographic evidence submitted for this hazard record"
      >
        <Camera size={14} strokeWidth={1.5} />
      </div>
    );
  }

  // Honest Failed State (Image reference exists but could not be loaded from server)
  if (loadError) {
    return (
      <div
        className={`hazard-img-error ${className}`}
        style={{
          width,
          height,
          minWidth: width,
          borderRadius,
          background: '#fff1f2',
          border: '1px solid #fecdd3',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#e11d48',
          fontSize: '9px',
          userSelect: 'none'
        }}
        title="Photo evidence could not be retrieved from storage"
      >
        <AlertTriangle size={13} strokeWidth={2} />
      </div>
    );
  }

  return (
    <div
      style={{
        position: 'relative',
        width,
        height,
        minWidth: width,
        borderRadius,
        overflow: 'hidden',
        border: '1px solid var(--border-subtle, #cbd5e1)',
        background: '#0f172a',
        cursor: onEnlarge ? 'pointer' : 'default'
      }}
      onClick={onEnlarge ? () => onEnlarge(resolvedUrl) : undefined}
      title={onEnlarge ? 'Click to inspect full-size evidence image' : alt}
    >
      <img
        src={resolvedUrl}
        alt={alt}
        loading="lazy"
        onLoad={() => setIsLoaded(true)}
        onError={() => setLoadError(true)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: 'block',
          opacity: isLoaded ? 1 : 0,
          transition: 'opacity 0.2s ease, transform 0.2s ease'
        }}
      />
      {showZoomIcon && (
        <div
          style={{
            position: 'absolute',
            bottom: '4px',
            right: '4px',
            background: 'rgba(15, 23, 42, 0.75)',
            color: '#ffffff',
            borderRadius: '3px',
            padding: '2px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backdropFilter: 'blur(2px)'
          }}
        >
          <ZoomIn size={11} />
        </div>
      )}
    </div>
  );
}

/**
 * Full-Size Photo Modal / Lightbox for high-resolution visual defect auditing.
 */
export function ImageLightboxModal({ isOpen, imageUrl, metadata = {}, onClose }) {
  if (!isOpen || !imageUrl) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(15, 23, 42, 0.88)',
        backdropFilter: 'blur(4px)',
        zIndex: 999999,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px'
      }}
      onClick={onClose}
    >
      <div
        className="gov-card"
        style={{
          maxWidth: '92vw',
          maxHeight: '90vh',
          background: '#0f172a',
          border: '1px solid #334155',
          borderRadius: 'var(--radius-lg, 8px)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.6)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 16px',
            borderBottom: '1px solid #1e293b',
            background: '#1e293b',
            color: '#f8fafc'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '13px', color: '#f59e0b' }}>
              {metadata.idFormatted || metadata.id ? `PTH-${metadata.id}` : 'SURVEY EVIDENCE'}
            </span>
            <span style={{ fontSize: '12.5px', color: '#cbd5e1', fontWeight: 500 }}>
              {metadata.road_name || metadata.roadName || 'Corridor Survey Image'}
            </span>
          </div>
          <button
            className="btn btn-ghost"
            style={{ padding: '4px', color: '#94a3b8' }}
            onClick={onClose}
            title="Close Lightbox (Esc)"
          >
            <X size={18} />
          </button>
        </div>

        {/* Full Image Container */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#020617',
            padding: '12px',
            maxHeight: 'calc(90vh - 90px)',
            overflow: 'auto'
          }}
        >
          <img
            src={imageUrl}
            alt="Full-size defect inspection evidence"
            style={{
              maxWidth: '100%',
              maxHeight: '75vh',
              objectFit: 'contain',
              borderRadius: '4px',
              border: '1px solid #334155'
            }}
          />
        </div>

        {/* Footer info bar */}
        <div
          style={{
            padding: '8px 16px',
            background: '#1e293b',
            borderTop: '1px solid #334155',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '11.5px',
            color: '#94a3b8'
          }}
        >
          <div>
            <span>Confidence: </span>
            <strong style={{ color: '#f8fafc', fontFamily: 'var(--font-mono)' }}>
              {metadata.confidence ? `${(metadata.confidence * 100).toFixed(1)}%` : 'Verified Evidence'}
            </strong>
            {metadata.severity && (
              <span style={{ marginLeft: '12px' }}>
                Severity: <strong style={{ color: metadata.severity === 'CRITICAL' ? '#f87171' : '#fbbf24' }}>{metadata.severity}</strong>
              </span>
            )}
          </div>
          <div style={{ fontFamily: 'var(--font-mono)' }}>
            {metadata.latitude && metadata.longitude ? `GPS: ${Number(metadata.latitude).toFixed(5)}, ${Number(metadata.longitude).toFixed(5)}` : 'HazardX Telemetry'}
          </div>
        </div>
      </div>
    </div>
  );
}
