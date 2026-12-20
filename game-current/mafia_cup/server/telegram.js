// Telegram: проверка входа (Mini App и виджет на сайте), отправка сообщений ботом, TURN Cloudflare.
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const config = require('./config');

function readToken() {
  if (config.botToken) return config.botToken.trim();
  try { return fs.readFileSync(config.botTokenFile, 'utf8').trim(); } catch (e) { return ''; }
}
const TOKEN = readToken();
const bot = { username: process.env.BOT_USERNAME || '', enabled: !!TOKEN };
// Секрет для запросов от Python-бота (тот же расчёт есть в qav/cup.py)
const secret = TOKEN ? crypto.createHash('sha256').update('mafiacup:' + TOKEN).digest('hex') : '';

async function api(method, params) {
  if (!TOKEN) throw new Error('нет токена бота');
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params || {}),
  });
  const j = await r.json();
  if (!j.ok) throw new Error(j.description || 'Telegram API error');
  return j.result;
}

async function init() {
  if (!TOKEN) { console.log('   ⚠️  Токен бота не найден — вход через Telegram выключен (см. config.js)'); return; }
  try {
    const me = await api('getMe');
    bot.username = me.username;
    console.log(`   🤖 Telegram: @${me.username} — вход через Telegram включён`);
  } catch (e) { console.log('   ⚠️  Telegram недоступен:', e.message); }
}

const safeEq = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

// Mini App: строка initData от Telegram.WebApp
function checkInitData(initData, maxAgeSec = 86400) {
  if (!TOKEN || !initData) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');
  const dcs = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(TOKEN).digest();
  const calc = crypto.createHmac('sha256', secret).update(dcs).digest('hex');
  if (!safeEq(calc, hash)) return null;
  const authDate = Number(params.get('auth_date') || 0);
  if (Date.now() / 1000 - authDate > maxAgeSec) return null;
  let user = null;
  try { user = JSON.parse(params.get('user') || 'null'); } catch (e) {}
  if (!user || !user.id) return null;
  return { user, startParam: params.get('start_param') || '' };
}

// Виджет «Войти через Telegram» на сайте
function checkWidget(data, maxAgeSec = 86400) {
  if (!TOKEN || !data || !data.hash) return null;
  const { hash, ...rest } = data;
  const dcs = Object.keys(rest).filter((k) => rest[k] !== undefined && rest[k] !== null).sort().map((k) => `${k}=${rest[k]}`).join('\n');
  const secret = crypto.createHash('sha256').update(TOKEN).digest();
  const calc = crypto.createHmac('sha256', secret).update(dcs).digest('hex');
  if (!safeEq(calc, String(hash))) return null;
  if (Date.now() / 1000 - Number(rest.auth_date || 0) > maxAgeSec) return null;
  return { user: { id: Number(rest.id), first_name: rest.first_name, last_name: rest.last_name, username: rest.username } };
}

function sendMessage(chatId, text, extra = {}) {
  if (!TOKEN || !chatId) return Promise.resolve(null);
  return api('sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true, ...extra })
    .catch((e) => console.error('Telegram sendMessage:', e.message));
}

async function chatTitle(chatId) {
  try { const c = await api('getChat', { chat_id: chatId }); return c.title || ''; } catch (e) { return ''; }
}

// Ссылка, открывающая Mini App (с параметром)
function appLink(startParam = '') {
  if (!bot.username) return '';
  if (config.appLinkMode !== 'direct') return `https://t.me/${bot.username}?start=cup${startParam}`;
  const base = config.appShortName ? `https://t.me/${bot.username}/${config.appShortName}` : `https://t.me/${bot.username}`;
  return startParam ? `${base}?startapp=${encodeURIComponent(startParam)}` : (config.appShortName ? base : `${base}?startapp=play`);
}

// ---------- TURN Cloudflare ----------
let ice = { list: null, until: 0 };
// ключи TURN можно положить в файл mafia_cup/turn_keys.txt: первая строка — Key ID, вторая — API Token
function turnKeys() {
  if (config.cfTurnKeyId && config.cfTurnToken) return [config.cfTurnKeyId, config.cfTurnToken];
  try {
    const lines = fs.readFileSync(path.join(__dirname, '..', 'turn_keys.txt'), 'utf8').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    if (lines.length >= 2) return [lines[0], lines[1]];
  } catch (e) {}
  return null;
}
async function iceServers() {
  const base = config.iceServers;
  const keys = turnKeys();
  if (!keys) { if (!iceServers.warned) { iceServers.warned = true; console.log('   ⚠️  TURN не настроен — игроки с мобильным интернетом могут не слышать друг друга (см. turn_keys.txt)'); } return base; }
  const [keyId, token] = keys;
  if (ice.list && Date.now() < ice.until) return ice.list;
  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${keyId}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: 86400 }),
    });
    const j = await r.json();
    if (!r.ok || !j.iceServers) throw new Error('ответ ' + r.status);
    let servers = Array.isArray(j.iceServers) ? j.iceServers : [j.iceServers];
    // порт 53 браузеры блокируют — убираем, чтобы не ждать таймаут
    servers = servers.filter(Boolean).map((s) => ({ ...s, urls: [].concat(s.urls).filter((u) => !/:53\b/.test(u)) }));
    ice = { list: [...base, ...servers], until: Date.now() + 12 * 3600 * 1000 };
    return ice.list;
  } catch (e) {
    console.error('Cloudflare TURN:', e.message);
    return base;
  }
}

module.exports = { bot, secret, init, checkInitData, checkWidget, sendMessage, chatTitle, appLink, iceServers, api };
