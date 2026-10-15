import React from 'react';
import { ArrowLeft, Compass, AlertTriangle } from 'lucide-react';

/**
 * Custom 404 Road Not Found Page (Checklist Item 12)
 * Themed not-found view with asphalt road vector, barricades, and detour navigation.
 */
export default function NotFoundRoadView({ onNavigateToDashboard }) {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '70vh',
      padding: '40px 20px',
      textAlign: 'center'
    }}>
      <div className="gov-card" style={{
        maxWidth: '520px',
        width: '100%',
        padding: '36px 28px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '16px'
      }}>
        {/* Animated 404 Road Illustration */}
        <svg width="220" height="130" viewBox="0 0 220 130">
          <defs>
            <linearGradient id="roadEndGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="100%" stopColor="#1e293b" />
            </linearGradient>
          </defs>

          {/* Abrupt Road Termination (Road ending at fissure) */}
          <polygon points="90,40 130,40 190,130 30,130" fill="url(#roadEndGrad)" />
          
          {/* Road edge lines */}
          <line x1="90" y1="40" x2="30" y2="130" stroke="#cbd5e1" strokeWidth="2" />
          <line x1="130" y1="40" x2="190" y2="130" stroke="#cbd5e1" strokeWidth="2" />

          {/* Broken Asphalt Fissure / Pothole Crack */}
          <path d="M 80 85 L 95 92 L 90 98 L 115 95 L 125 102 L 140 96" stroke="#f59e0b" strokeWidth="2.5" fill="none" strokeDasharray="4,2" />

          {/* Construction Barricade Strip (Striped Board) */}
          <rect x="75" y="32" width="70" height="10" fill="#dc2626" rx="2" />
          <line x1="85" y1="32" x2="95" y2="42" stroke="#ffffff" strokeWidth="4" />
          <line x1="105" y1="32" x2="115" y2="42" stroke="#ffffff" strokeWidth="4" />
          <line x1="125" y1="32" x2="135" y2="42" stroke="#ffffff" strokeWidth="4" />

          {/* Construction Cones */}
          <polygon points="68,44 76,44 72,28" fill="#ea580c" />
          <rect x="66" y="44" width="12" height="3" fill="#ea580c" rx="1" />
          <polygon points="144,44 152,44 148,28" fill="#ea580c" />
          <rect x="142" y="44" width="12" height="3" fill="#ea580c" rx="1" />
        </svg>

        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '4px 10px',
          background: '#fef3c7',
          border: '1px solid #fde68a',
          borderRadius: '4px',
          color: '#92400e',
          fontSize: '11px',
          fontWeight: 700,
          textTransform: 'uppercase'
        }}>
          <AlertTriangle size={13} />
          <span>Spatial Grid Warning</span>
        </div>

        <h2 style={{
          fontSize: '24px',
          fontWeight: 800,
          color: 'var(--text-primary, #0f172a)',
          letterSpacing: '-0.02em',
          margin: 0
        }}>
          404: Road Not Found
        </h2>

        <p style={{
          fontSize: '13px',
          color: 'var(--text-secondary, #475569)',
          lineHeight: 1.6,
          maxWidth: '380px',
          margin: 0
        }}>
          The roadway corridor or view you requested does not exist on this spatial index, or has been temporarily detoured for resurfacing.
        </p>

        <button
          type="button"
          className="btn btn-primary"
          style={{
            padding: '10px 20px',
            fontSize: '13px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginTop: '8px'
          }}
          onClick={onNavigateToDashboard}
        >
          <ArrowLeft size={15} />
          <span>Detour to Operations Dashboard</span>
        </button>
      </div>
    </div>
  );
}
