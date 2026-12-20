// Mafia QAV — боевой пропуск: бесплатная и платная (алмазы) дорожки наград за опыт сезона.
// Подключается из server.js: require('./pass').install(ctx). Настройки сезона — shop.pass.
'use strict';

function install(ctx) {
  const { db, save, send, sendTo, sendMe, handlers, shop, now, isVip, addEnergy } = ctx;
  const P = () => shop.pass;
  const active = () => now() >= Date.parse(P().start) && now() < Date.parse(P().end);

  function bpOf(u) {
    if (!u.bp || u.bp.season !== P().season) u.bp = { season: P().season, xp: 0, paid: false, free: [], prem: [] };
    return u.bp;
  }
  const levelOf = (xp) => Math.min(P().levels, Math.floor(xp / P().xpPerLevel));

  // опыт за игру; why — для текста уведомления
  function addXp(u, n, why) {
    if (!u || !active() || !(n > 0)) return;
    const bp = bpOf(u);
    const before = levelOf(bp.xp);
    bp.xp = Math.min(P().levels * P().xpPerLevel, bp.xp + n);
    const after = levelOf(bp.xp);
    if (after > before) sendTo(u.id, { type: 'passLevel', level: after, text: `Боевой пропуск: уровень ${after}! Забери награду` });
  }

  function claimable(u) {
    const bp = bpOf(u), lvl = levelOf(bp.xp);
    let n = 0;
    P().rewards.forEach((r, i) => {
      const L = i + 1; if (L > lvl) return;
      if (r.free && !bp.free.includes(L)) n++;
      if (bp.paid && r.paid && !bp.prem.includes(L)) n++;
    });
    return n;
  }

  function summary(u) {
    if (!P() || !active()) return { pass: null };
    const bp = bpOf(u);
    return { pass: { season: P().season, level: levelOf(bp.xp), xp: bp.xp, paid: bp.paid, claimable: claimable(u), end: Date.parse(P().end) } };
  }

  function grant(u, r) {
    if (r.coins) u.coins += r.coins;
    if (r.diamonds) u.diamonds = (u.diamonds || 0) + r.diamonds;
    if (r.energy) addEnergy(u, r.energy);
    if (r.spins) u.spins = (u.spins || 0) + r.spins;
    if (r.vip) u.vipUntil = Math.max(u.vipUntil || 0, now()) + r.vip * 86400000;
    if (r.frame) { if (!u.frames.includes(r.frame)) u.frames.push(r.frame); else u.coins += 200; }   // рамка уже есть — 200 коинов взамен
  }
  const rewardText = (r) => [r.coins && `${r.coins} коинов`, r.diamonds && `${r.diamonds} 💎`, r.energy && `${r.energy} ⚡`, r.spins && `${r.spins} спин. рулетки`, r.vip && `Premium ${r.vip} дн.`, r.frame && `рамка «${(shop.passFrames[r.frame] || r.frame)}»`].filter(Boolean).join(', ');

  function info(u) {
    const bp = bpOf(u);
    return { type: 'bpInfo', active: active(), season: P().season, name: P().name, start: Date.parse(P().start), end: Date.parse(P().end), price: P().price, levels: P().levels, xpPerLevel: P().xpPerLevel, xpRules: P().xp, rewards: P().rewards, frames: shop.passFrames, xp: bp.xp, level: levelOf(bp.xp), paid: bp.paid, free: bp.free, prem: bp.prem };
  }

  Object.assign(handlers, {
    // ВАЖНО: не «pass» — так называется кнопка «Пас — закончить речь» в мафии
    bpInfo(sock, m, u) { send(sock, info(u)); },
    passBuy(sock, m, u) {
      if (!active()) return send(sock, { type: 'error', text: 'Сезон сейчас не идёт' });
      const bp = bpOf(u);
      if (bp.paid) return send(sock, { type: 'toast', text: 'Платный пропуск уже открыт' });
      if ((u.diamonds || 0) < P().price) return send(sock, { type: 'needDiamonds', need: P().price - (u.diamonds || 0), text: 'Не хватает алмазов' });
      u.diamonds -= P().price; bp.paid = true; save(); sendMe(u.id);
      send(sock, { type: 'toast', text: 'Платный боевой пропуск открыт! 💎' });
      send(sock, info(u));
    },
    passClaim(sock, m, u) {
      const bp = bpOf(u), lvl = levelOf(bp.xp);
      const todo = [];
      P().rewards.forEach((r, i) => {
        const L = i + 1; if (L > lvl) return;
        if (m.all || (m.level === L && m.track === 'free')) if (r.free && !bp.free.includes(L)) todo.push(['free', L, r.free]);
        if (m.all || (m.level === L && m.track === 'paid')) if (bp.paid && r.paid && !bp.prem.includes(L)) todo.push(['prem', L, r.paid]);
      });
      if (!todo.length) return send(sock, { type: 'toast', text: 'Нет наград, которые можно забрать' });
      for (const [tr, L, r] of todo) { grant(u, r); bp[tr].push(L); }
      save(); sendMe(u.id);
      send(sock, { type: 'toast', text: 'Получено: ' + todo.map(([, , r]) => rewardText(r)).join(' · ') });
      send(sock, info(u));
    },
  });

  return { addXp, summary, bpOf };
}

module.exports = { install };
