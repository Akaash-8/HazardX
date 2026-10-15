import React, { useEffect } from 'react';
import { CheckCircle2, Award, Sparkles } from 'lucide-react';

/**
 * New-Contribution Celebration Toast (Checklist Item 15)
 * Triggered after successful backend persistence in PostgreSQL.
 */
export default function ContributionToast({ message, points = 50, onClose }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, 3500);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div
      style={{
        position: 'fixed',
        top: '20px',
        right: '24px',
        zIndex: 99999,
        background: '#ffffff',
        border: '1px solid #86efac',
        borderRadius: '8px',
        boxShadow: '0 10px 25px -5px rgba(22, 163, 74, 0.25)',
        padding: '12px 18px',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        animation: 'image-preview-fade-in 0.25s ease-out'
      }}
    >
      <div style={{
        width: '32px',
        height: '32px',
        borderRadius: '50%',
        background: '#dcfce7',
        color: '#16a34a',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0
      }}>
        <CheckCircle2 size={20} />
      </div>

      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <strong style={{ fontSize: '13px', color: '#166534' }}>
            Contribution Registered!
          </strong>
          <span style={{
            padding: '1px 6px',
            background: '#fef3c7',
            color: '#b45309',
            borderRadius: '4px',
            fontSize: '10.5px',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '3px'
          }}>
            <Sparkles size={11} /> +{points} XP
          </span>
        </div>
        <p style={{ margin: '2px 0 0 0', fontSize: '11.5px', color: '#374151' }}>
          {message || 'Record successfully persisted in spatial database.'}
        </p>
      </div>
    </div>
  );
}
