import { describe, it, expect } from 'vitest';
import { dict, LANGS } from '../i18n/dictionaries.js';
import { translate } from '../i18n/I18nProvider.jsx';

describe('словари', () => {
  it('во всех трёх языках одинаковый набор ключей и нет пустых строк', () => {
    const base = Object.keys(dict.ru).sort();
    for (const lang of LANGS) {
      expect(Object.keys(dict[lang]).sort()).toEqual(base);
      for (const k of base) expect(String(dict[lang][k]).trim().length > 0).toBe(true);
    }
  });
  it('армянский текст на армянском алфавите, «Дурак» — «Դուռակ»', () => {
    expect(/[Ա-֏]/.test(dict.hy['app.tagline'])).toBe(true);
    expect(dict.hy['modes.durak']).toBe('Դուռակ');
  });
  it('неизвестный язык и ключ — запасные варианты', () => {
    expect(translate('xx', 'modes.mafia')).toBe('Мафия');
    expect(translate('en', 'no.such.key')).toBe('no.such.key');
  });
});
