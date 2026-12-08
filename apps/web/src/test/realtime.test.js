import { describe, it, expect } from 'vitest';
import { createRealtimeClient, STATUS, newActionId } from '../lib/realtime.js';
import { makeFakeWebSocket } from './fakeWebSocket.js';

const tick = () => new Promise((r) => setTimeout(r, 0));
function manualTimers() {
  const q = [];
  return {
    setTimer: (fn, ms) => { const t = { fn, ms }; q.push(t); return t; },
    clearTimer: (t) => { const i = q.indexOf(t); if (i >= 0) q.splice(i, 1); },
    q,
    runNext() { const t = q.shift(); t && t.fn(); return t; },
  };
}

describe('realtime-клиент', () => {
  it('после подключения отправляет hello и переходит в ready по welcome', async () => {
    const WS = makeFakeWebSocket();
    const c = createRealtimeClient({ url: 'wss://x/ws', hello: () => ({ devId: 'dev_a', name: 'A' }), WebSocketImpl: WS });
    const seen = []; c.on('status', (s) => seen.push(s));
    c.connect(); await tick(); await tick();
    expect(WS.sockets[0].sent[0]).toEqual({ t: 'hello', devId: 'dev_a', name: 'A' });
    expect(c.status).toBe(STATUS.READY);
    expect(c.me.id).toBe('dev_a');
    expect(seen).toEqual([STATUS.CONNECTING, STATUS.READY]);
  });

  it('request получает ответ с тем же rid; snapshot сохраняется', async () => {
    const WS = makeFakeWebSocket();
    const c = createRealtimeClient({ url: 'wss://x/ws', hello: () => ({ devId: 'dev_a' }), WebSocketImpl: WS });
    c.connect(); await tick(); await tick();
    const { roomId } = await c.request({ t: 'create' });
    const snaps = []; c.on('snapshot', (r) => snaps.push(r));
    const ack = await c.request({ t: 'join', roomId });
    expect(ack.ok).toBe(true);
    await tick();
    expect(snaps[0].players).toHaveLength(1);
    expect(c.room(roomId).seq).toBe(1);
  });

  it('обрыв: незавершённые запросы отклоняются, переподключение с паузой, снова hello', async () => {
    const WS = makeFakeWebSocket({ autoServer: false });
    const timers = manualTimers();
    const c = createRealtimeClient({ url: 'wss://x/ws', hello: () => ({ devId: 'dev_a' }), WebSocketImpl: WS, backoffMs: [100, 200], ...timers });
    c.connect(); await tick();
    WS.sockets[0].serverSend({ t: 'welcome', you: { id: 'dev_a' } });
    const p = c.request({ t: 'create' });
    WS.sockets[0].drop();
    await expect(p).rejects.toThrow('disconnected');
    expect(c.status).toBe(STATUS.OFFLINE);
    const retry = timers.q.find((t) => t.ms === 100);
    expect(retry).toBeTruthy();
    timers.clearTimer(retry); retry.fn(); await tick();
    expect(WS.sockets).toHaveLength(2);
    expect(WS.sockets[1].sent[0].t).toBe('hello');
  });

  it('пауза между попытками растёт и упирается в максимум', async () => {
    class Failing { constructor() { queueMicrotask(() => this.onclose && this.onclose({})); } close() {} }
    const timers = manualTimers();
    const c = createRealtimeClient({ url: 'wss://x/ws', WebSocketImpl: Failing, backoffMs: [100, 200, 400], ...timers });
    c.connect();
    const delays = [];
    for (let i = 0; i < 5; i++) { await tick(); const t = timers.q.find((x) => x.ms); delays.push(t.ms); timers.clearTimer(t); t.fn(); }
    expect(delays).toEqual([100, 200, 400, 400, 400]);
    c.disconnect();
    expect(c.status).toBe(STATUS.CLOSED);
  });

  it('сервер в режиме ожидания (server_starting) — hello повторяется', async () => {
    const WS = makeFakeWebSocket({ autoServer: false });
    const timers = manualTimers();
    const c = createRealtimeClient({ url: 'wss://x/ws', hello: () => ({ devId: 'dev_a' }), WebSocketImpl: WS, ...timers });
    c.connect(); await tick();
    WS.sockets[0].serverSend({ t: 'error', error: 'server_starting' });
    timers.runNext();
    expect(WS.sockets[0].sent.filter((m) => m.t === 'hello')).toHaveLength(2);
    c.disconnect();
  });

  it('disconnect не переподключается; request до готовности отклоняется', async () => {
    const WS = makeFakeWebSocket();
    const c = createRealtimeClient({ url: 'wss://x/ws', WebSocketImpl: WS });
    await expect(c.request({ t: 'create' })).rejects.toThrow('not_ready');
    c.connect(); await tick(); await tick();
    c.disconnect(); await tick();
    expect(WS.sockets).toHaveLength(1);
    expect(c.status).toBe(STATUS.CLOSED);
  });

  it('id действий уникальны', () => {
    const ids = new Set(Array.from({ length: 200 }, newActionId));
    expect(ids.size).toBe(200);
  });
});
