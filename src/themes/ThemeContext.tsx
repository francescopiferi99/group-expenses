import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type {
  AccentPaletteId,
  ColorMode,
  DesignStyle,
  ThemePreference,
} from '../types/models';

const THEME_PREF_KEY = 'quota_theme_pref_v2';
const ACCENT_PALETTE_KEY = 'quota_accent_palette_v1';

interface PaletteToneTokens {
  primary: string;
  primaryHover: string;
  primaryFg: string;
  rgb: [number, number, number];
}

export interface PaletteMeta {
  id: AccentPaletteId;
  swatch: string;
  light: PaletteToneTokens;
  dark: PaletteToneTokens;
}

export const ACCENT_PALETTES: PaletteMeta[] = [
  {
    id: 'system',
    swatch: 'conic-gradient(from 135deg, #2563eb, #10b981, #f59e0b, #ec4899, #6366f1, #2563eb)',
    light: {
      primary: '#2563eb',
      primaryHover: '#1d4ed8',
      primaryFg: '#ffffff',
      rgb: [37, 99, 235],
    },
    dark: {
      primary: '#3b82f6',
      primaryHover: '#60a5fa',
      primaryFg: '#ffffff',
      rgb: [59, 130, 246],
    },
  },
  {
    id: 'emerald',
    swatch: '#10b981',
    light: {
      primary: '#059669',
      primaryHover: '#047857',
      primaryFg: '#ffffff',
      rgb: [5, 150, 105],
    },
    dark: {
      primary: '#10b981',
      primaryHover: '#34d399',
      primaryFg: '#052e1c',
      rgb: [16, 185, 129],
    },
  },
  {
    id: 'indigo',
    swatch: '#6366f1',
    light: {
      primary: '#4f46e5',
      primaryHover: '#4338ca',
      primaryFg: '#ffffff',
      rgb: [79, 70, 229],
    },
    dark: {
      primary: '#818cf8',
      primaryHover: '#a5b4fc',
      primaryFg: '#0f1029',
      rgb: [129, 140, 248],
    },
  },
  {
    id: 'ocean',
    swatch: '#0ea5e9',
    light: {
      primary: '#0284c7',
      primaryHover: '#0369a1',
      primaryFg: '#ffffff',
      rgb: [2, 132, 199],
    },
    dark: {
      primary: '#38bdf8',
      primaryHover: '#7dd3fc',
      primaryFg: '#082f49',
      rgb: [56, 189, 248],
    },
  },
  {
    id: 'amber',
    swatch: '#f59e0b',
    light: {
      primary: '#d97706',
      primaryHover: '#b45309',
      primaryFg: '#ffffff',
      rgb: [217, 119, 6],
    },
    dark: {
      primary: '#fbbf24',
      primaryHover: '#fcd34d',
      primaryFg: '#271700',
      rgb: [251, 191, 36],
    },
  },
  {
    id: 'coral',
    swatch: '#f43f5e',
    light: {
      primary: '#e11d48',
      primaryHover: '#be123c',
      primaryFg: '#ffffff',
      rgb: [225, 29, 72],
    },
    dark: {
      primary: '#fb7185',
      primaryHover: '#fda4af',
      primaryFg: '#2c0610',
      rgb: [251, 113, 133],
    },
  },
  {
    id: 'graphite',
    swatch: '#27272a',
    light: {
      primary: '#18181b',
      primaryHover: '#27272a',
      primaryFg: '#ffffff',
      rgb: [24, 24, 27],
    },
    dark: {
      primary: '#f4f4f5',
      primaryHover: '#e4e4e7',
      primaryFg: '#09090b',
      rgb: [244, 244, 245],
    },
  },
];

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }
  return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sn = s / 100;
  const ln = l / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = ln - c / 2;
  let rn = 0;
  let gn = 0;
  let bn = 0;

  if (h < 60) [rn, gn, bn] = [c, x, 0];
  else if (h < 120) [rn, gn, bn] = [x, c, 0];
  else if (h < 180) [rn, gn, bn] = [0, c, x];
  else if (h < 240) [rn, gn, bn] = [0, x, c];
  else if (h < 300) [rn, gn, bn] = [x, 0, c];
  else [rn, gn, bn] = [c, 0, x];

  return [
    Math.round((rn + m) * 255),
    Math.round((gn + m) * 255),
    Math.round((bn + m) * 255),
  ];
}

function relativeLuminance(r: number, g: number, b: number): number {
  const toLinear = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/**
 * Probes the browser/OS native `AccentColor` keyword if supported and adapts it
 * for crisp AA contrast in both Light and Dark mode.
 */
function resolveSystemAccentTokens(mode: ColorMode): PaletteToneTokens | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  if (!window.CSS?.supports?.('color', 'AccentColor')) return null;

  try {
    const probe = document.createElement('span');
    probe.style.color = 'AccentColor';
    probe.style.position = 'fixed';
    probe.style.opacity = '0';
    probe.style.pointerEvents = 'none';
    document.body.appendChild(probe);
    const computed = window.getComputedStyle(probe).color;
    document.body.removeChild(probe);

    const match = computed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (!match) return null;

    const rawR = Number(match[1]);
    const rawG = Number(match[2]);
    const rawB = Number(match[3]);

    // Ignore pure black/white unstyled browser defaults
    if (
      (rawR === 0 && rawG === 0 && rawB === 0) ||
      (rawR === 255 && rawG === 255 && rawB === 255)
    ) {
      return null;
    }

    const [h, s, l] = rgbToHsl(rawR, rawG, rawB);
    const targetL = mode === 'light' ? clamp(l, 36, 48) : clamp(l, 58, 70);
    const hoverL = mode === 'light' ? Math.max(28, targetL - 6) : Math.min(78, targetL + 6);
    const adjRgb = hslToRgb(h, s, targetL);
    const hovRgb = hslToRgb(h, s, hoverL);
    const lum = relativeLuminance(adjRgb[0], adjRgb[1], adjRgb[2]);

    return {
      primary: `rgb(${adjRgb[0]}, ${adjRgb[1]}, ${adjRgb[2]})`,
      primaryHover: `rgb(${hovRgb[0]}, ${hovRgb[1]}, ${hovRgb[2]})`,
      primaryFg: lum > 0.42 ? '#0b0d11' : '#ffffff',
      rgb: adjRgb,
    };
  } catch {
    return null;
  }
}

