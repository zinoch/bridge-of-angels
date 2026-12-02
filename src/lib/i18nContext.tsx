import React, { createContext, useContext, useMemo, useState } from 'react';
import { DICTIONARIES, type Dictionary } from '@shared/i18n';
import type { Locale } from '@shared/types';
import { safeLocalGet, safeLocalSet } from './safeEnv';

interface I18nContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  toggleLocale: () => void;
  t: Dictionary;
}

const I18nContext = createContext<I18nContextValue | null>(null);
const LOCALE_STORAGE_KEY = 'boa_locale';

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<Locale>(() => {
    const saved = safeLocalGet(LOCALE_STORAGE_KEY);
    return saved === 'en' ? 'en' : 'ko';
  });

  const setLocale = (loc: Locale) => {
    setLocaleState(loc);
    safeLocalSet(LOCALE_STORAGE_KEY, loc);
  };

  const toggleLocale = () => {
    setLocale(locale === 'ko' ? 'en' : 'ko');
  };

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      toggleLocale,
      t: DICTIONARIES[locale],
    }),
    [locale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}
