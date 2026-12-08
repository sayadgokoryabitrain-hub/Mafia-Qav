import { describe, it, expect } from 'vitest';
import { dict, LANGS } from '../i18n/dictionaries.js';
import { translate, detectLanguage } from '../i18n/I18nProvider.jsx';

describe('словари', () => {
  it('русский и английский полные: одинаковый набор ключей, нет пустых строк', () => {
    const base = Object.keys(dict.ru).sort();
    expect(Object.keys(dict.en).sort()).toEqual(base);
    for (const lang of ['ru', 'en']) for (const k of base) expect(String(dict[lang][k]).trim().length > 0).toBe(true);
  });
  it('армянский: только существующие ключи, на армянском алфавите', () => {
    expect(LANGS).toEqual(['ru', 'hy', 'en']);
    for (const k of Object.keys(dict.hy)) {
      expect(k in dict.ru).toBe(true);
      expect(String(dict.hy[k]).trim().length > 0).toBe(true);
    }
    expect(/[Ա-֏]/.test(dict.hy['nav.home'])).toBe(true);
    expect(dict.hy['role.mafia']).toBe('Մաֆիա');
  });
  it('нет перевода — показывается русский; неизвестный ключ — сам ключ', () => {
    expect(translate('hy', 'host.addBot')).toBe(dict.ru['host.addBot']);
    expect(translate('xx', 'nav.shop')).toBe('Магазин');
    expect(translate('en', 'no.such.key')).toBe('no.such.key');
  });
  it('язык по умолчанию — русский, сохранённый выбор важнее', () => {
    localStorage.clear();
    expect(detectLanguage()).toBe('ru');
    localStorage.setItem('mqav.lang', 'hy');
    expect(detectLanguage()).toBe('hy');
  });
});