function getSystemColorMode(): ColorMode {
  if (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

function getInitialThemePreference(): ThemePreference {
  try {
    const saved = localStorage.getItem(THEME_PREF_KEY);
    if (saved === 'system' || saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // ignore
  }
  return 'system';
}

function getInitialAccentPalette(): AccentPaletteId {
  try {
    const saved = localStorage.getItem(ACCENT_PALETTE_KEY) as AccentPaletteId | null;
    if (saved && ACCENT_PALETTES.some((p) => p.id === saved)) {
      return saved;
    }
  } catch {
    // ignore
  }
  return 'system';
}

interface ThemeContextValue {
  design: DesignStyle;
  mode: ColorMode;
  themePreference: ThemePreference;
  palette: AccentPaletteId;
  setDesign: (design: DesignStyle) => void;
  setMode: (mode: ColorMode) => void;
  setThemePreference: (pref: ThemePreference) => void;
  setPalette: (palette: AccentPaletteId) => void;
  toggleMode: () => void;
  hydrateFromProfile: (design?: DesignStyle | null, mode?: ColorMode | null) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>(
    getInitialThemePreference
  );
  const [systemMode, setSystemMode] = useState<ColorMode>(getSystemColorMode);
  const [palette, setPaletteState] = useState<AccentPaletteId>(getInitialAccentPalette);

  // Track OS dark/light mode changes dynamically in real time
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return;
    const onChange = (e: MediaQueryListEvent) => {
      setSystemMode(e.matches ? 'dark' : 'light');
    };
    media.addEventListener?.('change', onChange);
    return () => media.removeEventListener?.('change', onChange);
  }, []);

  const mode: ColorMode = themePreference === 'system' ? systemMode : themePreference;

  // Apply color mode + dynamic accent CSS custom properties to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-mode', mode);
    root.setAttribute('data-palette', palette);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', mode === 'dark' ? '#181816' : '#ffffff');
    }

    const applyAccentTokens = () => {
      const preset =
        ACCENT_PALETTES.find((p) => p.id === palette) ?? ACCENT_PALETTES[0];
      const sampled =
        palette === 'system' ? resolveSystemAccentTokens(mode) : null;
      const tokens = sampled ?? (mode === 'dark' ? preset.dark : preset.light);
      const [r, g, b] = tokens.rgb;

      root.style.setProperty('--primary', tokens.primary);
      root.style.setProperty('--primary-hover', tokens.primaryHover);
      root.style.setProperty('--primary-fg', tokens.primaryFg);
      root.style.setProperty(
        '--primary-soft',
        `rgba(${r}, ${g}, ${b}, ${mode === 'dark' ? 0.14 : 0.08})`
      );
      root.style.setProperty(
        '--primary-glow',
        `rgba(${r}, ${g}, ${b}, ${mode === 'dark' ? 0.14 : 0.08})`
      );
      root.style.setProperty(
        '--primary-border',
        `rgba(${r}, ${g}, ${b}, ${mode === 'dark' ? 0.28 : 0.20})`
      );
      root.style.setProperty(
        '--primary-ring',
        `rgba(${r}, ${g}, ${b}, ${mode === 'dark' ? 0.22 : 0.15})`
      );
      root.style.setProperty(
        '--shadow-fab',
        mode === 'dark'
          ? '0 6px 20px rgba(0, 0, 0, 0.55)'
          : '0 6px 16px rgba(20, 20, 19, 0.18)'
      );
    };

    applyAccentTokens();

    if (palette === 'system') {
      window.addEventListener('focus', applyAccentTokens);
      return () => window.removeEventListener('focus', applyAccentTokens);
    }
    return undefined;
  }, [mode, palette]);

  const setThemePreference = useCallback((pref: ThemePreference) => {
    setThemePreferenceState(pref);
    try {
      localStorage.setItem(THEME_PREF_KEY, pref);
    } catch {
      // ignore
    }
  }, []);

  const setMode = useCallback(
    (next: ColorMode) => {
      setThemePreference(next);
    },
    [setThemePreference]
  );

  const setPalette = useCallback((next: AccentPaletteId) => {
    setPaletteState(next);
    try {
      localStorage.setItem(ACCENT_PALETTE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const toggleMode = useCallback(() => {
    setThemePreference(mode === 'light' ? 'dark' : 'light');
  }, [mode, setThemePreference]);

  const setDesign = useCallback((_design: DesignStyle) => {
    // Legacy no-op kept for profile schema compatibility
  }, []);

  const hydrateFromProfile = useCallback(
    (_profileDesign?: DesignStyle | null, _profileMode?: ColorMode | null) => {
      // System theme is the default unless the user explicitly picked a preference locally
    },
    []
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      design: 'material3',
      mode,
      themePreference,
      palette,
      setDesign,
      setMode,
      setThemePreference,
      setPalette,
      toggleMode,
      hydrateFromProfile,
    }),
    [
      mode,
      themePreference,
      palette,
      setDesign,
      setMode,
      setThemePreference,
      setPalette,
      toggleMode,
      hydrateFromProfile,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
