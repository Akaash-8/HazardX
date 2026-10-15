import React from 'react';

/**
 * Animated Dashed-Road Loading Indicator (Checklist Item 17)
 * Renders an asphalt road strip with marching highway lane dashes and status caption.
 */
export default function RoadLoadingSpinner({ 
  label = 'Processing spatial road telemetry...', 
  size = 'medium' 
}) {
  const isSmall = size === 'small';

  return (
    <div style={{
      display: 'inline-flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: isSmall ? '6px' : '10px',
      padding: isSmall ? '8px 12px' : '14px 20px',
      background: 'var(--bg-surface, #ffffff)',
      border: '1px solid var(--border-subtle, #e2e8f0)',
      borderRadius: 'var(--radius-md, 6px)',
      boxShadow: 'var(--shadow-xs, 0 1px 2px rgba(0,0,0,0.05))'
    }}>
      {/* Animated Asphalt Road Strip */}
      <svg 
        width={isSmall ? "120" : "180"} 
        height={isSmall ? "16" : "22"} 
        viewBox="0 0 180 22" 
        style={{ borderRadius: '4px', overflow: 'hidden' }}
      >
        {/* Dark Asphalt Highway Bed */}
        <rect x="0" y="0" width="180" height="22" fill="#1e293b" />
        
        {/* Highway Shoulder Markings */}
        <line x1="0" y1="2" x2="180" y2="2" stroke="#475569" strokeWidth="1" strokeDasharray="6,4" />
        <line x1="0" y1="20" x2="180" y2="20" stroke="#475569" strokeWidth="1" strokeDasharray="6,4" />

        {/* Center Marching Yellow Road Dash */}
        <line 
          x1="0" 
          y1="11" 
          x2="180" 
          y2="11" 
          stroke="#f59e0b" 
          strokeWidth="3" 
          strokeDasharray="14,10" 
          style={{ animation: 'road-dash-crawl 0.8s linear infinite' }}
        />
      </svg>

      {label && (
        <span style={{ 
          fontSize: isSmall ? '11px' : '12px', 
          fontWeight: 600, 
          color: 'var(--text-secondary, #475569)',
          letterSpacing: '0.02em',
          textAlign: 'center'
        }}>
          {label}
        </span>
      )}
    </div>
  );
}
