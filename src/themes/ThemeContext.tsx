import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { ColorMode, DesignStyle } from '../types/models';

const MODE_STORAGE_KEY = 'equisplit_color_mode';

interface ThemeContextValue {
  design: DesignStyle;
  mode: ColorMode;
  setDesign: (design: DesignStyle) => void;
  setMode: (mode: ColorMode) => void;
  toggleMode: () => void;
  hydrateFromProfile: (design?: DesignStyle | null, mode?: ColorMode | null) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function getInitialMode(): ColorMode {
  try {
    const saved = localStorage.getItem(MODE_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // ignore
  }
  return 'light';
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setModeState] = useState<ColorMode>(getInitialMode);

  useEffect(() => {
    const root = document.documentElement;
    root.removeAttribute('data-design');
    root.setAttribute('data-mode', mode);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', mode === 'dark' ? '#181816' : '#ffffff');
    }
    try {
      localStorage.setItem(MODE_STORAGE_KEY, mode);
    } catch {
      // ignore
    }
  }, [mode]);

  const setMode = useCallback((next: ColorMode) => {
    setModeState(next);
  }, []);

  const toggleMode = useCallback(() => {
    setModeState((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const setDesign = useCallback((_design: DesignStyle) => {
    // Legacy no-op kept for profile schema compatibility
  }, []);

  const hydrateFromProfile = useCallback(
    (_profileDesign?: DesignStyle | null, profileMode?: ColorMode | null) => {
      if (profileMode === 'light' || profileMode === 'dark') {
        setModeState(profileMode);
      }
    },
    []
  );

  return (
    <ThemeContext.Provider
      value={{
        design: 'material3',
        mode,
        setDesign,
        setMode,
        toggleMode,
        hydrateFromProfile,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
