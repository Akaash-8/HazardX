import { useState } from 'react';
import { 
  Map, 
  Cpu, 
  Compass, 
  FileText, 
  BarChart2, 
  Settings, 
  ShieldAlert, 
  Layers,
  Users,
  Award,
  User,
  LogOut,
  Keyboard,
  Sun,
  Moon,
  X
} from 'lucide-react';
import { useTheme } from './context/ThemeContext';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: Map, category: 'OPERATIONS' },
  { id: 'detection', label: 'Detection Lab', icon: Cpu, category: 'OPERATIONS' },
  { id: 'road_network', label: 'Road Network', icon: Compass, category: 'OPERATIONS' },
  { id: 'reports', label: 'Reports & Registry', icon: FileText, category: 'DATA' },
  { id: 'analytics', label: 'Analytics', icon: BarChart2, category: 'DATA' },
  { id: 'contributors', label: 'Contributors', icon: Users, category: 'DATA' },
  { id: 'profile', label: 'My Contributions', icon: Award, category: 'ACCOUNT' },
  { id: 'settings', label: 'System Settings', icon: Settings, category: 'CONFIG' },
];

function Sidebar({ 
  activeView, 
  onSelectView, 
  isBackendOnline, 
  hazardsCount = 130,
  currentUser = null,
  onOpenAuth,
  onLogout,
  onTriggerSecretRoadX,
  onOpenShortcuts,
  isMobileOpen = false,
  onCloseMobile
}) {
  const { isDark, toggleTheme } = useTheme();
  const [logoClicks, setLogoClicks] = useState(0);

  const handleLogoClick = () => {
    const next = logoClicks + 1;
    if (next >= 5) {
      setLogoClicks(0);
      if (onTriggerSecretRoadX) onTriggerSecretRoadX();
    } else {
      setLogoClicks(next);
      setTimeout(() => setLogoClicks(0), 3000);
    }
  };

  const handleItemClick = (id) => {
    onSelectView(id);
    if (onCloseMobile) onCloseMobile();
  };

  const categories = currentUser 
    ? ['OPERATIONS', 'DATA', 'ACCOUNT', 'CONFIG'] 
    : ['OPERATIONS', 'DATA', 'CONFIG'];

  return (
    <>
      {/* Mobile Drawer Overlay Backdrop */}
      {isMobileOpen && (
        <div 
          className="mobile-sidebar-backdrop active" 
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside className={`app-sidebar ${isMobileOpen ? 'mobile-open' : ''}`}>
        {/* Brand Header — 5 clicks reveals secret Road X */}
        <div className="sidebar-brand-box">
          <div 
            onClick={handleLogoClick}
            style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, cursor: 'pointer', userSelect: 'none' }}
            title="HazardX AI Road Intelligence (Tip: tap logo 5 times)"
          >
            <div className="brand-insignia" style={{ transition: 'transform 0.15s ease', transform: logoClicks > 0 ? `scale(${1 + logoClicks * 0.05}) rotate(${logoClicks * 6}deg)` : 'none' }}>
              <ShieldAlert size={20} />
            </div>
            <div className="brand-text-block">
              <span className="brand-system-name">HAZARDX</span>
              <span className="brand-system-subtitle">AI ROAD HAZARD INTELLIGENCE</span>
            </div>
          </div>

          {/* Close button for mobile drawer */}
          <button 
            type="button" 
            className="mobile-sidebar-close-btn" 
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Region / GIS Identification */}
        <div className="sidebar-agency-badge">
          <Layers size={13} color="#94a3b8" />
          <span style={{ fontSize: '11px', lineHeight: '1.3' }}>
            Bengaluru Road Network
          </span>
        </div>

        {/* Navigation List */}
        <nav className="sidebar-nav">
          {categories.map(cat => {
            const items = NAV_ITEMS.filter(item => item.category === cat);
            if (items.length === 0) return null;
            return (
              <div key={cat} style={{ marginBottom: '8px' }}>
                <div className="nav-category-header">{cat}</div>
                {items.map(item => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      className={`sidebar-nav-item ${isActive ? 'active' : ''}`}
                      onClick={() => handleItemClick(item.id)}
                    >
                      <Icon size={16} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* User Session Bar */}
        <div style={{ padding: '10px 14px', borderTop: '1px solid var(--border-subtle)', background: 'var(--bg-subtle)' }}>
          {currentUser ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <div 
                style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', overflow: 'hidden' }}
                onClick={() => handleItemClick('profile')}
                title="Open Contributor Profile"
              >
                <div style={{
                  width: '26px',
                  height: '26px',
                  borderRadius: '50%',
                  background: '#1e293b',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '11px',
                  flexShrink: 0
                }}>
                  {(currentUser.display_name || 'U').charAt(0).toUpperCase()}
                </div>
                <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-primary)', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                    {currentUser.display_name}
                  </div>
                  <div style={{ fontSize: '10px', color: currentUser.stats?.total_uploads > 0 ? '#16a34a' : 'var(--text-muted)', fontWeight: 600 }}>
                    {currentUser.stats?.total_uploads > 0 
                      ? `${currentUser.stats.reliability_score}% Reliability` 
                      : 'No reliability score yet'}
                  </div>
                </div>
              </div>
              <button 
                className="btn btn-ghost"
                style={{ padding: '4px', color: 'var(--text-muted)' }}
                onClick={() => {
                  onLogout();
                  if (onCloseMobile) onCloseMobile();
                }}
                title="Sign Out"
              >
                <LogOut size={13} />
              </button>
            </div>
          ) : (
            <button
              className="btn btn-secondary"
              style={{ width: '100%', fontSize: '11.5px', padding: '6px', justifyContent: 'center' }}
              onClick={() => {
                onOpenAuth();
                if (onCloseMobile) onCloseMobile();
              }}
            >
              <User size={13} />
              <span>Sign In / Register</span>
            </button>
          )}
        </div>

        {/* Sidebar Footer */}
        <div className="sidebar-footer">
          <div className="sidebar-status-indicator">
            <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: isBackendOnline ? '#10b981' : '#f59e0b' }}></span>
            <span>{isBackendOnline ? 'YOLOv8 Engine Online' : 'Local Telemetry Active'}</span>
          </div>
          <div>Indexed Defects: <strong style={{ color: '#cbd5e1', fontFamily: 'var(--font-mono)' }}>{hazardsCount}</strong></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
            <button
              onClick={toggleTheme}
              style={{ 
                background: 'none', 
                border: 'none', 
                color: '#94a3b8', 
                fontSize: '10.5px', 
                display: 'flex', 
                alignItems: 'center', 
                gap: '5px', 
                cursor: 'pointer', 
                padding: '2px 0' 
              }}
              title={`Toggle Theme Mode (Press T) — Currently ${isDark ? 'Dark' : 'Light'}`}
            >
              {isDark ? <Sun size={12} color="#f59e0b" /> : <Moon size={12} color="#38bdf8" />}
              <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
            </button>

            <button
              onClick={() => {
                onOpenShortcuts();
                if (onCloseMobile) onCloseMobile();
              }}
              style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '10.5px', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', padding: '2px 0' }}
              title="Keyboard Shortcuts Guide (?)"
            >
              <Keyboard size={12} color="#f59e0b" />
              <span>Shortcuts (?)</span>
            </button>
          </div>
          <div style={{ fontSize: '9.5px', color: '#475569', marginTop: '2px' }}>HazardX Core v2.4.0</div>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
