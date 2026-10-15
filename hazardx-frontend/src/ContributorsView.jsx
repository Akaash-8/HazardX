import { useState, useEffect } from 'react';
import { Users, Award, ShieldCheck, Trophy, Sparkles, RefreshCw, Info } from 'lucide-react';
import { fetchContributorsLeaderboard } from './api';

function ContributorsView({ onOpenAuth }) {
  const [contributors, setContributors] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadLeaderboard = async () => {
    setLoading(true);
    try {
      const data = await fetchContributorsLeaderboard();
      setContributors(data);
    } catch (err) {
      console.error('Failed to load contributors leaderboard:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeaderboard();
  }, []);

  return (
    <div className="page-container">
      {/* Header */}
      <div className="section-header">
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Road Intelligence Contributor Network</h2>
          <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
            Real-time contributor reliability ratings, submission volume, and ground-truth verification scores.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            className="btn btn-secondary"
            style={{ fontSize: '12px' }}
            onClick={loadLeaderboard}
            disabled={loading}
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Sync Network</span>
          </button>
          {onOpenAuth && (
            <button
              className="btn btn-primary"
              style={{ fontSize: '12px' }}
              onClick={onOpenAuth}
            >
              <Award size={13} />
              <span>Join as Contributor</span>
            </button>
          )}
        </div>
      </div>

      {/* Reliability Formula Explainer Banner */}
      <div style={{
        padding: '12px 16px',
        background: 'var(--bg-subtle)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-sm)',
        display: 'flex',
        alignItems: 'flex-start',
        gap: '12px',
        fontSize: '12px',
        color: 'var(--text-secondary)',
        lineHeight: '1.4'
      }}>
        <Info size={16} color="var(--accent-primary)" style={{ flexShrink: 0, marginTop: '2px' }} />
        <div>
          <strong style={{ color: 'var(--text-primary)' }}>Empirical Reliability Calculation: </strong>
          Scores are derived strictly by the backend using actual stored contributions: 
          <code style={{ background: 'var(--bg-subtle)', padding: '2px 6px', borderRadius: '4px', margin: '0 4px', fontFamily: 'var(--font-mono)' }}>
            [45% Valid Submissions + 30% Verified Defects + 25% Mean Confidence] × Volume Factor
          </code>
          Higher ground-truth verification and clean bounding boxes increase your trust score.
        </div>
      </div>

      {/* Leaderboard Table Card */}
      <div className="gov-table-container">
        <div className="gov-table-scroll-wrapper">
          <table className="gov-data-table">
          <thead>
            <tr>
              <th style={{ width: '60px' }}>Rank</th>
              <th>Contributor</th>
              <th style={{ width: '150px' }}>Tier Badge</th>
              <th style={{ width: '110px' }}>Submissions</th>
              <th style={{ width: '110px' }}>Defects Found</th>
              <th style={{ width: '110px' }}>Verified</th>
              <th style={{ width: '130px' }}>Reliability</th>
              <th style={{ width: '110px', textAlign: 'right' }}>Score Points</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} style={{ padding: '36px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  Loading contributor leaderboard from PostgreSQL database...
                </td>
              </tr>
            ) : contributors.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ padding: '36px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  No active contributors found. Be the first to register and contribute!
                </td>
              </tr>
            ) : (
              contributors.map((c, idx) => {
                const stats = c.stats || {};
                const rank = idx + 1;
                const isTop = rank === 1;

                return (
                  <tr key={c.id}>
                    <td>
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: '24px',
                        height: '24px',
                        borderRadius: '50%',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        fontFamily: 'var(--font-mono)',
                        background: isTop ? '#fef3c7' : 'var(--bg-subtle)',
                        color: isTop ? '#b45309' : 'var(--text-secondary)',
                        border: isTop ? '1px solid #fde68a' : '1px solid var(--border-subtle)'
                      }}>
                        {rank}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '13px' }}>
                        {c.display_name}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        {c.bio ? (c.bio.length > 50 ? `${c.bio.slice(0, 50)}...` : c.bio) : 'Active Field Contributor'}
                      </div>
                    </td>
                    <td>
                      <span className="status-pill status-healthy" style={{ fontSize: '10.5px' }}>
                        {stats.tier || 'Scout'}
                      </span>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                      {stats.total_uploads || 0}
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: '#ea580c' }}>
                      {stats.total_hazards_detected || 0}
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: '#16a34a' }}>
                      {stats.verified_hazards || 0}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '12px', minWidth: '40px' }}>
                          {stats.reliability_score || 0}%
                        </span>
                        <div style={{ flex: 1, height: '6px', background: '#e2e8f0', borderRadius: '3px', overflow: 'hidden' }}>
                          <div style={{
                            height: '100%',
                            width: `${stats.reliability_score || 0}%`,
                            background: (stats.reliability_score || 0) >= 70 ? '#16a34a' : ((stats.reliability_score || 0) >= 40 ? '#d97706' : '#ea580c'),
                            borderRadius: '3px'
                          }}></div>
                        </div>
                      </div>
                    </td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--accent-primary)', fontSize: '13px' }}>
                      {stats.contribution_score || 0}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
}

export default ContributorsView;
