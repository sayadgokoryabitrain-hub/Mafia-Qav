import { useI18n } from '../i18n/I18nProvider.jsx';
import { useDemo } from '../demo/DemoStore.jsx';
import { LanguageSwitch } from './LanguageSwitch.jsx';
import { Logo } from './Logo.jsx';
import { Icon } from './Icon.jsx';
import { Balance } from './ui.jsx';

export const NAV = [
  { href: '#/', route: 'home', icon: 'home', key: 'nav.home' },
  { href: '#/rooms', route: 'rooms', icon: 'play', key: 'nav.play' },
  { href: '#/shop', route: 'shop', icon: 'shop', key: 'nav.shop' },
  { href: '#/profile', route: 'profile', icon: 'user', key: 'nav.profile' },
];

// Шапка: логотип, навигация (на компьютере), баланс, язык.
export function Header({ active, showLab }) {
  const { t } = useI18n();
  const { profile } = useDemo();
  return (
    <header className="header">
      <a className="header__brand" href="#/" aria-label="Mafia QAV">
        <Logo size={32} />
        <span className="header__name">Mafia <b>QAV</b></span>
      </a>
      <nav className="header__nav" aria-label={t('nav.label')}>
        {NAV.map((n) => (
          <a key={n.route} href={n.href} className={'header__link' + (active === n.route ? ' is-active' : '')} aria-current={active === n.route ? 'page' : undefined}>
            <Icon name={n.icon} size={18} />{t(n.key)}
          </a>
        ))}
        {showLab && <a href="#/lab" className={'header__link' + (active === 'lab' ? ' is-active' : '')}>{t('nav.lab')}</a>}
      </nav>
      <div className="header__right">
        <Balance coins={profile.coins} diamonds={profile.diamonds} compact />
        <LanguageSwitch />
      </div>
    </header>
  );
}

// Нижняя панель навигации для телефона.
export function BottomNav({ active }) {
  const { t } = useI18n();
  return (
    <nav className="bottom-nav" aria-label={t('nav.label')}>
      {NAV.map((n) => (
        <a key={n.route} href={n.href} className={'bottom-nav__item' + (active === n.route ? ' is-active' : '')} aria-current={active === n.route ? 'page' : undefined}>
          <Icon name={n.icon} size={22} />
          <span>{t(n.key)}</span>
        </a>
      ))}
    </nav>
  );
}
