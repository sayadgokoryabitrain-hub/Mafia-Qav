// Имитация браузерного WebSocket для тестов: ведёт журнал отправленного и позволяет
// «серверу» отвечать. По умолчанию отвечает как apps/realtime (hello → welcome и т.д.).
export function makeFakeWebSocket({ autoServer = true } = {}) {
  const sockets = [];
  const state = { rooms: new Map(), seq: 0 };
  class FakeWS {
    constructor(url) {
      this.url = url; this.readyState = 0; this.sent = [];
      sockets.push(this);
      queueMicrotask(() => { if (this.readyState === 0) { this.readyState = 1; this.onopen && this.onopen(); } });
    }
    send(data) {
      const m = JSON.parse(data); this.sent.push(m);
      if (autoServer) queueMicrotask(() => this._serve(m));
    }
    close() { if (this.readyState === 3) return; this.readyState = 3; this.onclose && this.onclose({ code: 1000 }); }
    serverSend(m) { this.onmessage && this.onmessage({ data: JSON.stringify(m) }); }
    drop() { this.readyState = 3; this.onclose && this.onclose({ code: 1006 }); }
    _serve(m) {
      if (m.t === 'hello') { this.me = m.devId || 'anon'; return this.serverSend({ t: 'welcome', you: { id: this.me, name: m.name || this.me } }); }
      if (m.t === 'create') { const id = 'r' + (++state.seq); state.rooms.set(id, { id, seq: 0, status: 'lobby', phase: null, players: [] }); return this.serverSend({ t: 'created', rid: m.rid, roomId: id }); }
      if (m.t === 'join') {
        const r = state.rooms.get(m.roomId);
        if (!r) return this.serverSend({ t: 'ack', rid: m.rid, ok: false, error: 'no_room' });
        r.players.push({ id: this.me, name: this.me, alive: true }); r.seq += 1;
        this.serverSend({ t: 'ack', rid: m.rid, ok: true });
        return this.serverSend({ t: 'snapshot', room: { ...r } });
      }
      if (m.t === 'act') return this.serverSend({ t: 'ack', rid: m.rid, ok: true, duplicate: false });
    }
  }
  FakeWS.sockets = sockets;
  FakeWS.OPEN = 1;
  return FakeWS;
}
