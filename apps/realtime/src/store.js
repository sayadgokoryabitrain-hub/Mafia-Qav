'use strict';
// Хранилище состояния комнат.
// FileStore — для прототипа и локальной разработки. В тестовой/рабочей среде
// заменяется на PgStore с тем же интерфейсом (см. database/schema/001_init.sql).
// Интерфейс: loadRooms() → [state], createRoom(state), commit(state, { prevSeq, action, at }), close()
const fs = require('fs');
const path = require('path');

class FileStore {
  constructor(dir) {
    this.dir = path.join(dir, 'rooms');
    fs.mkdirSync(this.dir, { recursive: true });
  }

  async loadRooms() {
    const out = [];
    for (const f of fs.readdirSync(this.dir)) {
      if (!f.endsWith('.json')) continue;
      try { out.push(JSON.parse(fs.readFileSync(path.join(this.dir, f), 'utf8'))); }
      catch (e) {
        // повреждённый файл не удаляем — откладываем в сторону для ручного разбора
        fs.renameSync(path.join(this.dir, f), path.join(this.dir, f + '.broken-' + Date.now()));
      }
    }
    return out;
  }

  // Атомарная запись: временный файл + fsync + rename. Сбой посреди записи не портит снимок.
  async saveRoom(state) {
    const file = path.join(this.dir, safe(state.id) + '.json');
    const tmp = file + '.tmp';
    const fd = fs.openSync(tmp, 'w');
    try { fs.writeSync(fd, JSON.stringify(state)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, file);
  }

  async createRoom(state) { return this.saveRoom(state); }

  async loadRoom(id) {
    const f = path.join(this.dir, safe(id) + '.json');
    return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
  }

  // Снимок + запись в журнал. Файловое хранилище — только для разработки и тестов
  // (один процесс), поэтому проверка prevSeq здесь не нужна.
  async commit(state, { action, at }) {
    await this.saveRoom(state);
    await this.appendEvent(state.id, { t: at, seq: state.seq, action });
  }

  async close() {}

  // Журнал принятых действий (append-only) — для разбора споров и восстановления.
  async appendEvent(roomId, event) {
    fs.appendFileSync(path.join(this.dir, safe(roomId) + '.log'), JSON.stringify(event) + '\n');
  }

  async deleteRoom(id) {
    for (const ext of ['.json', '.log']) {
      const f = path.join(this.dir, safe(id) + ext);
      if (fs.existsSync(f)) fs.renameSync(f, f + '.archived-' + Date.now());
    }
  }
}

function safe(id) {
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(String(id))) throw new Error('bad room id');
  return id;
}

module.exports = { FileStore };
