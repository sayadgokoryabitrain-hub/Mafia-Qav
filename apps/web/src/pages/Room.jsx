import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { useDemo } from '../demo/DemoStore.jsx';
import { CHAT_LINES, BOT_NAMES } from '../demo/data.js';
import { Avatar } from '../components/Avatar.jsx';
import { Icon } from '../components/Icon.jsx';
import { Segmented, DemoBadge } from '../components/ui.jsx';
import { DURATION, MIN_PLAYERS, availableAction, playerById, visibleRole } from '../game/engine.js';
import { buildRoomGame, useDemoGame } from '../game/useDemoGame.js';

const PHASE_ICON = { lobby: 'users', night: 'moon', day: 'sun', vote: 'vote', end: 'trophy' };
const ACTION_ICON = { nominate: 'target', vote: 'vote', kill: 'target', heal: 'heart', check: 'search' };

export function Room({ roomId }) {
  const { t } = useI18n();
  const { rooms, profile, vip } = useDemo();
  const room = rooms.find((r) => r.id === roomId);
  if (!room) {
    return (
      <main className="page center">
        <p className="empty">{t('room.notFound')}</p>
        <a className="btn btn--primary" href="#/rooms">{t('room.toRooms')}</a>
      </main>
    );
  }
  return <RoomView key={room.id} room={room} me={{ id: profile.id, name: profile.name, vip }} />;
}

function Timer({ left, phase, paused }) {
  const { t } = useI18n();
  const total = DURATION[phase] || 1;
  const pct = phase === 'end' ? 0 : Math.max(0, Math.min(1, left / total));
  const r = 26; const c = 2 * Math.PI * r;
  const mm = String(Math.floor(left / 60)).padStart(1, '0');
  const ss = String(left % 60).padStart(2, '0');
  return (
    <div className={'timer' + (left <= 10 && phase !== 'lobby' && phase !== 'end' ? ' timer--warn' : '') + (paused ? ' timer--paused' : '')} role="timer" aria-label={t('room.timer')}>
      <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
        <circle cx="32" cy="32" r={r} className="timer__track" />
        <circle cx="32" cy="32" r={r} className="timer__bar" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
      </svg>
      <span className="timer__value" data-testid="timer">{phase === 'end' ? '—' : `${mm}:${ss}`}</span>
      {paused && <span className="timer__pause"><Icon name="pause" size={12} /></span>}
    </div>
  );
}

function Seat({ n, player, role, selected, mine, voted, votesFor, onSelect, isNight }) {
  const { t } = useI18n();
  if (!player) {
    return <div className="seat seat--empty" data-testid="seat"><span className="seat__num">{n}</span><span className="seat__empty">{t('room.free')}</span></div>;
  }
  const statusKey = player.kicked ? 'kicked' : !player.alive ? 'dead' : player.nominated ? 'nominated' : player.muted ? 'muted' : null;
  return (
    <button type="button" data-testid="seat"
      className={'seat' + (selected ? ' is-selected' : '') + (mine ? ' is-me' : '') + (!player.alive ? ' is-dead' : '') + (isNight ? ' is-night' : '')}
      onClick={() => onSelect(player.id)} aria-pressed={selected}
      aria-label={`${n}. ${player.name}${statusKey ? ', ' + t('seat.' + statusKey) : ''}`}>
      <span className="seat__num">{n}</span>
      {votesFor > 0 && <span className="seat__votes" title={t('room.votes')}>{votesFor}</span>}
      <Avatar name={player.name} size={46} vip={player.vip} dim={!player.alive} status={player.alive ? (player.muted ? 'muted' : 'online') : null} />
      <span className="seat__name">{player.name}{mine && <em> · {t('room.you')}</em>}</span>
      <span className="seat__tags">
        {role && <span className={'role role--' + role}>{t('role.' + role)}</span>}
        {statusKey && <span className={'tag tag--' + statusKey}>{t('seat.' + statusKey)}</span>}
        {voted && player.alive && <span className="tag tag--voted"><Icon name="check" size={12} /></span>}
      </span>
    </button>
  );
}

function chatText(msg, t) {
  if (msg.type === 'system') {
    let s = t(msg.key);
    for (const [k, v] of Object.entries(msg.vars || {})) s = s.replace('{' + k + '}', k === 'mafia' ? t(v ? 'chat.isMafia' : 'chat.notMafia') : v);
    return s;
  }
  if (typeof msg.text === 'string') return msg.text;
  return CHAT_LINES[msg.text.line % CHAT_LINES.length].replace('{n}', msg.text.name);
}

