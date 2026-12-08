import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { dict, LANGS } from './dictionaries.js';
import { storage } from '../lib/storage.js';
import { getTelegram } from '../lib/telegram.js';

const I18nContext = createContext(null);
const STORAGE_KEY = 'mqav.lang';

// Язык по умолчанию: сохранённый выбор → язык Telegram → язык браузера → русский.
export function detectLanguage() {
  const saved = storage.get(STORAGE_KEY);
  if (LANGS.includes(saved)) return saved;
  const tg = getTelegram()?.initDataUnsafe?.user?.language_code;
  const nav = typeof navigator !== 'undefined' ? navigator.language : '';
  for (const code of [tg, nav]) {
    const short = String(code || '').slice(0, 2).toLowerCase();
    if (LANGS.includes(short)) return short;
  }
  return 'ru';
}

export function translate(lang, key) {
  return dict[lang]?.[key] ?? dict.ru[key] ?? key;
}

export function I18nProvider({ children, initialLang }) {
  const [lang, setLangState] = useState(() => initialLang || detectLanguage());

  const setLang = useCallback((next) => {
    if (!LANGS.includes(next)) return;
    setLangState(next);
    storage.set(STORAGE_KEY, next);
  }, []);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const value = useMemo(() => ({ lang, setLang, t: (key) => translate(lang, key) }), [lang, setLang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n вне I18nProvider');
  return ctx;
}
