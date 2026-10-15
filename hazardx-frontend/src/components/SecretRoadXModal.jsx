import React from 'react';
import { X, Sparkles, ShieldCheck } from 'lucide-react';

/**
 * Secret HazardX Interaction Modal (Checklist Item 8)
 * Triggered by tapping the application logo 5 times.
 * Reveals an animated asphalt road crossing forming a giant letter "X".
 */
export default function SecretRoadXModal({ isOpen, onClose }) {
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
        backdropFilter: 'blur(4px)',
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
      onClick={onClose}
    >
      <div
        className="gov-card"
        style={{
          width: '100%',
          maxWidth: '460px',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: '28px',
          textAlign: 'center',
          background: 'var(--bg-surface)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          position: 'relative'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '14px',
            right: '14px',
            background: 'none',
            border: 'none',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            padding: '4px'
          }}
          title="Close"
        >
          <X size={18} />
        </button>

        {/* Animated Road "X" Vector Graphic */}
        <div style={{ margin: '8px 0 16px' }}>
          <svg width="180" height="180" viewBox="0 0 180 180">
            {/* Dark background circle */}
            <circle cx="90" cy="90" r="82" fill="#0f172a" stroke="#334155" strokeWidth="3" />

            {/* Road Diagonal 1: Top-Left to Bottom-Right */}
            <line x1="25" y1="25" x2="155" y2="155" stroke="#1e293b" strokeWidth="32" strokeLinecap="round" />
            <line x1="25" y1="25" x2="155" y2="155" stroke="#f59e0b" strokeWidth="3" strokeDasharray="10,8" />

            {/* Road Diagonal 2: Top-Right to Bottom-Left */}
            <line x1="155" y1="25" x2="25" y2="155" stroke="#1e293b" strokeWidth="32" strokeLinecap="round" />
            <line x1="155" y1="25" x2="25" y2="155" stroke="#f59e0b" strokeWidth="3" strokeDasharray="10,8" />

            {/* Center Intersection Glow */}
            <circle cx="90" cy="90" r="14" fill="#f59e0b" opacity="0.3" />
            <circle cx="90" cy="90" r="7" fill="#fbbf24" />

            {/* Corner Traffic Safety Cones */}
            <polygon points="35,85 45,85 40,70" fill="#ea580c" />
            <polygon points="135,85 145,85 140,70" fill="#ea580c" />
          </svg>
        </div>

        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '3px 10px',
          background: '#fef3c7',
          color: '#b45309',
          borderRadius: '20px',
          fontSize: '11px',
          fontWeight: 700,
          marginBottom: '10px'
        }}>
          <Sparkles size={13} />
          <span>Secret Surveyor Corridor Unlocked!</span>
        </div>

        <h3 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '8px' }}>
          HazardX: Where "X" Marks the Pothole
        </h3>

        <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '20px' }}>
          You discovered the secret developer interaction! Every kilometer of road surveyed by HazardX helps civic agencies prioritize repairs, protecting thousands of commuter suspensions daily.
        </p>

        <div style={{
          padding: '10px 12px',
          background: 'var(--bg-subtle)',
          borderRadius: '6px',
          fontSize: '11px',
          fontFamily: 'var(--font-mono)',
          color: 'var(--text-secondary)',
          textAlign: 'left',
          marginBottom: '20px'
        }}>
          <div><strong>Spatial Index:</strong> 13.2916° N, 77.7340° E (Bengaluru North)</div>
          <div><strong>Engine:</strong> YOLOv8.3 PyTorch Convolutional Model</div>
          <div><strong>Easter Egg:</strong> 5x Logo Tap Trigger Active</div>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          style={{ width: '100%', padding: '9px', fontSize: '13px' }}
          onClick={onClose}
        >
          Return to Operations
        </button>
      </div>
    </div>
  );
}
