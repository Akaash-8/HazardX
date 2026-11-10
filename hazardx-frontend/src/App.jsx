import { useState, useEffect, lazy, Suspense } from 'react';
import './App.css';
import Sidebar from './Sidebar';
import Dashboard from './Dashboard';
import { enrichHazardData } from './data/infrastructureData';
import { fetchCurrentUser, clearAuthToken, verifyEmailToken, resendVerificationEmail, API_BASE } from './api';
import PotholeMascot from './components/PotholeMascot';
import ContributionToast from './components/ContributionToast';
import NotFoundRoadView from './components/NotFoundRoadView';
import ThemeToggle from './components/ThemeToggle';
import AmbientRoadBackground from './components/AmbientRoadBackground';
import RoadLoadingSpinner from './components/RoadLoadingSpinner';
import { useTheme } from './context/ThemeContext';
import { 
  Map, 
  Cpu, 
  FileText, 
  Compass, 
  Plus, 
  RefreshCw,
  Sun,
  ShieldAlert,
  User,
  Users,
  CheckCircle2,
  AlertCircle,
  X,
  Mail,
  Menu
} from 'lucide-react';

// Code-split heavy views & modals for 60fps initialization and tiny initial payload
const DetectionView = lazy(() => import('./DetectionView'));
const ReportsView = lazy(() => import('./ReportsView'));
const RoadNetworkView = lazy(() => import('./RoadNetworkView'));
const AnalyticsView = lazy(() => import('./AnalyticsView'));
const SettingsView = lazy(() => import('./SettingsView'));
const ProfileView = lazy(() => import('./ProfileView'));
const ContributorsView = lazy(() => import('./ContributorsView'));
const AuthModal = lazy(() => import('./AuthModal'));
const SecretRoadXModal = lazy(() => import('./components/SecretRoadXModal'));
const KeyboardShortcutsModal = lazy(() => import('./components/KeyboardShortcutsModal'));

