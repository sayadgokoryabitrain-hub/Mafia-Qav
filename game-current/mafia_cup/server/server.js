// Mafia QAV — сервер. Запуск: node server.js
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('./config');
const ws = require('./ws');
const shop = require('./shop');
const { Table, CLASSIC_PLAYERS } = require('./game');
const { DurakTable } = require('./durak');
const { BlotTable } = require('./blot');   // «Базар Блот»
const TG = require('./telegram');
// Обновление «Соцсеть»: посты, сторис, подписки (social.js) и боевой пропуск (pass.js) — подключаются ниже, после handlers
const EXT = { xp() {}, summary() { return {}; }, social() { return {}; }, media(p, res) { res.writeHead(404); res.end(); }, onDelete() {}, verifyPendingOf() { return false; }, kq() {}, emblemOf() { return null; } };

const APP_DIR = path.join(__dirname, '..', 'app');
let BUILD = Date.now().toString(36);   // версия файлов игры: меняется при запуске и при каждом обновлении файлов в app/
const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

// ================= База (JSON-файл, не обнуляется при перезапуске) =================
fs.mkdirSync(DATA_DIR, { recursive: true });
let db = { users: {}, invoices: {} };
if (fs.existsSync(DB_FILE)) {
  try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
  catch (e) {
    const bak = DB_FILE + '.broken-' + Date.now();
    fs.copyFileSync(DB_FILE, bak);
    console.error('База повреждена, копия сохранена в', bak);
  }
}
db.dms = db.dms || {};   // личные сообщения: 'id1|id2' → [{f, x, t}]
db.users = db.users || {}; db.invoices = db.invoices || {}; db.clans = db.clans || {}; db.reports = db.reports || [];
db.payments = db.payments || []; db.promos = db.promos || {}; db.adminLog = db.adminLog || []; db.stats = db.stats || { days: {} };
db.staff = db.staff || {}; db.staffLog = db.staffLog || []; db.tickets = db.tickets || {};
db.links = db.links || { telegram: '', instagram: '', wikipedia: '' };   // ссылки на наши Telegram-канал, Instagram и Википедию (Админ-панель → «Соцсети»)
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 1));
    fs.renameSync(tmp, DB_FILE);
  }, 300);
}
// Резервные копии базы: при запуске и каждые 6 часов, хранятся последние 40 (папка data/backups)
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const UA_DIR = path.join(DATA_DIR, 'avatars');   // свои аватарки игроков
fs.mkdirSync(UA_DIR, { recursive: true });
function backupDb() {
  try {
    if (!fs.existsSync(DB_FILE)) return;
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const stamp = new Date(Date.now() + 4 * 3600000).toISOString().slice(0, 16).replace('T', '_').replace(':', '-');
    fs.copyFileSync(DB_FILE, path.join(BACKUP_DIR, `db_${stamp}.json`));
    const files = fs.readdirSync(BACKUP_DIR).filter((f) => f.startsWith('db_')).sort();
    for (const f of files.slice(0, Math.max(0, files.length - 40))) fs.unlinkSync(path.join(BACKUP_DIR, f));
  } catch (e) { console.error('Резервная копия базы:', e.message); }
}
backupDb();
setInterval(backupDb, 6 * 3600000);

const tokenIndex = new Map();
const tgIndex = new Map();   // Telegram id → id игрока
for (const u of Object.values(db.users)) { tokenIndex.set(u.token, u.id); if (u.tgId) tgIndex.set(String(u.tgId), u.id); }
// ---------- Вход по логину и паролю ----------
const loginIndex = new Map();   // логин (в нижнем регистре) → id
for (const u of Object.values(db.users)) if (u.login) loginIndex.set(u.login.toLowerCase(), u.id);
const LOGIN_RE = /^[a-zA-Z0-9_]{3,20}$/;
const pwHash = (pw, salt) => new Promise((ok, no) => crypto.scrypt(String(pw), salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? no(e) : ok(k.toString('hex')))));
async function pwMake(pw) { const s = crypto.randomBytes(16).toString('hex'); return { s, h: await pwHash(pw, s) }; }
async function pwCheck(u, pw) {
  if (!u || !u.pw) return false;
  const h = Buffer.from(await pwHash(pw, u.pw.s), 'hex'), r = Buffer.from(u.pw.h, 'hex');
  return h.length === r.length && crypto.timingSafeEqual(h, r);
}
const pwFails = new Map();   // ip → { n, until }
const regByIp = new Map();   // ip → [время регистраций]
function pwLocked(ip) { const f = pwFails.get(ip); return f && f.until > Date.now(); }
function pwFail(ip) {
  const f = pwFails.get(ip) || { n: 0, until: 0 };
  f.n++; if (f.n >= 5) { f.until = Date.now() + 5 * 60000; f.n = 0; }
  pwFails.set(ip, f);
}
const loginCodes = new Map(); // одноразовые коды «Открыть в браузере»
const webLogins = new Map();  // вход на сайте через бота: код → { until, uid, linkUid, socks }

// Найти или создать игрока по Telegram (cur — гостевой аккаунт, к которому можно привязать)
function tgUpsert(tgUser, cur) {
  const tid = String(tgUser.id);
  let u;
  if (tgIndex.has(tid)) u = db.users[tgIndex.get(tid)];
  else if (cur && !cur.tgId) u = cur;
  else u = newUser(clean([tgUser.first_name, tgUser.last_name].filter(Boolean).join(' '), 20) || 'Игрок', AVATARS[Math.floor(Math.random() * AVATARS.length)]);
  u.tgId = Number(tgUser.id); u.tgUsername = tgUser.username || null;
  tgIndex.set(tid, u.id); save();
  return u;
}

const now = () => Date.now();
const rid = (n = 8) => crypto.randomBytes(n).toString('hex');
const clean = (s, max) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);
const AVATARS = ['a1', 'a2', 'a3', 'a4'];   // реалистичные портреты: app/av/a1..a4.webp

// Миграция старых аккаунтов (эмодзи-аватары → новые)
for (const u of Object.values(db.users)) {
  if (!AVATARS.includes(u.avatar) && !String(u.avatar || '').startsWith('u:')) { const n = parseInt(String(u.avatar || '').slice(1), 10); u.avatar = n > 0 ? AVATARS[(n - 1) % AVATARS.length] : 'a1'; }
  if (u.clan === undefined) u.clan = null;
  if (!u.inbox) u.inbox = [];
  if (!u.blocked) u.blocked = [];
  if (!u.gifts) u.gifts = [];
  if (!u.friends) u.friends = [];
  if (!u.fReqIn) u.fReqIn = [];
  if (!u.fReqOut) u.fReqOut = [];
  if (!u.dmUnread) u.dmUnread = {};
  if (u.kozyri === undefined) u.kozyri = 0;
  if (!u.dBacks) u.dBacks = ['classic'];
}
for (const c of Object.values(db.clans)) { if (c.bank === undefined) c.bank = 0; if (c.xp === undefined) c.xp = 0; }

// ---------- Новый год: день, задания, квест ----------
const dayKey = (t = now()) => new Date(t + 4 * 3600000).toISOString().slice(0, 10);
function hashStr(str) { let h = 0; for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); }
function userTasks(u) {
  const d = dayKey();
  if (!u.tasks || u.tasks.day !== d) {
    const pool = [...shop.tasks]; const pick = [];
    let h = hashStr(u.id + d);
    while (pick.length < 3 && pool.length) { pick.push(pool.splice(h % pool.length, 1)[0].id); h = Math.floor(h / 7) + 13; }
    u.tasks = { day: d, ids: pick, progress: {}, claimed: [] };
  }
  return u.tasks;
}
function taskProgress(u, kind, n = 1) {
  const tk = userTasks(u);
  let done = false;
  for (const id of tk.ids) {
    const def = shop.tasks.find((x) => x.id === id);
    if (def && def.kind === kind && !tk.claimed.includes(id)) {
      const before = tk.progress[id] || 0;
      tk.progress[id] = Math.min(def.goal, before + n);
      if (before < def.goal && tk.progress[id] >= def.goal) done = def;
    }
  }
  if (done) sendTo(u.id, { type: 'toast', text: `Задание выполнено: «${done.text}». Забери награду в разделе «Ёлка»` });
}
// ---------- Ивент «Наряди ёлку» ----------
const TE = shop.tree;
const treeActive = () => now() < Date.parse(TE.until);
// ---------- Ёлка v2: растёт, игрушки улучшаются до 50 уровня ----------
// Игрушка: { k: ключ, d: вид (TE.decor), l: уровень 1–50, c: цвет или null (родной) }.
// Две одинаковые (вид + уровень + цвет) → одна на уровень выше. Ёлка набирает рост (опыт) и становится больше — больше мест.
const TREE_MAX_LVL = 30, DECOR_MAX_LVL = 50;
const treeNeed = (l) => 50 + l * 30;                                    // опыта до следующего роста
const treeSlotsN = (l) => Math.min(60, 12 + (l - 1) * 2);               // мест на ветках
const treeUnderN = (l) => Math.min(9, 3 + Math.floor((l - 1) / 4));     // мест под ёлкой
const newKey = () => crypto.randomBytes(5).toString('hex');
function userTree(u) {
  if (!u.tree) u.tree = { paint: 'green', paints: ['green'], top: null, slots: Array(12).fill(null), under: [null, null, null], inv: {}, likes: 0 };
  const t = u.tree;
  if (t.v !== 2) {   // перенос старой ёлки: каждая игрушка становится предметом 1-го уровня
    const items = [];
    const mk = (d) => { const it = { k: newKey(), d, l: 1, c: null }; items.push(it); return it.k; };
    for (const [d, n] of Object.entries(t.inv || {})) for (let q = 0; q < n; q++) mk(d);
    t.top = t.top ? mk(t.top) : null;
    t.slots = (t.slots || []).map((d) => (d ? mk(d) : null));
    t.under = (t.under || []).map((d) => (d ? mk(d) : null));
    t.items = items; t.inv = {}; t.lvl = 1; t.xp = 0; t.v = 2;
  }
  while (t.slots.length < treeSlotsN(t.lvl)) t.slots.push(null);
  while (t.under.length < treeUnderN(t.lvl)) t.under.push(null);
  return t;
}
const itemOf = (t, k) => (k ? t.items.find((x) => x.k === k) : null);
const decorBase = (d) => TE.decor.find((x) => x.id === d)?.pts || 0;
function itemPts(it) {
  if (!it) return 0;
  const col = TE.colors.find((c) => c.id === it.c);
  return Math.round(decorBase(it.d) * it.l * (1 + (it.l - 1) * 0.1) * (col && col.bonus ? 1 + col.bonus : 1));
}
const placedKeys = (t) => [t.top, ...t.slots, ...t.under].filter(Boolean);
function treeScore(t) {
  if (t.v !== 2) return 0;
  const placed = placedKeys(t).map((k) => itemOf(t, k)).filter(Boolean);
  const paint = TE.paints.find((p) => p.id === t.paint)?.pts || 0;
  return placed.reduce((a, it) => a + itemPts(it), 0) + paint + new Set(placed.map((x) => x.d)).size * TE.varietyBonus + (t.likes || 0) * TE.likePts + (t.lvl - 1) * 25;
}
function treeGrow(u, xp) {
  const t = userTree(u); let up = 0;
  t.xp += xp;
  while (t.lvl < TREE_MAX_LVL && t.xp >= treeNeed(t.lvl)) { t.xp -= treeNeed(t.lvl); t.lvl += 1; up++; }
  if (t.lvl >= TREE_MAX_LVL) t.xp = Math.min(t.xp, treeNeed(t.lvl));
  userTree(u);
  if (up) sendTo(u.id, { type: 'toast', text: `🎄 Ёлка выросла! Рост ${t.lvl} — больше мест для игрушек` });
  return up;
}
function unplace(t, k) {
  if (t.top === k) t.top = null;
  t.slots = t.slots.map((x) => (x === k ? null : x));
  t.under = t.under.map((x) => (x === k ? null : x));
}
function pickWeighted(list) {
  const total = list.reduce((a, x) => a + x.w, 0);
  let r = crypto.randomInt(total);
  for (const x of list) { r -= x.w; if (r < 0) return x; }
  return list[0];
}
// дроп: игрушка или (иногда) краска
function treeDrop(u) {
  const t = userTree(u);
  if (crypto.randomInt(100) < TE.paintChance) {
    const p = pickWeighted(TE.paints.filter((x) => x.w > 0));
    if (!t.paints.includes(p.id)) { t.paints.push(p.id); return { paint: p.id, name: `краска «${p.name}»` }; }
  }
  const d = pickWeighted(TE.decor);
  t.items.push({ k: newKey(), d: d.id, l: 1, c: null });
  t.xp += 5;   // каждая находка немного растит ёлку
  while (t.lvl < TREE_MAX_LVL && t.xp >= treeNeed(t.lvl)) { t.xp -= treeNeed(t.lvl); t.lvl += 1; }
  userTree(u);
  return { decor: d.id, name: d.name, rarity: d.rarity };
}
function treePublic(u) {
  const t = userTree(u);
  const pub = (k) => { const it = itemOf(t, k); return it ? { d: it.d, l: it.l, c: it.c } : null; };
  return { v: 2, paint: t.paint, top: pub(t.top), slots: t.slots.map(pub), under: t.under.map(pub), likes: t.likes || 0, score: treeScore(t), lvl: t.lvl };
}
function treeTop(n = 50) {
  return Object.values(db.users).filter((x) => x.tree && (userTree(x), treeScore(x.tree) > 0))
    .sort((a, b) => treeScore(b.tree) - treeScore(a.tree)).slice(0, n)
    .map((x) => ({ ...publicCard(x.id), tree: treePublic(x) }));
}
function finishTreeEvent() {
  if (db.treeEventDone || treeActive()) return;
  db.treeEventDone = true;
  const top = treeTop(100).filter((x) => !x.admin).slice(0, 10);   // админ в призах не участвует
  top.forEach((row, i) => {
    const place = i + 1, prize = TE.prizes.find((p) => place >= p.places[0] && place <= p.places[1]);
    const u = db.users[row.id]; if (!u || !prize) return;
    u.coins += prize.coins;
    u.badges = u.badges || [];
    if (!u.badges.some((b) => b.id === prize.badge)) u.badges.push({ id: prize.badge, name: prize.name, kind: prize.kind, place, t: now() });
    notify(row.id, `Ивент «Наряди ёлку» завершён! Твоя ёлка на ${place} месте: +${prize.coins} коинов и эмблема «${prize.name}»`);
  });
  db.tour.history.unshift({ type: 'tree', id: 'Ёлки 2027', top: top.slice(0, 3).map((x) => ({ name: x.name, pts: x.tree.score })) });
  save();
}

function clanLevel(c) { let l = 1; shop.clanLevels.forEach((x, i) => { if ((c.xp || 0) >= x) l = i + 1; }); return l; }
function giveGift(u, giftId, fromName) {
  if (!u.gifts) u.gifts = [];
  u.gifts.unshift({ g: giftId, from: fromName, t: now() });
  u.gifts = u.gifts.slice(0, 100);
  u.giftsCount = (u.giftsCount || 0) + 1;
}

function newUser(name, avatar) {
  const id = rid(6);
  const u = {
    id, token: rid(24), name, avatar: AVATARS.includes(avatar) ? avatar : AVATARS[0],
    coins: config.startCoins, vipUntil: 0, rating: 1000, games: 0, wins: 0,
    frames: [], frame: null, roleCards: { mafia: 0, sheriff: 0, doctor: 0 }, created: now(),
    clan: null, inbox: [], blocked: [], gifts: [], friends: [], fReqIn: [], fReqOut: [], dmUnread: {}, agreed: false, tgId: null, tgUsername: null, bannedUntil: 0,
  };
  db.users[id] = u; tokenIndex.set(u.token, id); save();
  return u;
}
const isVip = (u) => u && u.vipUntil > now();
// ---------- Энергия ----------
const EN = () => shop.energy;
const energyUnlimited = (u) => isVip(u) || isStaff(u);
function energyOf(u) {   // пересчёт восстановления; возвращает текущую энергию
  const max = EN().max, step = EN().regenMin * 60000;
  if (u.energy === undefined) { u.energy = max; u.energyAt = now(); }
  if (u.energy >= max) { u.energyAt = now(); return u.energy; }
  const got = Math.floor((now() - (u.energyAt || now())) / step);
  if (got > 0) { u.energy = Math.min(max, u.energy + got); u.energyAt = u.energy >= max ? now() : u.energyAt + got * step; }
  return u.energy;
}
function energyInfo(u) {
  const e = energyOf(u), max = EN().max;
  return { energy: e, energyMax: max, energyUnlimited: energyUnlimited(u), energyNext: e >= max ? 0 : Math.max(0, (u.energyAt || now()) + EN().regenMin * 60000 - now()) };
}
// ---------- Сердца «Пиратского клада» ----------
const HE = () => shop.match3.hearts;
function heartsOf(u) {
  const max = HE().max, step = HE().regenMin * 60000;
  if (u.hearts === undefined) { u.hearts = max; u.heartsAt = now(); }
  if (u.hearts >= max) { u.heartsAt = now(); return u.hearts; }
  const got = Math.floor((now() - (u.heartsAt || now())) / step);
  if (got > 0) { u.hearts = Math.min(max, u.hearts + got); u.heartsAt = u.hearts >= max ? now() : u.heartsAt + got * step; }
  return u.hearts;
}
function heartsInfo(u) {
  const h = heartsOf(u), max = HE().max;
  return { hearts: h, heartsMax: max, heartsUnlimited: false /* Premium Мафии на «Пиратский клад» не влияет */, heartsNext: h >= max ? 0 : Math.max(0, (u.heartsAt || now()) + HE().regenMin * 60000 - now()) };
}
function addHearts(u, n) { heartsOf(u); u.hearts = Math.min(HE().max, u.hearts + n); if (u.hearts >= HE().max) u.heartsAt = now(); }
const m3Sessions = new Map();   // uid -> { level, extra, at }
function addEnergy(u, n) { energyOf(u); u.energy = Math.min(EN().max, u.energy + n); if (u.energy >= EN().max) u.energyAt = now(); }
const isAdmin = (u) => !!(u && u.tgId && config.adminTgIds.map(String).includes(String(u.tgId)));   // владелец проекта

// ---------- Команда проекта: роли и права ----------
const ROLES = {
  owner:   { name: 'Владелец проекта',      rank: 100 },
  head:    { name: 'Главный администратор', rank: 80 },
  cur_inv: { name: 'Куратор следователей',  rank: 60 },
  cur_sup: { name: 'Куратор поддержки',     rank: 60 },
  inv:     { name: 'Следователь',           rank: 40 },
  sup:     { name: 'Техподдержка',          rank: 40 },
};
const PERMS = {
  head:    ['stats', 'reports', 'warn', 'kick', 'mute', 'ban', 'banLong', 'unban', 'spectate', 'tickets', 'ticketsAll', 'staff', 'staffLog'],
  cur_inv: ['stats', 'reports', 'warn', 'kick', 'mute', 'ban', 'unban', 'spectate', 'staff', 'staffLog'],
  cur_sup: ['stats', 'tickets', 'ticketsAll', 'staff', 'staffLog'],
  inv:     ['reports', 'warn', 'kick', 'mute', 'spectate'],
  sup:     ['tickets'],
};
// кого какая роль может назначать/снимать
const ASSIGN = { owner: ['head', 'cur_inv', 'cur_sup', 'inv', 'sup'], head: ['cur_inv', 'cur_sup', 'inv', 'sup'], cur_inv: ['inv'], cur_sup: ['sup'] };
function roleOf(u) { if (!u) return null; if (isAdmin(u)) return 'owner'; const r = db.staff && db.staff[u.id]; return r && ROLES[r] ? r : null; }
// ---------- Свои роли владельца (менеджер, модератор и т.д.) ----------
const ALL_PERMS = ['stats', 'reports', 'warn', 'kick', 'mute', 'ban', 'banLong', 'unban', 'spectate', 'tickets', 'ticketsAll', 'staff', 'staffLog'];
const BASE_ROLES = Object.keys(ROLES);
db.customRoles = db.customRoles || {};
function applyCustomRoles() {
  for (const id of Object.keys(ROLES)) if (!BASE_ROLES.includes(id)) { delete ROLES[id]; delete PERMS[id]; }
  ASSIGN.owner = ASSIGN.owner.filter((r) => BASE_ROLES.includes(r));
  for (const [id, r] of Object.entries(db.customRoles)) {
    ROLES[id] = { name: r.name, rank: r.rank, badge: r.badge, color: r.color, custom: true };
    PERMS[id] = (r.perms || []).filter((p) => ALL_PERMS.includes(p));
    ASSIGN.owner.push(id);
  }
  ASSIGN.owner.sort((a, b) => ROLES[b].rank - ROLES[a].rank);
}
applyCustomRoles();
const rolesPublic = () => Object.fromEntries(Object.entries(ROLES).map(([id, r]) => [id, { name: r.name, rank: r.rank, badge: r.badge || null, color: r.color || null, custom: !!r.custom, perms: PERMS[id] || [] }]));
function can(u, perm) { const r = roleOf(u); if (!r) return false; if (r === 'owner') return true; return (PERMS[r] || []).includes(perm); }
const isStaff = (u) => !!roleOf(u);
function staffLog(u, text) { db.staffLog.unshift({ t: now(), by: u.name, role: roleOf(u), text }); db.staffLog = db.staffLog.slice(0, 500); }
// Telegram-аккаунт админа для кнопки «Написать администратору»
function adminContact() {
  if (config.adminUsername) return config.adminUsername.replace(/^@/, '');
  const a = Object.values(db.users).find((x) => x.tgId && config.adminTgIds.map(String).includes(String(x.tgId)) && x.tgUsername);
  return a ? a.tgUsername : '';
}
function adminLog(admin, text) { db.adminLog.unshift({ t: now(), by: admin.name, text }); db.adminLog = db.adminLog.slice(0, 300); }
const isBanned = (u) => u && (u.bannedUntil === -1 || u.bannedUntil > now());
const clanOf = (u) => (u && u.clan && db.clans[u.clan]) || null;
// Рамка, которую реально можно носить (premium — только пока активна подписка)
const wornFrame = (u) => (u.frame === 'premium' && !isVip(u) ? null : u.frame);

