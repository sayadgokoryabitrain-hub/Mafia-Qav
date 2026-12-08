'use strict';
// PgStore — хранилище комнат в PostgreSQL (Neon). Тот же интерфейс, что у FileStore.
//
// Надёжность:
//  * commit() — одна транзакция: UPDATE rooms ... WHERE seq = prevSeq + INSERT room_actions.
//    Если seq в базе другой (кто-то уже изменил комнату) — откат и ошибка ROOM_CONFLICT.
//    Если action_id уже записан — откат (PRIMARY KEY не даст применить ход дважды).
//  * Временные ошибки (обрыв соединения, рестарт Neon, serialization failure) — повтор
//    транзакции с паузой. Если обрыв случился ПОСЛЕ успешного COMMIT, повтор увидит, что
//    комната уже в нужном состоянии и действие записано, и вернёт успех (идемпотентно).
//  * Пул соединений: ограниченный размер, таймауты, ошибки простаивающих соединений
//    не роняют процесс — пул сам заменяет «мёртвые» соединения.
//  * Замок одного инстанса: pg_try_advisory_lock на отдельном ПРЯМОМ соединении
//    (не через пулер Neon — пулер в режиме транзакций не держит сессионные блокировки).
//    Пока замок у другого процесса, этот процесс не трогает комнаты.
const { EventEmitter } = require('events');

const LOCK_KEY = 0x6d716176;   // 'mqav' — ключ advisory-блокировки realtime-сервиса

const TRANSIENT = new Set([
  '57P01', '57P02', '57P03',                   // admin shutdown / crash shutdown / cannot connect now
  '08000', '08001', '08003', '08004', '08006',  // connection exceptions
  '40001', '40P01',                             // serialization failure / deadlock
  'ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'EPIPE', 'ENOTFOUND', 'EAI_AGAIN',
]);
const isTransient = (e) => !!e && (TRANSIENT.has(e.code) || /Connection terminated|timeout exceeded when trying to connect|Client has encountered a connection error/i.test(e.message || ''));

class RoomConflictError extends Error {
  constructor(roomId) { super('room seq conflict: ' + roomId); this.code = 'ROOM_CONFLICT'; }
}

class PgStore extends EventEmitter {
  /**
   * @param {object} o
   * @param {string} o.connectionString  DATABASE_URL (можно через пулер Neon)
   * @param {string} [o.lockConnectionString]  прямое подключение для замка (DATABASE_URL_DIRECT)
   * @param {number} [o.max]  размер пула (по умолчанию 5)
   */
  constructor({ connectionString, lockConnectionString, max = 5, log = () => {}, pg = require('pg'), retries = 3, retryBaseMs = 100 } = {}) {
    super();
    if (!connectionString) throw new Error('DATABASE_URL не задан');
    this.pg = pg; this.log = log; this.retries = retries; this.retryBaseMs = retryBaseMs;
    this.lockConnectionString = lockConnectionString || connectionString;
    this.pool = new pg.Pool({
      connectionString, max,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
      application_name: 'mqav-pool',
    });
    this.pool.on('error', (e) => this.log('pg pool: ошибка простаивающего соединения: ' + e.message));
    this.lockClient = null;
  }

  async _retry(name, fn) {
    for (let attempt = 1; ; attempt++) {
      try { return await fn(attempt); } catch (e) {
        if (!isTransient(e) || attempt > this.retries) throw e;
        const wait = this.retryBaseMs * 3 ** (attempt - 1);
        this.log(`pg ${name}: временная ошибка (${e.code || e.message}), повтор ${attempt}/${this.retries} через ${wait} мс`);
        await new Promise((r) => setTimeout(r, wait));
      }
    }
  }

  async _tx(fn) {
    const c = await this.pool.connect();
    let broken = false;
    try {
      await c.query('BEGIN');
      const r = await fn(c);
      await c.query('COMMIT');
      return r;
    } catch (e) {
      broken = isTransient(e);
      try { await c.query('ROLLBACK'); } catch (e2) { broken = true; }
      throw e;
    } finally {
      c.release(broken);   // «сломанное» соединение выбрасывается из пула
    }
  }

  // ---------- замок одного инстанса ----------

