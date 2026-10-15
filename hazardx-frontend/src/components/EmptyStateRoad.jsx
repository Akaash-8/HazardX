import React from 'react';

/**
 * Empty-State Road Illustration (Checklist Item 14)
 * Displays a clean, smooth perspective road with dashed highway lines.
 */
export default function EmptyStateRoad({
  title = 'Clean Asphalt Corridor',
  description = 'No active defects registered in this filter or corridor.',
  actionLabel = null,
  onAction = null
}) {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '40px 24px',
      textAlign: 'center',
      background: 'var(--bg-surface, #ffffff)',
      border: '1px solid var(--border-subtle, #e2e8f0)',
      borderRadius: 'var(--radius-lg, 8px)'
    }}>
      {/* Perspective Highway Vector Illustration */}
      <svg width="180" height="110" viewBox="0 0 180 110" style={{ marginBottom: '16px' }}>
        <defs>
          <linearGradient id="skyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="100%" stopColor="#e2e8f0" />
          </linearGradient>
          <linearGradient id="roadGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="100%" stopColor="#1e293b" />
          </linearGradient>
        </defs>

        {/* Horizon Sky */}
        <rect x="0" y="0" width="180" height="50" fill="url(#skyGrad)" rx="6" />
        
        {/* Sun / Clear Day Beacon */}
        <circle cx="90" cy="38" r="16" fill="#fef3c7" opacity="0.8" />
        <circle cx="90" cy="38" r="10" fill="#fde047" opacity="0.9" />

        {/* Perspective Roadway (Trapezoid from horizon to foreground) */}
        <polygon points="76,50 104,50 148,110 32,110" fill="url(#roadGrad)" />

        {/* White Edge Lines */}
        <line x1="77" y1="50" x2="35" y2="110" stroke="#94a3b8" strokeWidth="1.5" />
        <line x1="103" y1="50" x2="145" y2="110" stroke="#94a3b8" strokeWidth="1.5" />

        {/* Center Dashed Yellow Highway Line */}
        <line x1="90" y1="53" x2="90" y2="60" stroke="#f59e0b" strokeWidth="1.5" />
        <line x1="90" y1="65" x2="90" y2="76" stroke="#f59e0b" strokeWidth="2" />
        <line x1="90" y1="83" x2="90" y2="104" stroke="#f59e0b" strokeWidth="2.5" />

        {/* Small roadside distance marker */}
        <rect x="135" y="68" width="6" height="14" fill="#0284c7" rx="1" />
        <rect x="137" y="72" width="2" height="4" fill="#ffffff" />
      </svg>

      <h4 style={{
        fontSize: '15px',
        fontWeight: 700,
        color: 'var(--text-primary, #0f172a)',
        marginBottom: '6px'
      }}>
        {title}
      </h4>

      <p style={{
        fontSize: '12.5px',
        color: 'var(--text-secondary, #64748b)',
        maxWidth: '380px',
        lineHeight: 1.5,
        margin: 0
      }}>
        {description}
      </p>

      {actionLabel && onAction && (
        <button
          type="button"
          className="btn btn-secondary"
          style={{ marginTop: '16px', fontSize: '12px' }}
          onClick={onAction}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
