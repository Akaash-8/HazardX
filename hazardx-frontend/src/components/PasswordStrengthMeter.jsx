import { useState, useEffect, useMemo } from 'react';
import { ShieldCheck, AlertCircle, Info } from 'lucide-react';
import { evaluatePasswordStrength, preloadZxcvbn } from '../utils/passwordStrength';

export default function PasswordStrengthMeter({ password, userInputs = [] }) {
  const [zxcvbnReady, setZxcvbnReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    preloadZxcvbn().then(() => {
      if (mounted) setZxcvbnReady(true);
    });
    return () => { mounted = false; };
  }, []);

  const strength = useMemo(() => {
    return evaluatePasswordStrength(password, userInputs);
  }, [password, userInputs, zxcvbnReady]);

  if (!password) {
    return (
      <div style={{ marginTop: '6px', fontSize: '11px', color: 'var(--text-muted, #64748b)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <Info size={12} />
          <span>Minimum 12 characters. Passphrases with spaces or password managers are supported.</span>
        </div>
      </div>
    );
  }

  // Segment calculation for 4-segment meter
  const getSegmentColor = (index) => {
    // 0: weak, 1: fair, 2: strong, 3: very strong
    if (strength.label === 'Too short') {
      return index === 0 ? '#ef4444' : 'var(--border-subtle, #e2e8f0)';
    }
    if (strength.score >= index + 1) {
      return strength.color;
    }
    return 'var(--border-subtle, #e2e8f0)';
  };

  return (
    <div style={{
      marginTop: '6px',
      padding: '8px 10px',
      background: 'var(--bg-subtle, #f8fafc)',
      border: '1px solid var(--border-subtle, #e2e8f0)',
      borderRadius: 'var(--radius-sm, 6px)',
      display: 'flex',
      flexDirection: 'column',
      gap: '6px'
    }}>
      {/* Top row: Label and score */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px' }}>
        <span style={{ color: 'var(--text-secondary, #475569)', fontWeight: 500 }}>
          Password Strength:
        </span>
        <span style={{ color: strength.color, fontWeight: 700, textTransform: 'capitalize' }}>
          {strength.label}
        </span>
      </div>

      {/* 4-Segment Progress Bar */}
      <div style={{ display: 'flex', gap: '4px', height: '4px' }}>
        {[0, 1, 2, 3].map((segIndex) => (
          <div
            key={segIndex}
            style={{
              flex: 1,
              borderRadius: '2px',
              backgroundColor: getSegmentColor(segIndex),
              transition: 'background-color 0.2s ease'
            }}
          />
        ))}
      </div>

      {/* Actionable suggestions */}
      {strength.suggestions && strength.suggestions.length > 0 && (
        <div style={{ fontSize: '11px', color: strength.isValid ? '#166534' : '#991b1b', lineHeight: 1.4 }}>
          {strength.suggestions.map((sug, idx) => (
            <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '4px', marginTop: '2px' }}>
              {strength.isValid ? (
                <ShieldCheck size={12} style={{ flexShrink: 0, marginTop: '2px', color: '#16a34a' }} />
              ) : (
                <AlertCircle size={12} style={{ flexShrink: 0, marginTop: '2px', color: '#dc2626' }} />
              )}
              <span>{sug}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