function privateUser(u) {
  const c = clanOf(u);
  const frames = [...u.frames];
  if (isVip(u)) frames.push('premium');
  return {
    id: u.id, name: u.name, avatar: u.avatar, coins: u.coins, diamonds: u.diamonds || 0, vip: isVip(u), vipUntil: u.vipUntil,
    rating: u.rating, games: u.games, wins: u.wins, frames, frame: wornFrame(u), roleCards: u.roleCards,
    clan: c ? { id: c.id, name: c.name, tag: c.tag, emblem: c.emblem, color: c.color, owner: c.owner === u.id } : null,
    tg: u.tgId ? { username: u.tgUsername } : null, login: u.login || null, hasPw: !!u.pw, agreed: !!u.agreed, blocked: u.blocked, admin: isAdmin(u), role: roleOf(u),
    perms: roleOf(u) === 'owner' ? ['all'] : (PERMS[roleOf(u)] || []), mutedUntil: u.mutedUntil || 0,
    warnings: (u.warnings || []).filter((w) => now() - w.t < 30 * 86400000).length,
    donor: (u.donatedUsd || 0) > 0 && !isAdmin(u), donorPlace: sponsorPlace(u.id), donatedUsd: u.donatedUsd || 0,
    verified: !!u.verified, verifyPending: EXT.verifyPendingOf(u.id),
    nickFx: nickFxOf(u), nickFxUntil: nickFxOf(u) ? u.nickFx.until : 0,
    gifts: (u.gifts || []).slice(0, 40), giftsCount: u.giftsCount || 0,
    freeSpin: (u.lastFreeSpin || '') !== dayKey(), spins: u.spins || 0,
    quest: { games: u.nyGames || 0, claimed: !!u.questClaimed },
    badges: u.badges || [],
    ...energyInfo(u),
    ...heartsInfo(u), m3Level: u.m3Level || 1, m3Stars: u.m3Stars || {}, m3Score: u.m3Score || {},
    kozyri: u.kozyri || 0, dBacks: u.dBacks || ['classic'], dBack: u.dBack || 'classic', dGames: u.dGames || 0, dWins: u.dWins || 0, dFools: u.dFools || 0, bGames: u.bGames || 0, bWins: u.bWins || 0,
    friendReqs: (u.fReqIn || []).length, dmUnread: Object.values(u.dmUnread || {}).reduce((a, b) => a + b, 0),
    following: (u.following || []).length, ...EXT.summary(u),
  };
}

// ================= Турниры =================
// Неделя: с понедельника 00:00 по Еревану (UTC+4). Месяц — календарный.
const TZ = 4 * 3600000;
function weekKey(t = now()) {
  const d = new Date(t + TZ);
  const day = (d.getUTCDay() + 6) % 7; // 0 = понедельник
  const mon = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
  return mon.toISOString().slice(0, 10);
}
function weekEnds() { return Date.parse(weekKey() + 'T00:00:00Z') - TZ + 7 * 86400000; }
function monthKey(t = now()) { return new Date(t + TZ).toISOString().slice(0, 7); }
function monthEnds() {
  const d = new Date(now() + TZ);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) - TZ;
}
db.tour = db.tour || { week: weekKey(), month: monthKey(), solo: {}, clans: {}, history: [] };

function notify(uid, text) {
  const u = db.users[uid]; if (!u) return;
  if (clients.has(uid)) sendTo(uid, { type: 'notice', text });
  else u.inbox.push({ t: now(), text });
  if (u.tgId) TG.sendMessage(u.tgId, '🏆 <b>Mafia QAV</b>\n' + text.replace(/[<>&]/g, ''));
  sendMe(uid);
}

function soloTop(n = 50) {
  return Object.entries(db.tour.solo).filter(([id]) => db.users[id])
    .sort((a, b) => b[1].pts - a[1].pts || b[1].wins - a[1].wins).slice(0, n)
    .map(([id, s]) => ({ ...publicCard(id), pts: s.pts, wins: s.wins, games: s.games }));
}
function clanTop(n = 50) {
  return Object.values(db.clans)
    .map((c) => ({ id: c.id, name: c.name, tag: c.tag, emblem: c.emblem, color: c.color, members: c.members.length, pts: db.tour.clans[c.id] || 0, level: clanLevel(c) }))
    .sort((a, b) => b.pts - a.pts || b.members - a.members).slice(0, n);
}

const CUPS = [{ kind: 'gold', name: 'Золотой кубок' }, { kind: 'silver', name: 'Серебряный кубок' }, { kind: 'bronze', name: 'Бронзовый кубок' }];
function rollover() {
  const mk = monthKey();
  // Кубок месяца (раньше был еженедельный): топ-3 получают кубок навсегда в профиль и алмазы
  if (db.tour.month !== mk) {
    const top = soloTop(3).filter((x) => x.pts > 0);
    top.forEach((p, i) => {
      const u = db.users[p.id]; const prize = shop.tour.monthPrizes[i];
      u.diamonds = (u.diamonds || 0) + prize;
      const cup = CUPS[i];
      u.badges = u.badges || [];
      u.badges.push({ id: 'cup_' + db.tour.month + '_' + (i + 1), name: `${cup.name} · ${db.tour.month}`, kind: cup.kind, cup: true, place: i + 1, t: now() });
      if (i === 0 && !u.frames.includes('champion')) u.frames.push('champion');
      notify(p.id, `Кубок месяца: ты занял ${i + 1} место! ${cup.name} и +${prize} 💎${i === 0 ? ' и Рамка чемпиона' : ''}`);
    });
    db.tour.history.unshift({ type: 'month', id: db.tour.month, top: top.map((p) => ({ name: p.name, avatar: p.avatar, pts: p.pts })) });
    db.tour.solo = {};
  }
  if (db.tour.month !== mk) {
    const top = clanTop(3).filter((c) => c.pts > 0);
    top.forEach((c, i) => {
      const prize = shop.tour.clanPrizes[i];
      for (const mid of db.clans[c.id].members) {
        db.users[mid].coins += prize;
        if (i === 0) { const x = db.users[mid]; x.badges = x.badges || []; x.badges.push({ id: 'cup_clan_' + db.tour.month, name: `Бриллиантовый кубок клана · ${db.tour.month}`, kind: 'diamond', cup: true, place: 1, t: now() }); }
        notify(mid, `Клановый турнир: клан [${c.tag}] занял ${i + 1} место! +${prize} коинов каждому`);
      }
    });
    db.tour.history.unshift({ type: 'clan', id: db.tour.month, top: top.map((c) => ({ name: c.name, tag: c.tag, pts: c.pts })) });
    db.tour.month = mk; db.tour.clans = {};
  }
  db.tour.history = db.tour.history.slice(0, 20);
  finishTreeEvent();
  save();
}
setInterval(rollover, 60000);

// место в топе спонсоров (владелец не участвует); пересчёт не чаще раза в 20 секунд
let _spRanks = null, _spAt = 0;
function sponsorPlace(uid) {
  if (!_spRanks || Date.now() - _spAt > 20000) {
    _spRanks = new Map(Object.values(db.users).filter((x) => (x.donatedUsd || 0) > 0 && !isAdmin(x))
      .sort((a, b) => b.donatedUsd - a.donatedUsd).map((x, i) => [x.id, i + 1]));
    _spAt = Date.now();
  }
  return _spRanks.get(uid) || null;
}
const nickFxOf = (u) => (u && u.nickFx && u.nickFx.until > Date.now() ? u.nickFx.id : null);
function publicCard(id) {
  const u = db.users[id] || {};
  const c = clanOf(u);
  return { id, name: u.name, avatar: u.avatar, frame: u.frame ? wornFrame(u) : null, vip: isVip(u), rating: u.rating, clanTag: c ? c.tag : null, clanLevel: c ? clanLevel(c) : 0, admin: isAdmin(u), role: roleOf(u), donor: (u.donatedUsd || 0) > 0 && !isAdmin(u), donorPlace: sponsorPlace(id), nickFx: nickFxOf(u), verified: !!u.verified, emblem: EXT.emblemOf(u) };
}

// ================= Подключения =================
const clients = new Map(); // userId → Set(socket)
const where = new Map();   // userId → tableId
const tables = new Map();
const dtables = new Map();   // столы «Дурака» (id начинается с d_)
const anyTable = (tid) => tables.get(tid) || dtables.get(tid);
const spectating = new Map(); // id сотрудника → id стола, за которым он наблюдает
function stopSpectate(uid) {
  const tid = spectating.get(uid); if (!tid) return;
  spectating.delete(uid);
  const t = tables.get(tid); if (t) { t.spectators.delete(uid); t.broadcast(); }
}

function send(sock, msg) { sock.send(JSON.stringify(msg)); }
function sendTo(uid, msg) { const s = clients.get(uid); if (s) for (const c of s) send(c, msg); }
function sendMe(uid) { const u = db.users[uid]; if (u) sendTo(uid, { type: 'me', user: privateUser(u) }); }
function dropCustomAvatar(u) {
  const a = String(u.avatar || '');
  if (a.startsWith('u:') && /^[a-z0-9_]+\.(jpg|webp)$/.test(a.slice(2))) fs.unlink(path.join(UA_DIR, a.slice(2)), () => {});
}
function broadcastAll(msg) { for (const uid of clients.keys()) sendTo(uid, msg); }

// ================= Тестовые боты (только для владельца и главного администратора) =================
const BOTS = new Map();   // id → { name, avatar }
const isBot = (id) => typeof id === 'string' && id.startsWith('bot_');
const BOT_NAMES = ['Арам', 'Гор', 'Ани', 'Нарек', 'Лилит', 'Давид', 'Мари', 'Тигран', 'Сона', 'Карен', 'Ева', 'Артур', 'Нонна', 'Самвел', 'Мане'];
const canBots = (u) => ['owner', 'head'].includes(roleOf(u));

const hub = {
  isBot,
  name: (id) => (isBot(id) ? (BOTS.get(id) || {}).name || '🤖 Бот' : db.users[id] ? db.users[id].name : '???'),
  isVip: (id) => !isBot(id) && !!isVip(db.users[id]),
  isAdmin: (id) => !isBot(id) && isAdmin(db.users[id]),
  seesRoles: (id) => ['owner', 'head'].includes(roleOf(db.users[id])),   // наблюдая за столом, роли видят только владелец и главный администратор
  publicUser: (id) => (isBot(id)
    ? { id, name: (BOTS.get(id) || {}).name || '🤖 Бот', avatar: (BOTS.get(id) || {}).avatar || 'a1', frame: null, vip: false, rating: 1000, clanTag: null, clanLevel: 0, admin: false, role: null, donor: false, bot: true }
    : publicCard(id)),
  sendTo,
  energyOk: (id) => { const u = db.users[id]; return !u || energyUnlimited(u) || energyOf(u) >= 1; },
  spendEnergy: (id) => { const u = db.users[id]; if (!u || energyUnlimited(u)) return; energyOf(u); if (u.energy >= EN().max) u.energyAt = now(); u.energy = Math.max(0, u.energy - 1); save(); sendMe(id); },
  hasRoleCard: () => false,   // карты ролей отключены
  useRoleCard: (id, r) => { db.users[id].roleCards[r]--; save(); sendMe(id); },
  leftTable: (uid, tid) => { if (where.get(uid) === tid) where.delete(uid); cleanupTable(tid); },
  tablesChanged: () => broadcastTables(),
  cardBack: (id) => (db.users[id] && db.users[id].dBack) || 'classic',
  // боты для «Базар Блота» (может добавить любой создатель стола; игра с ботами — без наград)
  makeBot: (usedNames = []) => {
    const free = BOT_NAMES.filter((n) => !usedNames.includes('🤖 ' + n));
    const id = 'bot_' + rid(6);
    BOTS.set(id, { name: '🤖 ' + (free[Math.floor(Math.random() * free.length)] || 'Бот ' + (usedNames.length + 1)), avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)] });
    return id;
  },
  dropBot: (id) => BOTS.delete(id),
  // награды «Базар Блота»: победившая сторона — 15 козырей, остальные — 5 (Premium ×2)
  blotReward: (results) => {
    for (const r of results) {
      const u = db.users[r.id]; if (!u) continue;
      let k = r.won ? 15 : 5;
      if (isVip(u)) k *= 2;
      r.kozyri = k;
      u.kozyri = (u.kozyri || 0) + k;
      u.bGames = (u.bGames || 0) + 1;
      if (r.won) { u.bWins = (u.bWins || 0) + 1; taskProgress(u, 'wins'); }
      taskProgress(u, 'games');
      EXT.xp(u, shop.pass.xp.durak + (r.won ? shop.pass.xp.durakWin : 0));
      EXT.kq(u, null);
      sendTo(u.id, { type: 'toast', text: r.won ? `Победа в блоте! +${k} козырей` : `Блот окончен. +${k} козырей` });
      sendMe(u.id);
    }
    save();
    return results;
  },
  // награды «Дурака»: первый вышедший — 15 козырей, остальные не-дураки — 10, дурак — 0 (Premium ×2)
  durakReward: (results) => {
    const R = shop.durak.reward;
    for (const r of results) {
      const u = db.users[r.id]; if (!u) continue;
      let k = r.durak ? R.durak : r.place === 1 ? R.first : R.other;
      if (isVip(u)) k *= 2;
      r.kozyri = k;
      u.kozyri = (u.kozyri || 0) + k;
      u.dGames = (u.dGames || 0) + 1;
      if (r.place === 1 && !r.durak) { u.dWins = (u.dWins || 0) + 1; taskProgress(u, 'wins'); }
      if (r.durak) u.dFools = (u.dFools || 0) + 1;
      taskProgress(u, 'games');
      EXT.xp(u, shop.pass.xp.durak + (r.place === 1 && !r.durak ? shop.pass.xp.durakWin : 0));
      EXT.kq(u, null);
      sendMe(u.id);
    }
    save();
    return results;
  },
  reward: (results) => {
    if (results.some((r) => isBot(r.id))) {   // игра с тестовыми ботами — без наград, рейтинга и статистики
      for (const r of results) if (!isBot(r.id)) sendTo(r.id, { type: 'toast', text: 'Тестовая игра с ботами — без наград и рейтинга' });
      return;
    }
    const st = db.stats.days[dayKey()] || (db.stats.days[dayKey()] = { games: 0, players: 0 });
    st.games += 1; st.players += results.length;
    for (const r of results) {
      const u = db.users[r.id]; if (!u) continue;
      // награда за победу зависит от роли: Дон 3, Мафия 2, Шериф 3, Доктор 2, Мирный 1; поражение — 0
      const ROLE_COINS = { don: 3, mafia: 2, sheriff: 3, doctor: 2, civilian: 1 };
      let coins = r.won ? ROLE_COINS[r.role] || 1 : 0;
      if (isVip(u)) coins *= 2;
      u.coins += coins; u.games += 1;
      if (r.won) u.wins += 1;
      u.rating = Math.max(0, u.rating + (r.won ? 25 : -10));
      // очки турниров
      const pts = r.won ? shop.tour.pointsWin : shop.tour.pointsLoss;
      const s = db.tour.solo[u.id] || (db.tour.solo[u.id] = { pts: 0, wins: 0, games: 0 });
      s.pts += pts; s.games += 1; if (r.won) s.wins += 1;
      if (clanOf(u)) db.tour.clans[u.clan] = (db.tour.clans[u.clan] || 0) + pts;
      taskProgress(u, 'games'); if (r.won) taskProgress(u, 'wins');
      EXT.xp(u, shop.pass.xp.game + (r.won ? shop.pass.xp.win : 0));
      EXT.kq(u, r.won && r.role ? r.role + 'Win' : null);
      {
        const drops = [treeDrop(u)]; if (r.won) drops.push(treeDrop(u));
        sendTo(r.id, { type: 'treeDrop', drops });
      }
      if (now() < Date.parse(shop.quest.until)) {
        u.nyGames = (u.nyGames || 0) + 1;
        if (u.nyGames === shop.quest.goal) sendTo(u.id, { type: 'toast', text: 'Новогодний квест выполнен! Забери рамку «Дед Мороз» в разделе «Ёлка»' });
      }
      sendTo(r.id, { type: 'toast', text: r.won ? `Победа! +${coins} коинов, +${pts} очка Кубка` : `Поражение. +${coins} коинов, +${pts} очко Кубка` });
      sendMe(r.id);
    }
    save();
  },
};

function dTableList() { return [...dtables.values()].map((t) => t.summary()).sort((a, b) => (a.status === 'lobby' ? -1 : 1) - (b.status === 'lobby' ? -1 : 1)); }
function tableList() {
  return [...tables.values()].map((t) => t.summary()).sort((a, b) => (a.status === 'lobby' ? -1 : 1) - (b.status === 'lobby' ? -1 : 1));
}
let tablesTimer = null;
function broadcastTables() {
  clearTimeout(tablesTimer);
  tablesTimer = setTimeout(() => {
    const msg = { type: 'tables', tables: tableList(), dtables: dTableList() };
    for (const uid of clients.keys()) if (!where.has(uid)) sendTo(uid, msg);
  }, 100);
}
function cleanupTable(tid) {
  const t = tables.get(tid);
  if (t && !t.order.some((id) => !isBot(id))) {   // людей не осталось (одни боты или никого) — стол закрываем
    for (const id of t.order) BOTS.delete(id);
    clearTimeout(t.timer); tables.delete(tid);
    for (const sid of t.spectators) { spectating.delete(sid); sendTo(sid, { type: 'left', text: 'Стол закрылся' }); }
  }
  broadcastTables();
}

function leave(uid) {
  const tid = where.get(uid);
  if (!tid) return;
  where.delete(uid);
  pushFriendsStatus(uid);
  const t = tables.get(tid);
  if (t) { t.removePlayer(uid); cleanupTable(tid); }
  const d = dtables.get(tid);
  if (d) { d.removePlayer(uid); if (!d.count) { clearTimeout(d.timer); if (d.destroy) d.destroy(); dtables.delete(tid); } broadcastTables(); }
  sendTo(uid, { type: 'left' });
}

// ================= Друзья, личные сообщения, звонки =================
const MAX_FRIENDS = 200;
const dmKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
const isFriend = (u, id) => !!u && (u.friends || []).includes(id);
const blockedEither = (a, b) => (a.blocked || []).includes(b.id) || (b.blocked || []).includes(a.id);
function friendCard(id, viewer) {
  const x = db.users[id]; if (!x) return null;
  const t = anyTable(where.get(id));
  return { ...publicCard(id), online: clients.has(id), table: t ? { id: t.id, name: t.name, status: t.status, durak: t.id.startsWith('d_') } : null,
    inCall: userCall.has(id), unread: viewer ? (viewer.dmUnread || {})[id] || 0 : 0, login: x.login || null };
}
function socialPayload(u) {
  return {
    type: 'friends',
    friends: u.friends.map((id) => friendCard(id, u)).filter(Boolean).sort((a, b) => (b.unread - a.unread) || (b.online - a.online) || String(a.name).localeCompare(b.name)),
    incoming: u.fReqIn.map((r) => friendCard(r.id, u)).filter(Boolean),
    outgoing: u.fReqOut.map((id) => friendCard(id, u)).filter(Boolean),
  };
}
function sendSocial(uid) { const u = db.users[uid]; if (u && clients.has(uid)) { sendTo(uid, socialPayload(u)); sendMe(uid); } }
// друг вошёл/вышел или сел за стол — обновим статус у его друзей (не чаще раза в 2 секунды)
const _fsTimers = new Map();
function pushFriendsStatus(uid) {
  if (_fsTimers.has(uid)) return;
  _fsTimers.set(uid, setTimeout(() => {
    _fsTimers.delete(uid);
    const u = db.users[uid]; if (!u) return;
    for (const fid of u.friends || []) if (clients.has(fid)) sendTo(fid, socialPayload(db.users[fid]));
  }, 2000));
}
function makeFriends(a, b) {
  if (!a.friends.includes(b.id)) a.friends.push(b.id);
  if (!b.friends.includes(a.id)) b.friends.push(a.id);
  a.fReqIn = a.fReqIn.filter((r) => r.id !== b.id); b.fReqIn = b.fReqIn.filter((r) => r.id !== a.id);
  a.fReqOut = a.fReqOut.filter((x) => x !== b.id); b.fReqOut = b.fReqOut.filter((x) => x !== a.id);
}
// звонки: callId → { a (звонит), b (принимает), video, state, timer }
const calls = new Map(), userCall = new Map();
function endCall(callId, reason, by) {
  const c = calls.get(callId); if (!c) return;
  clearTimeout(c.timer); calls.delete(callId);
  userCall.delete(c.a); userCall.delete(c.b);
  for (const id of [c.a, c.b]) if (id !== by) sendTo(id, { type: 'callEnded', callId, reason });
  if (reason === 'missed') {
    const caller = db.users[c.a], callee = db.users[c.b];
    if (callee && callee.tgId && caller) TG.sendMessage(callee.tgId, `📞 <b>Mafia QAV</b>\nПропущенный ${c.video ? 'видеозвонок' : 'звонок'} от <b>${String(caller.name).replace(/[<>&]/g, '')}</b>.`);
  }
  pushFriendsStatus(c.a); pushFriendsStatus(c.b);
}
function endCallOf(uid, reason) { const id = userCall.get(uid); if (id) endCall(id, reason, uid); }
const dmNotified = new Map();   // кому и от кого уже писали в Telegram (не чаще раза в 10 минут)
const inviteAt = new Map();

// Разовая загрузка Android-пакета, собранного в PWABuilder: адрес кладётся в data/fetch_package.txt,
// сервер при запуске скачивает zip в data/package.zip (там APK и ключ подписи — храни этот файл у себя)
(async function fetchPackageIfRequested() {
  const req = path.join(DATA_DIR, 'fetch_package.txt');
  if (!fs.existsSync(req)) return;
  const url = fs.readFileSync(req, 'utf8').trim();
  if (!url.startsWith('https://pwabuilder-cloudapk.azurewebsites.net/downloadPackageZip?id=')) return console.log('fetch_package: неверный адрес');
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const buf = Buffer.from(await r.arrayBuffer());
    fs.writeFileSync(path.join(DATA_DIR, 'package.zip'), buf);
    fs.renameSync(req, req + '.done');
    console.log('   📦 Android-пакет скачан: data/package.zip (' + Math.round(buf.length / 1024) + ' КБ)');
  } catch (e) { console.error('fetch_package:', e.message); }
})();

