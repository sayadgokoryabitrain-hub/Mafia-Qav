import { useI18n } from '../i18n/I18nProvider.jsx';
import { LanguageSwitch } from './LanguageSwitch.jsx';
import { Logo } from './Logo.jsx';

export function Header({ route, showLab }) {
  const { t } = useI18n();
  return (
    <header className="header">
      <a className="header__brand" href="#/" aria-label="Mafia QAV">
        <Logo size={34} />
        <span className="header__name">Mafia <b>QAV</b></span>
      </a>
      <nav className="header__nav" aria-label="main">
        {showLab && (
          <a href="#/lab" className={'header__link' + (route === '/lab' ? ' is-active' : '')}>{t('nav.lab')}</a>
        )}
        <LanguageSwitch />
      </nav>
    </header>
  );
}