  /** Попытаться взять замок. true — взят; false — занят другим процессом. */
  async tryAcquireInstanceLock() {
    if (this.lockClient) return true;
    const c = new this.pg.Client({ connectionString: this.lockConnectionString, application_name: 'mqav-lock' });
    await c.connect();
    const { rows } = await c.query('SELECT pg_try_advisory_lock($1) AS ok', [LOCK_KEY]);
    if (!rows[0].ok) { await c.end().catch(() => {}); return false; }
    c.on('error', (e) => this._lockLost(e));
    c.on('end', () => this._lockLost(new Error('lock connection ended')));
    this.lockClient = c;
    return true;
  }

  /** Ждать замок (новый деплой ждёт, пока старый процесс завершится). */
  async waitForInstanceLock({ intervalMs = 2000, timeoutMs = 0, onWait = () => {} } = {}) {
    const start = Date.now();
    for (;;) {
      if (await this._retry('lock', () => this.tryAcquireInstanceLock())) return;
      if (timeoutMs && Date.now() - start > timeoutMs) throw new Error('не удалось получить замок realtime-инстанса');
      onWait();
      await new Promise((r) => setTimeout(r, intervalMs));
    }
  }

  _lockLost(e) {
    if (!this.lockClient) return;
    this.lockClient = null;
    this.log('pg: замок инстанса потерян: ' + e.message);
    this.emit('lockLost', e);   // сервер должен немедленно прекратить обработку и перезапуститься
  }

  // ---------- интерфейс хранилища ----------

  async loadRooms() {
    return this._retry('loadRooms', async () => {
      const { rows } = await this.pool.query("SELECT state FROM rooms WHERE status <> 'ended' ORDER BY updated_at");
      return rows.map((r) => r.state);
    });
  }

  async loadRoom(id) {
    return this._retry('loadRoom', async () => {
      const { rows } = await this.pool.query('SELECT state FROM rooms WHERE id = $1', [id]);
      return rows[0] ? rows[0].state : null;
    });
  }

  async createRoom(st) {
    return this._retry('createRoom', () => this.pool.query(
      `INSERT INTO rooms (id, kind, status, seq, phase_ends_at, state) VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO NOTHING`,
      [st.id, st.kind || 'mafia', st.status, st.seq, endsAt(st), st]));
  }

  async commit(st, { prevSeq, action, at }) {
    return this._retry('commit', async (attempt) => {
      try {
        await this._tx(async (c) => {
          const u = await c.query(
            `UPDATE rooms SET state = $2, seq = $3, status = $4, phase_ends_at = $5, updated_at = now()
             WHERE id = $1 AND seq = $6`,
            [st.id, st, st.seq, st.status, endsAt(st), prevSeq]);
          if (u.rowCount !== 1) throw new RoomConflictError(st.id);
          await c.query(
            'INSERT INTO room_actions (room_id, action_id, seq, action, at) VALUES ($1, $2, $3, $4, to_timestamp($5 / 1000.0))',
            [st.id, action.id, st.seq, action, at]);
        });
      } catch (e) {
        // Повторная попытка после обрыва: возможно, первый COMMIT уже прошёл.
        if (attempt > 1 && e.code === 'ROOM_CONFLICT' && await this._alreadyCommitted(st, action)) return;
        throw e;
      }
    });
  }

  async _alreadyCommitted(st, action) {
    const { rows } = await this.pool.query(
      `SELECT r.seq, EXISTS (SELECT 1 FROM room_actions a WHERE a.room_id = r.id AND a.action_id = $2 AND a.seq = r.seq) AS has
       FROM rooms r WHERE r.id = $1`, [st.id, action.id]);
    return !!rows[0] && Number(rows[0].seq) === st.seq && rows[0].has;
  }

  async close() {
    const c = this.lockClient; this.lockClient = null;
    if (c) {
      c.removeAllListeners('end'); c.removeAllListeners('error');
      try { await c.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]); } catch (e) {}
      await c.end().catch(() => {});
    }
    await this.pool.end().catch(() => {});
  }
}

const endsAt = (st) => (st.phase && st.phase.endsAt ? new Date(st.phase.endsAt) : null);

module.exports = { PgStore, RoomConflictError, isTransient, LOCK_KEY };