// ================= Обработка сообщений =================
const handlers = {
  async auth(sock, m) {
    let u = null, startParam = '';
    const cur = m.token && tokenIndex.has(m.token) ? db.users[tokenIndex.get(m.token)] : null;
    let tgUser = null;
    if (m.tg) { // Mini App
      const r = TG.checkInitData(m.tg);
      if (!r) return send(sock, { type: 'error', text: 'Не удалось войти через Telegram. Открой игру заново из бота.' });
      tgUser = r.user; startParam = r.startParam;
    } else if (m.widget) { // кнопка «Войти через Telegram» на сайте
      const r = TG.checkWidget(m.widget);
      if (!r) return send(sock, { type: 'error', text: 'Вход через Telegram не прошёл проверку' });
      tgUser = r.user;
    }
    if (tgUser) {
      u = tgUpsert(tgUser, cur);
    } else if (m.pending && webLogins.get(m.pending)?.uid) {   // вход на сайте подтверждён в боте
      u = db.users[webLogins.get(m.pending).uid];
      webLogins.delete(m.pending);
    } else if (m.code) {
      const c = loginCodes.get(m.code);
      loginCodes.delete(m.code);
      if (c && c.until > now()) u = db.users[c.uid];
      else return send(sock, { type: 'error', text: 'Ссылка для входа устарела. Нажми «Открыть в браузере» ещё раз.' });
    } else if (cur) u = cur;
    else if (m.name && config.allowGuests) {
      if (!m.agree) return send(sock, { type: 'error', text: 'Подтверди, что тебе есть 18 лет' });
      const name = clean(m.name, 20);
      if (name.length < 2) return send(sock, { type: 'error', text: 'Имя от 2 символов' });
      u = newUser(name, m.avatar); u.agreed = true; save();
    }
    if (!u) return send(sock, { type: 'needRegister', bot: TG.bot.username });
    if (isBanned(u)) {
      const until = u.bannedUntil === -1 ? 'навсегда' : 'до ' + new Date(u.bannedUntil).toLocaleString('ru');
      return send(sock, { type: 'banned', text: `Аккаунт заблокирован ${until}. Причина: ${u.banReason || 'нарушение правил'}` });
    }
    {   // конкурс приглашений: новый аккаунт, пришедший по чужой ссылке (r_<id> в Telegram или ?r= на сайте)
      const refCode = startParam && startParam.startsWith('r_') ? startParam : m.ref;
      if (refCode && !u.refBy && now() - (u.created || 0) < 15 * 60000 && EXT.refAttach) EXT.refAttach(u, refCode);
    }
    sock.uid = u.id;
    u.lastSeen = now();   // когда игрок последний раз заходил (видно владельцу в списке игроков)
    if (!clients.has(u.id)) clients.set(u.id, new Set());
    clients.get(u.id).add(sock);
    pushFriendsStatus(u.id);
    send(sock, {
      type: 'hello', build: BUILD, token: u.token, user: privateUser(u), shop, avatars: AVATARS, roles: rolesPublic(),
      iceServers: await TG.iceServers(), devPayments: config.devPayments, minPlayers: config.minPlayers, maxPlayers: config.maxPlayers,
      bot: TG.bot.username, appLink: TG.appLink(), publicUrl: config.publicUrl, adminContact: adminContact(), links: db.links,
    });
    if (u.inbox.length) { for (const n of u.inbox) send(sock, { type: 'notice', text: n.text }); u.inbox = []; save(); }
    const tid = where.get(u.id);
    if (tid && tables.has(tid)) { tables.get(tid).addPlayer(u.id); tables.get(tid).broadcast(); }
    else if (tid && dtables.has(tid)) { dtables.get(tid).addPlayer(u.id); dtables.get(tid).broadcast(); }
    else if (startParam) handlers.startParam(sock, { p: startParam }, u);
    else send(sock, { type: 'tables', tables: tableList() });
  },

  // Вход на сайте через Telegram: даём ссылку на бота, бот подтверждает вход
  webLogin(sock, m) {
    if (!TG.bot.username) return send(sock, { type: 'error', text: 'Сервер ещё не подключился к боту, попробуй через минуту' });
    const code = rid(10);
    const cur = sock.uid ? db.users[sock.uid] : null;
    webLogins.set(code, { until: now() + 10 * 60000, uid: null, linkUid: cur && !cur.tgId ? cur.id : null, socks: new Set([sock]) });
    send(sock, { type: 'webLoginLink', code, link: `https://t.me/${TG.bot.username}?start=cuplogin_${code}` });
  },

  agree(sock, m, u) { u.agreed = true; save(); sendMe(u.id); },

  // ---------- Логин и пароль ----------
  async pwRegister(sock, m) {
    const ip = sock.ip || '?';
    const login = String(m.login || '').trim(), pw = String(m.password || '');
    if (!LOGIN_RE.test(login)) return send(sock, { type: 'error', text: 'Логин: от 3 до 20 латинских букв, цифр или _' });
    if (pw.length < 6 || pw.length > 64) return send(sock, { type: 'error', text: 'Пароль: от 6 до 64 символов' });
    if (!m.agree) return send(sock, { type: 'error', text: 'Подтверди, что тебе есть 18 лет' });
    if (loginIndex.has(login.toLowerCase())) return send(sock, { type: 'error', text: 'Этот логин уже занят' });
    const day = Date.now() - 86400000;
    const regs = (regByIp.get(ip) || []).filter((t) => t > day);
    if (regs.length >= 3) return send(sock, { type: 'error', text: 'Слишком много регистраций с этого устройства. Попробуй завтра' });
    const u = newUser(login, AVATARS[Math.floor(Math.random() * AVATARS.length)]);
    u.login = login; u.pw = await pwMake(pw); u.agreed = true;
    loginIndex.set(login.toLowerCase(), u.id);
    regs.push(Date.now()); regByIp.set(ip, regs); save();
    return handlers.auth(sock, { token: u.token, ref: m.ref });
  },

  async pwLogin(sock, m) {
    const ip = sock.ip || '?';
    if (pwLocked(ip)) return send(sock, { type: 'error', text: 'Слишком много попыток. Подожди 5 минут' });
    const u = db.users[loginIndex.get(String(m.login || '').trim().toLowerCase())];
    if (!(await pwCheck(u, m.password))) { pwFail(ip); return send(sock, { type: 'error', text: 'Неверный логин или пароль' }); }
    pwFails.delete(ip);
    return handlers.auth(sock, { token: u.token });
  },

  // Забыл пароль: если привязан Telegram — бот пришлёт одноразовую ссылку для входа
  pwRecover(sock, m) {
    const ip = sock.ip || '?';
    if (pwLocked(ip)) return send(sock, { type: 'error', text: 'Слишком много попыток. Подожди 5 минут' });
    pwFail(ip);
    const u = db.users[loginIndex.get(String(m.login || '').trim().toLowerCase())];
    if (u && u.tgId) {
      const code = rid(12);
      loginCodes.set(code, { uid: u.id, until: now() + 15 * 60000 });
      TG.sendMessage(u.tgId, `🔑 Вход в Mafia QAV без пароля (ссылка действует 15 минут):\n${config.publicUrl || ''}/?login=${code}\n\nПосле входа смени пароль в Профиле. Если это был не ты — просто проигнорируй сообщение.`);
    }
    send(sock, { type: 'notice', text: 'Если к этому логину привязан Telegram, бот прислал ссылку для входа. Если нет — напиши в поддержку администрации.' });
  },

  // Задать или сменить логин и пароль (в Профиле)
  async pwSet(sock, m, u) {
    const pw = String(m.password || '');
    if (u.pw && !(await pwCheck(u, m.old))) return send(sock, { type: 'error', text: 'Старый пароль неверный' });
    if (pw.length < 6 || pw.length > 64) return send(sock, { type: 'error', text: 'Пароль: от 6 до 64 символов' });
    if (!u.login) {
      const login = String(m.login || '').trim();
      if (!LOGIN_RE.test(login)) return send(sock, { type: 'error', text: 'Логин: от 3 до 20 латинских букв, цифр или _' });
      if (loginIndex.has(login.toLowerCase())) return send(sock, { type: 'error', text: 'Этот логин уже занят' });
      u.login = login; loginIndex.set(login.toLowerCase(), u.id);
    }
    u.pw = await pwMake(pw); save();
    send(sock, { type: 'toast', text: 'Пароль сохранён' });
    sendMe(u.id);
  },

  // Сброс пароля администрацией: новый временный пароль
  async adminPwReset(sock, m, u) {
    const r = roleOf(u);
    if (r !== 'owner' && r !== 'head') return;
    const x = db.users[m.id]; if (!x || !x.login) return send(sock, { type: 'error', text: 'У игрока нет логина' });
    if (roleOf(x) && ROLES[roleOf(x)].rank >= ROLES[r].rank && x.id !== u.id) return send(sock, { type: 'error', text: 'Этого сотрудника может менять только руководитель выше' });
    const tmp = rid(4);
    x.pw = await pwMake(tmp); save();
    staffLog(u, `сбросил пароль: ${x.name} (${x.login})`);
    send(sock, { type: 'pwResetDone', login: x.login, password: tmp });
  },

  // Выдать логин и пароль аккаунту, созданному через Telegram (чтобы аккаунт не пропал, если игрок удалит Telegram)
  async adminPwIssue(sock, m, u) {
    const r = roleOf(u);
    if (r !== 'owner' && r !== 'head') return;
    const x = db.users[m.id]; if (!x) return send(sock, { type: 'error', text: 'Игрок не найден' });
    if (x.login) return send(sock, { type: 'error', text: 'У игрока уже есть логин — используй «Сбросить пароль»' });
    if (roleOf(x) && ROLES[roleOf(x)].rank >= ROLES[r].rank && x.id !== u.id) return send(sock, { type: 'error', text: 'Этого сотрудника может менять только руководитель выше' });
    const login = String(m.login || '').trim();
    if (!LOGIN_RE.test(login)) return send(sock, { type: 'error', text: 'Логин: от 3 до 20 латинских букв, цифр или _' });
    if (loginIndex.has(login.toLowerCase())) return send(sock, { type: 'error', text: 'Этот логин уже занят' });
    const tmp = rid(4);
    x.login = login; loginIndex.set(login.toLowerCase(), x.id);
    x.pw = await pwMake(tmp); save();
    staffLog(u, `выдал логин и пароль: ${x.name} (${x.login})`);
    send(sock, { type: 'pwResetDone', login: x.login, password: tmp, issued: true });
    sendMe(x.id);
    handlers.adminFind(sock, { q: x.id }, u);
  },

  // Параметр запуска из Telegram: t_<стол> — войти за стол, g<id> — стол группового чата
  async startParam(sock, m, u) {
    const p = String(m.p || '');
    if (p.startsWith('t_')) return handlers.join(sock, { id: p.slice(2) }, u);
    if (/^g\d+$/.test(p)) {
      const gid = p.slice(1);
      let t = [...tables.values()].find((x) => x.groupId === gid);
      if (t) return handlers.join(sock, { id: t.id }, u);
      if (where.has(u.id)) leave(u.id);
      const title = await TG.chatTitle('-' + gid);
      t = new Table({ id: rid(4), name: title ? `Стол чата «${clean(title, 22)}»` : 'Стол группы', hostId: u.id, max: 12, password: '', hub });
      t.groupId = gid;
      tables.set(t.id, t);
      t.addPlayer(u.id); where.set(u.id, t.id);
      t.broadcast(); broadcastTables();
      return;
    }
    send(sock, { type: 'tables', tables: tableList() });
  },

  // Одноразовая ссылка: открыть ту же учётку в обычном браузере (если в Telegram не работает камера)
  loginCode(sock, m, u) {
    const code = rid(12);
    loginCodes.set(code, { uid: u.id, until: now() + 5 * 60000 });
    send(sock, { type: 'loginCode', url: `${config.publicUrl || ''}/?login=${code}` });
  },

  invite(sock, m, u) {
    const t = tables.get(where.get(u.id)); if (!t) return;
    send(sock, { type: 'invite', link: TG.appLink('t_' + t.id), web: config.publicUrl ? `${config.publicUrl}/?t=${t.id}` : '', name: t.name });
  },

  // ---------- Модерация ----------
  report(sock, m, u) {
    const target = db.users[m.id];
    if (!target || m.id === u.id) return;
    const reasons = { nude: 'Непристойное на камере', abuse: 'Оскорбления / агрессия', cheat: 'Подсказки / нечестная игра', spam: 'Спам / реклама', other: 'Другое' };
    const reason = reasons[m.reason] ? m.reason : 'other';
    const recent = db.reports.find((r) => r.from === u.id && r.target === m.id && now() - r.t < 3600000);
    if (recent) return send(sock, { type: 'toast', text: 'Жалоба уже отправлена' });
    const t = tables.get(where.get(u.id));
    const rep = { id: rid(4), t: now(), from: u.id, target: m.id, reason, note: clean(m.note, 700), table: t ? t.name : '', status: 'open' };
    db.reports.unshift(rep); db.reports = db.reports.slice(0, 500); save();
    send(sock, { type: 'toast', text: 'Жалоба отправлена модераторам. Спасибо!' });
    const esc = (x) => String(x || '').replace(/[<>&]/g, '');
    const count = db.reports.filter((r) => r.target === m.id && r.status === 'open').length;
    const notifyIds = [...config.adminTgIds, ...Object.entries(db.staff).filter(([, r]) => r === 'head' || r === 'cur_inv').map(([id]) => db.users[id]?.tgId).filter(Boolean)];
    for (const aid of new Set(notifyIds.map(String))) {
      TG.sendMessage(aid, `🚩 <b>Жалоба в Mafia QAV</b>\nНа: <b>${esc(target.name)}</b>${target.tgUsername ? ' (@' + esc(target.tgUsername) + ')' : ''}\nОт: ${esc(u.name)}\nПричина: ${reasons[reason]}${rep.note ? '\nКомментарий: ' + esc(rep.note) : ''}\nСтол: ${esc(rep.table) || '—'}\nОткрытых жалоб на игрока: ${count}\n\nРешение: Профиль → Админ-панель → Жалобы.`);
    }
    for (const id of clients.keys()) if (can(db.users[id], 'reports')) sendTo(id, { type: 'modPing' });
  },

  block(sock, m, u) {
    if (!db.users[m.id] || m.id === u.id) return;
    if (u.blocked.includes(m.id)) u.blocked = u.blocked.filter((x) => x !== m.id);
    else u.blocked.push(m.id);
    save(); sendMe(u.id);
    send(sock, { type: 'toast', text: u.blocked.includes(m.id) ? 'Игрок заблокирован: ты не видишь и не слышишь его' : 'Игрок разблокирован' });
  },

  // ---------- Удаление аккаунта (требование Google Play) ----------
  deleteAccount(sock, m, u) {
    if (isAdmin(u)) return send(sock, { type: 'error', text: 'Аккаунт владельца удалить нельзя' });
    if (String(m.confirm || '').trim().toUpperCase() !== 'DELETE') return send(sock, { type: 'error', text: 'Подтверждение не совпало' });
    const id = u.id;
    stopSpectate(id); if (where.has(id)) leave(id); endCallOf(id, 'offline');
    const c = clanOf(u);
    if (c) { c.members = c.members.filter((x) => x !== id); if (!c.members.length) { delete db.clans[c.id]; delete db.tour.clans[c.id]; } else if (c.owner === id) c.owner = c.members[0]; }
    for (const x of Object.values(db.users)) {
      if (x.friends) x.friends = x.friends.filter((f) => f !== id);
      if (x.fReqIn) x.fReqIn = x.fReqIn.filter((r) => r.id !== id);
      if (x.fReqOut) x.fReqOut = x.fReqOut.filter((f) => f !== id);
      if (x.dmUnread) delete x.dmUnread[id];
      if (x.blocked) x.blocked = x.blocked.filter((b) => b !== id);
    }
    for (const k of Object.keys(db.dms)) if (k.split('|').includes(id)) delete db.dms[k];
    if (db.tour && db.tour.solo) delete db.tour.solo[id];
    delete db.staff[id];
    EXT.onDelete(id);
    dropCustomAvatar(u);
    tokenIndex.delete(u.token); if (u.tgId) tgIndex.delete(String(u.tgId)); if (u.login) loginIndex.delete(u.login.toLowerCase());
    delete db.users[id];
    save();
    console.log('Аккаунт удалён по запросу игрока:', id);
    for (const s2 of clients.get(id) || []) { send(s2, { type: 'accountDeleted' }); s2.uid = null; }
    clients.delete(id);
  },

  // ---------- Диагностика звука/связи: отчёт сохраняется в data/diag ----------
  diag(sock, m, u) {
    if (u.diagAt && now() - u.diagAt < 10000) return;
    u.diagAt = now();
    try {
      const dir = path.join(DATA_DIR, 'diag'); fs.mkdirSync(dir, { recursive: true });
      const body = JSON.stringify({ user: u.name, id: u.id, ip: sock.ip, report: m.report }, null, 1).slice(0, 60000);
      fs.writeFileSync(path.join(dir, `${new Date().toISOString().replace(/[:.]/g, '-')}_${u.id}.json`), body);
      const files = fs.readdirSync(dir).sort(); for (const f of files.slice(0, Math.max(0, files.length - 40))) fs.unlinkSync(path.join(dir, f));
    } catch (e) { console.error('diag', e.message); }
  },

  // ---------- Друзья ----------
  friendsList(sock, m, u) { send(sock, socialPayload(u)); },

  userSearch(sock, m, u) {
    const q = String(m.q || '').trim().toLowerCase().replace(/^@/, '');
    if (q.length < 2) return send(sock, { type: 'userFound', list: [] });
    const list = Object.values(db.users).filter((x) => x.id !== u.id && !isBanned(x) &&
      ((x.name || '').toLowerCase().includes(q) || (x.login || '').toLowerCase() === q || (x.tgUsername || '').toLowerCase() === q || x.id === q))
      .slice(0, 12).map((x) => ({ ...friendCard(x.id, u), rel: isFriend(u, x.id) ? 'friend' : u.fReqOut.includes(x.id) ? 'out' : u.fReqIn.some((r) => r.id === x.id) ? 'in' : '' }));
    send(sock, { type: 'userFound', list });
  },

  friendRequest(sock, m, u) {
    const x = db.users[m.id];
    if (!x || x.id === u.id) return;
    if (isFriend(u, x.id)) return send(sock, { type: 'toast', text: 'Вы уже друзья' });
    if (blockedEither(u, x)) return send(sock, { type: 'error', text: 'Нельзя добавить этого игрока' });
    if (u.friends.length >= MAX_FRIENDS || x.friends.length >= MAX_FRIENDS) return send(sock, { type: 'error', text: 'Слишком много друзей (максимум 200)' });
    if (u.fReqIn.some((r) => r.id === x.id)) { makeFriends(u, x); save(); sendSocial(u.id); sendSocial(x.id); sendTo(x.id, { type: 'toast', text: `${u.name} теперь твой друг` }); return send(sock, { type: 'toast', text: `${x.name} теперь твой друг` }); }
    if (u.fReqOut.includes(x.id)) return send(sock, { type: 'toast', text: 'Запрос уже отправлен' });
    if (u.fReqOut.length >= 50) return send(sock, { type: 'error', text: 'Слишком много запросов без ответа' });
    u.fReqOut.push(x.id); x.fReqIn.unshift({ id: u.id, t: now() }); x.fReqIn = x.fReqIn.slice(0, 100);
    save();
    sendSocial(u.id); sendSocial(x.id);
    sendTo(x.id, { type: 'friendReq', from: publicCard(u.id) });
    if (!clients.has(x.id) && x.tgId) TG.sendMessage(x.tgId, `👥 <b>Mafia QAV</b>\n${String(u.name).replace(/[<>&]/g, '')} хочет добавить тебя в друзья. Открой игру → Друзья.`);
    send(sock, { type: 'toast', text: 'Запрос в друзья отправлен' });
  },

  friendAccept(sock, m, u) {
    const x = db.users[m.id]; if (!x || !u.fReqIn.some((r) => r.id === x.id)) return;
    makeFriends(u, x); save();
    sendSocial(u.id); sendSocial(x.id);
    sendTo(x.id, { type: 'toast', text: `${u.name} принял(а) твой запрос в друзья` });
  },
  friendDecline(sock, m, u) {
    const x = db.users[m.id]; if (!x) return;
    u.fReqIn = u.fReqIn.filter((r) => r.id !== x.id); x.fReqOut = x.fReqOut.filter((id) => id !== u.id);
    save(); sendSocial(u.id); sendSocial(x.id);
  },
  friendCancel(sock, m, u) {
    const x = db.users[m.id]; if (!x) return;
    u.fReqOut = u.fReqOut.filter((id) => id !== x.id); x.fReqIn = x.fReqIn.filter((r) => r.id !== u.id);
    save(); sendSocial(u.id); sendSocial(x.id);
  },
  friendRemove(sock, m, u) {
    const x = db.users[m.id]; if (!x) return;
    u.friends = u.friends.filter((id) => id !== x.id); x.friends = x.friends.filter((id) => id !== u.id);
    delete u.dmUnread[x.id]; delete x.dmUnread[u.id];
    save(); sendSocial(u.id); sendSocial(x.id);
    send(sock, { type: 'toast', text: 'Удалён из друзей' });
  },

  // ---------- Личные сообщения (только между друзьями) ----------
  dmHistory(sock, m, u) {
    const x = db.users[m.with]; if (!x) return;
    const list = (db.dms[dmKey(u.id, x.id)] || []).slice(-150);
    if (u.dmUnread[x.id]) { delete u.dmUnread[x.id]; save(); sendMe(u.id); }
    send(sock, { type: 'dmHistory', with: x.id, peer: friendCard(x.id, u), friend: isFriend(u, x.id), list });
  },
  dmRead(sock, m, u) { if (u.dmUnread[m.with]) { delete u.dmUnread[m.with]; save(); sendMe(u.id); } },

  dmSend(sock, m, u) {
    const x = db.users[m.to]; if (!x) return;
    if (!isFriend(u, x.id)) return send(sock, { type: 'error', text: 'Писать можно только друзьям' });
    if (blockedEither(u, x)) return send(sock, { type: 'error', text: 'Игрок недоступен для сообщений' });
    if (u.mutedUntil && u.mutedUntil > now()) return send(sock, { type: 'error', text: 'Чат отключён модерацией' });
    if (u.dmAt && now() - u.dmAt < 600) return;
    const text = clean(m.text, 500); if (!text) return;
    u.dmAt = now();
    const k = dmKey(u.id, x.id), msg = { f: u.id, x: text, t: now() };
    (db.dms[k] = db.dms[k] || []).push(msg);
    if (db.dms[k].length > 300) db.dms[k] = db.dms[k].slice(-300);
    x.dmUnread[u.id] = (x.dmUnread[u.id] || 0) + 1;
    save();
    send(sock, { type: 'dm', with: x.id, msg });
    sendTo(x.id, { type: 'dm', with: u.id, msg, from: publicCard(u.id) });
    sendMe(x.id);
    if (!clients.has(x.id) && x.tgId) {
      const nk = x.id + '>' + u.id;
      if (!dmNotified.has(nk) || now() - dmNotified.get(nk) > 600000) {
        dmNotified.set(nk, now());
        TG.sendMessage(x.tgId, `💬 <b>Mafia QAV</b>\nНовое сообщение от <b>${String(u.name).replace(/[<>&]/g, '')}</b>:\n${text.slice(0, 200).replace(/[<>&]/g, '')}`);
      }
    }
  },

  dmReport(sock, m, u) {
    const x = db.users[m.with]; if (!x) return;
    const msgs = (db.dms[dmKey(u.id, x.id)] || []).filter((d) => d.f === x.id).slice(-8).map((d) => '«' + d.x + '»').join(' ');
    handlers.report(sock, { id: x.id, reason: m.reason || 'abuse', note: 'Личные сообщения: ' + (msgs || '—') }, u);
  },

  // ---------- Звонки ----------
  callStart(sock, m, u) {
    const x = db.users[m.to]; if (!x) return;
    if (!isFriend(u, x.id)) return send(sock, { type: 'error', text: 'Звонить можно только друзьям' });
    if (blockedEither(u, x)) return send(sock, { type: 'error', text: 'Игрок недоступен' });
    if (!clients.has(x.id)) return send(sock, { type: 'error', text: 'Друг сейчас не в сети' });
    if (where.has(u.id)) return send(sock, { type: 'error', text: 'Во время игры за столом звонить нельзя' });
    if (where.has(x.id)) return send(sock, { type: 'error', text: 'Друг сейчас за игровым столом — позвони позже' });
    if (userCall.has(u.id)) return send(sock, { type: 'error', text: 'Ты уже в звонке' });
    if (userCall.has(x.id)) return send(sock, { type: 'error', text: 'Друг сейчас разговаривает' });
    const callId = rid(6), video = !!m.video;
    const c = { a: u.id, b: x.id, video, state: 'ringing', t: now() };
    c.timer = setTimeout(() => { if (calls.get(callId)?.state === 'ringing') endCall(callId, 'missed'); }, 35000);
    calls.set(callId, c); userCall.set(u.id, callId); userCall.set(x.id, callId);
    send(sock, { type: 'callOut', callId, peer: publicCard(x.id), video });
    sendTo(x.id, { type: 'callIn', callId, peer: publicCard(u.id), video });
    pushFriendsStatus(u.id); pushFriendsStatus(x.id);
  },
  callAnswer(sock, m, u) {
    const c = calls.get(m.callId); if (!c || c.b !== u.id || c.state !== 'ringing') return;
    if (!m.accept) return endCall(m.callId, 'declined', u.id) || send(sock, { type: 'callEnded', callId: m.callId, reason: 'self' });
    if (where.has(u.id)) return endCall(m.callId, 'busy');
    c.state = 'active'; c.started = now(); clearTimeout(c.timer);
    sendTo(c.a, { type: 'callAccepted', callId: m.callId });
    sendTo(c.b, { type: 'callAccepted', callId: m.callId });
  },
  callSignal(sock, m, u) {
    const c = calls.get(m.callId); if (!c || (c.a !== u.id && c.b !== u.id)) return;
    sendTo(c.a === u.id ? c.b : c.a, { type: 'callSignal', callId: m.callId, data: m.data });
  },
  callEnd(sock, m, u) {
    const c = calls.get(m.callId); if (!c || (c.a !== u.id && c.b !== u.id)) return;
    endCall(m.callId, c.state === 'ringing' && c.a === u.id ? 'cancelled' : 'ended', u.id);
  },

  // ---------- Приглашение друга за стол ----------
  inviteFriend(sock, m, u) {
    const t = anyTable(where.get(u.id)); if (!t) return;
    const x = db.users[m.id]; if (!x || !isFriend(u, x.id)) return;
    const k = u.id + '>' + x.id;
    if (inviteAt.has(k) && now() - inviteAt.get(k) < 20000) return send(sock, { type: 'toast', text: 'Приглашение уже отправлено' });
    inviteAt.set(k, now());
    (t.invited = t.invited || new Set()).add(x.id);
    if (clients.has(x.id)) sendTo(x.id, { type: 'gameInvite', from: publicCard(u.id), tableId: t.id, tableName: t.name, status: t.status });
    else if (x.tgId) TG.sendMessage(x.tgId, `🎭 <b>Mafia QAV</b>\n${String(u.name).replace(/[<>&]/g, '')} зовёт тебя за стол «${String(t.name).replace(/[<>&]/g, '')}»:\n${TG.appLink('t_' + t.id)}`);
    send(sock, { type: 'toast', text: `Приглашение отправлено: ${x.name}` });
  },

  // ================= АДМИН-ПАНЕЛЬ =================
  adminStats(sock, m, u) {
    if (!can(u, 'stats')) return;
    const users = Object.values(db.users), d = dayKey(), t0 = now();
    const days = (n) => { let g = 0, p = 0; for (let i = 0; i < n; i++) { const k = dayKey(t0 - i * 86400000); const x = db.stats.days[k]; if (x) { g += x.games; p += x.players; } } return { g, p }; };
    let inGame = 0; for (const t of tables.values()) if (t.status === 'game') inGame += t.count;
    const paidCrypto = Object.values(db.invoices).filter((i) => i.status === 'paid');
    const sum = (arr, f) => Math.round(arr.reduce((a, x) => a + Number(f(x) || 0), 0) * 100) / 100;
    const last7 = []; for (let i = 6; i >= 0; i--) { const k = dayKey(t0 - i * 86400000); last7.push({ day: k.slice(5), games: db.stats.days[k]?.games || 0, newUsers: users.filter((x) => dayKey(x.created) === k).length }); }
    send(sock, {
      type: 'adminStats',
      users: users.length, withTg: users.filter((x) => x.tgId).length,
      newToday: users.filter((x) => dayKey(x.created) === d).length, new7: users.filter((x) => t0 - x.created < 7 * 86400000).length,
      online: clients.size, inGame, tables: tables.size,
      gamesToday: db.stats.days[d]?.games || 0, games7: days(7).g, gamesTotal: Object.values(db.stats.days).reduce((a, x) => a + x.games, 0),
      playedEver: users.filter((x) => x.games > 0).length,
      vip: users.filter(isVip).length, clans: Object.keys(db.clans).length,
      revenueCrypto: sum(paidCrypto, (i) => i.usdt), revenueManual: sum(db.payments.filter((p) => p.kind === 'manual'), (p) => p.usd),
      donors: users.filter((x) => (x.donatedUsd || 0) > 0).length,
      coins: users.reduce((a, x) => a + (x.coins || 0), 0),
      reportsOpen: db.reports.filter((r) => r.status === 'open').length, banned: users.filter(isBanned).length,
      last7, log: isAdmin(u) ? db.adminLog.slice(0, 30) : [],
      payments: isAdmin(u) ? db.payments.slice(0, 20).map((p) => ({ ...p, name: db.users[p.user]?.name })) : [],
      money: isAdmin(u), staffCount: Object.keys(db.staff).length,
      ticketsOpen: Object.values(db.tickets).filter((t) => t.status !== 'closed').length,
    });
  },

  adminFind(sock, m, u) {
    if (!isStaff(u)) return;
    const q = String(m.q || '').trim().toLowerCase().replace(/^@/, '');
    if (q.length < 2) return send(sock, { type: 'adminFound', list: [] });
    const list = Object.values(db.users).filter((x) =>
      x.id === q || String(x.tgId || '') === q || (x.login || '').toLowerCase() === q || (x.tgUsername || '').toLowerCase().includes(q) || (x.name || '').toLowerCase().includes(q))
      .slice(0, 15).map((x) => ({ ...publicCard(x.id), tg: x.tgUsername, tgId: x.tgId, login: x.login || null, coins: x.coins, games: x.games, donatedUsd: x.donatedUsd || 0, banned: isBanned(x),
        warnings: (x.warnings || []).filter((w) => now() - w.t < 30 * 86400000).length, mutedUntil: x.mutedUntil || 0 }));
    send(sock, { type: 'adminFound', list });
  },

  // Все игроки списком — для владельца и главного администратора: кто когда зарегистрировался, был в сети, сколько играл
  adminUsers(sock, m, u) {
    if (!(isAdmin(u) || roleOf(u) === 'head')) return send(sock, { type: 'error', text: 'Список игроков видят только владелец и главный администратор' });
    const all = Object.values(db.users);
    const t0 = now(), day = dayKey();
    const q = String(m.q || '').trim().toLowerCase().replace(/^@/, '');
    let list = q ? all.filter((x) => x.id === q || String(x.tgId || '') === q || (x.login || '').toLowerCase().includes(q) || (x.tgUsername || '').toLowerCase().includes(q) || (x.name || '').toLowerCase().includes(q)) : all.slice();
    const f = String(m.filter || '');
    if (f === 'online') list = list.filter((x) => clients.has(x.id));
    else if (f === 'today') list = list.filter((x) => dayKey(x.created || 0) === day);
    else if (f === 'banned') list = list.filter((x) => isBanned(x));
    else if (f === 'donors') list = list.filter((x) => (x.donatedUsd || 0) > 0);
    const seen = (x) => (clients.has(x.id) ? t0 : x.lastSeen || 0);
    const SORT = {
      new: (a, b) => (b.created || 0) - (a.created || 0),
      old: (a, b) => (a.created || 0) - (b.created || 0),
      seen: (a, b) => seen(b) - seen(a),
      games: (a, b) => ((b.games || 0) + (b.dGames || 0)) - ((a.games || 0) + (a.dGames || 0)),
      rich: (a, b) => (b.coins || 0) - (a.coins || 0),
      donors: (a, b) => (b.donatedUsd || 0) - (a.donatedUsd || 0),
    };
    list.sort(SORT[m.sort] || SORT.new);
    const per = 30, page = Math.max(0, Math.floor(Number(m.page) || 0));
    const rows = list.slice(page * per, page * per + per).map((x) => ({
      ...publicCard(x.id), created: x.created || 0, lastSeen: seen(x), online: clients.has(x.id), tg: x.tgUsername || null, tgId: x.tgId || null, login: x.login || null,
      coins: x.coins || 0, diamonds: x.diamonds || 0, games: x.games || 0, wins: x.wins || 0, dGames: x.dGames || 0, donatedUsd: x.donatedUsd || 0,
      banned: isBanned(x), warnings: (x.warnings || []).filter((w) => t0 - w.t < 30 * 86400000).length, table: where.has(x.id),
    }));
    send(sock, {
      type: 'adminUsers', page, per, total: list.length, more: (page + 1) * per < list.length, list: rows, sort: m.sort || 'new', filter: f, q,
      counts: { all: all.length, online: all.filter((x) => clients.has(x.id)).length, today: all.filter((x) => dayKey(x.created || 0) === day).length,
        week: all.filter((x) => t0 - (x.created || 0) < 7 * 86400000).length, banned: all.filter((x) => isBanned(x)).length },
    });
  },

  // Ручное пополнение: игрок перевёл деньги админу → коины + значок спонсора + место в топе спонсоров
  adminTopup(sock, m, u) {
    if (!isAdmin(u)) return;
    const x = db.users[m.id]; if (!x) return send(sock, { type: 'error', text: 'Игрок не найден' });
    const usd = Math.round(Number(m.usd) * 100) / 100;
    if (!(usd > 0 && usd <= 10000)) return send(sock, { type: 'error', text: 'Сумма в долларах: от 0.01 до 10000' });
    const diamonds = m.diamonds ? Math.floor(Number(m.diamonds)) : Math.floor(usd * shop.donate.diamondsPerUsd);
    const coins = 0;
    x.diamonds = (x.diamonds || 0) + diamonds;
    x.donatedUsd = Math.round(((x.donatedUsd || 0) + usd) * 100) / 100; _spRanks = null;
    const note = clean(m.note, 80);
    db.payments.unshift({ id: rid(4), t: now(), kind: 'manual', user: x.id, usd, coins, diamonds, note, by: u.name });
    adminLog(u, `Пополнение ${x.name}: $${usd} → ${diamonds} 💎${note ? ' (' + note + ')' : ''}`);
    save(); sendMe(x.id);
    sendTo(x.id, { type: 'notice', text: `Пополнение подтверждено администратором: +${diamonds} 💎. Спасибо за поддержку — у тебя значок спонсора 💵` });
    if (x.tgId) TG.sendMessage(x.tgId, `💰 <b>Mafia QAV</b>\nПополнение подтверждено: +${diamonds} алмазов ($${usd}). Спасибо за поддержку! 💵`);
    send(sock, { type: 'toast', text: `${x.name}: +${diamonds} 💎, $${usd} в спонсорах` });
    handlers.adminFind(sock, { q: x.id }, u); handlers.adminStats(sock, m, u);
  },

  // Бонус: просто коины, без значка спонсора
  adminBonus(sock, m, u) {
    if (!isAdmin(u)) return;
    const x = db.users[m.id]; if (!x) return;
    const coins = Math.floor(Number(m.coins));
    if (!(coins !== 0 && Math.abs(coins) <= 1000000)) return send(sock, { type: 'error', text: 'Укажи количество коинов' });
    x.coins = Math.max(0, x.coins + coins);
    const note = clean(m.note, 80);
    adminLog(u, `${coins > 0 ? 'Бонус' : 'Списание'} ${x.name}: ${coins} коинов${note ? ' (' + note + ')' : ''}`);
    save(); sendMe(x.id);
    if (coins > 0) sendTo(x.id, { type: 'notice', text: `Бонус от администратора: +${coins} коинов${note ? ' — ' + note : ''}` });
    send(sock, { type: 'toast', text: `${x.name}: ${coins > 0 ? '+' : ''}${coins} коинов` });
    handlers.adminFind(sock, { q: x.id }, u); handlers.adminStats(sock, m, u);
  },

  // Промокоды: коины, без значка спонсора
  adminPromoCreate(sock, m, u) {
    if (!isAdmin(u)) return;
    const code = (clean(m.code, 20) || rid(3)).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (code.length < 3) return send(sock, { type: 'error', text: 'Код: от 3 латинских букв или цифр' });
    if (db.promos[code]) return send(sock, { type: 'error', text: 'Такой промокод уже есть' });
    const coins = Math.max(0, Math.floor(Number(m.coins) || 0)), diamonds = Math.max(0, Math.floor(Number(m.diamonds) || 0));
    const frame = [...shop.diamondFrames, ...shop.frames].find((f) => f.id === m.frame) ? m.frame : null;   // промокод может дарить рамку (в т.ч. алмазную)
    const uses = Math.floor(Number(m.uses) || 1), days = Number(m.days) || 0;
    if (!(coins || diamonds || frame) || coins > 100000 || diamonds > 10000) return send(sock, { type: 'error', text: 'Укажи коины (до 100000), алмазы (до 10000) или рамку' });
    db.promos[code] = { code, coins, diamonds, frame, uses, used: [], until: days > 0 ? now() + days * 86400000 : 0, created: now(), by: u.name };
    adminLog(u, `Промокод ${code}: ${[coins && coins + ' коинов', diamonds && diamonds + ' 💎', frame && 'рамка ' + frame].filter(Boolean).join(', ')}, ${uses} актив.`);
    save(); handlers.adminPromos(sock, m, u);
  },
  // Ссылки «Наши новости»: Telegram-канал, Instagram, Википедия — задают владелец и главный администратор
  adminLinks(sock, m, u) {
    if (!(isAdmin(u) || roleOf(u) === 'head')) return send(sock, { type: 'error', text: 'Ссылки меняют только владелец и главный администратор' });
    const RULES = { telegram: /^https:\/\/(t\.me|telegram\.me)\//i, instagram: /^https:\/\/(www\.)?instagram\.com\//i, wikipedia: /^https:\/\/([a-z-]+\.)?(m\.)?wikipedia\.org\//i };
    const NAMES = { telegram: 'Telegram (https://t.me/…)', instagram: 'Instagram (https://instagram.com/…)', wikipedia: 'Википедия (https://…wikipedia.org/…)' };
    const next = {};
    for (const k of Object.keys(RULES)) {
      let v = String(m[k] || '').trim().slice(0, 300);
      if (v && !/^https?:\/\//i.test(v)) v = 'https://' + v.replace(/^\/+/, '');
      v = v.replace(/^http:\/\//i, 'https://');
      if (v && (!RULES[k].test(v) || /[\s"'<>]/.test(v))) return send(sock, { type: 'error', text: 'Неверная ссылка: ' + NAMES[k] });
      next[k] = v;
    }
    db.links = next;
    adminLog(u, 'Ссылки «Наши новости»: ' + Object.entries(next).map(([k, v]) => k + '=' + (v || '—')).join(', '));
    save();
    broadcastAll({ type: 'links', links: db.links });
    send(sock, { type: 'links', links: db.links, saved: true });
  },
  adminPromos(sock, m, u) {
    if (!isAdmin(u)) return;
    send(sock, { type: 'adminPromos', list: Object.values(db.promos).sort((a, b) => b.created - a.created).map((p) => ({ ...p, used: p.used.length })) });
  },
  adminPromoDelete(sock, m, u) {
    if (!isAdmin(u)) return;
    if (db.promos[m.code]) { delete db.promos[m.code]; adminLog(u, `Удалён промокод ${m.code}`); save(); }
    handlers.adminPromos(sock, m, u);
  },
  promoRedeem(sock, m, u) {
    const code = String(m.code || '').trim().toUpperCase();
    const p = db.promos[code];
    if (!p) return send(sock, { type: 'error', text: 'Такого промокода нет' });
    if (p.until && now() > p.until) return send(sock, { type: 'error', text: 'Срок промокода истёк' });
    if (p.used.includes(u.id)) return send(sock, { type: 'error', text: 'Ты уже активировал этот промокод' });
    if (p.used.length >= p.uses) return send(sock, { type: 'error', text: 'Промокод закончился' });
    p.used.push(u.id); u.coins += p.coins || 0; u.diamonds = (u.diamonds || 0) + (p.diamonds || 0);
    const fr = p.frame && [...shop.diamondFrames, ...shop.frames].find((f) => f.id === p.frame);
    if (fr && !u.frames.includes(fr.id)) u.frames.push(fr.id);
    save(); sendMe(u.id);
    send(sock, { type: 'notice', text: `Промокод ${code} активирован: ${[p.coins && '+' + p.coins + ' коинов', p.diamonds && '+' + p.diamonds + ' 💎', fr && 'рамка «' + fr.name + '»'].filter(Boolean).join(', ')}!` });
  },

  // ================= КОМАНДА ПРОЕКТА =================
  staffList(sock, m, u) {
    if (!can(u, 'staff') && !isAdmin(u)) return;
    const tk = Object.values(db.tickets);
    const members = Object.entries(db.staff).filter(([id, r]) => db.users[id] && ROLES[r]).map(([id, role]) => {
      const x = db.users[id];
      return {
        ...publicCard(id), role, roleName: ROLES[role].name, tg: x.tgUsername, online: clients.has(id),
        answered: tk.reduce((a, t) => a + t.msgs.filter((mm) => mm.staff === id).length, 0),
        closed: tk.filter((t) => t.closedBy === id).length,
        warnsGiven: Object.values(db.users).reduce((a, y) => a + (y.warnings || []).filter((w) => w.byId === id).length, 0),
      };
    }).sort((a, b) => ROLES[b.role].rank - ROLES[a.role].rank);
    send(sock, { type: 'staffList', members, assignable: ASSIGN[roleOf(u)] || [], roles: rolesPublic(), allPerms: ALL_PERMS, log: can(u, 'staffLog') ? db.staffLog.slice(0, 60) : [] });
  },
  staffSet(sock, m, u) {
    const my = roleOf(u), x = db.users[m.id];
    if (!x || !ASSIGN[my]) return;
    if (isAdmin(x)) return send(sock, { type: 'error', text: 'Владельца изменить нельзя' });
    const cur = db.staff[x.id] || null, next = m.role || null;
    if (cur && !ASSIGN[my].includes(cur)) return send(sock, { type: 'error', text: 'Этого сотрудника может менять только руководитель выше' });
    if (next && !ASSIGN[my].includes(next)) return send(sock, { type: 'error', text: 'Ты не можешь назначать эту роль' });
    if (next) db.staff[x.id] = next; else delete db.staff[x.id];
    staffLog(u, next ? `${x.name} назначен: ${ROLES[next].name}${cur ? ' (был ' + ROLES[cur].name + ')' : ''}` : `${x.name} снят с роли ${ROLES[cur]?.name || ''}`);
    save(); sendMe(x.id);
    sendTo(x.id, { type: 'notice', text: next ? `Тебя назначили в команду Mafia QAV: «${ROLES[next].name}». Открой Профиль → Админ-панель.` : 'Ты больше не в команде Mafia QAV. Спасибо за работу!' });
    if (x.tgId) TG.sendMessage(x.tgId, next ? `🛡 <b>Mafia QAV</b>\nТебя назначили: «${ROLES[next].name}». Открой игру → Профиль → Админ-панель.` : '🛡 <b>Mafia QAV</b>\nТы снят с роли в команде проекта.');
    send(sock, { type: 'toast', text: 'Готово' });
    handlers.staffList(sock, m, u);
  },

  // Владелец создаёт / меняет свою роль
  roleSave(sock, m, u) {
    if (!isAdmin(u)) return;
    const name = clean(m.name, 30), badge = clean(m.badge, 12).toUpperCase();
    if (name.length < 2) return send(sock, { type: 'error', text: 'Название роли от 2 символов' });
    const rank = Math.max(10, Math.min(90, Math.floor(Number(m.rank) || 30)));
    const perms = (Array.isArray(m.perms) ? m.perms : []).filter((p) => ALL_PERMS.includes(p));
    const color = ['red', 'gold', 'blue', 'green', 'purple', 'grey'].includes(m.color) ? m.color : 'purple';
    let id = m.id && db.customRoles[m.id] ? m.id : null;
    if (!id) { if (Object.keys(db.customRoles).length >= 20) return send(sock, { type: 'error', text: 'Максимум 20 своих ролей' }); id = 'c_' + rid(3); }
    const was = db.customRoles[id];
    db.customRoles[id] = { name, badge: badge || name.toUpperCase().slice(0, 12), rank, perms, color };
    applyCustomRoles();
    staffLog(u, was ? `изменил роль «${name}»` : `создал роль «${name}»`);
    save();
    broadcastAll({ type: 'roles', roles: rolesPublic() });
    for (const [uid, r] of Object.entries(db.staff)) if (r === id) sendMe(uid);
    send(sock, { type: 'toast', text: 'Роль сохранена' });
    handlers.staffList(sock, m, u);
  },

  roleDelete(sock, m, u) {
    if (!isAdmin(u)) return;
    const r = db.customRoles[m.id]; if (!r) return;
    for (const [uid, rr] of Object.entries(db.staff)) if (rr === m.id) {
      delete db.staff[uid]; sendMe(uid);
      sendTo(uid, { type: 'notice', text: 'Ты больше не в команде Mafia QAV. Спасибо за работу!' });
    }
    delete db.customRoles[m.id];
    applyCustomRoles();
    staffLog(u, `удалил роль «${r.name}»`);
    save();
    broadcastAll({ type: 'roles', roles: rolesPublic() });
    handlers.staffList(sock, m, u);
  },

  // ---------- Следователи: предупреждения, удаление со стола, мут ----------
  warn(sock, m, u) {
    if (!can(u, 'warn')) return;
    const x = db.users[m.id]; if (!x || x.id === u.id) return;
    if (isStaff(x) && ROLES[roleOf(x)].rank >= ROLES[roleOf(u)].rank) return send(sock, { type: 'error', text: 'Нельзя предупреждать сотрудника своего уровня или выше' });
    const reason = clean(m.reason, 120) || 'нарушение правил';
    x.warnings = x.warnings || [];
    x.warnings.unshift({ t: now(), reason, by: u.name, byId: u.id, role: roleOf(u) });
    const active = x.warnings.filter((w) => now() - w.t < 30 * 86400000).length;
    staffLog(u, `Предупреждение ${x.name}: ${reason} (${active}/3)`);
    sendTo(x.id, { type: 'warning', reason, count: active });
    if (x.tgId) TG.sendMessage(x.tgId, `⚠️ <b>Предупреждение от администрации Mafia QAV</b>\nПричина: ${reason.replace(/[<>&]/g, '')}\nАктивных предупреждений: ${active}/3. При 3 — бан на 1 день.`);
    if (active >= 3 && !isBanned(x)) {   // автобан
      x.bannedUntil = now() + 86400000; x.banReason = '3 предупреждения за 30 дней';
      staffLog(u, `Автобан ${x.name} на 1 день (3 предупреждения)`);
      if (where.has(x.id)) leave(x.id);
      sendTo(x.id, { type: 'banned', text: 'Аккаунт заблокирован на 1 день: 3 предупреждения за 30 дней' });
    }
    save();
    send(sock, { type: 'toast', text: `${x.name}: предупреждение (${active}/3)` });
  },
  staffKick(sock, m, u) {
    if (!can(u, 'kick')) return;
    const x = db.users[m.id]; if (!x || !where.has(x.id)) return send(sock, { type: 'error', text: 'Игрок не за столом' });
    if (isStaff(x) && ROLES[roleOf(x)].rank >= ROLES[roleOf(u)].rank) return;
    leave(x.id);
    sendTo(x.id, { type: 'notice', text: `Модерация убрала тебя со стола. Причина: ${clean(m.reason, 120) || 'нарушение правил'}` });
    staffLog(u, `Убрал со стола ${x.name}: ${clean(m.reason, 120) || '—'}`); save();
    send(sock, { type: 'toast', text: `${x.name} убран со стола` });
  },
  staffMute(sock, m, u) {
    if (!can(u, 'mute')) return;
    const x = db.users[m.id]; if (!x) return;
    const min = Math.min(24 * 60, Math.max(5, Number(m.minutes) || 30));
    x.mutedUntil = now() + min * 60000;
    staffLog(u, `Отключил чат ${x.name} на ${min} мин`); save(); sendMe(x.id);
    sendTo(x.id, { type: 'notice', text: `Модерация отключила тебе чат на ${min} мин.` });
    send(sock, { type: 'toast', text: `${x.name}: чат отключён на ${min} мин` });
  },

  // ---------- Наблюдение за играми ----------
  liveTables(sock, m, u) {
    if (!can(u, 'spectate')) return;
    send(sock, { type: 'liveTables', list: [...tables.values()].map((t) => ({ ...t.summary(), phase: t.phase, day: t.day, spectators: t.spectators.size, reports: db.reports.filter((r) => r.status === 'open' && r.table === t.name).length })) });
  },
  spectate(sock, m, u) {
    if (!can(u, 'spectate')) return;
    const t = tables.get(m.id); if (!t) return send(sock, { type: 'error', text: 'Стол не найден' });
    if (where.has(u.id)) leave(u.id);
    stopSpectate(u.id);
    t.spectators.add(u.id); spectating.set(u.id, t.id);
    staffLog(u, `Наблюдает за столом «${t.name}»`);
    t.broadcast();
  },
  spectateStop(sock, m, u) { stopSpectate(u.id); send(sock, { type: 'left' }); },

  // ---------- Обращения в поддержку ----------
  ticketCreate(sock, m, u) {
    const subject = clean(m.subject, 60), text = clean(m.text, 1000);
    if (subject.length < 3 || text.length < 5) return send(sock, { type: 'error', text: 'Напиши тему и подробнее опиши вопрос' });
    const open = Object.values(db.tickets).filter((t) => t.user === u.id && t.status !== 'closed').length;
    if (open >= 3) return send(sock, { type: 'error', text: 'У тебя уже 3 открытых обращения — дождись ответа' });
    const id = rid(4);
    db.tickets[id] = { id, user: u.id, subject, status: 'open', assignee: null, created: now(), updated: now(), msgs: [{ from: 'user', text, t: now() }] };
    save();
    send(sock, { type: 'toast', text: 'Обращение отправлено. Ответ придёт сюда и в Telegram' });
    handlers.myTickets(sock, m, u);
    for (const id2 of clients.keys()) if (can(db.users[id2], 'tickets')) sendTo(id2, { type: 'ticketPing' });
    for (const [sid, r] of Object.entries(db.staff)) if (r === 'cur_sup' && db.users[sid]?.tgId) TG.sendMessage(db.users[sid].tgId, `💬 Новое обращение в Mafia QAV: «${subject.replace(/[<>&]/g, '')}» от ${u.name.replace(/[<>&]/g, '')}`);
  },
  myTickets(sock, m, u) {
    const list = Object.values(db.tickets).filter((t) => t.user === u.id).sort((a, b) => b.updated - a.updated)
      .map((t) => ({ id: t.id, subject: t.subject, status: t.status, updated: t.updated, msgs: t.msgs.map((x) => ({ from: x.from, text: x.text, t: x.t })) }));
    send(sock, { type: 'myTickets', list });
  },
  ticketReply(sock, m, u) {
    const t = db.tickets[m.id]; if (!t || t.user !== u.id) return;
    const text = clean(m.text, 1000); if (!text) return;
    if (t.status === 'closed') t.status = 'open';
    t.msgs.push({ from: 'user', text, t: now() }); t.updated = now(); save();
    handlers.myTickets(sock, m, u);
    if (t.assignee) sendTo(t.assignee, { type: 'ticketPing' });
  },
  staffTickets(sock, m, u) {
    if (!can(u, 'tickets')) return;
    const all = can(u, 'ticketsAll');
    const list = Object.values(db.tickets).filter((t) => all || !t.assignee || t.assignee === u.id).sort((a, b) => (a.status === 'closed') - (b.status === 'closed') || b.updated - a.updated).slice(0, 100)
      .map((t) => ({ ...t, userName: db.users[t.user]?.name, userTg: db.users[t.user]?.tgUsername, assigneeName: t.assignee ? db.users[t.assignee]?.name : null,
        msgs: t.msgs.map((x) => ({ ...x, staffName: x.staff ? db.users[x.staff]?.name : null })), waiting: t.msgs[t.msgs.length - 1].from === 'user' && t.status !== 'closed' }));
    send(sock, { type: 'staffTickets', list, all });
  },
  ticketTake(sock, m, u) {
    if (!can(u, 'tickets')) return;
    const t = db.tickets[m.id]; if (!t) return;
    if (t.assignee && t.assignee !== u.id && !can(u, 'ticketsAll')) return send(sock, { type: 'error', text: 'Обращение уже взял другой агент' });
    t.assignee = u.id; if (t.status === 'open') t.status = 'progress'; save();
    handlers.staffTickets(sock, m, u);
  },
  staffReply(sock, m, u) {
    if (!can(u, 'tickets')) return;
    const t = db.tickets[m.id]; if (!t) return;
    if (t.assignee && t.assignee !== u.id && !can(u, 'ticketsAll')) return send(sock, { type: 'error', text: 'Это обращение ведёт другой агент' });
    const text = clean(m.text, 1500); if (!text) return;
    t.assignee = t.assignee || u.id; t.status = 'progress';
    t.msgs.push({ from: 'staff', staff: u.id, text, t: now() }); t.updated = now(); save();
    const x = db.users[t.user];
    if (x) {
      sendTo(x.id, { type: 'ticketAnswer', id: t.id, subject: t.subject, text });
      if (x.tgId) TG.sendMessage(x.tgId, `💬 <b>Администрация Mafia QAV</b>\nПо обращению «${t.subject.replace(/[<>&]/g, '')}»:\n\n${text.replace(/[<>&]/g, '')}\n\nОтветить можно в игре: Профиль → Поддержка.`);
    }
    handlers.staffTickets(sock, m, u);
  },
  ticketClose(sock, m, u) {
    const t = db.tickets[m.id]; if (!t) return;
    if (t.user === u.id) { t.status = 'closed'; t.closedBy = null; save(); return handlers.myTickets(sock, m, u); }
    if (!can(u, 'tickets')) return;
    t.status = 'closed'; t.closedBy = u.id; t.updated = now(); save();
    sendTo(t.user, { type: 'toast', text: `Обращение «${t.subject}» закрыто администрацией` });
    handlers.staffTickets(sock, m, u);
  },

  modList(sock, m, u) {
    if (!can(u, 'reports')) return;
    const pub = (id) => { const x = db.users[id] || {}; return { id, name: x.name, avatar: x.avatar, tg: x.tgUsername, banned: isBanned(x), reports: db.reports.filter((r) => r.target === id).length }; };
    send(sock, {
      type: 'modList',
      reports: db.reports.filter((r) => r.status === 'open').slice(0, 100).map((r) => ({ ...r, from: pub(r.from), target: pub(r.target) })),
      banned: Object.values(db.users).filter(isBanned).map((x) => ({ ...pub(x.id), until: x.bannedUntil, reason: x.banReason })),
    });
  },

  ban(sock, m, u) {
    if (!can(u, 'ban')) return send(sock, { type: 'error', text: 'Банить могут кураторы следователей и выше' });
    const target = db.users[m.id]; if (!target || isAdmin(target)) return;
    if (isStaff(target) && (ROLES[roleOf(target)].rank >= ROLES[roleOf(u)].rank)) return send(sock, { type: 'error', text: 'Нельзя банить сотрудника своего уровня или выше' });
    const days = Number(m.days);
    if ((days === -1 || days > 7) && !can(u, 'banLong')) return send(sock, { type: 'error', text: 'Куратор может банить максимум на 7 дней' });
    target.bannedUntil = days === -1 ? -1 : now() + Math.max(1, days || 1) * 86400000;
    target.banReason = clean(m.reason, 80) || 'нарушение правил';
    for (const r of db.reports) if (r.target === m.id && r.status === 'open') r.status = 'banned';
    save();
    if (where.has(m.id)) leave(m.id);
    sendTo(m.id, { type: 'banned', text: 'Аккаунт заблокирован модератором. Причина: ' + target.banReason });
    const set = clients.get(m.id); if (set) for (const s2 of set) setTimeout(() => s2.close(), 500);
    if (target.tgId) TG.sendMessage(target.tgId, `⛔ Твой аккаунт в Mafia QAV заблокирован ${days === -1 ? 'навсегда' : 'на ' + days + ' дн.'}. Причина: ${target.banReason}`);
    staffLog(u, `Бан ${target.name}: ${days === -1 ? 'навсегда' : days + ' дн.'} (${target.banReason})`);
    send(sock, { type: 'toast', text: `${target.name} забанен` });
    handlers.modList(sock, m, u);
  },

  unban(sock, m, u) {
    if (!can(u, 'unban')) return;
    const target = db.users[m.id]; if (!target) return;
    target.bannedUntil = 0; staffLog(u, `Разбан ${target.name}`); save();
    send(sock, { type: 'toast', text: `${target.name} разбанен` });
    handlers.modList(sock, m, u);
  },

  dismiss(sock, m, u) {
    if (!can(u, 'reports')) return;
    const r = db.reports.find((x) => x.id === m.id); if (r) r.status = 'dismissed';
    save(); handlers.modList(sock, m, u);
  },

  profile(sock, m, u) {
    if (m.name) { const n = clean(m.name, 20); if (n.length >= 2) u.name = n; }
    if (m.avatar && AVATARS.includes(m.avatar)) { dropCustomAvatar(u); u.avatar = m.avatar; }
    if (m.frame !== undefined) u.frame = m.frame && (u.frames.includes(m.frame) || (m.frame === 'premium' && isVip(u))) ? m.frame : null;
    save(); sendMe(u.id);
  },

  // Своя аватарка: картинка уже обрезана в браузере до 256×256
  avatarUpload(sock, m, u) {
    if (u.avUpAt && now() - u.avUpAt < 30000) return send(sock, { type: 'error', text: 'Подожди немного перед новой загрузкой' });
    const mm = /^data:image\/(jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(m.data || ''));
    if (!mm) return send(sock, { type: 'error', text: 'Нужна картинка JPG или WEBP' });
    const buf = Buffer.from(mm[2], 'base64');
    const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isWebp = buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP';
    if (!(isJpg || isWebp) || buf.length < 500) return send(sock, { type: 'error', text: 'Нужна картинка JPG или WEBP' });
    if (buf.length > 150 * 1024) return send(sock, { type: 'error', text: 'Картинка слишком большая' });
    const file = `${u.id}_${rid(4)}.${isJpg ? 'jpg' : 'webp'}`;
    fs.writeFileSync(path.join(UA_DIR, file), buf);
    dropCustomAvatar(u);
    u.avatar = 'u:' + file; u.avUpAt = now(); save();
    sendMe(u.id);
    send(sock, { type: 'toast', text: 'Аватарка обновлена' });
    const t = tables.get(where.get(u.id)); if (t) { t.broadcast(); broadcastTables(); }
  },

  // Модерация: сбросить неприличную аватарку
  avatarReset(sock, m, u) {
    if (!can(u, 'warn')) return;
    const x = db.users[m.id]; if (!x || !String(x.avatar).startsWith('u:')) return;
    dropCustomAvatar(x); x.avatar = 'a1'; save(); sendMe(x.id);
    staffLog(u, `сбросил аватарку: ${x.name}`);
    sendTo(x.id, { type: 'notice', text: 'Модерация сбросила твою аватарку: она нарушала правила. Загрузи другую — приличную и свою.' });
    send(sock, { type: 'toast', text: 'Аватарка сброшена' });
  },

  tables(sock) { send(sock, { type: 'tables', tables: tableList(), dtables: dTableList() }); },

  // ---------- «Дурак» ----------
  dCreate(sock, m, u) {
    if (!energyUnlimited(u) && energyOf(u) < 1) return send(sock, { type: 'noEnergy', ...energyInfo(u) });
    stopSpectate(u.id);
    if (where.has(u.id)) leave(u.id);
    const t = new DurakTable({ id: 'd_' + rid(4), name: clean(m.name, 30) || `Дурак у ${u.name}`, hostId: u.id, max: Number(m.max) || 4, media: !!m.media, transfer: !!m.transfer, hub });
    t.skin = u.tSkin || 'classic';   // оформление стола создателя
    dtables.set(t.id, t);
    t.addPlayer(u.id); where.set(u.id, t.id);
    t.broadcast(); broadcastTables(); pushFriendsStatus(u.id); endCallOf(u.id, 'busy');
  },
  dJoin(sock, m, u) {
    const t = dtables.get(m.id); if (!t) return send(sock, { type: 'error', text: 'Стол не найден' });
    if (where.get(u.id) === t.id) return t.broadcast();
    if (!energyUnlimited(u) && energyOf(u) < 1) return send(sock, { type: 'noEnergy', ...energyInfo(u) });
    stopSpectate(u.id);
    if (where.has(u.id)) leave(u.id);
    const err = t.addPlayer(u.id); if (err) return send(sock, { type: 'error', text: err });
    where.set(u.id, t.id);
    t.broadcast(); broadcastTables(); pushFriendsStatus(u.id); endCallOf(u.id, 'busy');
  },
  dStart(sock, m, u) { const t = dtables.get(where.get(u.id)); if (!t) return; const err = t.start(u.id); if (err) send(sock, { type: 'error', text: err }); else t.broadcast(); },
  dAct(sock, m, u) { const t = dtables.get(where.get(u.id)); if (t) t.act(u.id, { do: String(m.do), card: String(m.card || ''), idx: Number(m.idx) }); },
  dSay(sock, m, u) {
    const t = dtables.get(where.get(u.id)); if (!t) return;
    if ((u.mutedUntil || 0) > now()) return send(sock, { type: 'toast', text: 'Чат отключён модерацией' });
    const text = clean(m.text, 200); if (text) t.say(u.id, text);
  },
  // подарок за столом дурака: летит с анимацией; «Колпак дурака» висит до следующей игры
  dGift(sock, m, u) {
    const t = dtables.get(where.get(u.id)); if (!t || !t.order.includes(m.to)) return;
    const g = shop.durak.gifts.find((x) => x.id === m.item); if (!g) return;
    if (m.pay === 'coins') { if (u.coins < g.coins) return send(sock, { type: 'error', text: 'Не хватает коинов' }); u.coins -= g.coins; }
    else { if ((u.kozyri || 0) < g.kozyri) return send(sock, { type: 'error', text: 'Не хватает козырей — выигрывай в дурака!' }); u.kozyri -= g.kozyri; }
    if (g.sticky) t.clowns.add(m.to);
    save(); sendMe(u.id);
    for (const id of t.order) sendTo(id, { type: 'dgiftFx', from: u.id, to: m.to, item: g.id, emoji: g.emoji, name: g.name, fromName: u.name });
    t.addLog(`${u.name} → ${hub.name(m.to)}: ${g.emoji} ${g.name}`);
    t.broadcast();
  },
  dBackBuy(sock, m, u) {
    const b = shop.durak.backs.find((x) => x.id === m.id); if (!b) return;
    if (!u.dBacks.includes(b.id)) {
      if ((u.kozyri || 0) < b.kozyri) return send(sock, { type: 'error', text: 'Не хватает козырей — выигрывай в дурака!' });
      u.kozyri -= b.kozyri; u.dBacks.push(b.id);
    }
    u.dBack = b.id; save(); sendMe(u.id);
    send(sock, { type: 'toast', text: `Рубашка карт: ${b.name}` });
    const t = dtables.get(where.get(u.id)); if (t) t.broadcast();
  },

  // ---------- «Базар Блот» (столы лежат вместе со столами дурака, id начинается с b_) ----------
  bCreate(sock, m, u) {
    stopSpectate(u.id);
    if (where.has(u.id)) leave(u.id);
    const t = new BlotTable({ id: 'b_' + rid(4), name: clean(m.name, 30) || `Блот у ${u.name}`, hostId: u.id, mode: String(m.mode || '2v2'), target: Number(m.target) || 301, media: !!m.media, hub });
    t.skin = u.tSkin || 'classic';   // оформление стола создателя
    dtables.set(t.id, t);
    t.addPlayer(u.id); where.set(u.id, t.id);
    t.broadcast(); broadcastTables(); pushFriendsStatus(u.id); endCallOf(u.id, 'busy');
  },
  bBot(sock, m, u) {
    const t = dtables.get(where.get(u.id)); if (!t || !(t instanceof BlotTable)) return;
    if (m.remove) return t.removeBots(u.id);
    const err = t.addBot(u.id); if (err) send(sock, { type: 'error', text: err });
  },
  bSwap(sock, m, u) { const t = dtables.get(where.get(u.id)); if (t instanceof BlotTable) t.swapSeats(u.id, Number(m.a), Number(m.b)); },
  bAct(sock, m, u) {
    const t = dtables.get(where.get(u.id)); if (!(t instanceof BlotTable)) return;
    t.act(u.id, { do: String(m.do || ''), card: String(m.card || ''), val: Number(m.val), suit: String(m.suit || ''), say: !!m.say,
      kind: String(m.kind || ''), id: String(m.id || ''), cards: Array.isArray(m.cards) ? m.cards.slice(0, 8).map(String) : [] });
  },

  create(sock, m, u) {
    if (!energyUnlimited(u) && energyOf(u) < 1) return send(sock, { type: 'noEnergy', ...energyInfo(u) });
    stopSpectate(u.id);
    if (where.has(u.id)) leave(u.id);
    const max = Math.min(config.maxPlayers, Math.max(config.minPlayers, Number(m.max) || 10));
    let password = clean(m.password, 20);
    if (password && !isVip(u)) return send(sock, { type: 'error', text: 'Столы с паролем — только для Premium' });
    const t = new Table({ id: rid(4), name: clean(m.name, 30) || `Стол ${u.name}`, hostId: u.id, max, password, revealRoles: !!m.revealRoles, hub });
    if (m.gameType === 'classic' || m.gameType === 'city') t.gameType = m.gameType;   // какую мафию играем — выбирает создатель стола
    t.skin = u.tSkin || 'classic';   // оформление стола создателя
    if (m.hostMode !== undefined) t.hostMode = !!m.hostMode;
    t.approval = !!m.approval;   // вход по заявкам
    tables.set(t.id, t);
    t.addPlayer(u.id); where.set(u.id, t.id);
    t.broadcast(); broadcastTables(); pushFriendsStatus(u.id); endCallOf(u.id, 'busy');
  },

  join(sock, m, u) {
    if (String(m.id || '').startsWith('d_') || String(m.id || '').startsWith('b_')) return handlers.dJoin(sock, m, u);   // стол дурака или блота   // приглашение / ссылка на стол дурака
    if (!energyUnlimited(u) && energyOf(u) < 1 && where.get(u.id) !== m.id) return send(sock, { type: 'noEnergy', ...energyInfo(u) });
    stopSpectate(u.id);
    const t = tables.get(m.id);
    if (!t) return send(sock, { type: 'error', text: 'Стол не найден' });
    if (where.get(u.id) === t.id) return t.broadcast();
    if (t.password && t.password !== m.password && !(t.invited && t.invited.has(u.id))) return send(sock, { type: 'needPassword', id: t.id });
    if (t.status !== 'lobby') return send(sock, { type: 'error', text: 'Игра уже идёт' });
    if (t.isFull()) return send(sock, { type: 'error', text: 'Стол заполнен' });
    // стол по заявкам: приглашённые создателем садятся сразу, остальные отправляют заявку
    if (t.approval && u.id !== t.hostId && !(t.invited && t.invited.has(u.id))) {
      if (t.requests.has(u.id)) return send(sock, { type: 'toast', text: 'Заявка уже отправлена — ждём ответа создателя стола' });
      if (t.requests.size >= 30) return send(sock, { type: 'error', text: 'У стола слишком много заявок, попробуй позже' });
      t.requests.set(u.id, { id: u.id, name: u.name, avatar: u.avatar, at: now() });
      sendTo(t.hostId, { type: 'toast', text: `📝 Новая заявка за стол: ${u.name}` });
      t.broadcast();
      return send(sock, { type: 'toast', text: `Заявка отправлена. Создатель стола «${t.name}» её примет или отклонит` });
    }
    if (where.has(u.id)) leave(u.id);
    t.addPlayer(u.id); where.set(u.id, t.id);
    t.broadcast(); broadcastTables(); pushFriendsStatus(u.id); endCallOf(u.id, 'busy');
  },

  // создатель стола отвечает на заявку: принять — игрок сразу садится за стол, отклонить — ему приходит ответ
  reqAnswer(sock, m, u) {
    const t = tables.get(where.get(u.id));
    if (!t || t.hostId !== u.id || !t.requests) return;
    const id = String(m.id || ''), r = t.requests.get(id); if (!r) return;
    t.requests.delete(id);
    if (!m.accept) { sendTo(id, { type: 'toast', text: `Заявка за стол «${t.name}» отклонена` }); return t.broadcast(); }
    const err = (text) => { send(sock, { type: 'error', text }); t.broadcast(); };
    if (t.status !== 'lobby') return err('Игра уже идёт');
    if (t.isFull()) return err('Стол заполнен');
    if (!db.users[id] || !clients.has(id)) return err(`${r.name} сейчас не в сети`);
    const other = anyTable(where.get(id));
    if (other && other.status === 'game' && other !== t) return err(`${r.name} сейчас играет за другим столом`);
    stopSpectate(id);
    if (where.has(id)) leave(id);
    t.addPlayer(id); where.set(id, t.id);
    sendTo(id, { type: 'toast', text: `✅ Заявка принята — ты за столом «${t.name}»` });
    t.broadcast(); broadcastTables(); pushFriendsStatus(id); endCallOf(id, 'busy');
  },
  leave(sock, m, u) { leave(u.id); send(sock, { type: 'tables', tables: tableList() }); },

  start(sock, m, u) {
    const t = tables.get(where.get(u.id)); if (!t) return;
    const err = t.start(u.id);
    if (err) send(sock, { type: 'error', text: err });
  },

  // тестовые боты: создатель стола (владелец или главный администратор) добавляет их в лобби
  addBot(sock, m, u) {
    const t = tables.get(where.get(u.id));
    if (!t || t.hostId !== u.id || t.status !== 'lobby') return;
    if (!canBots(u)) return send(sock, { type: 'error', text: 'Ботов могут добавлять только владелец и главный администратор' });
    if (t.isFull()) return send(sock, { type: 'error', text: 'Стол заполнен' });
    const used = new Set(t.order.filter(isBot).map((id) => (BOTS.get(id) || {}).name));
    const free = BOT_NAMES.filter((n) => !used.has('🤖 ' + n));
    const id = 'bot_' + rid(6);
    BOTS.set(id, { name: '🤖 ' + (free[Math.floor(Math.random() * free.length)] || 'Бот ' + (used.size + 1)), avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)] });
    t.addPlayer(id);
    t.broadcast(); broadcastTables();
  },
  // где лицо игрока на его камере (нашёл его же телефон) — чтобы шапка/борода сидели на голове. Пересылаем только соседям по столу
  face(sock, m, u) {
    const t = tables.get(where.get(u.id)); if (!t) return;
    const nowT = Date.now(); if (nowT - (u._faceAt || 0) < 300) return; u._faceAt = nowT;
    const b = Array.isArray(m.b) && m.b.length === 4 && m.b.every((x) => typeof x === 'number' && x >= -0.5 && x <= 1.5) ? m.b.map((x) => Math.round(x * 1000) / 1000) : null;
    for (const id of t.order) if (id !== u.id) sendTo(id, { type: 'face', id: u.id, b });
  },
  // снять с себя аксессуар
  takeOff(sock, m, u) { tables.get(where.get(u.id))?.takeOff(u.id, String(m.slot || '')); },
  removeBots(sock, m, u) {
    const t = tables.get(where.get(u.id));
    if (!t || t.hostId !== u.id || t.status !== 'lobby') return;
    for (const id of t.order.filter(isBot)) { t.removePlayer(id); BOTS.delete(id); }
    t.broadcast(); broadcastTables();
  },

  kick(sock, m, u) {
    const t = tables.get(where.get(u.id));
    if (!t || t.hostId !== u.id || t.status !== 'lobby' || m.id === u.id || !t.players.has(m.id)) return;
    where.delete(m.id); t.removePlayer(m.id);
    sendTo(m.id, { type: 'left', text: 'Тебя убрали со стола' });
    sendTo(m.id, { type: 'tables', tables: tableList() });
    broadcastTables();
  },

  chat(sock, m, u) {
    const t = tables.get(where.get(u.id)); if (!t) return;
    const text = clean(m.text, 200); if (!text) return;
    if ((u.mutedUntil || 0) > now()) return send(sock, { type: 'toast', text: `Чат отключён модерацией до ${new Date(u.mutedUntil + 4 * 3600000).toISOString().slice(11, 16)}` });
    const tg = t.chatTargets(u.id);
    if (!tg) return send(sock, { type: 'toast', text: 'Во время игры чат закрыт' });
    const msg = { type: 'chat', from: u.id, name: u.name, vip: isVip(u), admin: isAdmin(u), role: roleOf(u), donor: (u.donatedUsd || 0) > 0 && !isAdmin(u), donorPlace: sponsorPlace(u.id), nickFx: nickFxOf(u), verified: !!u.verified, emblem: EXT.emblemOf(u), text, channel: tg.channel };
    for (const id of tg.ids) if (!(db.users[id]?.blocked || []).includes(u.id)) sendTo(id, msg);
  },

  // WebRTC-сигналинг: только между игроками одного стола
  signal(sock, m, u) {
    const tid = where.get(u.id) || spectating.get(u.id);
    const tto = where.get(m.to) || spectating.get(m.to);
    if (!tid || tto !== tid) return;
    sendTo(m.to, { type: 'signal', from: u.id, data: m.data });
  },

  pass(sock, m, u) { tables.get(where.get(u.id))?.pass(u.id); },
  skipFree(sock, m, u) { tables.get(where.get(u.id))?.skipFree(u.id); },
  tableSettings(sock, m, u) {   // создатель стола меняет настройки в лобби
    const t = tables.get(where.get(u.id));
    if (!t || t.hostId !== u.id || t.status !== 'lobby') return;
    if (m.revealRoles !== undefined) t.revealRoles = !!m.revealRoles;
    if (m.openVote !== undefined) t.openVote = !!m.openVote;
    if (m.mafiaNight !== undefined) t.mafiaNight = !!m.mafiaNight;
    // классика — не больше 10 игроков (ведущий не считается). Если игроков уже больше, переключить нельзя
    const wantHost = m.hostMode !== undefined ? !!m.hostMode : t.hostMode;
    const wantType = m.gameType === 'classic' || m.gameType === 'city' ? m.gameType : t.gameType;
    const playersNow = t.count - (wantHost ? 1 : 0);
    if (wantType === 'classic' && playersNow > CLASSIC_PLAYERS) send(sock, { type: 'error', text: `В классической мафии максимум ${CLASSIC_PLAYERS} игроков${wantHost ? ' + ведущий' : ''}. Сейчас за столом ${playersNow}` });
    else if (wantType === 'city' && !wantHost && t.count > t.max) send(sock, { type: 'error', text: 'Без ведущего за столом будет больше игроков, чем мест' });
    else { t.gameType = wantType; t.hostMode = wantHost; }
    if (m.sportMode !== undefined) t.sportMode = !!m.sportMode;
    if (m.approval !== undefined) { t.approval = !!m.approval; if (!t.approval) t.requests.clear(); }
    if (m.times && typeof m.times === 'object') t.setTimes(m.times);
    if (m.balanceMode === 'classic' || m.balanceMode === 'custom') t.balanceMode = m.balanceMode;
    if (m.customBalance && typeof m.customBalance === 'object') {
      const b = m.customBalance;
      t.customBalance = { mafia: Math.max(1, Math.min(5, Math.floor(Number(b.mafia) || 1))), don: !!b.don, doctor: !!b.doctor, sheriff: !!b.sheriff };
    }
    t.broadcast(); broadcastTables();
  },
  vote(sock, m, u) { tables.get(where.get(u.id))?.vote(u.id, m.target); },
  nominate(sock, m, u) { tables.get(where.get(u.id))?.nominate(u.id, String(m.target || '')); },   // классика: выставить кандидатуру в своей речи (или ведущий — за говорящего)
  night(sock, m, u) { tables.get(where.get(u.id))?.nightAction(u.id, m.target); },
  hostNext(sock, m, u) { tables.get(where.get(u.id))?.hostNext(u.id); },
  shout(sock, m, u) { tables.get(where.get(u.id))?.shout(u.id); },   // выкрик: 5 с законного слова вне очереди
  hostFoul(sock, m, u) { tables.get(where.get(u.id))?.hostFoul(u.id, String(m.target || '')); },
  talkFoul() {},   // микрофон закрыт не в свою очередь — говорить вне очереди можно только через «выкрик» (он и даёт предупреждение)
  hostKill(sock, m, u) { tables.get(where.get(u.id))?.hostKill(u.id, String(m.target || '')); },
  donCheck(sock, m, u) { tables.get(where.get(u.id))?.donCheck(u.id, m.target); },

  tour(sock, m, u) {
    const mySolo = db.tour.solo[u.id] || { pts: 0, wins: 0, games: 0 };
    const solo = soloTop(50);
    const clans = clanTop(50);
    send(sock, {
      type: 'tour',
      week: { monthly: true, ends: monthEnds(), prizes: shop.tour.monthPrizes, top: solo, me: { ...mySolo, place: solo.findIndex((x) => x.id === u.id) + 1 || null } },   // «week» — старое имя, теперь это Кубок месяца
      clan: { ends: monthEnds(), prizes: shop.tour.clanPrizes, top: clans, myClan: u.clan, place: clans.findIndex((c) => c.id === u.clan) + 1 || null },
      history: db.tour.history.slice(0, 6),
      rules: { win: shop.tour.pointsWin, loss: shop.tour.pointsLoss },
    });
  },

  clans(sock, m, u) {
    const c = clanOf(u);
    let mine = null;
    if (c) {
      mine = {
        id: c.id, name: c.name, tag: c.tag, emblem: c.emblem, color: c.color, owner: c.owner, desc: c.desc || '',
        bank: c.bank || 0, xp: c.xp || 0, level: clanLevel(c), levels: shop.clanLevels,
        log: (c.log || []).slice(0, 10),
        pts: db.tour.clans[c.id] || 0, place: clanTop(1000).findIndex((x) => x.id === c.id) + 1,
        members: c.members.map((id) => ({ ...publicCard(id), pts: db.tour.solo[id]?.pts || 0, owner: id === c.owner }))
          .sort((a, b) => b.pts - a.pts),
      };
    }
    send(sock, { type: 'clans', mine, list: clanTop(50), price: isVip(u) ? shop.clanPrice / 2 : shop.clanPrice, max: shop.clanMax });
  },

  clanCreate(sock, m, u) {
    if (clanOf(u)) return send(sock, { type: 'error', text: 'Ты уже в клане' });
    const name = clean(m.name, 24), tag = clean(m.tag, 4).toUpperCase().replace(/[^A-ZА-ЯЁ0-9]/g, '');
    if (name.length < 3) return send(sock, { type: 'error', text: 'Название клана от 3 символов' });
    if (tag.length < 2) return send(sock, { type: 'error', text: 'Тег клана: 2–4 буквы или цифры' });
    if (Object.values(db.clans).some((c) => c.tag === tag || c.name.toLowerCase() === name.toLowerCase()))
      return send(sock, { type: 'error', text: 'Такое название или тег уже занято' });
    const price = isVip(u) ? shop.clanPrice / 2 : shop.clanPrice;
    if (u.coins < price) return send(sock, { type: 'error', text: `Нужно ${price} коинов` });
    u.coins -= price;
    const id = rid(4);
    db.clans[id] = { bank: 0, xp: 0, id, name, tag, emblem: String(m.emblem || 'star'), color: String(m.color || '#f2c14e').slice(0, 9), owner: u.id, members: [u.id], desc: clean(m.desc, 80), created: now() };
    u.clan = id; save(); sendMe(u.id);
    send(sock, { type: 'toast', text: `Клан [${tag}] создан!` });
    handlers.clans(sock, m, u);
  },

  clanJoin(sock, m, u) {
    const c = db.clans[m.id];
    if (!c) return send(sock, { type: 'error', text: 'Клан не найден' });
    if (clanOf(u)) return send(sock, { type: 'error', text: 'Сначала выйди из своего клана' });
    if (c.members.length >= shop.clanMax) return send(sock, { type: 'error', text: 'В клане нет мест' });
    c.members.push(u.id); u.clan = c.id; save(); sendMe(u.id);
    for (const mid of c.members) if (mid !== u.id) sendTo(mid, { type: 'toast', text: `${u.name} вступил в клан` });
    send(sock, { type: 'toast', text: `Ты вступил в [${c.tag}]` });
    handlers.clans(sock, m, u);
  },

  clanLeave(sock, m, u) {
    const c = clanOf(u); if (!c) return;
    c.members = c.members.filter((x) => x !== u.id); u.clan = null;
    if (!c.members.length) { delete db.clans[c.id]; delete db.tour.clans[c.id]; }
    else if (c.owner === u.id) c.owner = c.members[0];
    save(); sendMe(u.id); handlers.clans(sock, m, u);
  },

  clanKick(sock, m, u) {
    const c = clanOf(u);
    if (!c || c.owner !== u.id || m.id === u.id || !c.members.includes(m.id)) return;
    c.members = c.members.filter((x) => x !== m.id);
    if (db.users[m.id]) { db.users[m.id].clan = null; notify(m.id, `Тебя исключили из клана [${c.tag}]`); }
    save(); handlers.clans(sock, m, u);
  },

  // ---------- Подарки ----------
  giftSend(sock, m, u) {
    const tFrom = tables.get(where.get(u.id));
    // тестовый бот за твоим столом тоже принимает подарки (у него нет записи в базе — делаем временную)
    const toBot = isBot(m.to) && tFrom && tFrom.players.has(m.to);
    const to = toBot ? { id: m.to, name: hub.name(m.to), frames: [], blocked: [], bot: true } : db.users[m.to];
    if (!to) return send(sock, { type: 'error', text: 'Игрок не найден' });
    if (m.to === u.id) return send(sock, { type: 'error', text: 'Себе подарок отправить нельзя' });
    if ((to.blocked || []).includes(u.id)) return send(sock, { type: 'error', text: 'Игрок не принимает от тебя подарки' });
    // во время партии подарков нет совсем — ни от игрока в игре, ни игроку, который сейчас играет
    const tTo = toBot ? tFrom : tables.get(where.get(to.id));
    const sameTable = !!tFrom && tTo === tFrom;
    if ((tFrom && tFrom.status === 'game') || (tTo && tTo.status === 'game')) return send(sock, { type: 'error', text: 'Во время игры подарки отключены — подари в лобби или после партии' });
    // 🎅 аксессуар на камеру: только игроку за тем же столом и только до начала игры (иначе через подарки подают знаки)
    if (String(m.item).startsWith('wear:')) {
      const it = shop.wearables.find((x) => x.id === String(m.item).slice(5)); if (!it) return send(sock, { type: 'error', text: 'Такого подарка нет — обнови игру' });
      const t = tFrom;
      if (!sameTable) return send(sock, { type: 'error', text: 'Аксессуар можно подарить только игроку за твоим столом' });
      if (t.status === 'game') return send(sock, { type: 'error', text: 'Аксессуары дарят до начала игры — во время партии нельзя' });
      if (it.diamonds && (u.diamonds || 0) < it.diamonds) return send(sock, { type: 'needDiamonds', need: it.diamonds - (u.diamonds || 0), text: 'Не хватает алмазов' });
      if (!it.diamonds && u.coins < it.price) return send(sock, { type: 'error', text: 'Не хватает коинов' });
      if (it.diamonds) u.diamonds -= it.diamonds; else u.coins -= it.price;
      t.putOn(to.id, it, shop.wearMinutes);
      u.giftsSent = (u.giftsSent || 0) + 1; taskProgress(u, 'gifts');
      save(); sendMe(u.id);
      send(sock, { type: 'toast', text: `${it.name} — на камере у ${to.name} 🎁` });
      const msg = { type: 'chat', from: u.id, name: u.name, vip: isVip(u), admin: isAdmin(u), text: `надел(а) «${it.name}» на ${to.name} 🎁`, channel: 'gift', gift: 'star' };
      for (const id of t.order) { sendTo(id, msg); sendTo(id, { type: 'giftFx', from: u.id, to: to.id, item: 'wear:' + it.id }); }
      return;
    }
    let price, label, isFrame = false, giftId = null, dPrice = 0;
    const dg = shop.diamondGifts.find((x) => x.id === m.item);
    if (dg) { dPrice = dg.diamonds; price = 0; label = `«${dg.name}» ${dg.emoji}`; giftId = dg.id; }
    else if (String(m.item).startsWith('frame:')) {
      const f = shop.frames.find((x) => x.id === String(m.item).slice(6));
      if (!f) return send(sock, { type: 'error', text: 'Такой рамки нет — обнови игру' });
      if (to.bot) return send(sock, { type: 'error', text: 'Боту рамку не подарить — подари подарок или аксессуар' });
      if (to.frames.includes(f.id)) return send(sock, { type: 'error', text: 'У игрока уже есть эта рамка' });
      price = f.price; label = `рамку «${f.name}»`; isFrame = f.id;
    } else {
      const g = shop.gifts.find((x) => x.id === m.item);
      if (!g) return send(sock, { type: 'error', text: 'Такого подарка нет — обнови игру' });
      price = g.price; label = `«${g.name}»${g.emoji ? ' ' + g.emoji : ''}`; giftId = g.id;
    }
    if (dPrice && (u.diamonds || 0) < dPrice) return send(sock, { type: 'needDiamonds', need: dPrice - (u.diamonds || 0), text: 'Не хватает алмазов' });
    if (u.coins < price) return send(sock, { type: 'error', text: 'Не хватает коинов' });
    u.coins -= price; if (dPrice) u.diamonds -= dPrice;
    if (isFrame) { to.frames.push(isFrame); giveGift(to, 'frame:' + isFrame, u.name); }
    else giveGift(to, giftId, u.name);
    u.giftsSent = (u.giftsSent || 0) + 1;
    taskProgress(u, 'gifts');
    save(); sendMe(u.id); sendMe(to.id);
    send(sock, { type: 'toast', text: `Ты подарил ${label} игроку ${to.name}` });
    sendTo(to.id, { type: 'giftIn', from: u.name, item: isFrame ? 'frame:' + isFrame : giftId, label });
    const t = tFrom;
    if (sameTable) {
      const msg = { type: 'chat', from: u.id, name: u.name, vip: isVip(u), admin: isAdmin(u), text: `подарил(а) ${label} игроку ${to.name} 🎁`, channel: 'gift', gift: isFrame ? 'frame:' + isFrame : giftId };
      // подарок летит через стол от дарящего к получателю — видят все за столом
      for (const id of t.order) { sendTo(id, msg); sendTo(id, { type: 'giftFx', from: u.id, to: to.id, item: isFrame ? 'frame:' + isFrame : giftId }); }
    }
  },

  profileOf(sock, m) {
    const x = db.users[m.id]; if (!x) return;
    send(sock, { type: 'profileOf', user: { ...publicCard(x.id), games: x.games, wins: x.wins, gifts: (x.gifts || []).slice(0, 24), giftsCount: x.giftsCount || 0, badges: x.badges || [], tree: x.tree ? treePublic(x) : null, ...EXT.social(sock.uid, x) } });
  },

  // ---------- Реакции за столом ----------
  react(sock, m, u) {
    const t = tables.get(where.get(u.id)); if (!t) return;
    if (t.status === 'game') return send(sock, { type: 'toast', text: 'Во время игры чат и реакции закрыты' });   // нельзя подсказывать знаками
    const r = String(m.r || '').slice(0, 12);
    if (!/^[a-z]+$/.test(r)) return;
    if (now() - (sock.lastReact || 0) < 800) return;
    sock.lastReact = now();
    for (const id of t.order) if (!(db.users[id]?.blocked || []).includes(u.id)) sendTo(id, { type: 'react', from: u.id, r });
    taskProgress(u, 'reacts');
  },

  // ---------- Рулетка ----------
  spin(sock, m, u) {
    const R = shop.roulette, d = dayKey();
    let paid = 'free';
    if ((u.lastFreeSpin || '') !== d) u.lastFreeSpin = d;
    else if ((u.spins || 0) > 0) { u.spins -= 1; paid = 'ticket'; }
    else if (u.coins >= R.spinPrice) { u.coins -= R.spinPrice; paid = 'coins'; }
    else return send(sock, { type: 'error', text: `Спин стоит ${R.spinPrice} коинов` });
    const total = R.prizes.reduce((a, p) => a + p.weight, 0);
    let x = crypto.randomInt(total), idx = 0;
    for (; idx < R.prizes.length; idx++) { x -= R.prizes[idx].weight; if (x < 0) break; }
    const p = R.prizes[idx];
    let text;
    if (p.type === 'coins') { u.coins += p.value; text = `+${p.value} коинов`; }
    if (p.type === 'energy') { addEnergy(u, p.value); text = p.value >= EN().max ? '⚡ Полная энергия' : `⚡ +${p.value} энергии`; }
    if (p.type === 'gift') { giveGift(u, p.value, 'Новогодняя рулетка'); text = 'Подарок на полку'; }
    if (p.type === 'vip') { u.vipUntil = Math.max(u.vipUntil, now()) + p.value * 86400000; text = 'Premium на 1 день'; }
    if (p.type === 'frame') {
      if (u.frames.includes(p.value)) { u.coins += 300; text = 'Рамка уже есть — +300 коинов'; }
      else { u.frames.push(p.value); text = p.value === 'snow' ? 'Рамка «Снежная»' : 'Рамка «Новогодняя гирлянда»'; }
    }
    save();
    send(sock, { type: 'spinResult', index: idx, text, paid });
    setTimeout(() => sendMe(u.id), 4200);
  },

  // ---------- Задания и квест ----------
  tasks(sock, m, u) {
    const tk = userTasks(u);
    send(sock, {
      type: 'tasks',
      list: tk.ids.map((id) => { const d = shop.tasks.find((x) => x.id === id); return { ...d, progress: tk.progress[id] || 0, claimed: tk.claimed.includes(id) }; }),
      quest: { ...shop.quest, games: u.nyGames || 0, claimed: !!u.questClaimed, active: now() < Date.parse(shop.quest.until) },
    });
  },
  taskClaim(sock, m, u) {
    const tk = userTasks(u);
    const d = shop.tasks.find((x) => x.id === m.id);
    if (!d || !tk.ids.includes(d.id) || tk.claimed.includes(d.id) || (tk.progress[d.id] || 0) < d.goal) return;
    tk.claimed.push(d.id);
    u.coins += d.coins; u.spins = (u.spins || 0) + (d.spins || 0);
    if (d.energy) addEnergy(u, d.energy);
    EXT.xp(u, shop.pass.xp.task);
    EXT.kq(u, 'tasks');
    const drop = treeDrop(u);
    save(); sendMe(u.id);
    send(sock, { type: 'toast', text: `+${d.coins} коинов${d.energy ? ', ⚡+' + d.energy : ''}${d.spins ? ', спин' : ''}${drop ? ', ' + drop.name : ''}` });
    handlers.tasks(sock, m, u);
  },
  questClaim(sock, m, u) {
    if (u.questClaimed || (u.nyGames || 0) < shop.quest.goal) return;
    u.questClaimed = true;
    if (!u.frames.includes(shop.quest.reward)) u.frames.push(shop.quest.reward);
    u.frame = shop.quest.reward;
    save(); sendMe(u.id);
    send(sock, { type: 'notice', text: 'Рамка «Дед Мороз» твоя! Она уже надета.' });
    handlers.tasks(sock, m, u);
  },

  // ---------- Казна и подарки клана ----------
  clanDeposit(sock, m, u) {
    const c = clanOf(u); if (!c) return;
    const amount = Math.floor(Number(m.amount));
    if (!(amount >= 10)) return send(sock, { type: 'error', text: 'Минимум 10 коинов' });
    if (u.coins < amount) return send(sock, { type: 'error', text: 'Не хватает коинов' });
    const before = clanLevel(c);
    u.coins -= amount; c.bank = (c.bank || 0) + amount; c.xp = (c.xp || 0) + amount;
    c.log = [{ t: now(), text: `${u.name} вложил ${amount} коинов` }, ...(c.log || [])].slice(0, 30);
    taskProgress(u, 'clanDeposit');
    save(); sendMe(u.id);
    if (clanLevel(c) > before) for (const id of c.members) sendTo(id, { type: 'toast', text: `Клан [${c.tag}] достиг ${clanLevel(c)} уровня!` });
    send(sock, { type: 'toast', text: `+${amount} в казну клана` });
    handlers.clans(sock, m, u);
  },
  clanGiftAll(sock, m, u) {
    const c = clanOf(u);
    if (!c || c.owner !== u.id) return send(sock, { type: 'error', text: 'Дарить из казны может только глава' });
    const g = shop.gifts.find((x) => x.id === m.item); if (!g) return;
    const cost = g.price * c.members.length;
    if ((c.bank || 0) < cost) return send(sock, { type: 'error', text: `В казне нужно ${cost} коинов` });
    c.bank -= cost;
    for (const id of c.members) {
      const x = db.users[id]; if (!x) continue;
      giveGift(x, g.id, `Клан [${c.tag}]`);
      sendTo(id, { type: 'giftIn', from: `Клан [${c.tag}]`, item: g.id, label: `«${g.name}»` });
      sendMe(id);
    }
    c.log = [{ t: now(), text: `${u.name} подарил всем «${g.name}» из казны` }, ...(c.log || [])].slice(0, 30);
    save(); handlers.clans(sock, m, u);
  },

  // ---------- Ёлка ----------
  tree(sock, m, u) {
    const t = userTree(u), d = dayKey();
    if (!u.dig || u.dig.day !== d) u.dig = { day: d, left: TE.digsPerDay, opened: {} };
    const top = treeTop(1000);
    send(sock, {
      type: 'tree', active: treeActive(), until: Date.parse(TE.until), catalog: { decor: TE.decor, paints: TE.paints, prizes: TE.prizes, colors: TE.colors, feed: TE.feed },
      tree: { ...treePublic(u), paints: t.paints, items: t.items.map((it) => ({ ...it, pts: itemPts(it) })), keys: { top: t.top, slots: t.slots, under: t.under },
        lvl: t.lvl, xp: t.xp, need: treeNeed(t.lvl), maxLvl: TREE_MAX_LVL, watered: t.watered === d },
      place: top.findIndex((x) => x.id === u.id) + 1 || null,
      dig: { left: u.dig.left, opened: u.dig.opened },
    });
  },
  treePlace(sock, m, u) {
    const t = userTree(u), slot = String(m.slot || '');
    let get, set, kind;
    if (slot === 'top') { kind = 'top'; get = () => t.top; set = (v) => (t.top = v); }
    else if (/^o\d{1,2}$/.test(slot) && +slot.slice(1) < t.slots.length) { kind = 'o'; const i = +slot.slice(1); get = () => t.slots[i]; set = (v) => (t.slots[i] = v); }
    else if (/^u\d$/.test(slot) && +slot.slice(1) < t.under.length) { kind = 'u'; const i = +slot.slice(1); get = () => t.under[i]; set = (v) => (t.under[i] = v); }
    else return;
    if (m.item) {
      const it = itemOf(t, String(m.item)); if (!it) return send(sock, { type: 'error', text: 'Нет такой игрушки' });
      const d = TE.decor.find((x) => x.id === it.d);
      if (!d || d.slot !== kind) return send(sock, { type: 'error', text: 'Эта игрушка сюда не подходит' });
      unplace(t, it.k);
      set(it.k);
    } else set(null);
    save(); handlers.tree(sock, m, u);
  },
  // улучшение: две одинаковые игрушки (вид, уровень, цвет) → одна на уровень выше. Можно сразу выбрать новый цвет
  treeMerge(sock, m, u) {
    const t = userTree(u), a = itemOf(t, String(m.a || '')), b = itemOf(t, String(m.b || ''));
    if (!a || !b || a === b) return;
    if (a.d !== b.d || a.l !== b.l || (a.c || null) !== (b.c || null)) return send(sock, { type: 'error', text: 'Улучшать можно только две одинаковые игрушки: тот же вид, уровень и цвет' });
    if (a.l >= DECOR_MAX_LVL) return send(sock, { type: 'error', text: `Это уже максимальный, ${DECOR_MAX_LVL}-й уровень` });
    let color = m.color === undefined ? a.c : m.color || null;
    if (color !== a.c) {
      const c = TE.colors.find((x) => x.id === color); if (color && !c) return;
      if (c && c.diamonds) { if ((u.diamonds || 0) < c.diamonds) return send(sock, { type: 'error', text: `Нужно 💎 ${c.diamonds}` }); u.diamonds -= c.diamonds; }
    }
    // если вторая висела на ёлке, а первая нет — улучшенная остаётся на месте второй
    const bPlace = t.top === b.k ? 'top' : t.slots.indexOf(b.k) >= 0 ? 'o' + t.slots.indexOf(b.k) : t.under.indexOf(b.k) >= 0 ? 'u' + t.under.indexOf(b.k) : null;
    const aPlaced = placedKeys(t).includes(a.k);
    unplace(t, b.k);
    t.items = t.items.filter((x) => x !== b);
    if (bPlace && !aPlaced) { if (bPlace === 'top') t.top = a.k; else if (bPlace[0] === 'o') t.slots[+bPlace.slice(1)] = a.k; else t.under[+bPlace.slice(1)] = a.k; }
    a.l += 1; a.c = color;
    treeGrow(u, a.l * 3);
    save(); sendMe(u.id);
    send(sock, { type: 'treeMerged', k: a.k, l: a.l });
    handlers.tree(sock, m, u);
  },
  // перекрасить игрушку: обычные цвета — за коины, особые — за алмазы
  treeColor(sock, m, u) {
    const t = userTree(u), it = itemOf(t, String(m.k || '')); if (!it) return;
    const color = m.color || null; if (color === it.c) return;
    const c = TE.colors.find((x) => x.id === color); if (color && !c) return;
    if (c && c.diamonds) { if ((u.diamonds || 0) < c.diamonds) return send(sock, { type: 'error', text: `Нужно 💎 ${c.diamonds}` }); u.diamonds -= c.diamonds; }
    else { const price = TE.recolorCoins; if (u.coins < price) return send(sock, { type: 'error', text: `Нужно ${price} коинов` }); u.coins -= price; }
    it.c = color;
    save(); sendMe(u.id); handlers.tree(sock, m, u);
  },
  // полить ёлку: раз в день бесплатно. Подкормить — за алмазы, ёлка растёт быстрее
  treeWater(sock, m, u) {
    const t = userTree(u), d = dayKey();
    if (t.watered === d) return send(sock, { type: 'toast', text: 'Сегодня ты уже поливал(а) ёлку — приходи завтра' });
    t.watered = d; treeGrow(u, TE.waterXp);
    save(); send(sock, { type: 'toast', text: `💧 Ёлка полита: +${TE.waterXp} роста` }); handlers.tree(sock, m, u);
  },
  treeFeed(sock, m, u) {
    const f = TE.feed.find((x) => x.id === m.id); if (!f) return;
    const t = userTree(u); if (t.lvl >= TREE_MAX_LVL) return send(sock, { type: 'toast', text: 'Ёлка уже выросла до максимума' });
    if ((u.diamonds || 0) < f.diamonds) return send(sock, { type: 'error', text: `Нужно 💎 ${f.diamonds}` });
    u.diamonds -= f.diamonds; treeGrow(u, f.xp);
    save(); sendMe(u.id); send(sock, { type: 'toast', text: `🌱 ${f.name}: +${f.xp} роста` }); handlers.tree(sock, m, u);
  },
  treePaint(sock, m, u) {
    const t = userTree(u);
    if (!t.paints.includes(m.paint)) return send(sock, { type: 'error', text: 'Эту краску ещё нужно найти' });
    t.paint = m.paint; save(); handlers.tree(sock, m, u);
  },
  dig(sock, m, u) {
    const d = dayKey();
    if (!u.dig || u.dig.day !== d) u.dig = { day: d, left: TE.digsPerDay, opened: {} };
    const cell = Number(m.cell);
    if (!(cell >= 0 && cell < 9) || u.dig.opened[cell] !== undefined) return;
    if (u.dig.left <= 0) return send(sock, { type: 'error', text: 'На сегодня раскопки закончились — приходи завтра' });
    u.dig.left -= 1;
    let found = null;
    if (crypto.randomInt(100) >= TE.digEmpty) found = treeDrop(u);
    u.dig.opened[cell] = found ? (found.decor || 'paint:' + found.paint) : '';
    save();
    send(sock, { type: 'digResult', cell, found });
    handlers.tree(sock, m, u);
  },
  // только для теста (FAST=1): выдать по 2 игрушки каждого вида
  devDecor(sock, m, u) {
    if (!config.fast) return;
    const t = userTree(u); for (const d of TE.decor) for (let q = 0; q < 4; q++) t.items.push({ k: newKey(), d: d.id, l: 1, c: null }); t.paints = TE.paints.map((p) => p.id);
    save(); handlers.tree(sock, m, u);
  },
  trees(sock, m, u) {
    const liked = u.likesGiven && u.likesGiven.day === dayKey() ? u.likesGiven.ids : [];
    send(sock, { type: 'trees', list: treeTop(50), liked });
  },
  treeLike(sock, m, u) {
    const x = db.users[m.id];
    if (!x || m.id === u.id || !x.tree) return;
    const d = dayKey();
    if (!u.likesGiven || u.likesGiven.day !== d) u.likesGiven = { day: d, ids: [] };
    if (u.likesGiven.ids.includes(m.id)) return send(sock, { type: 'toast', text: 'Сегодня ты уже лайкал эту ёлку' });
    if (u.likesGiven.ids.length >= 10) return send(sock, { type: 'toast', text: 'Не больше 10 лайков в день' });
    u.likesGiven.ids.push(m.id);
    x.tree.likes = (x.tree.likes || 0) + 1;
    save();
    sendTo(x.id, { type: 'toast', text: `${u.name} лайкнул твою ёлку!` });
    handlers.trees(sock, m, u);
  },

  top(sock) {
    const list = Object.values(db.users).filter((x) => x.games > 0)
      .sort((a, b) => b.rating - a.rating).slice(0, 50)
      .map((x) => ({ id: x.id, name: x.name, avatar: x.avatar, rating: x.rating, wins: x.wins, games: x.games, vip: isVip(x) }));
    send(sock, { type: 'top', list });
  },

  buy(sock, m, u) {
    let item, ok = false, text;
    if ((item = shop.diamondFrames.find((x) => x.id === m.id))) {   // 💎 алмазный магазин
      if (u.frames.includes(item.id)) return send(sock, { type: 'error', text: 'Уже куплено' });
      if ((u.diamonds || 0) < item.diamonds) return send(sock, { type: 'needDiamonds', need: item.diamonds - (u.diamonds || 0), text: 'Не хватает алмазов' });
      u.diamonds -= item.diamonds; u.frames.push(item.id); u.frame = item.id; ok = true;
      text = `Рамка «${item.name}» куплена и надета 💎`;
    } else if ((item = shop.frames.find((x) => x.id === m.id))) {
      if (u.frames.includes(item.id)) return send(sock, { type: 'error', text: 'Уже куплено' });
      if (u.coins < item.price) return send(sock, { type: 'error', text: 'Не хватает коинов' });
      u.coins -= item.price; u.frames.push(item.id); u.frame = item.id; ok = true;
      text = `${item.name} куплена и надета`;
    } else if ((item = shop.roleCards.find((x) => x.id === m.id))) {
      if (!shop.roleCardsForSale) return send(sock, { type: 'error', text: 'Карты ролей отключены' });
      if (u.cardDay !== dayKey()) { u.cardDay = dayKey(); u.cardBought = 0; }
      if (u.cardBought >= shop.roleCardsPerDay) return send(sock, { type: 'error', text: `Карты ролей — не больше ${shop.roleCardsPerDay} в день` });
      if (u.coins < item.price) return send(sock, { type: 'error', text: 'Не хватает коинов' });
      u.cardBought += 1;
      u.coins -= item.price; u.roleCards[item.id] = (u.roleCards[item.id] || 0) + 1; ok = true;
      text = `${item.name} куплена`;
    } else if ((item = shop.vip.find((x) => x.id === m.id))) {
      if (u.coins < item.price) return send(sock, { type: 'error', text: 'Не хватает коинов' });
      u.coins -= item.price;
      u.vipUntil = Math.max(u.vipUntil, now()) + item.days * 86400000; ok = true;
      text = `Premium активирован на ${item.days} дн.`;
    }
    if (!ok) return;
    save(); sendMe(u.id); send(sock, { type: 'toast', text });
  },

  // ---------- «Пиратский клад» ----------
  // уровень: сердце снимается при старте и возвращается при победе (выход из уровня = потеря сердца)
  m3Start(sock, m, u) {
    const lvl = Math.floor(Number(m.level));
    if (!(lvl >= 1 && lvl <= shop.match3.levels) || lvl > (u.m3Level || 1)) return send(sock, { type: 'error', text: 'Уровень ещё закрыт' });
    if (heartsOf(u) < 1) return send(sock, { type: 'm3NoHearts', ...heartsInfo(u) });
    u.hearts -= 1; if (u.hearts === HE().max - 1) u.heartsAt = now();
    m3Sessions.set(u.id, { level: lvl, extra: 0, at: now() });
    save(); sendMe(u.id);
    send(sock, { type: 'm3Go', level: lvl });
  },
  m3Extra(sock, m, u) {
    const ses = m3Sessions.get(u.id); if (!ses) return;
    const X = shop.match3.extraMoves;
    if (ses.extra >= 3) return send(sock, { type: 'error', text: 'Больше докупить нельзя' });
    if (u.coins < X.price) return send(sock, { type: 'error', text: 'Не хватает коинов' });
    u.coins -= X.price; ses.extra++; save(); sendMe(u.id);
    send(sock, { type: 'm3Extra', moves: X.moves });
  },
  m3End(sock, m, u) {
    const ses = m3Sessions.get(u.id); if (!ses || ses.level !== Number(m.level)) return;
    m3Sessions.delete(u.id);
    const lvl = ses.level;
    if (m.won) {
      addHearts(u, 1);
      const stars = Math.max(1, Math.min(3, Math.floor(Number(m.stars)) || 1));
      u.m3Stars = u.m3Stars || {}; u.m3Score = u.m3Score || {};
      u.m3Stars[lvl] = Math.max(u.m3Stars[lvl] || 0, stars);
      u.m3Score[lvl] = Math.max(u.m3Score[lvl] || 0, Math.min(10000000, Math.floor(Number(m.score)) || 0));
      if (lvl === (u.m3Level || 1) && lvl < shop.match3.levels) u.m3Level = lvl + 1;
      taskProgress(u, 'games');
      EXT.xp(u, shop.pass.xp.m3);
      EXT.kq(u, null);
    }
    save(); sendMe(u.id);
  },
  m3BuyHearts(sock, m, u) {
    const h = heartsOf(u), max = HE().max;
    if (h >= max) return send(sock, { type: 'toast', text: 'Сердца уже полные' });
    const price = m.full ? HE().priceFull : HE().price1;
    if (u.coins < price) return send(sock, { type: 'error', text: 'Не хватает коинов' });
    u.coins -= price; addHearts(u, m.full ? max : 1); save(); sendMe(u.id);
    send(sock, { type: 'toast', text: m.full ? '❤️ Сердца полные!' : '❤️ +1 сердце' });
  },
  m3Top(sock) {
    const list = Object.values(db.users).map((x) => ({ id: x.id, stars: Object.values(x.m3Stars || {}).reduce((a, b) => a + b, 0), level: x.m3Level || 1 }))
      .filter((x) => x.stars > 0 && !isAdmin(db.users[x.id])).sort((a, b) => b.stars - a.stars || b.level - a.level).slice(0, 30)
      .map((x) => ({ ...publicCard(x.id), stars: x.stars, level: x.level }));
    send(sock, { type: 'm3Top', list });
  },

  energyBuy(sock, m, u) {
    if (energyUnlimited(u)) return send(sock, { type: 'toast', text: 'У тебя Premium — энергия бесконечная' });
    const e = energyOf(u), max = EN().max;
    if (e >= max) return send(sock, { type: 'toast', text: 'Энергия уже полная' });
    const price = m.full ? EN().priceFull : EN().price1;
    if (u.coins < price) return send(sock, { type: 'error', text: 'Не хватает коинов' });
    u.coins -= price; addEnergy(u, m.full ? max : 1); save(); sendMe(u.id);
    send(sock, { type: 'toast', text: m.full ? '⚡ Энергия полная!' : '⚡ +1 энергия' });
  },

  // Эффект ника: себе или в подарок другу (m.to)
  nickFxBuy(sock, m, u) {
    const fx = shop.nickFx.find((x) => x.id === m.id); if (!fx) return;
    const days = Number(m.days) === 30 ? 30 : 7, price = days === 30 ? fx.price30 : fx.price7;
    const x = m.to ? db.users[m.to] : u;
    if (!x) return send(sock, { type: 'error', text: 'Игрок не найден' });
    if (x.id !== u.id && !(u.friends || []).includes(x.id)) return send(sock, { type: 'error', text: 'Дарить эффект можно только друзьям' });
    if (u.coins < price) return send(sock, { type: 'error', text: 'Не хватает коинов' });
    u.coins -= price;
    const base = x.nickFx && x.nickFx.id === fx.id && x.nickFx.until > now() ? x.nickFx.until : now();
    x.nickFx = { id: fx.id, until: base + days * 86400000 };
    save(); sendMe(u.id);
    if (x.id !== u.id) {
      sendMe(x.id);
      notify(x.id, `🎁 ${u.name} подарил(а) тебе эффект ника «${fx.name}» ${fx.emoji} на ${days} дн.!`);
      send(sock, { type: 'toast', text: `Подарок отправлен: ${x.name}` });
    } else send(sock, { type: 'toast', text: `Эффект «${fx.name}» включён на ${days} дн.` });
    const t = tables.get(where.get(x.id)); if (t) t.broadcast();
  },

  // Пополнение пакетом (m.id) или донат на любую сумму (m.usd). Оплата любой криптой через Crypto Bot.
  async pay(sock, m, u) {
    let usd, diamonds, title, kind;
    const pack = shop.packs.find((p) => p.id === m.id);
    if (pack) { usd = pack.usdt; diamonds = pack.diamonds; title = `${pack.diamonds} алмазов — Mafia QAV`; kind = 'pack'; }
    else if (m.usd !== undefined) {
      usd = Math.round(Number(m.usd) * 100) / 100;
      if (!(usd >= shop.donate.min && usd <= shop.donate.max)) return send(sock, { type: 'error', text: `Сумма доната: от $${shop.donate.min} до $${shop.donate.max}` });
      diamonds = Math.floor(usd * shop.donate.diamondsPerUsd);
      title = `Донат Mafia QAV $${usd} (+${diamonds} алмазов)`; kind = 'donate';
    } else return;
    const invId = rid(8);
    const inv = { id: invId, user: u.id, kind, pack: pack ? pack.id : null, diamonds, coins: 0, usdt: usd, status: 'pending', created: now() };
    if (config.cryptoBotToken) {
      try {
        const r = await cryptoApi('createInvoice', {
          currency_type: 'fiat', fiat: 'USD', amount: String(usd), accepted_assets: config.cryptoAssets,
          description: title, payload: invId, expires_in: 3600, allow_comments: false,
        });
        inv.cbId = r.invoice_id;
        inv.url = r.bot_invoice_url || r.pay_url;
      } catch (e) {
        console.error('Crypto Bot:', e.message);
        return send(sock, { type: 'payFail', text: 'Оплата через Crypto Bot сейчас недоступна', contact: adminContact() });
      }
    } else if (!config.devPayments) {
      return send(sock, { type: 'error', text: 'Оплата не настроена' });
    }
    db.invoices[invId] = inv; save();
    send(sock, { type: 'invoice', id: invId, url: inv.url || null, dev: !inv.url, coins: 0, diamonds, usdt: usd, kind });
  },

  donors(sock) {
    const list = Object.values(db.users).filter((x) => (x.donatedUsd || 0) > 0 && !isAdmin(x))   // владельца в топе спонсоров не показываем
      .sort((a, b) => b.donatedUsd - a.donatedUsd).slice(0, 10)
      .map((x) => ({ ...publicCard(x.id), usd: Math.round(x.donatedUsd * 100) / 100 }));
    send(sock, { type: 'donors', list });
  },

  devPaid(sock, m, u) {
    if (!config.devPayments) return;
    const inv = db.invoices[m.id];
    if (inv && inv.user === u.id && !inv.url) creditInvoice(inv);
  },
};

function creditInvoice(inv) {
  if (inv.status === 'paid') return;
  inv.status = 'paid'; inv.paidAt = now();
  const u = db.users[inv.user];
  if (u) {
    u.coins += inv.coins || 0;   // старые счета (до алмазов) — коинами
    u.diamonds = (u.diamonds || 0) + (inv.diamonds || 0);
    u.donatedUsd = Math.round(((u.donatedUsd || 0) + Number(inv.usdt || 0)) * 100) / 100; _spRanks = null;
    sendMe(u.id);
    const got = inv.diamonds ? `+${inv.diamonds} 💎` : `+${inv.coins} коинов`;
    sendTo(u.id, { type: 'toast', text: inv.kind === 'donate' ? `Спасибо за донат! ${got}` : `Оплата получена! ${got}` });
    for (const aid of config.adminTgIds) TG.sendMessage(aid, `💰 <b>Mafia QAV: оплата $${inv.usdt}</b>\n${String(u.name).replace(/[<>&]/g, '')}${u.tgUsername ? ' (@' + u.tgUsername + ')' : ''} — ${inv.kind === 'donate' ? 'донат' : 'пакет коинов'}, +${inv.coins} коинов`);
  }
  save();
}

// ================= Crypto Bot =================
async function cryptoApi(method, params) {
  const res = await fetch(`${config.cryptoBotApi}/${method}`, {
    method: 'POST',
    headers: { 'Crypto-Pay-API-Token': config.cryptoBotToken, 'Content-Type': 'application/json' },
    body: JSON.stringify(params || {}),
  });
  const j = await res.json();
  if (!j.ok) throw new Error(JSON.stringify(j.error));
  return j.result;
}
// Проверяем неоплаченные счета каждые 15 секунд
setInterval(async () => {
  if (!config.cryptoBotToken) return;
  const pending = Object.values(db.invoices).filter((i) => i.status === 'pending' && i.cbId && now() - i.created < 2 * 3600000);
  if (!pending.length) return;
  try {
    const r = await cryptoApi('getInvoices', { invoice_ids: pending.map((i) => i.cbId).join(',') });
    for (const it of r.items || []) {
      const inv = pending.find((i) => i.cbId === it.invoice_id);
      if (!inv) continue;
      if (it.status === 'paid') creditInvoice(inv);
      else if (it.status === 'expired') { inv.status = 'expired'; save(); }
    }
  } catch (e) { console.error('Crypto Bot check:', e.message); }
}, 15000);

// ================= HTTP: раздаём приложение =================
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png',
  '.mp4': 'video/mp4', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.apk': 'application/vnd.android.package-archive', '.mobileconfig': 'application/x-apple-aspen-config', '.ico': 'image/x-icon',
};
// Бот подтверждает вход на сайте: POST /api/tg-login (только с этого же компьютера, с секретом из токена бота)
function apiTgLogin(req, res) {
  let body = '';
  req.on('data', (c) => { body += c; if (body.length > 4096) req.destroy(); });
  req.on('end', () => {
    const reply = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (!TG.secret || req.headers['x-bot-secret'] !== TG.secret) return reply(403, { ok: false, error: 'forbidden' });
    let d; try { d = JSON.parse(body); } catch (e) { return reply(400, { ok: false }); }
    const w = webLogins.get(String(d.code || ''));
    if (!w || w.until < now()) return reply(404, { ok: false, error: 'expired' });
    const u = tgUpsert({ id: d.id, first_name: d.first_name, last_name: d.last_name, username: d.username }, w.linkUid ? db.users[w.linkUid] : null);
    if (isBanned(u)) return reply(200, { ok: false, error: 'banned' });
    w.uid = u.id;
    for (const s2 of w.socks) send(s2, { type: 'loginOk', code: d.code, token: u.token });
    reply(200, { ok: true, name: u.name });
  });
}

// Разовая загрузка Android-пакета (zip из PWABuilder) администратором: нужен одноразовый ключ из data/upload_secret.txt
function apiUploadPackage(req, res) {
  const cors = { 'Access-Control-Allow-Origin': 'https://www.pwabuilder.com', 'Access-Control-Allow-Headers': 'x-upload-secret, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  const secFile = path.join(DATA_DIR, 'upload_secret.txt');
  let secret = '';
  try { secret = fs.readFileSync(secFile, 'utf8').trim(); } catch (e) {}
  if (!secret || req.headers['x-upload-secret'] !== secret) { res.writeHead(403, cors); return res.end('forbidden'); }
  const chunks = []; let size = 0;
  req.on('data', (c) => { size += c.length; if (size > 80 * 1024 * 1024) req.destroy(); else chunks.push(c); });
  req.on('end', () => {
    const buf = Buffer.concat(chunks);
    if (buf.length < 1000 || buf[0] !== 0x50 || buf[1] !== 0x4b) { res.writeHead(400, cors); return res.end('not a zip'); }
    fs.writeFileSync(path.join(DATA_DIR, 'package.zip'), buf);
    fs.unlinkSync(secFile);   // ключ одноразовый
    console.log('   📦 Android-пакет получен: data/package.zip (' + Math.round(buf.length / 1024) + ' КБ)');
    res.writeHead(200, cors); res.end('ok');
  });
}

const server = http.createServer((req, res) => {
  if (req.url === '/api/upload-package') return apiUploadPackage(req, res);
  if (req.method === 'POST' && req.url === '/api/tg-login') return apiTgLogin(req, res);
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p.startsWith('/ua/')) {   // свои аватарки игроков
    const f = p.slice(4);
    if (!/^[a-z0-9_]+\.(jpg|webp)$/.test(f)) { res.writeHead(404); return res.end(); }
    return fs.readFile(path.join(UA_DIR, f), (err, data) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': f.endsWith('.jpg') ? 'image/jpeg' : 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable' });
      res.end(data);
    });
  }
  if (p.startsWith('/pm/')) return EXT.media(p, res);   // картинки постов и сторис
  if (p === '/') p = '/index.html';
  if (p === '/privacy') p = '/privacy.html';
  if (p === '/download' || p === '/download/') p = '/download/index.html';
  const file = path.normalize(path.join(APP_DIR, p));
  if (!file.startsWith(APP_DIR)) { res.writeHead(403); return res.end(); }
  serveStatic(req, res, file, p);
});