function Chat({ state, viewerId, canWrite, onSend }) {
  const { t } = useI18n();
  const [text, setText] = useState('');
  const list = useRef(null);
  const visible = state.chat.filter((m) => !m.to || m.to === viewerId);
  useEffect(() => { const el = list.current; if (el) el.scrollTop = el.scrollHeight; }, [visible.length]);
  function submit(e) {
    e.preventDefault();
    if (text.trim() && onSend(text)) setText('');
  }
  return (
    <div className="chat">
      <ol className="chat__list" ref={list} data-testid="chat" aria-live="polite">
        {visible.map((m) => {
          const from = m.from ? playerById(state, m.from) : null;
          const author = from ? from.name : m.from ? t('room.host') : null;
          return (
            <li key={m.id} className={'chat__msg chat__msg--' + m.type + (m.from === viewerId ? ' is-mine' : '') + (m.to ? ' is-private' : '')}>
              {author && <b className="chat__author">{from ? from.seat + '. ' : ''}{author}</b>}
              <span>{chatText(m, t)}</span>
            </li>
          );
        })}
      </ol>
      <form className="chat__form" onSubmit={submit}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} disabled={!canWrite}
          placeholder={canWrite ? t('chat.placeholder') : t('chat.cannot')} aria-label={t('chat.placeholder')} />
        <button className="icon-btn icon-btn--gold" type="submit" disabled={!canWrite || !text.trim()} aria-label={t('chat.send')}><Icon name="send" /></button>
      </form>
    </div>
  );
}

function HostPanel({ state, selected, act, addBot }) {
  const { t } = useI18n();
  const sel = selected ? playerById(state, selected) : null;
  const timed = ['lobby', 'night', 'day', 'vote'].includes(state.phase) && state.endsAt != null;
  return (
    <div className="host" data-testid="host-panel">
      <div className="host__grid">
        {state.phase === 'lobby' && <button type="button" className="btn btn--primary" disabled={state.players.length < MIN_PLAYERS} onClick={() => act('start')}><Icon name="play" />{t('host.start')}</button>}
        {state.phase === 'lobby' && <button type="button" className="btn" disabled={state.players.length >= state.seats} onClick={addBot}><Icon name="plus" />{t('host.addBot')}</button>}
        {timed && state.phase !== 'lobby' && (state.pausedLeft == null
          ? <button type="button" className="btn" onClick={() => act('pause')}><Icon name="pause" />{t('host.pause')}</button>
          : <button type="button" className="btn btn--primary" onClick={() => act('resume')}><Icon name="play" />{t('host.resume')}</button>)}
        {['night', 'day', 'vote'].includes(state.phase) && <button type="button" className="btn" onClick={() => act('next')}><Icon name="skip" />{t('host.next')}</button>}
        {timed && state.phase !== 'lobby' && <button type="button" className="btn" onClick={() => act('addTime')}><Icon name="timer" />+30 {t('host.sec')}</button>}
        {state.phase !== 'lobby' && <button type="button" className="btn btn--ghost" onClick={() => act('restart')}><Icon name="refresh" />{t('host.restart')}</button>}
      </div>
      <div className="host__player">
        <span className="muted">{sel ? `${sel.seat}. ${sel.name}` : t('host.selectHint')}</span>
        <div className="row">
          <button type="button" className="btn btn--sm" disabled={!sel} onClick={() => act('mute', sel.id)}><Icon name="micOff" size={16} />{sel?.muted ? t('host.unmute') : t('host.mute')}</button>
          <button type="button" className="btn btn--sm btn--danger" disabled={!sel || !sel.alive} onClick={() => act('kick', sel.id)}><Icon name="kick" size={16} />{t('host.kick')}</button>
        </div>
      </div>
    </div>
  );
}

