// Клиент realtime-сервера Mafia QAV (протокол apps/realtime/src/server.js).
//
//  - автоматическое переподключение с нарастающей паузой (обрыв сети, смена Wi-Fi ↔ мобильный);
//  - после каждого подключения заново отправляет hello — сервер сразу присылает состояние комнат;
//  - request() ждёт ответ с тем же rid; при обрыве незавершённые запросы отклоняются,
//    а повторная отправка действия с тем же id безопасна (сервер применит его один раз);
//  - если сервер в режиме ожидания (смена деплоя) — повторяет hello через паузу.

export const STATUS = { IDLE: 'idle', CONNECTING: 'connecting', READY: 'ready', OFFLINE: 'offline', CLOSED: 'closed' };

export function createRealtimeClient({
  url,
  hello,                               // () => объект приветствия: { devId, name } или { initData }
  WebSocketImpl = globalThis.WebSocket,
  backoffMs = [500, 1000, 2000, 5000, 10000],
  requestTimeoutMs = 8000,
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id),
} = {}) {
  if (!url) throw new Error('realtime: не задан адрес сервера');
  const listeners = new Map();
  const pending = new Map();           // rid → { resolve, reject, timer }
  const rooms = new Map();             // roomId → последний snapshot
  let ws = null; let status = STATUS.IDLE; let attempt = 0; let retryTimer = null;
  let rid = 0; let wantOpen = false; let me = null;

  const emit = (ev, data) => (listeners.get(ev) || []).forEach((fn) => { try { fn(data); } catch (e) { console.error(e); } });
  const setStatus = (s) => { if (s !== status) { status = s; emit('status', s); } };
  const rawSend = (m) => { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; } return false; };

  function failPending(reason) {
    for (const [, p] of pending) { clearTimer(p.timer); p.reject(new Error(reason)); }
    pending.clear();
  }

  function scheduleReconnect() {
    if (!wantOpen) return;
    const delay = backoffMs[Math.min(attempt, backoffMs.length - 1)];
    attempt += 1;
    retryTimer = setTimer(open, delay);
  }

  function open() {
    retryTimer = null;
    if (!wantOpen) return;
    setStatus(STATUS.CONNECTING);
    let sock;
    try { sock = new WebSocketImpl(url); } catch (e) { setStatus(STATUS.OFFLINE); scheduleReconnect(); return; }
    ws = sock;
    sock.onopen = () => { rawSend({ t: 'hello', ...(hello ? hello() : {}) }); };
    sock.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'welcome') { attempt = 0; me = m.you; setStatus(STATUS.READY); emit('welcome', m.you); return; }
      if (m.t === 'snapshot' && m.room) { rooms.set(m.room.id, m.room); emit('snapshot', m.room); return; }
      if (m.t === 'error' && m.error === 'server_starting' && m.rid == null) {
        setTimer(() => rawSend({ t: 'hello', ...(hello ? hello() : {}) }), 1000); return;
      }
      if (m.rid != null && pending.has(m.rid)) {
        const p = pending.get(m.rid); pending.delete(m.rid); clearTimer(p.timer);
        if (m.t === 'error') p.reject(Object.assign(new Error(m.error), { code: m.error })); else p.resolve(m);
        return;
      }
      if (m.t === 'error') emit('error', m);
    };
    sock.onclose = () => {
      if (ws !== sock) return;
      ws = null; me = null;
      failPending('disconnected');
      if (wantOpen) { setStatus(STATUS.OFFLINE); scheduleReconnect(); } else setStatus(STATUS.CLOSED);
    };
    sock.onerror = () => { /* за ним всегда следует onclose */ };
  }

  return {
    get status() { return status; },
    get me() { return me; },
    room: (id) => rooms.get(id) || null,
    on(ev, fn) {
      if (!listeners.has(ev)) listeners.set(ev, new Set());
      listeners.get(ev).add(fn);
      return () => listeners.get(ev).delete(fn);
    },
    connect() { wantOpen = true; attempt = 0; if (!ws && !retryTimer) open(); },
    disconnect() {
      wantOpen = false;
      if (retryTimer) { clearTimer(retryTimer); retryTimer = null; }
      const s = ws; ws = null; me = null;
      failPending('closed');
      if (s) { try { s.close(1000); } catch { /* уже закрыт */ } }
      setStatus(STATUS.CLOSED);
    },
    request(msg) {
      return new Promise((resolve, reject) => {
        if (status !== STATUS.READY) { reject(new Error('not_ready')); return; }
        const r = ++rid;
        const timer = setTimer(() => { pending.delete(r); reject(new Error('timeout')); }, requestTimeoutMs);
        pending.set(r, { resolve, reject, timer });
        if (!rawSend({ ...msg, rid: r })) { pending.delete(r); clearTimer(timer); reject(new Error('not_ready')); }
      });
    },
    // Действие в комнате. id должен быть уникален для действия: при повторе после обрыва
    // используйте тот же id — сервер не применит его дважды.
    act(roomId, action) { return this.request({ t: 'act', roomId, action }); },
  };
}

export function newActionId() {
  const rnd = (globalThis.crypto && crypto.randomUUID) ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
  return rnd.replace(/-/g, '').slice(0, 24);
}