// ---- Быстрая раздача файлов: сжатие (brotli/gzip), кэш в памяти, ETag/304, долгий кэш для версий ?v= ----
const zlib = require('zlib');
const fileCache = new Map();   // путь → { mtime, size, raw, gz, br, etag }
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.webmanifest', '.svg']);
const LONG_CACHE = new Set(['.png', '.webp', '.jpg', '.ico', '.svg']);
function loadStatic(file, p, st) {
  let c = fileCache.get(file);
  if (c && c.mtime === st.mtimeMs && c.size === st.size && (p !== '/index.html' || c.build === BUILD)) return c;
  let data = fs.readFileSync(file);
  // новая версия файлов при каждом запуске — Telegram и браузеры не покажут старую
  // все свои скрипты и стили получают номер версии — после обновления телефон не возьмёт старый файл из кеша
  if (p === '/index.html') data = Buffer.from(String(data).replace(/(src|href)="(?!https?:|\/\/|data:)([\w\-.\/]+\.(?:js|css))(\?v=[^"]*)?"/g, `$1="$2?v=${BUILD}"`));
  const ext = path.extname(file);
  c = { mtime: st.mtimeMs, size: st.size, build: BUILD, raw: data, etag: '"' + crypto.createHash('sha1').update(data).digest('base64').slice(0, 20) + '"' };
  if (COMPRESSIBLE.has(ext) && data.length > 1024) {
    c.br = zlib.brotliCompressSync(data, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 10, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: data.length } });
    c.gz = zlib.gzipSync(data, { level: 9 });
  }
  fileCache.set(file, c);
  return c;
}
function serveStatic(req, res, file, p) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
    const ext = path.extname(file);
    const base = { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Access-Control-Allow-Origin': '*' };
    // видео (интро перед игрой): с поддержкой Range — без неё iPhone не проигрывает mp4
    if (ext === '.mp4') {
      const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
      const vh = { ...base, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=604800' };
      if (m) {
        let a = m[1] === '' ? Math.max(0, st.size - Number(m[2])) : Number(m[1]);
        let b = m[1] !== '' && m[2] !== '' ? Math.min(Number(m[2]), st.size - 1) : st.size - 1;
        if (!(a <= b && a < st.size)) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
        res.writeHead(206, { ...vh, 'Content-Range': `bytes ${a}-${b}/${st.size}`, 'Content-Length': b - a + 1 });
        if (req.method === 'HEAD') return res.end();
        return fs.createReadStream(file, { start: a, end: b }).on('error', () => res.destroy()).pipe(res);
      }
      res.writeHead(200, { ...vh, 'Content-Length': st.size });
      if (req.method === 'HEAD') return res.end();
      return fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
    }
    // большие файлы для скачивания (APK, профиль iPhone) — потоком, без памяти
    if (ext === '.apk' || ext === '.mobileconfig' || st.size > 8 * 1024 * 1024) {
      res.writeHead(200, { ...base, 'Content-Length': st.size, 'Cache-Control': 'no-cache',
        ...(ext === '.apk' ? { 'Content-Disposition': 'attachment; filename="MafiaCup.apk"' } : {}) });
      if (req.method === 'HEAD') return res.end();
      return fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
    }
    let c;
    try { c = loadStatic(file, p, st); } catch (e) { res.writeHead(404); return res.end('Not found'); }
    const versioned = /[?&]v=/.test(req.url || '');
    const cache = versioned ? 'public, max-age=31536000, immutable'    // app.js?v=… — меняется с каждым запуском сервера
      : LONG_CACHE.has(ext) ? 'public, max-age=604800'                 // картинки — неделя
      : 'no-cache';                                                    // index.html, sw.js и т.п. — всегда проверять (304)
    const head = { ...base, 'Cache-Control': cache, ETag: c.etag, Vary: 'Accept-Encoding' };
    if (req.headers['if-none-match'] === c.etag) { res.writeHead(304, head); return res.end(); }
    const ae = String(req.headers['accept-encoding'] || '');
    let body = c.raw;
    if (c.br && /\bbr\b/.test(ae)) { body = c.br; head['Content-Encoding'] = 'br'; }
    else if (c.gz && /\bgzip\b/.test(ae)) { body = c.gz; head['Content-Encoding'] = 'gzip'; }
    head['Content-Length'] = body.length;
    res.writeHead(200, head);
    res.end(req.method === 'HEAD' ? undefined : body);
  });
}