function RoomView({ room, me }) {
  const { t } = useI18n();
  const { notify } = useDemo();
  const factory = useCallback((now) => buildRoomGame(room, me, now), [room.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const { state, dispatch, left } = useDemoGame(factory);
  const [selected, setSelected] = useState(null);
  const [tab, setTab] = useState('chat');
  const [hostMode, setHostMode] = useState(!!room.mine);

  const amHost = state.hostId === me.id;
  const hostView = amHost || hostMode;
  const viewer = hostView ? state.hostId : me.id;
  const mePlayer = playerById(state, me.id);
  const action = availableAction(state, me.id);
  const voted = new Set(Object.keys(state.votes));
  const votesFor = useMemo(() => {
    const m = {};
    for (const v of Object.values(state.votes)) m[v] = (m[v] || 0) + 1;
    return m;
  }, [state.votes]);

  useEffect(() => { setSelected(null); }, [state.phase]);

  const hostAct = (type, target) => dispatch({ type, by: state.hostId, target });
  const addBot = () => {
    const used = new Set(state.players.map((p) => p.name));
    const name = BOT_NAMES.find((n) => !used.has(n)) || 'Бот ' + (state.players.length + 1);
    dispatch({ type: 'join', player: { id: 'bot_x' + Date.now(), name, bot: true } });
  };

  function doAction() {
    if (!action || !selected) return;
    const type = action === 'nominate' ? 'nominate' : action === 'vote' ? 'vote' : 'night';
    if (dispatch({ type, by: me.id, target: selected })) {
      notify(t('action.done.' + action), 'success');
      setSelected(null);
    } else {
      notify(t('action.invalid'), 'error');
    }
  }

  // За столом пишем от своего имени (по правилам игрока); ведущий своей комнаты — от имени ведущего.
  const canWrite = mePlayer ? !mePlayer.muted && (mePlayer.alive || state.phase === 'lobby' || state.phase === 'end') : amHost;
  const send = (text) => dispatch({ type: 'chat', by: mePlayer ? me.id : state.hostId, text });
  const seats = Array.from({ length: state.seats }, (_, i) => state.players.find((p) => p.seat === i + 1) || null);
  const sel = selected ? playerById(state, selected) : null;
  const aliveCount = state.players.filter((p) => p.alive).length;

  return (
    <main className={'room room--' + state.phase}>
      <div className="room__bar">
        <a className="icon-btn" href="#/rooms" aria-label={t('common.back')}><Icon name="back" /></a>
        <div className="room__title">
          <h1>{room.name}</h1>
          <span className={'phase phase--' + state.phase} data-testid="phase">
            <Icon name={PHASE_ICON[state.phase]} size={14} />{t('phase.' + state.phase)}{state.round > 0 && state.phase !== 'end' ? ` · ${t('room.round')} ${state.round}` : ''}
          </span>
        </div>
        <Timer left={left} phase={state.phase} paused={state.pausedLeft != null} />
      </div>

      <div className="room__layout">
        <section className="room__table" aria-label={t('room.table')}>
          <div className="room__info">
            <span><Icon name="users" size={16} />{aliveCount}/{state.players.length}</span>
            {mePlayer?.role && <span className={'role role--' + mePlayer.role}>{t('room.yourRole')}: {t('role.' + mePlayer.role)}</span>}
            {amHost && <span className="chip chip--gold"><Icon name="crown" size={14} />{t('room.youHost')}</span>}
            {!amHost && (
              <label className="switch switch--sm"><input type="checkbox" checked={hostMode} onChange={(e) => setHostMode(e.target.checked)} /><span>{t('room.hostDemo')}</span></label>
            )}
            <DemoBadge />
          </div>
          <div className="seats" data-count={state.seats}>
            {seats.map((p, i) => (
              <Seat key={i} n={i + 1} player={p} role={p ? visibleRole(state, viewer, p) : null}
                selected={!!p && selected === p.id} mine={!!p && p.id === me.id} voted={!!p && voted.has(p.id)}
                votesFor={p ? votesFor[p.id] || 0 : 0} isNight={state.phase === 'night'}
                onSelect={(id) => setSelected((s) => (s === id ? null : id))} />
            ))}
          </div>
        </section>

        <aside className="room__side">
          {hostView && (
            <Segmented value={tab} onChange={setTab} label={t('room.panels')}
              options={[{ value: 'chat', label: t('room.chat'), icon: 'chat' }, { value: 'host', label: t('room.hostPanel'), icon: 'crown' }]} />
          )}
          <div className={'room__panel' + (hostView && tab === 'host' ? ' show-host' : '')}>
            <div className="panel panel--chat"><Chat state={state} viewerId={me.id} canWrite={canWrite} onSend={send} /></div>
            {hostView && <div className="panel panel--host"><HostPanel state={state} selected={selected} act={hostAct} addBot={addBot} /></div>}
          </div>
        </aside>
      </div>

      <div className="action-bar" data-testid="action-bar">
        {state.phase === 'end' ? (
          <div className="action-bar__end">
            <b className={'winner winner--' + state.winner}>{t(state.winner === 'mafia' ? 'end.mafia' : 'end.civilians')}</b>
            {hostView ? <button type="button" className="btn btn--primary" onClick={() => hostAct('restart')}><Icon name="refresh" />{t('end.again')}</button>
              : <a className="btn btn--primary" href="#/rooms">{t('end.lobby')}</a>}
          </div>
        ) : state.phase === 'lobby' ? (
          <div className="action-bar__row">
            <span className="action-bar__hint">{state.botHost && !hostMode ? t('lobby.autostart').replace('{s}', left) : t('lobby.waiting').replace('{n}', state.players.length).replace('{max}', state.seats)}</span>
            {hostView && <button type="button" className="btn btn--primary" disabled={state.players.length < MIN_PLAYERS} onClick={() => hostAct('start')}><Icon name="play" />{t('host.start')}</button>}
          </div>
        ) : action ? (
          <div className="action-bar__row">
            <span className="action-bar__hint">{sel ? `${t('action.target')}: ${sel.seat}. ${sel.name}` : t('action.hint.' + action)}</span>
            <button type="button" className={'btn ' + (action === 'kill' ? 'btn--danger' : 'btn--primary')} disabled={!sel || !sel.alive} onClick={doAction} data-testid="action-btn">
              <Icon name={ACTION_ICON[action]} />{t('action.' + action)}
            </button>
          </div>
        ) : (
          <div className="action-bar__row">
            <span className="action-bar__hint">{hostView && !mePlayer ? t('action.hostHint') : mePlayer && !mePlayer.alive ? t('action.dead') : t('action.wait.' + state.phase)}</span>
            {hostView && ['night', 'day', 'vote'].includes(state.phase) && <button type="button" className="btn" onClick={() => hostAct('next')}><Icon name="skip" />{t('host.next')}</button>}
          </div>
        )}
      </div>
    </main>
  );
}
