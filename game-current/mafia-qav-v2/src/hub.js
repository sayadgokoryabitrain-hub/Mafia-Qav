'use strict';
// RoomHub — управляет всеми комнатами процесса.
// Правила надёжности:
//  1) Действия одной комнаты выполняются строго по очереди (очередь на комнату) —
//     нет гонок и конфликтующих изменений.
//  2) Состояние сначала сохраняется в хранилище, и только потом уходит игрокам и
//     подтверждается. Если запись не удалась — изменение не применяется.
//  3) Таймер фазы — лишь «будильник». Источник истины — phase.endsAt в сохранённом
//     состоянии. После перезапуска будильники заводятся заново из базы, а просроченные
//     фазы переключаются сразу.
const crypto = require('crypto');
const { createRoom, apply, phaseKey, publicView } = require('./room');

class RoomHub {
  constructor({ store, now = () => Date.now(), onRoomChanged = () => {}, log = () => {} }) {
    this.store = store; this.now = now; this.onRoomChanged = onRoomChanged; this.log = log;
    this.rooms = new Map();    // id → state
    this.queues = new Map();   // id → Promise (очередь действий комнаты)
    this.timers = new Map();   // id → timeout
    this.stopped = false;
  }

  async init() {
    for (const st of await this.store.loadRooms()) {
      this.rooms.set(st.id, st);
      this.schedule(st);
    }
    this.log(`восстановлено комнат: ${this.rooms.size}`);
  }

  async createRoom(settings) {
    const id = 'r' + crypto.randomBytes(5).toString('hex');
    const st = createRoom(id, settings, this.now());
    await this.store.saveRoom(st);
    this.rooms.set(id, st);
    return st;
  }

  get(id) { return this.rooms.get(id) || null; }
  view(id) { const st = this.get(id); return st ? publicView(st) : null; }

  // Поставить действие в очередь комнаты. Возвращает результат apply().
  dispatch(roomId, action) {
    const prev = this.queues.get(roomId) || Promise.resolve();
    const run = prev.then(() => this._run(roomId, action));
    this.queues.set(roomId, run.catch(() => {}));
    return run;
  }

  async _run(roomId, action) {
    const st = this.rooms.get(roomId);
    if (!st) return { ok: false, error: 'no_room' };
    const res = apply(st, action, this.now());
    if (!res.changed) return res;
    await this.store.saveRoom(res.state);   // при ошибке исключение — изменение не применяется
    await this.store.appendEvent(roomId, { t: this.now(), seq: res.state.seq, action });
    this.rooms.set(roomId, res.state);
    this.schedule(res.state);
    this.onRoomChanged(res.state);
    return res;
  }

  schedule(st) {
    clearTimeout(this.timers.get(st.id));
    this.timers.delete(st.id);
    if (this.stopped || st.status !== 'game' || !st.phase) return;
    const key = phaseKey(st);
    const delay = Math.max(0, st.phase.endsAt - this.now());
    const fire = () => this.dispatch(st.id, { id: `tick:${st.id}:${key}`, type: 'tick', phaseKey: key })
      .then((r) => { if (!r.ok && r.error === 'too_early') this.schedule(this.rooms.get(st.id)); })
      .catch((e) => this.log('ошибка тика ' + st.id + ': ' + e.message));
    this.timers.set(st.id, setTimeout(fire, delay));
  }

  // Остановить будильники (перед выключением процесса). Состояние уже в хранилище.
  async stop() {
    this.stopped = true;
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();
    await Promise.all([...this.queues.values()]);
  }
}

module.exports = { RoomHub };