// Мозг тестовых ботов: раз в секунду смотрим столы с ботами и делаем за них ходы (с небольшой «человеческой» задержкой)
const pick = (a) => a[Math.floor(Math.random() * a.length)];
setInterval(() => {
  for (const t of tables.values()) {
    if (t.status !== 'game') continue;
    const bots = t.order.filter(isBot);
    if (!bots.length) continue;
    const key = [t.phase, t.day, t.speaker, t.voteRound, t.eliminated, t.voteFor].join('|');
    if (t._botKey !== key) { t._botKey = key; t._botDue = new Map(bots.map((id) => [id, Date.now() + 1500 + Math.random() * 3500])); }
    for (const id of bots) {
      const due = t._botDue.get(id);
      if (!due || Date.now() < due) continue;
      t._botDue.delete(id);
      try { botAct(t, id); } catch (e) { console.error('bot', e); }
      if (t.status !== 'game' || t._botKey !== [t.phase, t.day, t.speaker, t.voteRound, t.eliminated, t.voteFor].join('|')) break;   // фаза сменилась — новый план
    }
  }
}, 1000);
function botAct(t, id) {
  const p = t.players.get(id); if (!p) return;
  const alive = t.aliveIds(), others = alive.filter((x) => x !== id);
  const isM = (x) => ['mafia', 'don'].includes(t.roleOf(x));
  if (t.phase === 'speech' && t.speaker === id && t.gameType === 'classic' && !t.nominatedBy[id] && Math.random() < 0.6) {   // классика: иногда выставляет кандидатуру
    const c = others.filter((x) => !t.nominees.includes(x));
    if (c.length) t.nominate(id, pick(c));
  }
  if ((t.phase === 'speech' || t.phase === 'defense') && t.speaker === id) return t.pass(id);   // «сказал речь» — пас
  if (t.phase === 'lastword' && t.eliminated === id) return t.pass(id);
  if (!p.alive) return;
  if (t.phase === 'free') return t.skipFree(id);
  if (t.phase === 'vote' && t.gameType === 'classic') {   // классика: голосует за текущую кандидатуру или ждёт следующую
    if (t.voteFor && !t.votes[id] && Math.random() < 0.4) t.vote(id, t.voteFor);
    return;
  }
  if (t.phase === 'vote') {
    const cand = (t.candidates || others).filter((x) => x !== id);
    return t.vote(id, Math.random() < 0.15 || !cand.length ? 'skip' : pick(cand));
  }
  if (t.phase === 'voteall') return t.vote(id, Math.random() < 0.5 ? 'all' : 'none');
  if (t.phase === 'night') {
    const r = p.role;
    if (isM(id)) {
      const victims = alive.filter((x) => !isM(x));
      if (victims.length && !t.night.mafia[id]) t.nightAction(id, pick(victims));
      if (r === 'don' && !t.night.don) { const c = others.filter((x) => !isM(x)); if (c.length) t.donCheck(id, pick(c)); }
    } else if (r === 'doctor') { const c = alive.filter((x) => x !== t.lastHealed); if (c.length) t.nightAction(id, pick(c)); }
    else if (r === 'sheriff') { if (others.length) t.nightAction(id, pick(others)); }
  }
}

