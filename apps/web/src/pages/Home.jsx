import { useI18n } from '../i18n/I18nProvider.jsx';
import { config } from '../config.js';
import { ModeCard } from '../components/ModeCard.jsx';
import { ServerStatus } from '../components/ServerStatus.jsx';
import { Logo } from '../components/Logo.jsx';

const ICONS = {
  mafia: <svg viewBox="1 5 22 14" width="30" height="30"><path fill="currentColor" d="M4 15c3-1 5-1.5 8-1.5s5 .5 8 1.5l-1.2-6.4A2 2 0 0 0 16.8 7H7.2a2 2 0 0 0-2 1.6zM2 16.5c4-1.4 6.8-2 10-2s6 .6 10 2v1.2c-4-1.2-7-1.7-10-1.7s-6 .5-10 1.7z" /></svg>,
  durak: <svg viewBox="0 0 24 24" width="26" height="26"><rect x="3" y="5" width="11" height="15" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" transform="rotate(-8 8 12)" /><rect x="9" y="4" width="11" height="15" rx="2" fill="currentColor" opacity=".9" transform="rotate(8 15 11)" /></svg>,
  match3: <svg viewBox="0 0 24 24" width="26" height="26"><circle cx="6" cy="12" r="3.2" fill="currentColor" /><path d="M12 8.6l3.2 3.4-3.2 3.4-3.2-3.4z" fill="currentColor" /><rect x="15.2" y="8.8" width="6.4" height="6.4" rx="1.6" fill="currentColor" /></svg>,
};

export function Home({ serverStatus }) {
  const { t } = useI18n();
  return (
    <main className="page home">
      <section className="hero">
        <div className="hero__glow" aria-hidden="true" />
        <span className="badge">{t('app.badge')}</span>
        <div className="hero__logo"><Logo size={88} /></div>
        <h1 className="hero__title">Mafia <span>QAV</span> <small>2.0</small></h1>
        <p className="hero__tagline">{t('app.tagline')}</p>
        <div className="hero__actions">
          <a className="btn btn--primary" href={config.links.currentGame} target="_blank" rel="noopener noreferrer">{t('app.playNow')}</a>
          <a className="btn btn--ghost" href={config.links.telegramBot} target="_blank" rel="noopener noreferrer">{t('app.openTelegram')}</a>
        </div>
        <p className="hero__note">{t('app.note')}</p>
        <ServerStatus status={serverStatus} />
      </section>

      <section className="modes" aria-labelledby="modes-title">
        <h2 id="modes-title" className="section-title">{t('modes.title')}</h2>
        <div className="modes__grid">
          <ModeCard icon={ICONS.mafia} title={t('modes.mafia')} desc={t('modes.mafia.desc')} />
          <ModeCard icon={ICONS.durak} title={t('modes.durak')} desc={t('modes.durak.desc')} />
          <ModeCard icon={ICONS.match3} title={t('modes.match3')} desc={t('modes.match3.desc')} />
        </div>
      </section>
    </main>
  );
}
