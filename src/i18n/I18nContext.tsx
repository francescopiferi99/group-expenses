import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { translations } from './translations';
import type { Language } from '../types/models';

const LANG_STORAGE_KEY = 'equisplit_language';

type TranslationsShape = (typeof translations)[Language];

interface I18nContextValue {
  language: Language;
  t: TranslationsShape;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  formatText: (template: string, vars: Record<string, string | number>) => string;
  hydrateLanguage: (lang?: Language | null) => void;
}

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

function getInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'it') return saved;
    const browserLang = navigator.language?.toLowerCase() ?? '';
    if (browserLang.startsWith('it')) return 'it';
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export const I18nProvider: React.FC<{
  children: React.ReactNode;
  onPersistLanguage?: (lang: Language) => void;
}> = ({ children, onPersistLanguage }) => {
  const [language, setLanguageState] = useState<Language>(getInitialLanguage);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // ignore storage errors
    }
  }, [language]);

  const setLanguage = useCallback(
    (lang: Language) => {
      setLanguageState(lang);
      onPersistLanguage?.(lang);
    },
    [onPersistLanguage]
  );

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => {
      const next: Language = prev === 'en' ? 'it' : 'en';
      onPersistLanguage?.(next);
      return next;
    });
  }, [onPersistLanguage]);

  const hydrateLanguage = useCallback((lang?: Language | null) => {
    if (lang === 'en' || lang === 'it') {
      setLanguageState(lang);
    }
  }, []);

  const formatText = useCallback((template: string, vars: Record<string, string | number>) => {
    return Object.entries(vars).reduce(
      (acc, [key, val]) => acc.replace(new RegExp(`\\{${key}\\}`, 'g'), String(val)),
      template
    );
  }, []);

  return (
    <I18nContext.Provider
      value={{
        language,
        t: translations[language],
        setLanguage,
        toggleLanguage,
        formatText,
        hydrateLanguage,
      }}
    >
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}