// ---------- Подключение обновления «Соцсеть» ----------
{
  const ctx = { treeOf: userTree, treeItemPts: itemPts, treeUnplace: unplace, newKey, broadcastAll, db, save, send, sendTo, sendMe, handlers, shop, publicCard, isAdmin, can, roleOf, isStaff, isVip, clean, rid, now, dayKey, DATA_DIR, staffLog, clients, addEnergy };
  const coreHandlers = { ...handlers };   // игровые команды — модули не должны их перезаписывать
  const social = require('./social').install(ctx);
  const pass = require('./pass').install(ctx);
  const kings = require('./kings').install(ctx);   // «Цари Армении»: рамки и эмблемы за задания
  const market = require('./market').install(ctx);   // рынок за алмазы, конструктор рамок, оформление стола
  require('./quiz').install(ctx);   // турнир-викторина «Знаток мафии»: сетка 16, дуэли, призы в алмазах
  EXT.refAttach = require('./referral').install({ ...ctx, TG, config }).attach;   // конкурс приглашений до 31.12: 1000/500/250 💎
  Object.assign(EXT, {
    social: (viewerId, x) => ({ ...social.socialOf(viewerId, x), ...kings.social(x) }),
    onDelete: social.onDelete, media: social.media, verifyPendingOf: social.verifyPendingOf, xp: pass.addXp,
    summary: (u) => ({ ...pass.summary(u), ...kings.summary(u), ...market.summary(u) }),
    kq: kings.bump, emblemOf: kings.emblemOf,
  });
  for (const [k, f] of Object.entries(coreHandlers)) if (handlers[k] !== f) { console.error(`⚠️ Модуль перезаписал игровую команду «${k}» — возвращаю игровую`); handlers[k] = f; }
}

