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
const ws = require('./ws-lite');
const { FileStore } = require('./store');
const { RoomHub } = require('./hub');
const { makeAuth } = require('./auth');
const { publicView } = require('./room');

const MAX_MSG = 8 * 1024;
const RATE = { perSec: 20 };

async function startServer({ port = 0, dataDir, env = process.env, log = console.log } = {}) {
  const authenticate = makeAuth(env);
  const sockets = new Map();   // playerId → Set<socket>
  const send = (s, m) => { try { s.send(JSON.stringify(m)); } catch (e) {} };

  const hub = new RoomHub({
    store: new FileStore(dataDir || path.join(__dirname, '..', 'data')),
    log,
    onRoomChanged: (st) => {
      const msg = { t: 'snapshot', room: publicView(st) };
      for (const p of st.players) for (const s of sockets.get(p.id) || []) send(s, msg);
    },
  });
  await hub.init();

  const server = http.createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, rooms: hub.rooms.size, uptime: Math.round(process.uptime()) }));
    }
    res.writeHead(404); res.end();
  });

  ws.attach(server, '/ws', (sock) => {
    let me = null; let tokens = RATE.perSec; let last = Date.now();
    sock.on('message', async (raw) => {
      const t = Date.now(); tokens = Math.min(RATE.perSec, tokens + ((t - last) / 1000) * RATE.perSec); last = t;
      if (tokens < 1 || raw.length > MAX_MSG) return send(sock, { t: 'error', error: 'rate_limited' });
      tokens -= 1;
      let m; try { m = JSON.parse(raw); } catch (e) { return; }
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

  const ping = setInterval(() => { for (const set of sockets.values()) for (const s of set) s.ping(); }, 25000);
  await new Promise((ok) => server.listen(port, ok));
  return {
    port: server.address().port, hub,
    async close() {
      clearInterval(ping);
      await hub.stop();
      for (const set of sockets.values()) for (const s of set) s.close();
      await new Promise((ok) => server.close(ok));
    },
  };
}

if (require.main === module) {
  startServer({ port: Number(process.env.PORT || 8080), dataDir: process.env.DATA_DIR })
    .then((s) => console.log(`realtime: порт ${s.port}`))
    .catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { startServer };
