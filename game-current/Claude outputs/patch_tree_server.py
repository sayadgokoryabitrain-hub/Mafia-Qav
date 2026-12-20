import io,sys
p=sys.argv[1]; s=io.open(p,encoding='utf-8').read()
def R(o,n,c=1):
    global s
    assert s.count(o)==c,(o[:90],s.count(o)); s=s.replace(o,n)
def cut(a,b):
    i=s.index(a); j=s.index(b,i); return i,j

# ---------- функции ёлки v2 ----------
i,j=cut("function userTree(u) {","function pickWeighted(list) {")
s=s[:i]+r"""// ---------- Ёлка v2: растёт, игрушки улучшаются до 50 уровня ----------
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
"""+s[j:]
# drop → предмет
R("""  const d = pickWeighted(TE.decor);
  t.inv[d.id] = (t.inv[d.id] || 0) + 1;
  return { decor: d.id, name: d.name, rarity: d.rarity };""","""  const d = pickWeighted(TE.decor);
  t.items.push({ k: newKey(), d: d.id, l: 1, c: null });
  t.xp += 5;   // каждая находка немного растит ёлку
  while (t.lvl < TREE_MAX_LVL && t.xp >= treeNeed(t.lvl)) { t.xp -= treeNeed(t.lvl); t.lvl += 1; }
  userTree(u);
  return { decor: d.id, name: d.name, rarity: d.rarity };""")
R("""function treePublic(u) {
  const t = userTree(u);
  return { paint: t.paint, top: t.top, slots: t.slots, under: t.under, likes: t.likes || 0, score: treeScore(t) };
}""","""function treePublic(u) {
  const t = userTree(u);
  const pub = (k) => { const it = itemOf(t, k); return it ? { d: it.d, l: it.l, c: it.c } : null; };
  return { v: 2, paint: t.paint, top: pub(t.top), slots: t.slots.map(pub), under: t.under.map(pub), likes: t.likes || 0, score: treeScore(t), lvl: t.lvl };
}""")
R("""  return Object.values(db.users).filter((x) => x.tree && treeScore(x.tree) > 0)
    .sort((a, b) => treeScore(b.tree) - treeScore(a.tree)).slice(0, n)""","""  return Object.values(db.users).filter((x) => x.tree && (userTree(x), treeScore(x.tree) > 0))
    .sort((a, b) => treeScore(b.tree) - treeScore(a.tree)).slice(0, n)""")
# ---------- команды ----------
i,j=cut("  tree(sock, m, u) {","  trees(sock, m, u) {")
s=s[:i]+r"""  tree(sock, m, u) {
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
"""+s[j:]
# дроп за задания — всегда (ёлка теперь круглый год)
R("    const drop = treeActive() ? treeDrop(u) : null;","    const drop = treeDrop(u);")
R("""      if (treeActive()) {
        const drops = [treeDrop(u)]; if (r.won) drops.push(treeDrop(u));""","""      {
        const drops = [treeDrop(u)]; if (r.won) drops.push(treeDrop(u));""")
# лайки — всегда
R("""    if (!x || m.id === u.id || !x.tree) return;
    if (!treeActive()) return;""","""    if (!x || m.id === u.id || !x.tree) return;""")
# модулю нужна ёлка игрока (рынок игрушек)
R("const ctx = { db, save, send, sendTo, sendMe, handlers, shop,","const ctx = { treeOf: userTree, treeItemPts: itemPts, treeUnplace: unplace, newKey, broadcastAll, db, save, send, sendTo, sendMe, handlers, shop,")
io.open(p,'w',encoding='utf-8',newline='').write(s); print('tree server ok')
