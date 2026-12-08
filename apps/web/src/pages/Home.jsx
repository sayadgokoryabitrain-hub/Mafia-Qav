import { useState } from 'react';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { useDemo } from '../demo/DemoStore.jsx';
import { ONLINE_PLAYERS } from '../demo/data.js';
import { Logo } from '../components/Logo.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { Icon } from '../components/Icon.jsx';
import { Balance, SectionHead, DemoBadge, fmt } from '../components/ui.jsx';
import { RoomCard, CreateRoomModal } from '../components/RoomCard.jsx';
import { ServerStatus } from '../components/ServerStatus.jsx';

export function quickRoom(rooms) {
  return rooms.find((r) => r.status === 'waiting' && !r.vip && r.players < r.max) || rooms[0];
}

export function Home({ serverStatus }) {
  const { t } = useI18n();
  const { profile, rooms, vip, notify } = useDemo();
  const [creating, setCreating] = useState(false);
  const winrate = Math.round((profile.stats.wins / Math.max(1, profile.stats.games)) * 100);

  return (
    <main className="page home">
      <section className="hero-card">
        <div className="hero-card__brand">
          <Logo size={56} />
          <div>
            <h1 className="hero-card__title">Mafia <span>QAV</span> <small>2.0</small></h1>
            <p className="muted">{t('home.tagline')}</p>
          </div>
          <DemoBadge />
        </div>

        <a className="player-card" href="#/profile" aria-label={t('nav.profile')}>
          <Avatar name={profile.name} size={56} vip={vip} status="online" />
          <div className="player-card__info">
            <div className="player-card__name">{profile.name}{vip && <Icon name="crown" size={16} />}</div>
            <div className="player-card__sub">{t('profile.level')} {profile.level} · <Icon name="trophy" size={14} /> {fmt(profile.rating)} · {winrate}% {t('profile.winrateShort')}</div>
            <div className="xp"><span style={{ width: Math.round((profile.xp / profile.xpNext) * 100) + '%' }} /></div>
          </div>
        </a>
        <Balance coins={profile.coins} diamonds={profile.diamonds} />

        <div className="hero-card__actions">
          <a className="btn btn--primary btn--lg" href={'#/room/' + quickRoom(rooms).id}><Icon name="play" />{t('home.play')}</a>
          <button className="btn btn--outline btn--lg" type="button" onClick={() => setCreating(true)}><Icon name="plus" />{t('home.create')}</button>
        </div>
      </section>

      <div className="home__grid">
        <section aria-labelledby="rooms-title">
          <SectionHead title={<span id="rooms-title">{t('home.rooms')}</span>} action={<a className="link" href="#/rooms">{t('common.all')}</a>} />
          <div className="room-list">
            {rooms.slice(0, 4).map((r) => <RoomCard key={r.id} room={r} />)}
          </div>
        </section>

        <section aria-labelledby="online-title">
          <SectionHead title={<span id="online-title">{t('home.online')} <span className="count">{ONLINE_PLAYERS.length}</span></span>} />
          <ul className="online-list">
            {ONLINE_PLAYERS.map((p) => (
              <li key={p.id} className="online-item">
                <Avatar name={p.name} size={40} vip={p.vip} status={p.status === 'playing' ? 'busy' : 'online'} />
                <div className="online-item__info">
                  <b>{p.name}</b>
                  <span className="muted">{t(p.status === 'playing' ? 'online.playing' : 'online.lobby')} · {fmt(p.rating)}</span>
                </div>
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => notify(t('online.invited').replace('{name}', p.name), 'success')}>{t('online.invite')}</button>
              </li>
            ))}
          </ul>
          <div className="server-line"><ServerStatus status={serverStatus} /></div>
        </section>
      </div>

      <CreateRoomModal open={creating} onClose={() => setCreating(false)} />
    </main>
  );
}
