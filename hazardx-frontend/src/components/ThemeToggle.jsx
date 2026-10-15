import { Sun, Moon, Monitor } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export function ThemeToggle({ variant = 'button', className = '', showShortcut = true }) {
  const { theme, themeMode, setThemeMode, toggleTheme, isDark } = useTheme();

  if (variant === 'segmented') {
    return (
      <div 
        className={`theme-segmented-control ${className}`}
        style={{
          display: 'inline-flex',
          background: 'var(--bg-subtle)',
          padding: '3px',
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--border-medium)',
          gap: '2px'
        }}
      >
        <button
          type="button"
          onClick={() => setThemeMode('light')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 12px',
            fontSize: '12px',
            fontWeight: themeMode === 'light' ? 600 : 500,
            color: themeMode === 'light' ? 'var(--text-primary)' : 'var(--text-muted)',
            background: themeMode === 'light' ? 'var(--bg-surface)' : 'transparent',
            border: themeMode === 'light' ? '1px solid var(--border-subtle)' : '1px solid transparent',
            borderRadius: 'var(--radius-sm)',
            cursor: 'pointer',
            boxShadow: themeMode === 'light' ? 'var(--shadow-xs)' : 'none',
            transition: 'all var(--transition-fast)'
          }}
          title="Force High-Contrast Light Mode"
        >
          <Sun size={14} color={themeMode === 'light' ? '#f59e0b' : 'currentColor'} />
          <span>Light</span>
        </button>

        <button
          type="button"
          onClick={() => setThemeMode('dark')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 12px',
            fontSize: '12px',
            fontWeight: themeMode === 'dark' ? 600 : 500,
            color: themeMode === 'dark' ? 'var(--text-primary)' : 'var(--text-muted)',
            background: themeMode === 'dark' ? 'var(--bg-surface)' : 'transparent',
            border: themeMode === 'dark' ? '1px solid var(--border-subtle)' : '1px solid transparent',
            borderRadius: 'var(--radius-sm)',
            cursor: 'pointer',
            boxShadow: themeMode === 'dark' ? 'var(--shadow-xs)' : 'none',
            transition: 'all var(--transition-fast)'
          }}
          title="Command Center Night Operations"
        >
          <Moon size={14} color={themeMode === 'dark' ? '#38bdf8' : 'currentColor'} />
          <span>Dark</span>
        </button>

        <button
          type="button"
          onClick={() => setThemeMode('system')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 12px',
            fontSize: '12px',
            fontWeight: themeMode === 'system' ? 600 : 500,
            color: themeMode === 'system' ? 'var(--text-primary)' : 'var(--text-muted)',
            background: themeMode === 'system' ? 'var(--bg-surface)' : 'transparent',
            border: themeMode === 'system' ? '1px solid var(--border-subtle)' : '1px solid transparent',
            borderRadius: 'var(--radius-sm)',
            cursor: 'pointer',
            boxShadow: themeMode === 'system' ? 'var(--shadow-xs)' : 'none',
            transition: 'all var(--transition-fast)'
          }}
          title="Sync with OS System Preference"
        >
          <Monitor size={14} color={themeMode === 'system' ? 'var(--accent-primary)' : 'currentColor'} />
          <span>System</span>
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      className={`btn btn-secondary theme-toggle-btn ${className}`}
      onClick={toggleTheme}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '5px 10px',
        fontSize: '12px',
        position: 'relative',
        transition: 'all var(--transition-normal)'
      }}
      title={`Switch to ${isDark ? 'Light' : 'Dark'} Mode (Press T)`}
      aria-label={`Switch to ${isDark ? 'Light' : 'Dark'} Mode`}
    >
      <div 
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)'
        }}
      >
        {isDark ? (
          <Sun size={14} color="#f59e0b" style={{ transform: 'rotate(0deg)' }} />
        ) : (
          <Moon size={14} color="#0284c7" style={{ transform: 'rotate(0deg)' }} />
        )}
      </div>
      <span>{isDark ? 'Light' : 'Dark'}</span>
      {showShortcut && (
        <span 
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: '10px',
            padding: '1px 4px',
            borderRadius: '3px',
            background: 'var(--bg-subtle)',
            color: 'var(--text-muted)',
            border: '1px solid var(--border-subtle)',
            marginLeft: '2px'
          }}
        >
          T
        </span>
      )}
    </button>
  );
}

export default ThemeToggle;
