import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { config } from '../config.js';
import { createRealtimeClient, newActionId, STATUS } from '../lib/realtime.js';
import { ServerStatus } from '../components/ServerStatus.jsx';
import { storage } from '../lib/storage.js';

// Служебная страница для проверки realtime-сервера с телефона и компьютера (этап 4):
// подключение, создание комнаты, вход, старт, переподключение. Только для Preview —
// работает с dev-входом сервера (ALLOW_DEV_AUTH=1), который запрещён в production.
export function Lab({ WebSocketImpl }) {
  const { t } = useI18n();
  const [url, setUrl] = useState(config.realtimeUrl);
  const [devId, setDevId] = useState(() => storage.get('mqav.devId') || 'dev_' + Math.random().toString(36).slice(2, 8));
  const [status, setStatus] = useState(null);
  const [roomId, setRoomId] = useState('');
  const [room, setRoom] = useState(null);
  const [log, setLog] = useState([]);
  const clientRef = useRef(null);

  const add = (line) => setLog((l) => [`${new Date().toLocaleTimeString()} ${line}`, ...l].slice(0, 50));

  useEffect(() => () => clientRef.current?.disconnect(), []);

  function connect() {
    clientRef.current?.disconnect();
    storage.set('mqav.devId', devId);
    const c = createRealtimeClient({ url, hello: () => ({ devId, name: devId }), WebSocketImpl });
    c.on('status', (s) => { setStatus(s); add('status: ' + s); });
    c.on('welcome', (you) => add('welcome: ' + you.id));
    c.on('snapshot', (r) => { setRoom(r); add(`snapshot ${r.id} seq=${r.seq} ${r.status}${r.phase ? ' ' + r.phase.name : ''}`); });
    c.on('error', (e) => add('error: ' + e.error));
    clientRef.current = c;
    c.connect();
  }

  function disconnect() { clientRef.current?.disconnect(); clientRef.current = null; }

  async function run(label, fn) {
    try { const r = await fn(); add(`${label}: ${r.ok === false ? 'ошибка ' + r.error : 'ok'}`); return r; }
    catch (e) { add(`${label}: ${e.message}`); return null; }
  }

  const c = clientRef.current;
  const ready = status === STATUS.READY;

  return (
    <main className="page lab">
      <h1 className="section-title">{t('lab.title')}</h1>
      <p className="muted">{t('lab.hint')}</p>
      <div className="card form">
        <label>{t('lab.url')}
          <input value={url} onChange={(e) => setUrl(e.target.value.trim())} placeholder="wss://….up.railway.app/ws" inputMode="url" autoCapitalize="off" spellCheck="false" />
        </label>
        <label>{t('lab.devId')}
          <input value={devId} onChange={(e) => setDevId(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))} autoCapitalize="off" spellCheck="false" />
        </label>
        <div className="row">
          <button className="btn btn--primary" type="button" disabled={!url || !/^dev_\w+$/.test(devId)} onClick={connect}>{t('lab.connect')}</button>
          <button className="btn btn--ghost" type="button" disabled={!c} onClick={disconnect}>{t('lab.disconnect')}</button>
        </div>
        <ServerStatus status={status} />
      </div>

      <div className="card form">
        <div className="row">
          <button className="btn" type="button" disabled={!ready} onClick={async () => {
            const r = await run('create', () => c.request({ t: 'create' }));
            if (r?.roomId) setRoomId(r.roomId);
          }}>{t('lab.create')}</button>
        </div>
        <label>{t('lab.roomId')}
          <input value={roomId} onChange={(e) => setRoomId(e.target.value.trim())} autoCapitalize="off" spellCheck="false" />
        </label>
        <div className="row">
          <button className="btn" type="button" disabled={!ready || !roomId} onClick={() => run('join', () => c.request({ t: 'join', roomId }))}>{t('lab.join')}</button>
          <button className="btn" type="button" disabled={!ready || !roomId} onClick={() => run('start', () => c.act(roomId, { id: newActionId(), type: 'start' }))}>{t('lab.start')}</button>
        </div>
        {room && (
          <dl className="kv">
            <dt>ID</dt><dd>{room.id}</dd>
            <dt>{t('lab.phase')}</dt><dd>{room.status}{room.phase ? ` · ${room.phase.name}` : ''} · seq {room.seq}</dd>
            <dt>{t('lab.players')}</dt><dd>{room.players.map((p) => p.name + (p.alive ? '' : ' ✝')).join(', ') || '—'}</dd>
          </dl>
        )}
      </div>

      <div className="card">
        <h2 className="card__title">{t('lab.log')}</h2>
        <ol className="log" data-testid="lab-log">{log.map((l, i) => <li key={i}>{l}</li>)}</ol>
      </div>
    </main>
  );
}
