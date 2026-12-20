// Mafia QAV — рынок за алмазы, конструктор рамок, оформление стола.
// Рынок: игрок выставляет игрушку с ёлки или свою рамку за алмазы, другой покупает. Пока лот выставлен — вещь «на витрине» (её нет у продавца).
// Игра берёт комиссию (shop.market.fee). Конструктор: игрок собирает рамку (форма, 2 цвета, эффект, значок) — она его, её можно продать.
// Оформление стола: покупается за алмазы, его видят все за столами, которые создаёт игрок.
'use strict';

function install(ctx) {
  const { db, save, send, sendTo, sendMe, handlers, shop, clean, rid, now, treeOf, treeItemPts, treeUnplace, newKey, broadcastAll } = ctx;
  if (!Array.isArray(db.market)) db.market = [];
  if (!db.cframes || typeof db.cframes !== 'object') db.cframes = {};
  shop.cframes = db.cframes;   // описания всех рамок игроков уходят клиентам вместе с магазином
  const M = shop.market, CF = shop.cframe;
  const HEX = /^#[0-9a-f]{6}$/i;
  const decorOf = (id) => shop.tree.decor.find((d) => d.id === id);

  const lotView = (l) => ({
    id: l.id, kind: l.kind, price: l.price, at: l.at, seller: l.seller, sellerName: db.users[l.seller] ? db.users[l.seller].name : '???',
    item: l.item, frame: l.frame || null,
    name: l.kind === 'decor' ? `${decorOf(l.item.d)?.name || 'Игрушка'} · ур. ${l.item.l}` : (db.cframes[l.frame]?.name || 'Рамка'),
    pts: l.kind === 'decor' ? treeItemPts(l.item) : null,
  });
  const listFor = (u) => ({ type: 'market', lots: db.market.slice().sort((a, b) => b.at - a.at).slice(0, 150).map(lotView), mine: db.market.filter((l) => l.seller === u.id).length, fee: M.fee });
  const myFrames = (u) => (u.frames || []).filter((id) => db.cframes[id]);

  Object.assign(handlers, {
    // ---------- рынок ----------
    market(sock, m, u) { send(sock, listFor(u)); },
    marketSell(sock, m, u) {
      const price = Math.floor(Number(m.price));
      if (!(price >= 1 && price <= M.maxPrice)) return send(sock, { type: 'error', text: `Цена — от 1 до ${M.maxPrice} 💎` });
      if (db.market.filter((l) => l.seller === u.id).length >= M.maxListings) return send(sock, { type: 'error', text: `Можно выставить не больше ${M.maxListings} лотов` });
      const lot = { id: 'm_' + rid(6), seller: u.id, price, at: now() };
      if (m.kind === 'decor') {
        const t = treeOf(u), it = t.items.find((x) => x.k === String(m.k || ''));
        if (!it) return send(sock, { type: 'error', text: 'Нет такой игрушки' });
        treeUnplace(t, it.k);
        t.items = t.items.filter((x) => x !== it);
        Object.assign(lot, { kind: 'decor', item: { d: it.d, l: it.l, c: it.c } });
      } else if (m.kind === 'frame') {
        const id = String(m.frame || '');
        if (!db.cframes[id] || !(u.frames || []).includes(id)) return send(sock, { type: 'error', text: 'Продавать можно только свои рамки из конструктора' });
        u.frames = u.frames.filter((x) => x !== id);
        if (u.frame === id) u.frame = null;
        Object.assign(lot, { kind: 'frame', frame: id });
      } else return;
      db.market.push(lot);
      save(); sendMe(u.id);
      send(sock, { type: 'toast', text: `Выставлено на рынок за 💎 ${price}` });
      send(sock, listFor(u));
      if (m.kind === 'decor' && handlers.tree) handlers.tree(sock, {}, u);
    },
    marketCancel(sock, m, u) {
      const l = db.market.find((x) => x.id === m.id && x.seller === u.id); if (!l) return;
      db.market = db.market.filter((x) => x !== l);
      if (l.kind === 'decor') treeOf(u).items.push({ k: newKey(), ...l.item });
      else { u.frames = u.frames || []; if (!u.frames.includes(l.frame)) u.frames.push(l.frame); }
      save(); sendMe(u.id);
      send(sock, { type: 'toast', text: 'Лот снят — вещь вернулась к тебе' });
      send(sock, listFor(u));
    },
    marketBuy(sock, m, u) {
      const l = db.market.find((x) => x.id === m.id); if (!l) return send(sock, { type: 'error', text: 'Лот уже купили или сняли' });
      if (l.seller === u.id) return send(sock, { type: 'error', text: 'Это твой лот' });
      if ((u.diamonds || 0) < l.price) return send(sock, { type: 'error', text: `Не хватает алмазов: нужно 💎 ${l.price}` });
      if (l.kind === 'frame' && (u.frames || []).includes(l.frame)) return send(sock, { type: 'error', text: 'Эта рамка у тебя уже есть' });
      const seller = db.users[l.seller];
      db.market = db.market.filter((x) => x !== l);
      u.diamonds -= l.price;
      const got = l.price - Math.floor(l.price * M.fee);
      if (seller) seller.diamonds = (seller.diamonds || 0) + got;
      if (l.kind === 'decor') treeOf(u).items.push({ k: newKey(), ...l.item });
      else { u.frames = u.frames || []; u.frames.push(l.frame); }
      (db.marketLog = db.marketLog || []).push({ id: l.id, kind: l.kind, price: l.price, from: l.seller, to: u.id, at: now() });
      if (db.marketLog.length > 2000) db.marketLog.splice(0, db.marketLog.length - 2000);
      save(); sendMe(u.id);
      if (seller) { sendMe(seller.id); sendTo(seller.id, { type: 'toast', text: `🏪 ${u.name} купил(а) твой лот — +💎 ${got}` }); }
      send(sock, { type: 'toast', text: `Куплено за 💎 ${l.price}` });
      send(sock, listFor(u));
    },

    // ---------- конструктор рамок ----------
    cframeCreate(sock, m, u) {
      const name = clean(m.name, 24);
      if (!name) return send(sock, { type: 'error', text: 'Придумай название рамке' });
      const c1 = String(m.c1 || ''), c2 = String(m.c2 || '');
      if (!HEX.test(c1) || !HEX.test(c2)) return;
      const style = CF.styles.some((x) => x.id === m.style) ? m.style : 'ring';
      const fx = CF.fx.some((x) => x.id === m.fx) ? m.fx : 'none';
      const emoji = CF.emojis.includes(m.emoji) ? m.emoji : '';
      if ((u.diamonds || 0) < CF.diamonds) return send(sock, { type: 'error', text: `Нужно 💎 ${CF.diamonds}` });
      if (myFrames(u).length >= 30) return send(sock, { type: 'error', text: 'У тебя уже 30 своих рамок — продай или удали старые' });
      u.diamonds -= CF.diamonds;
      const id = 'cf_' + rid(5);
      const f = { id, name, c1: c1.toLowerCase(), c2: c2.toLowerCase(), style, fx, emoji, by: u.id, byName: u.name, at: now() };
      db.cframes[id] = f;
      u.frames = u.frames || []; u.frames.push(id); u.frame = id;
      save(); sendMe(u.id);
      broadcastAll({ type: 'cframe', frame: f });   // всем: как рисовать новую рамку
      send(sock, { type: 'toast', text: `🖌 Рамка «${name}» готова и надета!` });
    },

    // ---------- оформление стола ----------
    skinBuy(sock, m, u) {
      const s = (shop.tableSkins || []).find((x) => x.id === m.id); if (!s) return;
      u.tSkins = u.tSkins || ['classic'];
      if (!u.tSkins.includes(s.id)) {
        if ((u.diamonds || 0) < s.diamonds) return send(sock, { type: 'error', text: `Нужно 💎 ${s.diamonds}` });
        u.diamonds -= s.diamonds; u.tSkins.push(s.id);
      }
      u.tSkin = s.id;
      save(); sendMe(u.id);
      send(sock, { type: 'toast', text: `🎨 Твой стол: «${s.name}». Его увидят все за столами, которые ты создаёшь` });
    },
  });

  return { summary: (u) => ({ tSkin: u.tSkin || 'classic', tSkins: u.tSkins || ['classic'] }) };
}

module.exports = { install };
