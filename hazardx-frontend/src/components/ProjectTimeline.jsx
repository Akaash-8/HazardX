import React from 'react';
import { CheckCircle2, Cpu, ShieldCheck, Activity, Layers } from 'lucide-react';

const TIMELINE_PHASES = [
  {
    phase: 'Phase 1',
    title: 'Civic Architecture & PostgreSQL GIS',
    date: 'Q1 2026',
    status: 'COMPLETE',
    icon: Layers,
    color: '#0284c7',
    points: [
      'Engineered normalized PostgreSQL relational models with spatial coordinate indices.',
      'Constructed GIS tile pipeline mapping OpenStreetMap, Esri Satellite, and Topo layers.',
      'Developed 100% genuine data persistence with zero mock coordinate fabrication.'
    ]
  },
  {
    phase: 'Phase 2',
    title: 'Convolutional Computer Vision Core',
    date: 'Q2 2026',
    status: 'COMPLETE',
    icon: Cpu,
    color: '#b45309',
    points: [
      'Trained custom YOLOv8.3 convolutional neural network on roadway distress imagery.',
      'Calibrated bounding box coordinate regression and confidence score filtering.',
      'Integrated real-time camera capture, geolocation tagging, and defect severity scoring.'
    ]
  },
  {
    phase: 'Phase 3',
    title: 'Enterprise Account Security & Verification',
    date: 'Q3 2026',
    status: 'COMPLETE',
    icon: ShieldCheck,
    color: '#16a34a',
    points: [
      'Migrated password storage to Argon2id (OWASP 64MiB) with auto-rehash for legacy bcrypt.',
      'Implemented Resend email verification links with SHA-256 token hashing and 30-min expiry.',
      'Activated 5-attempt brute-force rate limiting and NIST SP 800-63B passphrase policy.'
    ]
  },
  {
    phase: 'Phase 4',
    title: 'Civic Operations (C-RAMS) & Polish',
    date: 'Q4 2026',
    status: 'ACTIVE',
    icon: Activity,
    color: '#8b5cf6',
    points: [
      'Rolled out surveyor reliability tiers, leaderboard rankings, and contributor XP.',
      'Implemented accessible micro-interactions, scanning laser HUD, and dashed road animations.',
      'Added power-user keyboard accessibility and reduced-motion profiles.'
    ]
  }
];

/**
 * About-Page Project Development Timeline (Checklist Item 18)
 * Visual roadmap of project milestones, architectural layers, and security audits.
 */
export default function ProjectTimeline() {
  return (
    <div className="gov-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h3 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
            HazardX Engineering & Development Timeline
          </h3>
          <p style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
            Evolution of the Civic Road Asset Management System (C-RAMS)
          </p>
        </div>
        <span className="status-pill status-healthy" style={{ fontSize: '10px' }}>
          v2.4.0 Production Release
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', position: 'relative' }}>
        {/* Vertical timeline connecting line */}
        <div style={{
          position: 'absolute',
          left: '19px',
          top: '20px',
          bottom: '20px',
          width: '2px',
          background: 'var(--border-subtle, #e2e8f0)',
          zIndex: 0
        }} />

        {TIMELINE_PHASES.map((item, index) => {
          const Icon = item.icon;
          return (
            <div key={index} style={{ display: 'flex', gap: '14px', zIndex: 1, position: 'relative' }}>
              <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                background: '#ffffff',
                border: `2px solid ${item.color}`,
                color: item.color,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: 'var(--shadow-xs)',
                flexShrink: 0
              }}>
                <Icon size={18} />
              </div>

              <div style={{
                flex: 1,
                padding: '12px 14px',
                background: 'var(--bg-subtle, #f8fafc)',
                border: '1px solid var(--border-subtle, #e2e8f0)',
                borderRadius: 'var(--radius-md, 6px)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '10.5px', fontWeight: 700, color: item.color, textTransform: 'uppercase' }}>
                      {item.phase}
                    </span>
                    <strong style={{ fontSize: '13px', color: 'var(--text-primary)' }}>
                      {item.title}
                    </strong>
                  </div>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                    {item.date}
                  </span>
                </div>

                <ul style={{ margin: '6px 0 0 16px', padding: 0, fontSize: '11.5px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {item.points.map((pt, pIdx) => (
                    <li key={pIdx} style={{ marginBottom: '2px' }}>{pt}</li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
