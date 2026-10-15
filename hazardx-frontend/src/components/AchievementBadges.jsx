import React from 'react';
import { 
  Award, 
  CheckCircle2, 
  ShieldCheck, 
  Flame, 
  Sparkles, 
  Compass, 
  Camera, 
  Lock 
} from 'lucide-react';

/**
 * Contributor Achievement Badges (Checklist Item 11)
 * Derived strictly from real persisted statistics in PostgreSQL.
 */
export function calculateAchievements(stats = {}, isVerified = false) {
  const uploads = stats.total_uploads || 0;
  const hazards = stats.total_hazards_detected || 0;
  const reliability = stats.reliability_score || 0;

  return [
    {
      id: 'first_survey',
      title: 'First Survey Scout',
      description: 'Submitted first roadway survey telemetry record.',
      icon: Camera,
      color: '#0284c7',
      unlocked: uploads >= 1,
      progress: Math.min(uploads, 1) / 1,
      progressText: `${Math.min(uploads, 1)} / 1 upload`
    },
    {
      id: 'corridor_vanguard',
      title: 'Corridor Vanguard',
      description: 'Identified 10+ distinct surface distress anomalies.',
      icon: Flame,
      color: '#ea580c',
      unlocked: hazards >= 10,
      progress: Math.min(hazards, 10) / 10,
      progressText: `${Math.min(hazards, 10)} / 10 defects`
    },
    {
      id: 'precision_optics',
      title: 'Precision Inspector',
      description: 'Achieved a reliability rating of 60% or higher.',
      icon: Compass,
      color: '#16a34a',
      unlocked: reliability >= 60,
      progress: Math.min(reliability, 60) / 60,
      progressText: `${reliability}% / 60% reliability`
    },
    {
      id: 'veteran_surveyor',
      title: 'Veteran Surveyor',
      description: 'Recorded 5 or more road inspection runs.',
      icon: Award,
      color: '#b45309',
      unlocked: uploads >= 5,
      progress: Math.min(uploads, 5) / 5,
      progressText: `${Math.min(uploads, 5)} / 5 passes`
    },
    {
      id: 'master_road_scout',
      title: 'Master Road Scout',
      description: 'Cataloged over 50 roadway defect records.',
      icon: Sparkles,
      color: '#8b5cf6',
      unlocked: hazards >= 50,
      progress: Math.min(hazards, 50) / 50,
      progressText: `${Math.min(hazards, 50)} / 50 defects`
    },
    {
      id: 'verified_agent',
      title: 'Verified Civic Agent',
      description: 'Completed cryptographic email account verification.',
      icon: ShieldCheck,
      color: '#10b981',
      unlocked: Boolean(isVerified),
      progress: isVerified ? 1 : 0,
      progressText: isVerified ? 'Verified' : 'Pending'
    }
  ];
}

export default function AchievementBadges({ stats = {}, isVerified = false }) {
  const badges = calculateAchievements(stats, isVerified);
  const unlockedCount = badges.filter(b => b.unlocked).length;

  return (
    <div className="gov-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h3 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
            Civic Contributor Milestone Badges ({unlockedCount} / {badges.length} Unlocked)
          </h3>
          <p style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
            Milestones unlocked dynamically based on genuine verified PostgreSQL survey contributions
          </p>
        </div>
        <span className="status-pill status-healthy" style={{ fontSize: '10.5px' }}>
          {unlockedCount >= 4 ? 'Distinguished Scout' : 'Active Contributor'}
        </span>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: '10px'
      }}>
        {badges.map((badge) => {
          const Icon = badge.icon;
          return (
            <div
              key={badge.id}
              style={{
                display: 'flex',
                gap: '10px',
                padding: '12px',
                borderRadius: 'var(--radius-md, 6px)',
                background: badge.unlocked ? '#ffffff' : 'var(--bg-subtle, #f8fafc)',
                border: `1px solid ${badge.unlocked ? 'var(--border-medium, #cbd5e1)' : 'var(--border-subtle, #e2e8f0)'}`,
                boxShadow: badge.unlocked ? 'var(--shadow-xs)' : 'none',
                opacity: badge.unlocked ? 1 : 0.75,
                transition: 'all 0.15s ease'
              }}
            >
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  background: badge.unlocked ? `${badge.color}15` : '#e2e8f0',
                  color: badge.unlocked ? badge.color : '#94a3b8',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                {badge.unlocked ? <Icon size={18} /> : <Lock size={15} />}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {badge.title}
                  </span>
                  <span style={{
                    fontSize: '9.5px',
                    fontWeight: 700,
                    color: badge.unlocked ? '#16a34a' : '#64748b',
                    textTransform: 'uppercase'
                  }}>
                    {badge.unlocked ? 'Unlocked' : 'In Progress'}
                  </span>
                </div>

                <p style={{ fontSize: '11px', color: 'var(--text-secondary)', margin: '2px 0 6px 0', lineHeight: 1.3 }}>
                  {badge.description}
                </p>

                {/* Progress bar */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <div style={{ flex: 1, height: '4px', background: '#e2e8f0', borderRadius: '2px', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${badge.progress * 100}%`,
                        height: '100%',
                        background: badge.unlocked ? badge.color : '#94a3b8',
                        transition: 'width 0.4s ease'
                      }}
                    />
                  </div>
                  <span style={{ fontSize: '9.5px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                    {badge.progressText}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
