import { useI18n } from '../i18n/I18nProvider.jsx';
import { LANGS, LANG_NAMES } from '../i18n/dictionaries.js';

export function LanguageSwitch() {
  const { lang, setLang, t } = useI18n();
  return (
    <div className="lang" role="group" aria-label={t('lang.label')}>
      {LANGS.map((code) => (
        <button
          key={code}
          type="button"
          className={'lang__btn' + (code === lang ? ' is-active' : '')}
          aria-pressed={code === lang}
          title={LANG_NAMES[code]}
          onClick={() => setLang(code)}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
