// Mafia QAV — коллекция «Цари Армении».
// За задания игрок получает рамку царя и его эмблему (значок рядом с ником). История царей — в app/kings.js.
// Данные игрока: u.kings = { claimed: [id], ready: [id] }, u.kq = { tasks, doctorWin, sheriffWin, ... }, u.emblem = id.

const KINGS = [
  { id: 'artashes', task: 'games', need: 10, coins: 100 },
  { id: 'artavazd', task: 'posts', need: 5, coins: 100 },
  { id: 'pap', task: 'm3stars', need: 60, coins: 150 },
  { id: 'arshak', task: 'dwins', need: 20, coins: 150 },
  { id: 'trdat', task: 'tasks', need: 30, coins: 200 },
  { id: 'ashot', task: 'followers', need: 20, coins: 200 },
  { id: 'gagik', task: 'doctorWin', need: 10, coins: 250 },
  { id: 'levon', task: 'sheriffWin', need: 10, coins: 250 },
  { id: 'tigran', task: 'wins', need: 50, coins: 500, diamonds: 30, all: true },   // нужны все остальные эмблемы
];

function install(ctx) {
  const { db, save, send, sendTo, sendMe, handlers } = ctx;
  const K = (u) => (u.kings && Array.isArray(u.kings.claimed) ? u.kings : (u.kings = { claimed: [], ready: [] }));
  const Q = (u) => u.kq || (u.kq = {});
  const byId = (id) => KINGS.find((k) => k.id === id);

  function progress(u, task) {
    switch (task) {
      case 'games': return u.games || 0;
      case 'wins': return u.wins || 0;
      case 'dwins': return u.dWins || 0;
      case 'm3stars': return Object.values(u.m3Stars || {}).reduce((a, b) => a + (Number(b) || 0), 0);
      case 'posts': return (db.posts || []).filter((p) => p.uid === u.id && !p.hidden).length;
      case 'followers': { let n = 0; for (const x of Object.values(db.users)) if (Array.isArray(x.following) && x.following.includes(u.id)) n++; return n; }
      default: return Q(u)[task] || 0;
    }
  }
  const othersDone = (u) => KINGS.filter((k) => !k.all).every((k) => K(u).claimed.includes(k.id));
  const isDone = (u, k) => progress(u, k.task) >= k.need && (!k.all || othersDone(u));

  // напомнить игроку, что задание царя выполнено (один раз на каждого царя)
  function check(u) {
    const st = K(u); if (!Array.isArray(st.ready)) st.ready = [];
    let changed = false;
    for (const k of KINGS) {
      if (st.claimed.includes(k.id) || st.ready.includes(k.id) || !isDone(u, k)) continue;
      st.ready.push(k.id); changed = true;
      sendTo(u.id, { type: 'kingReady', id: k.id });
    }
    return changed;
  }
  function bump(u, key, n = 1) {
    if (!u) return;
    if (key) Q(u)[key] = (Q(u)[key] || 0) + n;
    if (check(u)) save();
  }

  const emblemOf = (u) => (u && u.emblem && K(u).claimed.includes(u.emblem) ? u.emblem : null);
  const summary = (u) => {
    const st = K(u);
    return { emblem: emblemOf(u), kings: { claimed: st.claimed.length, ready: KINGS.filter((k) => !st.claimed.includes(k.id) && isDone(u, k)).length, total: KINGS.length } };
  };

  Object.assign(handlers, {
    kings(sock, m, u) {
      check(u);
      const st = K(u);
      send(sock, {
        type: 'kings', emblem: emblemOf(u),
        list: KINGS.map((k) => ({ id: k.id, task: k.task, need: k.need, coins: k.coins, diamonds: k.diamonds || 0, all: !!k.all,
          progress: Math.min(k.need, progress(u, k.task)), done: isDone(u, k), claimed: st.claimed.includes(k.id) })),
      });
    },
    kingClaim(sock, m, u) {
      const k = byId(m.id); if (!k) return;
      const st = K(u);
      if (st.claimed.includes(k.id)) return send(sock, { type: 'error', text: 'Награда уже получена' });
      if (!isDone(u, k)) return send(sock, { type: 'error', text: k.all && !othersDone(u) ? 'Сначала собери эмблемы всех остальных царей' : 'Задание ещё не выполнено' });
      st.claimed.push(k.id);
      st.ready = (st.ready || []).filter((x) => x !== k.id);
      const fid = 'k_' + k.id;
      if (!u.frames.includes(fid)) u.frames.push(fid);
      u.coins += k.coins;
      if (k.diamonds) u.diamonds = (u.diamonds || 0) + k.diamonds;
      if (!emblemOf(u)) u.emblem = k.id;   // первая эмблема надевается сама
      check(u);
      save(); sendMe(u.id);
      send(sock, { type: 'kingClaimed', id: k.id, coins: k.coins, diamonds: k.diamonds || 0 });
      handlers.kings(sock, m, u);
    },
    kingEmblem(sock, m, u) {
      const id = m.id ? String(m.id) : null;
      if (id && !K(u).claimed.includes(id)) return send(sock, { type: 'error', text: 'Эта эмблема ещё не получена' });
      u.emblem = id;
      save(); sendMe(u.id);
      handlers.kings(sock, m, u);
    },
  });

  // подписки и посты тоже двигают задания (Ашот — подписчики, Артавазд — посты)
  for (const [name, who] of [['follow', (m, u) => db.users[m.id]], ['postCreate', (m, u) => u]]) {
    const orig = handlers[name]; if (typeof orig !== 'function') continue;
    handlers[name] = function (sock, m, u) { const r = orig.call(this, sock, m, u); try { bump(who(m, u)); } catch (e) {} return r; };
  }

  // в чужом профиле — какие эмблемы царей собраны
  const social = (u) => ({ kingsClaimed: [...K(u).claimed] });
  return { bump, emblemOf, summary, social, KINGS };
}

module.exports = { install, KINGS };
