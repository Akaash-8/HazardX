import { useState, useEffect } from 'react';
import { 
  User, 
  Award, 
  ShieldCheck, 
  Activity, 
  Upload, 
  CheckCircle2, 
  Clock, 
  Edit3, 
  Save, 
  MapPin, 
  ExternalLink,
  Layers,
  Sparkles
} from 'lucide-react';
import { fetchMyContributions, updateUserProfile } from './api';
import AchievementBadges from './components/AchievementBadges';
import EmptyStateRoad from './components/EmptyStateRoad';
import { HazardImageThumbnail, ImageLightboxModal } from './utils/imageUtils';

function ProfileView({ currentUser, onUpdateUser, onSelectPothole, onNavigateToMap }) {
  const [contributionsData, setContributionsData] = useState({ hazards: [], submissions: [], stats: null });
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState(currentUser?.display_name || '');
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [enlargedImage, setEnlargedImage] = useState(null);
  const [enlargedMeta, setEnlargedMeta] = useState({});

  const loadContributions = async () => {
    setLoading(true);
    try {
      const data = await fetchMyContributions();
      setContributionsData(data);
    } catch (err) {
      console.error('Failed to load contributions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadContributions();
  }, [currentUser?.id]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      const updated = await updateUserProfile(displayName, bio);
      if (onUpdateUser) {
        onUpdateUser(updated);
      }
      setEditing(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      alert('Failed to update profile: ' + err.message);
    }
  };

  const stats = contributionsData.stats || currentUser?.stats || {
    total_uploads: 0,
    total_hazards_detected: 0,
    reliability_score: 0.0,
    contribution_score: 0,
    verified_hazards: 0,
    resolved_hazards: 0,
    tier: 'Contributor'
  };

  return (
    <div className="page-container" style={{ maxWidth: '1100px' }}>
      {/* Contributor Profile Dossier Header */}
      <div className="gov-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              background: '#1e293b',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '22px',
              fontWeight: 700,
              fontFamily: 'var(--font-mono)',
              border: '2px solid var(--border-medium)'
            }}>
              {(currentUser?.display_name || 'U').charAt(0).toUpperCase()}
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {currentUser?.display_name || 'Contributor'}
                </h2>
                <span className="status-pill status-healthy" style={{ fontSize: '10.5px' }}>
                  {stats.tier || 'Active Contributor'}
                </span>
                {currentUser?.is_verified ? (
                  <span className="status-pill status-healthy" style={{ fontSize: '10.5px', background: '#ecfdf5', color: '#16a34a', borderColor: '#bbf7d0' }}>
                    Email Verified
                  </span>
                ) : (
                  <span className="status-pill status-warning" style={{ fontSize: '10.5px', background: '#fffbeb', color: '#b45309', borderColor: '#fde68a' }}>
                    Email Unverified
                  </span>
                )}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                {currentUser?.email} • Member since {currentUser?.created_at ? new Date(currentUser.created_at).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : '2026'}
              </div>
            </div>
          </div>

          <button
            className="btn btn-secondary"
            style={{ fontSize: '12px', padding: '6px 12px' }}
            onClick={() => setEditing(!editing)}
          >
            <Edit3 size={13} />
            <span>{editing ? 'Cancel Editing' : 'Edit Profile Dossier'}</span>
          </button>
        </div>

        {/* Bio / Edit Section */}
        {editing ? (
          <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '12px', borderTop: '1px solid var(--border-subtle)', paddingTop: '16px' }}>
            <div>
              <label style={{ fontSize: '11.5px', fontWeight: 500, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
                Display Name:
              </label>
              <input
                type="text"
                className="gov-input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
            </div>
            <div>
              <label style={{ fontSize: '11.5px', fontWeight: 500, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
                Surveyor Bio & Scope:
              </label>
              <textarea
                className="gov-input"
                rows="3"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share your focus area, survey equipment, or road corridors..."
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="submit" className="btn btn-primary" style={{ fontSize: '12.5px' }}>
                <Save size={13} />
                <span>Save Profile Changes</span>
              </button>
            </div>
          </form>
        ) : (
          <div>
            <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: '1.5', margin: 0 }}>
              {currentUser?.bio || 'Active field contributor recording road surface distress anomalies to improve street safety.'}
            </p>
            {saveSuccess && (
              <span style={{ fontSize: '11.5px', color: '#16a34a', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '6px' }}>
                <CheckCircle2 size={13} /> Changes saved to PostgreSQL database!
              </span>
            )}
          </div>
        )}

        {/* Live Contributor Statistics Strip */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '12px',
          borderTop: '1px solid var(--border-subtle)',
          paddingTop: '16px'
        }}>
          {/* Stat 1: Total Uploads */}
          <div style={{ padding: '12px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Total Submissions</div>
            <div style={{ fontSize: '22px', fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--text-primary)', marginTop: '4px' }}>
              {stats.total_uploads}
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
              {stats.valid_submissions} valid detections
            </div>
          </div>

          {/* Stat 2: Total Hazards Detected */}
          <div style={{ padding: '12px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Hazards Identified</div>
            <div style={{ fontSize: '22px', fontWeight: 700, fontFamily: 'var(--font-mono)', color: '#ea580c', marginTop: '4px' }}>
              {stats.total_hazards_detected}
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
              Potholes in database
            </div>
          </div>

          {/* Stat 3: Reliability Score */}
          <div style={{ padding: '12px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Reliability Score</span>
              <ShieldCheck size={14} color={stats.total_uploads > 0 ? '#16a34a' : 'var(--text-muted)'} />
            </div>
            <div style={{ fontSize: stats.total_uploads > 0 ? '22px' : '15px', fontWeight: 700, fontFamily: 'var(--font-mono)', color: stats.total_uploads > 0 ? '#16a34a' : 'var(--text-muted)', marginTop: '4px' }}>
              {stats.total_uploads > 0 ? `${stats.reliability_score}%` : 'No reliability score yet'}
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
              {stats.total_uploads > 0 ? 'Backend confidence formula' : 'Contribute uploads to calculate score'}
            </div>
          </div>

          {/* Stat 4: Contribution Score */}
          <div style={{ padding: '12px', background: 'var(--bg-subtle)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Contribution Points</span>
              <Award size={14} color="#d97706" />
            </div>
            <div style={{ fontSize: '22px', fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--accent-primary)', marginTop: '4px' }}>
              {stats.contribution_score}
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
              {stats.tier}
            </div>
          </div>
        </div>
      </div>

      {/* Contributor Milestone Badges (Checklist Item 11) */}
      <AchievementBadges stats={stats} isVerified={currentUser?.is_verified} />

      {/* Contribution Submissions History */}
      <div className="gov-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
              My Registered Defect Contributions ({contributionsData.hazards?.length || 0})
            </h3>
            <p style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
              Defect records attributed to your user ID in the PostgreSQL database
            </p>
          </div>
          <button
            className="btn btn-secondary"
            style={{ fontSize: '11.5px', padding: '4px 8px' }}
            onClick={loadContributions}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Sync History'}
          </button>
        </div>

        {/* Hazards List */}
        {contributionsData.hazards?.length === 0 ? (
          <EmptyStateRoad
            title="No Road Defect Records Yet"
            description="You haven't uploaded any defect records yet. Go to the Detection Lab to analyze and submit your first forward survey road imagery."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {contributionsData.hazards.slice(0, 15).map((h) => {
              const isResolved = h.status === 'resolved';
              const sev = h.severity || 'MODERATE';

              return (
                <div
                  key={h.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-surface)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <HazardImageThumbnail
                      imagePath={h.image_path}
                      alt={`Defect PTH-${String(h.id).padStart(4, '0')}`}
                      width="38px"
                      height="38px"
                      showZoomIcon={Boolean(h.image_path)}
                      onEnlarge={(url) => {
                        setEnlargedImage(url);
                        setEnlargedMeta(h);
                      }}
                    />
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, fontSize: '12px' }}>
                          PTH-{String(h.id).padStart(4, '0')}
                        </span>
                        <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text-primary)' }}>
                          {h.road_name || 'Road Corridor'}
                        </span>
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                        GPS: {Number(h.latitude).toFixed(4)}, {Number(h.longitude).toFixed(4)} • {h.reported_at ? new Date(h.reported_at).toLocaleDateString('en-GB') : 'Recent'}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span className={`status-pill ${
                      isResolved ? 'status-healthy' :
                      (sev === 'CRITICAL' ? 'status-critical' : (sev === 'HIGH' ? 'status-warning' : 'status-caution'))
                    }`}>
                      {isResolved ? 'RESOLVED' : sev}
                    </span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      {(h.confidence * 100).toFixed(1)}%
                    </span>
                    {onSelectPothole && (
                      <button
                        className="btn btn-secondary"
                        style={{ padding: '3px 8px', fontSize: '11px' }}
                        onClick={() => {
                          onSelectPothole(h);
                          if (onNavigateToMap) onNavigateToMap('dashboard');
                        }}
                      >
                        Inspect
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Full-Size Image Inspection Lightbox */}
      <ImageLightboxModal
        isOpen={Boolean(enlargedImage)}
        imageUrl={enlargedImage}
        metadata={enlargedMeta}
        onClose={() => setEnlargedImage(null)}
      />
    </div>
  );
}

export default ProfileView;
