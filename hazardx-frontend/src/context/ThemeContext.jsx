import { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext();

const THEME_STORAGE_KEY = 'hazardx_theme';

export function ThemeProvider({ children }) {
  // Mode can be 'light', 'dark', or 'system'
  const [themeMode, setThemeMode] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light' || saved === 'system') {
        return saved;
      }
    } catch {
      // Ignore localStorage access issues
    }
    return 'light';
  });

  // Derived effective theme: 'dark' or 'light'
  const [effectiveTheme, setEffectiveTheme] = useState(() => {
    if (themeMode === 'system') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return themeMode;
  });

  // Sync effective theme when mode or OS preference changes
  useEffect(() => {
    const updateEffectiveTheme = () => {
      let resolved = themeMode;
      if (themeMode === 'system') {
        resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      }
      setEffectiveTheme(resolved);

      // Apply data-theme attribute and CSS class to documentElement and body
      const root = document.documentElement;
      root.setAttribute('data-theme', resolved);
      root.style.colorScheme = resolved;

      if (resolved === 'dark') {
        root.classList.add('theme-dark');
        root.classList.remove('theme-light');
      } else {
        root.classList.add('theme-light');
        root.classList.remove('theme-dark');
      }

      try {
        localStorage.setItem(THEME_STORAGE_KEY, themeMode);
      } catch {
        // Ignore localStorage error
      }
    };

    updateEffectiveTheme();

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemChange = () => {
      if (themeMode === 'system') {
        updateEffectiveTheme();
      }
    };

    mediaQuery.addEventListener('change', handleSystemChange);
    return () => mediaQuery.removeEventListener('change', handleSystemChange);
  }, [themeMode]);

  const toggleTheme = () => {
    setThemeMode(prev => {
      // Toggle between light and dark
      const current = prev === 'system' ? effectiveTheme : prev;
      return current === 'dark' ? 'light' : 'dark';
    });
  };

  const isDark = effectiveTheme === 'dark';

  return (
    <ThemeContext.Provider value={{
      theme: effectiveTheme,
      themeMode,
      setThemeMode,
      toggleTheme,
      isDark
    }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