ws.attach(server, '/ws', (sock, req) => {
  sock.alive = true;
  sock.ip = String((req && (req.headers['cf-connecting-ip'] || (req.headers['x-forwarded-for'] || '').split(',')[0] || req.socket.remoteAddress)) || '?').trim();
  sock.on('message', async (raw) => {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (m.type === 'pong') return;
    const h = typeof m.type === 'string' && Object.prototype.hasOwnProperty.call(handlers, m.type) ? handlers[m.type] : null;
    if (typeof h !== 'function') return;   // чужие типы (в т.ч. constructor, __proto__) игнорируем
    if (!['auth', 'webLogin', 'pwRegister', 'pwLogin', 'pwRecover'].includes(m.type) && !sock.uid) return send(sock, { type: 'needRegister', bot: TG.bot.username });
    try { await h(sock, m, db.users[sock.uid]); }
    catch (e) { console.error('Ошибка в', m.type, e); }
  });
  sock.on('close', () => {
    const uid = sock.uid; if (!uid) return;
    if (db.users[uid]) { db.users[uid].lastSeen = now(); save(); }
    const set = clients.get(uid);
    if (set) { set.delete(sock); if (!set.size) clients.delete(uid); }
    if (!clients.has(uid)) {
      const t = anyTable(where.get(uid));
      if (t) t.disconnected(uid);
      stopSpectate(uid);
      endCallOf(uid, 'offline');
      pushFriendsStatus(uid);
    }
  });
});

