import { useState } from 'react';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { useDemo } from '../demo/DemoStore.jsx';
import { VIP_PERKS } from '../demo/data.js';
import { Avatar } from '../components/Avatar.jsx';
import { Icon } from '../components/Icon.jsx';
import { SectionHead, DemoBadge, fmt } from '../components/ui.jsx';
import { LanguageSwitch } from '../components/LanguageSwitch.jsx';

const ROLES = ['civilian', 'mafia', 'don', 'sheriff', 'doctor'];
const ACH_ICON = { first_win: 'trophy', sheriff_10: 'search', streak_5: 'star', mvp_25: 'crown' };

export function Profile() {
  const { t, lang } = useI18n();
  const { profile, vip, setName, reset, notify } = useDemo();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(profile.name);
  const s = profile.stats;
  const winrate = Math.round((s.wins / Math.max(1, s.games)) * 100);
  const vipDate = vip ? new Date(profile.vipUntil).toLocaleDateString(lang === 'en' ? 'en-GB' : lang === 'hy' ? 'hy-AM' : 'ru-RU') : null;

  function save(e) {
    e.preventDefault();
    setName(draft);
    setEditing(false);
    notify(t('profile.saved'), 'success');
  }

  return (
    <main className="page profile">
      <section className="profile-head">
        <Avatar name={profile.name} size={88} vip={vip} />
        <div className="profile-head__info">
          {editing ? (
            <form className="inline-form" onSubmit={save}>
              <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={24} aria-label={t('profile.name')} autoFocus />
              <button className="icon-btn icon-btn--gold" type="submit" aria-label={t('common.save')}><Icon name="check" /></button>
            </form>
          ) : (
            <h1 className="profile-head__name">{profile.name}
              <button type="button" className="icon-btn icon-btn--sm" onClick={() => { setDraft(profile.name); setEditing(true); }} aria-label={t('profile.edit')}><Icon name="edit" size={16} /></button>
            </h1>
          )}
          <div className="profile-head__sub">
            {vip ? <span className="chip chip--gold"><Icon name="crown" size={14} />VIP</span> : <span className="chip">{t('profile.noVip')}</span>}
            <span className="muted">ID {profile.id}</span>
            <DemoBadge />
          </div>
          <div className="level">
            <span>{t('profile.level')} <b>{profile.level}</b></span>
            <div className="xp"><span style={{ width: Math.round((profile.xp / profile.xpNext) * 100) + '%' }} /></div>
            <span className="muted">{profile.xp}/{profile.xpNext} XP</span>
          </div>
        </div>
      </section>

      <section className="stats-grid" aria-label={t('profile.stats')}>
        <Stat icon="trophy" label={t('profile.rating')} value={fmt(profile.rating)} accent />
        <Stat icon="star" label={t('profile.games')} value={fmt(s.games)} />
        <Stat icon="check" label={t('profile.wins')} value={fmt(s.wins)} good />
        <Stat icon="close" label={t('profile.losses')} value={fmt(s.losses)} bad />
        <Stat icon="target" label={t('profile.winrate')} value={winrate + '%'} />
        <Stat icon="crown" label={t('profile.streak')} value={s.bestStreak} />
      </section>

      <div className="profile__grid">
        <section className="card">
          <SectionHead title={t('profile.wallet')} action={<a className="link" href="#/shop">{t('profile.topUp')}</a>} />
          <div className="wallet">
            <div className="wallet__item"><Icon name="coin" size={30} /><div><b data-testid="profile-coins">{fmt(profile.coins)}</b><span className="muted">{t('cur.coins')}</span></div></div>
            <div className="wallet__item"><Icon name="diamond" size={30} /><div><b data-testid="profile-diamonds">{fmt(profile.diamonds)}</b><span className="muted">{t('cur.diamonds')}</span></div></div>
          </div>
        </section>

        <section className={'card vip-card' + (vip ? ' is-active' : '')}>
          <SectionHead title={<><Icon name="crown" size={18} /> {t('vip.title')}</>} />
          <p className="vip-card__status">{vip ? t('vip.activeUntil').replace('{date}', vipDate) : t('vip.inactive')}</p>
          <ul className="perks">{VIP_PERKS.map((k) => <li key={k}><Icon name="check" size={16} />{t(k)}</li>)}</ul>
          <a className="btn btn--gold btn--block" href="#/shop/vip">{vip ? t('vip.extend') : t('vip.get')}</a>
        </section>

        <section className="card">
          <SectionHead title={t('profile.roles')} />
          <ul className="role-stats">
            {ROLES.map((r) => {
              const g = s.roles[r] || 0; const w = s.roleWins[r] || 0; const pct = Math.round((w / Math.max(1, g)) * 100);
              return (
                <li key={r}>
                  <span className={'role role--' + r}>{t('role.' + r)}</span>
                  <div className="bar"><span style={{ width: pct + '%' }} /></div>
                  <span className="muted">{w}/{g} · {pct}%</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="card">
          <SectionHead title={t('profile.achievements')} />
          <ul className="achievements">
            {profile.achievements.map((a) => <li key={a}><span className="ach-icon"><Icon name={ACH_ICON[a] || 'star'} size={20} /></span>{t('ach.' + a)}</li>)}
          </ul>
        </section>

        <section className="card">
          <SectionHead title={t('profile.settings')} />
          <div className="setting"><span>{t('lang.label')}</span><LanguageSwitch /></div>
          <div className="setting">
            <span>{t('profile.resetDemo')}</span>
            <button type="button" className="btn btn--sm btn--ghost" onClick={() => { reset(); notify(t('profile.resetDone')); }}><Icon name="refresh" size={16} />{t('common.reset')}</button>
          </div>
        </section>
      </div>
    </main>
  );
}

function Stat({ icon, label, value, accent, good, bad }) {
  return (
    <div className={'stat' + (accent ? ' stat--accent' : '') + (good ? ' stat--good' : '') + (bad ? ' stat--bad' : '')}>
      <Icon name={icon} size={18} />
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}