function App() {
  const { toggleTheme } = useTheme();
  const [activeView, setActiveView] = useState('dashboard');
  const [hazards, setHazards] = useState([]);
  const [selectedPothole, setSelectedPothole] = useState(null);
  const [isBackendOnline, setIsBackendOnline] = useState(false);
  const [loading, setLoading] = useState(true);

  // Mobile navigation drawer state
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Authentication & Contributor State
  const [currentUser, setCurrentUser] = useState(null);
  const [isAuthOpen, setIsAuthOpen] = useState(false);

  // Easter Egg & Power-User Modal States
  const [isSecretRoadXOpen, setIsSecretRoadXOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [toastContribution, setToastContribution] = useState(null);

  // Email verification banners & state
  const [verificationBanner, setVerificationBanner] = useState(null);
  const [bannerResendCooldown, setBannerResendCooldown] = useState(0);
  const [bannerResending, setBannerResending] = useState(false);

  // Check persistent session & URL email verification token on initial mount
  useEffect(() => {
    fetchCurrentUser()
      .then(user => {
        if (user) {
          setCurrentUser(user);
        }
      })
      .catch(err => {
        console.debug('No active session found:', err);
      });

    // Detect email verification token from URL link click
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const token = urlParams.get('verify_token') || urlParams.get('token');
      if (token) {
        verifyEmailToken(token)
          .then(res => {
            setVerificationBanner({
              type: 'success',
              message: 'Account Email Verified Successfully!',
              detail: res.message || 'Your email address is verified. You now have full access to roadway contribution telemetry.'
            });
            // Reload user session to reflect verified status
            fetchCurrentUser().then(user => {
              if (user) setCurrentUser(user);
            });
            window.history.replaceState({}, document.title, window.location.pathname);
          })
          .catch(err => {
            setVerificationBanner({
              type: 'error',
              message: 'Email Verification Failed',
              detail: err.message || 'This verification link is invalid, expired (30-min validity), or has already been used.'
            });
            window.history.replaceState({}, document.title, window.location.pathname);
          });
      }
    } catch (e) {
      console.error('Error parsing verification URL:', e);
    }
  }, []);

  // Cooldown timer for resending verification from banner
  useEffect(() => {
    if (bannerResendCooldown <= 0) return;
    const timer = setInterval(() => {
      setBannerResendCooldown(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [bannerResendCooldown]);

  // Fetch hazards from backend and enrich with realistic infrastructure metadata
  const fetchHazards = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/hazards`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const rawData = await response.json();
      const enriched = enrichHazardData(rawData);
      setHazards(enriched);
      setIsBackendOnline(true);
    } catch (err) {
      console.warn('Backend unavailable:', err);
      setIsBackendOnline(false);
      setHazards([]); // Strictly honest empty state — NEVER fabricate baseline detections
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHazards();
  }, []);

  // Update pothole workflow status, severity
  const handleUpdatePothole = (updatedItem) => {
    setHazards(prev => prev.map(item => item.id === updatedItem.id ? updatedItem : item));
    setSelectedPothole(updatedItem);
  };

  // Add newly created detection report
  const handleSaveReport = (newReport) => {
    setHazards(prev => [newReport, ...prev]);
    setSelectedPothole(newReport);
    setToastContribution(newReport); // Trigger celebratory toast
    fetchHazards();
  };

  // Global Keyboard Shortcuts (Checklist Item 19)
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Don't intercept when user is typing into input fields
      const tag = e.target.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) {
        if (e.key === 'Escape') {
          e.target.blur();
        }
        return;
      }

      // Escape closes open overlays
      if (e.key === 'Escape') {
        setIsAuthOpen(false);
        setIsSecretRoadXOpen(false);
        setIsShortcutsOpen(false);
        setIsMobileMenuOpen(false);
        return;
      }

      // ? toggles Keyboard Shortcuts Guide (Item 19)
      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        setIsShortcutsOpen(prev => !prev);
        return;
      }

      // T or t toggles theme mode (Dark / Light)
      if ((e.key === 't' || e.key === 'T') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleTheme();
        return;
      }

      // R or r triggers Telemetry Sync
      if ((e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        fetchHazards();
        return;
      }

      // Number keys 1-6 switch views
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        switch (e.key) {
          case '1':
            setActiveView('dashboard');
            break;
          case '2':
            setActiveView('detection');
            break;
          case '3':
            setActiveView('road_network');
            break;
          case '4':
            setActiveView('reports');
            break;
          case '5':
            setActiveView('analytics');
            break;
          case '6':
            setActiveView('contributors');
            break;
          default:
            break;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Auth logout handler
  const handleLogout = () => {
    clearAuthToken();
    setCurrentUser(null);
    if (activeView === 'profile') {
      setActiveView('dashboard');
    }
  };

  // Auth success handler
  const handleAuthSuccess = (user) => {
    setCurrentUser(user);
    setIsAuthOpen(false);
  };

  // User stats update callback
  const handleUserStatsUpdate = (stats) => {
    if (currentUser && stats) {
      setCurrentUser(prev => ({
        ...prev,
        stats: stats
      }));
    }
  };

  // Resend verification email from top operational banner
  const handleResendBannerVerification = async () => {
    if (!currentUser || bannerResendCooldown > 0 || bannerResending) return;
    setBannerResending(true);
    try {
      const res = await resendVerificationEmail(currentUser.email);
      setBannerResendCooldown(60);
      setVerificationBanner({
        type: 'info',
        message: 'Verification Link Dispatched',
        detail: res.message || `A new verification link has been sent to ${currentUser.email}.`
      });
    } catch (err) {
      setVerificationBanner({
        type: 'error',
        message: 'Resend Failed',
        detail: err.message || 'Could not send verification email. Please try again shortly.'
      });
    } finally {
      setBannerResending(false);
    }
  };

  // View titles
  const viewTitles = {
    dashboard: 'Pothole Detection & Operations Dashboard',
    detection: 'AI Road Surface Defect Detection Lab',
    road_network: 'Road Network & Corridor Registry',
    reports: 'Pothole Detection & Defect Registry',
    analytics: 'Road Defect & Surface Analytics',
    contributors: 'Contributor Network & Reliability Rankings',
    profile: 'My Contributor Dossier & Activity',
    settings: 'GIS Layer & Detection System Configuration',
    '404': '404 - Road Not Found'
  };

  return (
    <div className="app-layout">
      {/* Ambient Animated Road & Topographic Background */}
      <AmbientRoadBackground />

      {/* Persistent Left Navigation Sidebar (Desktop) / Slide Drawer (Mobile) */}
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        isBackendOnline={isBackendOnline}
        hazardsCount={hazards.length}
        currentUser={currentUser}
        onOpenAuth={() => setIsAuthOpen(true)}
        onLogout={handleLogout}
        onTriggerSecretRoadX={() => setIsSecretRoadXOpen(true)}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      {/* Main Operational Container */}
      <div className="app-main">
        {/* Top Operational Bar */}
        <header className="top-operational-bar">
          <div className="top-bar-left">
            {/* Mobile Hamburger Menu Toggle */}
            <button
              type="button"
              className="mobile-hamburger-btn"
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={18} />
            </button>

            <h1 className="top-view-title" title={viewTitles[activeView]}>
              <span>{viewTitles[activeView]}</span>
            </h1>

            <span className="jurisdiction-chip">
              Region: Bengaluru Urban Area
            </span>
          </div>

          <div className="top-bar-right">
            <div className="operational-pill">
              <Cpu size={12} color="#0284c7" />
              <span>YOLOv8 Core</span>
            </div>

            <div className="operational-pill">
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#dc2626' }}></span>
              <span>{hazards.filter(h => h.status !== 'resolved').length} Unresolved</span>
            </div>

            <ThemeToggle />

            <button
              className="btn btn-secondary sync-telemetry-btn"
              style={{ fontSize: '12px', padding: '5px 10px' }}
              onClick={fetchHazards}
              disabled={loading}
              title="Refresh spatial telemetry"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span className="sync-btn-label">Sync</span>
            </button>

            {currentUser ? (
              <button
                className="btn btn-secondary user-profile-btn"
                style={{ fontSize: '12px', padding: '4px 10px', display: 'flex', alignItems: 'center', gap: '6px' }}
                onClick={() => setActiveView('profile')}
                title="View Contributor Profile"
              >
                <span style={{
                  width: '18px',
                  height: '18px',
                  borderRadius: '50%',
                  background: '#0f172a',
                  color: '#fff',
                  fontSize: '10px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700
                }}>
                  {(currentUser.display_name || 'U').charAt(0).toUpperCase()}
                </span>
                <span className="user-name-label" style={{ fontWeight: 600 }}>{currentUser.display_name}</span>
                <span className="user-score-label" style={{ color: currentUser.stats?.total_uploads > 0 ? '#16a34a' : 'var(--text-muted)', fontWeight: 600, fontSize: '11px' }}>
                  ({currentUser.stats?.total_uploads > 0 ? `${currentUser.stats.reliability_score}%` : 'New'})
                </span>
              </button>
            ) : (
              <button
                className="btn btn-secondary user-profile-btn"
                style={{ fontSize: '12px', padding: '5px 10px' }}
                onClick={() => setIsAuthOpen(true)}
              >
                <User size={13} />
                <span>Sign In</span>
              </button>
            )}

            <button
              className="btn btn-accent new-detection-btn"
              style={{ fontSize: '12px', padding: '5px 12px' }}
              onClick={() => setActiveView('detection')}
            >
              <Plus size={13} />
              <span>New Detection</span>
            </button>
          </div>
        </header>

        {/* Email Verification Status & Action Banners */}
        {verificationBanner && (
          <div style={{
            background: verificationBanner.type === 'success' ? '#f0fdf4' : (verificationBanner.type === 'error' ? '#fef2f2' : '#f0f9ff'),
            borderBottom: `1px solid ${verificationBanner.type === 'success' ? '#bbf7d0' : (verificationBanner.type === 'error' ? '#fecaca' : '#bae6fd')}`,
            padding: '10px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '12.5px',
            color: verificationBanner.type === 'success' ? '#166534' : (verificationBanner.type === 'error' ? '#991b1b' : '#0369a1')
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {verificationBanner.type === 'success' && <CheckCircle2 size={16} color="#16a34a" style={{ flexShrink: 0 }} />}
              {verificationBanner.type === 'error' && <AlertCircle size={16} color="#dc2626" style={{ flexShrink: 0 }} />}
              {verificationBanner.type === 'info' && <Mail size={16} color="#0284c7" style={{ flexShrink: 0 }} />}
              <span>
                <strong>{verificationBanner.message}:</strong> {verificationBanner.detail}
              </span>
            </div>
            <button
              className="btn btn-ghost"
              style={{ padding: '2px', color: 'inherit' }}
              onClick={() => setVerificationBanner(null)}
              title="Dismiss banner"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {currentUser && !currentUser.is_verified && (
          <div style={{
            background: '#fffbeb',
            borderBottom: '1px solid #fde68a',
            padding: '10px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
            fontSize: '12.5px',
            color: '#92400e'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldAlert size={16} color="#d97706" style={{ flexShrink: 0 }} />
              <span>
                <strong>Email Verification Required:</strong> Confirm (<strong>{currentUser.email}</strong>) to unlock all telemetry.
              </span>
            </div>
            <button
              className="btn btn-secondary"
              style={{
                fontSize: '11.5px',
                padding: '4px 10px',
                color: '#92400e',
                borderColor: '#fcd34d',
                background: '#fef3c7'
              }}
              disabled={bannerResendCooldown > 0 || bannerResending}
              onClick={handleResendBannerVerification}
            >
              {bannerResendCooldown > 0 
                ? `Resend in ${bannerResendCooldown}s` 
                : (bannerResending ? 'Sending...' : 'Resend Email')}
            </button>
          </div>
        )}

        {/* View Routing with Fast Suspense Fallbacks */}
        <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <Suspense fallback={
            <div style={{ padding: '60px 20px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
              <RoadLoadingSpinner label="Loading telemetry module..." />
            </div>
          }>
            {activeView === 'dashboard' && (
              <Dashboard
                hazards={hazards}
                onNavigate={setActiveView}
                selectedPothole={selectedPothole}
                onSelectPothole={setSelectedPothole}
                onUpdatePothole={handleUpdatePothole}
              />
            )}

            {activeView === 'detection' && (
              <DetectionView
                onSaveReport={handleSaveReport}
                onNavigateToMap={() => setActiveView('dashboard')}
                currentUser={currentUser}
                onUserStatsUpdate={handleUserStatsUpdate}
                onOpenAuth={() => setIsAuthOpen(true)}
              />
            )}

            {activeView === 'road_network' && (
              <RoadNetworkView
                hazards={hazards}
                onNavigateToMap={() => setActiveView('dashboard')}
                onSelectPothole={(item) => {
                  setSelectedPothole(item);
                  setActiveView('dashboard');
                }}
              />
            )}

            {activeView === 'reports' && (
              <ReportsView
                hazards={hazards}
                onSelectPothole={(item) => {
                  setSelectedPothole(item);
                  setActiveView('dashboard');
                }}
                onViewOnMap={(item) => {
                  setSelectedPothole(item);
                  setActiveView('dashboard');
                }}
              />
            )}

            {activeView === 'contributors' && (
              <ContributorsView
                onOpenAuth={() => setIsAuthOpen(true)}
              />
            )}

            {activeView === 'profile' && (
              currentUser ? (
                <ProfileView
                  currentUser={currentUser}
                  onUpdateUser={setCurrentUser}
                  onSelectPothole={(item) => {
                    setSelectedPothole(item);
                    setActiveView('dashboard');
                  }}
                  onNavigateToMap={() => setActiveView('dashboard')}
                />
              ) : (
                <div style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                  <div style={{ maxWidth: '420px', margin: '0 auto', background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '32px' }}>
                    <User size={36} color="var(--text-muted)" style={{ margin: '0 auto 12px' }} />
                    <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '8px' }}>
                      Contributor Authentication Required
                    </h3>
                    <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px', lineHeight: '1.5' }}>
                      Sign in to your HazardX contributor account to view personal upload telemetry, reliability performance, and verified defect records.
                    </p>
                    <button className="btn btn-primary" onClick={() => setIsAuthOpen(true)} style={{ width: '100%', justifyContent: 'center' }}>
                      Sign In / Register
                    </button>
                  </div>
                </div>
              )
            )}

            {activeView === 'analytics' && (
              <AnalyticsView hazards={hazards} />
            )}

            {activeView === 'settings' && (
              <SettingsView />
            )}

            {/* 404 Road Not Found View */}
            {(activeView === '404' || !['dashboard', 'detection', 'road_network', 'reports', 'analytics', 'contributors', 'profile', 'settings'].includes(activeView)) && (
              <NotFoundRoadView onNavigateToDashboard={() => setActiveView('dashboard')} />
            )}
          </Suspense>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (5-item responsive dock) */}
      <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
        <button
          type="button"
          className={`mobile-nav-btn ${activeView === 'dashboard' ? 'active' : ''}`}
          onClick={() => setActiveView('dashboard')}
        >
          <Map size={19} />
          <span>Map</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${activeView === 'detection' ? 'active' : ''}`}
          onClick={() => setActiveView('detection')}
        >
          <Cpu size={19} />
          <span>Detect</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${activeView === 'road_network' ? 'active' : ''}`}
          onClick={() => setActiveView('road_network')}
        >
          <Compass size={19} />
          <span>Corridors</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${activeView === 'reports' ? 'active' : ''}`}
          onClick={() => setActiveView('reports')}
        >
          <FileText size={19} />
          <span>Reports</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${isMobileMenuOpen ? 'active' : ''}`}
          onClick={() => setIsMobileMenuOpen(true)}
          aria-label="Open all modules menu"
        >
          <Menu size={19} />
          <span>Menu</span>
        </button>
      </nav>

      {/* Authentication Modal */}
      <Suspense fallback={null}>
        {isAuthOpen && (
          <AuthModal
            isOpen={isAuthOpen}
            onClose={() => setIsAuthOpen(false)}
            onAuthSuccess={handleAuthSuccess}
          />
        )}
      </Suspense>

      {/* Tiny Pothole Mascot "Patchy" */}
      <PotholeMascot />

      {/* Secret Road X Interaction Modal */}
      <Suspense fallback={null}>
        {isSecretRoadXOpen && (
          <SecretRoadXModal
            isOpen={isSecretRoadXOpen}
            onClose={() => setIsSecretRoadXOpen(false)}
          />
        )}
      </Suspense>

      {/* Keyboard Shortcut Guide Modal */}
      <Suspense fallback={null}>
        {isShortcutsOpen && (
          <KeyboardShortcutsModal
            isOpen={isShortcutsOpen}
            onClose={() => setIsShortcutsOpen(false)}
            onSelectView={setActiveView}
          />
        )}
      </Suspense>

      {/* New-Contribution Celebration Toast */}
      {toastContribution && (
        <ContributionToast
          message={`${toastContribution.idFormatted || `PTH-${toastContribution.id}`} at ${toastContribution.roadName || 'Survey Corridor'}`}
          points={50}
          onClose={() => setToastContribution(null)}
        />
      )}
    </div>
  );
}

export default App;