// ---------- Автообновление без ручного перезапуска ----------
// 1) Файлы игры (app/): сервер сам замечает изменения, выпускает новую версию и сообщает всем игрокам.
//    В меню игра обновится сама, а за столом игрок увидит кнопку «Обновить» — партия не прерывается.
// 2) Код сервера (server/): если сервер запущен ботом (AUTO_RESTART=1), он сам перезапускается —
//    но только когда ни за одним столом не идёт партия. Бот сразу поднимает новую версию.
{
  const sig = (dir, re) => { try { return fs.readdirSync(dir).filter((f) => re.test(f)).map((f) => { const st = fs.statSync(path.join(dir, f)); return f + ':' + st.mtimeMs + ':' + st.size; }).sort().join('|'); } catch (e) { return ''; } };
  const APP_RE = /\.(js|css|html)$/, SRV_RE = /\.js$/;
  let appSig = sig(APP_DIR, APP_RE), srvSig = sig(__dirname, SRV_RE), pendingApp = null, restartWanted = false, warned = false, waitSince = 0;
  const AUTO = process.env.AUTO_RESTART === '1';
  setInterval(() => {
    const a = sig(APP_DIR, APP_RE);
    if (a !== appSig) {
      if (pendingApp !== a) { pendingApp = a; return; }   // ждём, пока запись файлов закончится
      appSig = a; pendingApp = null;
      BUILD = Date.now().toString(36);
      console.log(`🔄 Файлы игры обновлены — версия ${BUILD}, сообщаю игрокам`);
      for (const set of clients.values()) for (const s of set) send(s, { type: 'update', build: BUILD });
    }
    if (!restartWanted && sig(__dirname, SRV_RE) !== srvSig) {
      restartWanted = true;
      console.log(AUTO ? '🔄 Код сервера обновлён — перезапущусь сам, как только закончатся партии' : '⚠️ Код сервера обновлён — нужен перезапуск (бот перезапускает сам, если сервер запущен ботом)');
    }
    if (!restartWanted || !AUTO) return;
    // ждём: ни одной идущей партии и ни одного лобби, где уже собрались люди
    // (лобби ждём не дольше 20 минут — иначе один забытый стол держал бы обновление вечно; идущую партию ждём всегда)
    const humans = (t) => (t.order || []).filter((id) => !String(id).startsWith('bot_')).length;
    const all = [...tables.values(), ...dtables.values()];
    const playing = all.some((t) => t.status === 'game');
    const lobby = all.some((t) => t.status === 'lobby' && humans(t) >= 2);
    if (!waitSince) waitSince = Date.now();
    if (playing || (lobby && Date.now() - waitSince < 20 * 60000)) { if (!warned) { warned = true; console.log('   …идут партии, жду'); } return; }
    console.log('🔄 Перезапуск сервера для обновления…');
    for (const set of clients.values()) for (const s of set) send(s, { type: 'toast', text: '🔄 Игра обновляется — переподключение через пару секунд' });
    try { clearTimeout(saveTimer); const tmp = DB_FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db, null, 1)); fs.renameSync(tmp, DB_FILE); } catch (e) { console.error('Не удалось сохранить базу перед перезапуском', e); return; }
    setTimeout(() => process.exit(75), 500);   // код 75 = «перезапусти меня» для бота
  }, 4000);
}

// Пинг, чтобы мобильные сети не рвали соединение
setInterval(() => { for (const set of clients.values()) for (const s of set) s.ping(); }, 25000);

server.listen(config.port, () => {
  rollover();
  TG.init();
  console.log(`\n🏆 Mafia QAV запущен: http://localhost:${config.port}`);
  console.log(`   Пользователей в базе: ${Object.keys(db.users).length}`);
  if (config.devPayments) console.log('   ⚠️  Включена ТЕСТОВАЯ оплата (DEV_PAYMENTS). Перед запуском для людей выключи.');
  if (config.fast) console.log('   ⚡ Быстрые таймеры (FAST=1)');
});
