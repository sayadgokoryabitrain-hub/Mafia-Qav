'use strict';
// Аутентификация игрока при подключении.
// - Telegram Mini App: проверка подписи initData (логика перенесена из mafia_cup/server/telegram.js).
// - DEV: вход по произвольному id — ТОЛЬКО для локальных тестов и Preview, запрещён в production.
const crypto = require('crypto');

const safeEq = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

function checkInitData(initData, botToken, maxAgeSec = 86400, nowSec = Date.now() / 1000) {
  if (!botToken || !initData) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');
  const dcs = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const calc = crypto.createHmac('sha256', secret).update(dcs).digest('hex');
  if (!safeEq(calc, hash)) return null;
  if (nowSec - Number(params.get('auth_date') || 0) > maxAgeSec) return null;
  let user = null;
  try { user = JSON.parse(params.get('user') || 'null'); } catch (e) {}
  if (!user || !user.id) return null;
  return { id: 'tg' + user.id, name: [user.first_name, user.last_name].filter(Boolean).join(' ') || user.username || 'Игрок' };
}

function makeAuth(env = process.env) {
  const devAllowed = env.ALLOW_DEV_AUTH === '1';
  if (devAllowed && env.APP_ENV === 'production') throw new Error('ALLOW_DEV_AUTH запрещён в production');
  return function authenticate(hello) {
    if (hello.initData) return checkInitData(hello.initData, env.BOT_TOKEN);
    if (devAllowed && /^dev_[a-zA-Z0-9_]{1,32}$/.test(String(hello.devId || ''))) {
      return { id: hello.devId, name: String(hello.name || hello.devId).slice(0, 32) };
    }
    return null;
  };
}

module.exports = { checkInitData, makeAuth };
