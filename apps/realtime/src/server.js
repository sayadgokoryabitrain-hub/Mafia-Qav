'use strict';
// Realtime-сервер прототипа: HTTP /health + WebSocket /ws.
// Протокол (JSON):
//  клиент → { t:'hello', initData | devId, name }        ответ { t:'welcome', you }
//           { t:'create', rid }                          ответ { t:'created', rid, roomId }
//           { t:'join', rid, roomId }                    ответ ack + snapshot
//           { t:'act', rid, roomId, action:{id,type,...} } ответ { t:'ack', rid, ok, error?, duplicate? }
//  сервер → { t:'snapshot', room }  при каждом изменении комнаты и при (пере)подключении
const http = require('http');
const path = require('path');
const transport = require('./transport');
const { FileStore } = require('./store');
const { RoomHub } = require('./hub');
const { makeAuth } = require('./auth');
const { publicView } = require('./room');

const MAX_MSG = 8 * 1024;
const RATE = { perSec: 20 };

// Хранилище: PostgreSQL, если задан DATABASE_URL; иначе файлы (только разработка и тесты).
function makeStore({ env, dataDir, log }) {
  if (env.DATABASE_URL) {
    const { PgStore } = require('./pg-store');
    return new PgStore({
      connectionString: env.DATABASE_URL,
      lockConnectionString: env.DATABASE_URL_DIRECT,   // прямое подключение Neon (без -pooler) для замка
      max: Number(env.PG_POOL_MAX || 5),
      log,
    });
  }
  if (env.APP_ENV === 'production' || env.APP_ENV === 'preview') throw new Error('DATABASE_URL обязателен в ' + env.APP_ENV);
  return new FileStore(dataDir || path.join(__dirname, '..', 'data'));
}

async function startServer({ port = 0, dataDir, env = process.env, log = console.log, store = null } = {}) {
  const authenticate = makeAuth(env);
  const sockets = new Map();   // playerId → Set<socket>
  const send = (s, m) => { try { s.send(JSON.stringify(m)); } catch (e) {} };
  store = store || makeStore({ env, dataDir, log });
  // Статус: 'standby' — ждём замок (идёт смена деплоя), 'ready' — обслуживаем комнаты.
  let status = 'standby';

  const hub = new RoomHub({
    store,
    log,
    onRoomChanged: (st) => {
      const msg = { t: 'snapshot', room: publicView(st) };
      for (const p of st.players) for (const s of sockets.get(p.id) || []) send(s, msg);
    },
  });

  const server = http.createServer((req, res) => {
    if (req.url === '/health') {
      // CORS: сайт на Vercel показывает индикатор «сервер онлайн». Данные не секретные.
      res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' });
      // 200 и в режиме ожидания: процесс жив, Railway может переключить трафик, после чего
      // старый процесс получит SIGTERM, отпустит замок, и этот перейдёт в 'ready'.
      return res.end(JSON.stringify({ ok: true, status, env: env.APP_ENV || 'dev', rooms: hub.rooms.size, connections: wsServer.clients(), uptime: Math.round(process.uptime()) }));
    }
    res.writeHead(404); res.end();
  });

  const wsServer = transport.attach(server, { path: '/ws', maxPayload: MAX_MSG }, (sock) => {
    let me = null; let tokens = RATE.perSec; let last = Date.now();
    sock.on('message', async (raw) => {
      const t = Date.now(); tokens = Math.min(RATE.perSec, tokens + ((t - last) / 1000) * RATE.perSec); last = t;
      if (tokens < 1 || raw.length > MAX_MSG) return send(sock, { t: 'error', error: 'rate_limited' });
      tokens -= 1;
      let m; try { m = JSON.parse(raw); } catch (e) { return; }
      if (status !== 'ready') return send(sock, { t: 'error', rid: m.rid, error: 'server_starting' });   // клиент повторит
      try {
        if (m.t === 'hello') {
          me = authenticate(m);
          if (!me) { send(sock, { t: 'error', error: 'auth_failed' }); return sock.close(); }
          if (!sockets.has(me.id)) sockets.set(me.id, new Set());
          sockets.get(me.id).add(sock);
          send(sock, { t: 'welcome', you: me });
          // переподключение: сразу отдать состояние всех комнат, где игрок есть
          for (const st of hub.rooms.values()) if (st.players.some((p) => p.id === me.id)) send(sock, { t: 'snapshot', room: publicView(st) });
          return;
        }
        if (!me) return send(sock, { t: 'error', rid: m.rid, error: 'hello_first' });
        if (m.t === 'create') {
          const st = await hub.createRoom();
          return send(sock, { t: 'created', rid: m.rid, roomId: st.id });
        }
        if (m.t === 'join' || m.t === 'act') {
          const action = m.t === 'join'
            ? { id: `join:${me.id}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`, type: 'join', name: me.name }
            : { ...(m.action || {}) };
          action.by = me.id;   // кто действует — определяет сервер, не клиент
          if (typeof action.id !== 'string' || action.id.length > 80) return send(sock, { t: 'ack', rid: m.rid, ok: false, error: 'bad_action_id' });
          if (action.type === 'tick') return send(sock, { t: 'ack', rid: m.rid, ok: false, error: 'forbidden' });
          if (m.t === 'act') action.id = `${me.id}:${action.id}`;   // id уникален в пределах игрока
          const r = await hub.dispatch(m.roomId, action);
          send(sock, { t: 'ack', rid: m.rid, ok: r.ok, error: r.error, duplicate: !!r.duplicate });
          if (m.t === 'join' && r.ok) { const v = hub.view(m.roomId); if (v) send(sock, { t: 'snapshot', room: v }); }
          return;
        }
      } catch (e) {
        log('ошибка обработки: ' + e.message);
        send(sock, { t: 'error', rid: m.rid, error: 'server_error' });
      }
    });
    sock.on('close', () => { if (me && sockets.has(me.id)) { sockets.get(me.id).delete(sock); if (!sockets.get(me.id).size) sockets.delete(me.id); } });
  });

  await new Promise((ok) => server.listen(port, ok));

  // Один realtime-инстанс (временное ограничение, см. docs/ENVIRONMENTS.md): комнаты
  // загружаются только после получения замка.
  if (store.waitForInstanceLock) {
    await store.waitForInstanceLock({ onWait: () => log('замок занят другим инстансом — ожидание…') });
  }
  await hub.init();
  status = 'ready';
  log('realtime готов: комнат ' + hub.rooms.size);

  let closing = false;
  const api = {
    port: server.address().port, hub,
    get status() { return status; },
    async close() {
      if (closing) return; closing = true;
      status = 'stopping';
      await hub.stop();
      await wsServer.close();
      await new Promise((ok) => server.close(ok));
      await store.close();   // отпускает замок для следующего деплоя
    },
  };
  if (store.on) store.on('lockLost', () => { log('замок потерян — остановка, Railway перезапустит процесс'); status = 'stopping'; hub.stop().finally(() => process.exit(1)); });
  return api;
}

if (require.main === module) {
  startServer({ port: Number(process.env.PORT || 8080), dataDir: process.env.DATA_DIR })
    .then((s) => {
      console.log(`realtime: порт ${s.port}`);
      // Railway при новом деплое шлёт SIGTERM: сохраняем порядок — дождаться очередей,
      // закрыть соединения, отпустить замок, выйти.
      for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => s.close().then(() => process.exit(0), () => process.exit(1)));
    })
    .catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { startServer };
