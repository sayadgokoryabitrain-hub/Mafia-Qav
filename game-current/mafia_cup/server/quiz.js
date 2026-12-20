// Mafia QAV — турнир-викторина «Знаток мафии».
// 16 игроков записываются, сетка как в футболе: 1/8 → 1/4 → полуфинал → финал (+ матч за 3-е место).
// Матч — дуэль 1 на 1: 5 вопросов о мафии и инцидентов за столом, на каждый 20 секунд.
// Очки: верный ответ = 100 + бонус за скорость (до 50). Ничья по очкам → побеждает тот, кто отвечал быстрее.
// Призы: 1 место — 100 💎, 2 место — 50 💎, 3 место — 25 💎.
// Состояние хранится в db.quiz, таймеры считаются по времени — перезапуск сервера турнир не ломает.

const SIZE = 16, QN = 5, QMS = 20000, READY_MS = 60000, REVEAL_MS = 3000, BREAK_MS = 15000, DONE_MS = 5 * 60000;
const PRIZES = [100, 50, 25];
const ROUND_NAMES = ['1/8 финала', '1/4 финала', 'Полуфинал', 'Финал'];
const BOT_NAMES = ['Арам', 'Гор', 'Ани', 'Нарек', 'Лилит', 'Давид', 'Мари', 'Тигран', 'Сона', 'Карен', 'Ева', 'Артур', 'Нонна', 'Самвел', 'Мане', 'Ашот'];

function loadBank() {
  try { delete require.cache[require.resolve('./quiz_questions')]; return require('./quiz_questions'); }
  catch (e) { console.error('Викторина: не удалось прочитать вопросы', e); return []; }
}

function install(ctx) {
  const { db, save, send, sendTo, sendMe, handlers, publicCard, roleOf, now } = ctx;
  let BANK = loadBank();
  const Z = () => db.quiz || (db.quiz = { seq: 0, cur: null, hist: [] });
  const isBot = (id) => typeof id === 'string' && id.startsWith('qbot_');
  const canAdmin = (u) => ['owner', 'head'].includes(roleOf(u));
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const watchers = new Map();   // uid → время, когда смотрел турнир (шлём им обновления сетки)

  function card(id) {
    if (!id) return null;
    if (isBot(id)) return { id, name: '🤖 ' + (BOT_NAMES[Number(id.split('_')[1]) % BOT_NAMES.length] || 'Бот'), avatar: null, bot: true };
    const c = publicCard(id); return { id, name: c.name, avatar: c.avatar, frame: c.frame, vip: c.vip };
  }

  function newTour() {
    const z = Z();
    z.cur = { id: ++z.seq, status: 'reg', players: [], rounds: [], round: -1, created: now(), used: [], breakAt: 0, doneAt: 0 };
    save();
    return z.cur;
  }
  const cur = () => Z().cur || newTour();

  // ---------- вопросы ----------
  function pickQs(T) {
    if (BANK.length < QN) BANK = loadBank();
    let free = BANK.map((_, i) => i).filter((i) => !T.used.includes(i));
    if (free.length < QN) { T.used = []; free = BANK.map((_, i) => i); }
    const ids = shuffle(free).slice(0, QN);
    T.used.push(...ids);
    return ids.map((i) => ({ i, order: shuffle([0, 1, 2, 3].slice(0, BANK[i].a.length)) }));
  }
  const qText = (q) => { const b = BANK[q.i]; return b ? { t: b.t, q: b.q, a: q.order.map((o) => b.a[o]) } : { t: 'rule', q: '—', a: ['—'] }; };
  const qRight = (q) => { const b = BANK[q.i]; return b ? q.order.indexOf(b.c) : 0; };

  // ---------- матчи ----------
  let mseq = 0;
  function mkMatch(T, r, a, b, label) {
    return { id: T.id + '_' + r + '_' + (++mseq) + '_' + Math.random().toString(36).slice(2, 6), r, label: label || ROUND_NAMES[r], a, b,
      qs: pickQs(T), k: -1, st: 'ready', readyAt: now(), rdy: {}, qAt: 0, revAt: 0, ans: { [a]: [], [b]: [] }, sc: { [a]: 0, [b]: 0 }, tm: { [a]: 0, [b]: 0 }, win: null };
  }
  const matchesOf = (T, r) => T.rounds[r] || [];
  const allMatches = (T) => T.rounds.flat();
  const myMatch = (T, uid) => matchesOf(T, T.round).find((m) => m.a === uid || m.b === uid);

  function startRound(T, r, pairs) {
    T.round = r; T.breakAt = 0;
    T.rounds[r] = pairs.map(([a, b, label]) => mkMatch(T, r, a, b, label));
    for (const m of T.rounds[r]) for (const id of [m.a, m.b]) if (!isBot(id)) {
      sendTo(id, { type: 'quizPing', kind: 'match', text: `🧠 Викторина: твой матч (${m.label}) против ${card(id === m.a ? m.b : m.a).name}! Жми «Готов».` });
      pushMatch(m, id);
    }
    save(); pushAll();
  }

  function startTour(T) {
    T.status = 'run'; T.startedAt = now();
    const p = shuffle(T.players);
    const pairs = []; for (let i = 0; i < SIZE; i += 2) pairs.push([p[i], p[i + 1]]);
    for (const id of T.players) if (!isBot(id)) sendTo(id, { type: 'quizPing', kind: 'start', text: '🧠 Турнир «Знаток мафии» начался! Сетка набрана — 1/8 финала.' });
    startRound(T, 0, pairs);
  }

  function nextQ(m) {
    m.k++;
    if (m.k >= QN) return finishMatch(m);
    m.st = 'q'; m.qAt = now();
    m.botAt = {};
    for (const id of [m.a, m.b]) if (isBot(id)) m.botAt[id] = m.qAt + 2500 + Math.random() * 12000;
  }
  function reveal(m) {
    m.st = 'reveal'; m.revAt = now();
    for (const id of [m.a, m.b]) if (!m.ans[id][m.k]) { m.ans[id][m.k] = { p: -1, ok: false, ms: QMS, pts: 0 }; m.tm[id] += QMS; }
  }
  function answer(m, id, pick) {
    if (m.st !== 'q' || m.ans[id][m.k]) return false;
    const ms = Math.min(QMS, now() - m.qAt);
    const ok = pick === qRight(m.qs[m.k]);
    const pts = ok ? 100 + Math.floor((50 * (QMS - ms)) / QMS) : 0;
    m.ans[id][m.k] = { p: pick, ok, ms, pts };
    m.sc[id] += pts; m.tm[id] += ms;
    return true;
  }
  function finishMatch(m) {
    m.st = 'done';
    const { a, b } = m;
    m.win = m.sc[a] !== m.sc[b] ? (m.sc[a] > m.sc[b] ? a : b) : m.tm[a] !== m.tm[b] ? (m.tm[a] < m.tm[b] ? a : b) : (Math.random() < 0.5 ? a : b);
    m.lose = m.win === a ? b : a;
    for (const id of [a, b]) if (!isBot(id)) sendTo(id, { type: 'quizPing', kind: 'result', win: id === m.win, text: id === m.win ? `🎉 Победа в матче (${m.label}) ${m.sc[id]}:${m.sc[m.lose]}!` : `Матч (${m.label}) проигран ${m.sc[id]}:${m.sc[m.win]}.` });
  }

  function finishTour(T) {
    const fin = T.rounds[3].find((m) => !m.third), thr = T.rounds[3].find((m) => m.third);
    const places = [fin.win, fin.lose, thr ? thr.win : null];
    T.status = 'done'; T.doneAt = now();
    T.top = places.map((id, i) => ({ id, place: i + 1, prize: id && !isBot(id) ? PRIZES[i] : 0, name: id ? card(id).name : '—' }));
    for (const t of T.top) {
      if (!t.id || isBot(t.id)) continue;
      const u = db.users[t.id]; if (!u) continue;
      u.diamonds = (u.diamonds || 0) + t.prize;
      u.quizWins = (u.quizWins || 0) + (t.place === 1 ? 1 : 0);
      sendMe(t.id);
      sendTo(t.id, { type: 'notice', text: `🏆 Турнир «Знаток мафии»: ${t.place} место! +${t.prize} 💎` });
    }
    const z = Z();
    z.hist.unshift({ id: T.id, at: T.doneAt, top: T.top.map(({ id, name, place, prize }) => ({ id, name, place, prize })) });
    z.hist = z.hist.slice(0, 10);
    save(); pushAll();
  }

  function advanceRound(T) {
    const r = T.round, ms = matchesOf(T, r);
    if (r === 3) return finishTour(T);
    if (!T.breakAt) { T.breakAt = now(); save(); pushAll(); return; }
    if (now() - T.breakAt < BREAK_MS) return;
    const w = ms.map((m) => m.win);
    if (r === 2) {
      const l = ms.map((m) => m.lose);
      startRound(T, 3, [[w[0], w[1], 'Финал'], [l[0], l[1], 'Матч за 3-е место']]);
      T.rounds[3][1].third = true;
      save(); pushAll();
      return;
    }
    const pairs = []; for (let i = 0; i < w.length; i += 2) pairs.push([w[i], w[i + 1]]);
    startRound(T, r + 1, pairs);
  }

  // ---------- такт ----------
  function tick() {
    const T = Z().cur;
    if (!T) return;
    if (T.status === 'done') { if (now() - T.doneAt > DONE_MS) { newTour(); pushAll(); } return; }
    if (T.status !== 'run') return;
    let changed = false;
    for (const m of matchesOf(T, T.round)) {
      if (m.st === 'done') continue;
      const before = m.st + m.k;
      if (m.st === 'ready') {
        for (const id of [m.a, m.b]) if (isBot(id)) m.rdy[id] = true;
        if ((m.rdy[m.a] && m.rdy[m.b]) || now() - m.readyAt > READY_MS) nextQ(m);
      } else if (m.st === 'q') {
        for (const id of [m.a, m.b]) if (isBot(id) && !m.ans[id][m.k] && now() > m.botAt[id]) {
          const right = qRight(m.qs[m.k]), n = m.qs[m.k].order.length;
          answer(m, id, Math.random() < 0.6 ? right : (right + 1 + Math.floor(Math.random() * (n - 1))) % n);
          pushMatch(m);
        }
        if ((m.ans[m.a][m.k] && m.ans[m.b][m.k]) || now() - m.qAt >= QMS) reveal(m);
      } else if (m.st === 'reveal' && now() - m.revAt >= REVEAL_MS) nextQ(m);
      if (before !== m.st + m.k) { changed = true; pushMatch(m); if (m.st === 'done') pushAll(); }
    }
    if (matchesOf(T, T.round).every((m) => m.st === 'done')) advanceRound(T);
    if (changed) save();
  }
  setInterval(() => { try { tick(); } catch (e) { console.error('Викторина: ошибка такта', e); } }, 500);

  // ---------- что видит клиент ----------
  function pubMatch(m) {
    return { id: m.id, label: m.label, third: !!m.third, a: card(m.a), b: card(m.b), st: m.st, k: m.k, sa: m.sc[m.a], sb: m.sc[m.b], win: m.win };
  }
  function pubTour(T, uid) {
    const mm = T.status === 'run' ? myMatch(T, uid) : null;
    return {
      type: 'quiz', id: T.id, status: T.status, size: SIZE, qn: QN, qsec: QMS / 1000, prizes: PRIZES, names: ROUND_NAMES,
      players: T.players.map(card), joined: T.players.includes(uid), round: T.round, breakAt: T.breakAt, breakMs: BREAK_MS,
      rounds: T.rounds.map((r) => r.map(pubMatch)), top: T.top || null, myMatch: mm ? mm.id : null,
      out: T.status === 'run' && T.players.includes(uid) && !mm, hist: Z().hist.slice(0, 5),
      admin: false,
    };
  }
  function matchView(m, uid) {
    const opp = uid === m.a ? m.b : m.a;
    const v = { type: 'quizM', id: m.id, label: m.label, st: m.st, k: m.k, n: QN, qsec: QMS / 1000, me: card(uid), opp: card(opp),
      my: m.sc[uid], their: m.sc[opp], readyLeft: Math.max(0, READY_MS - (now() - m.readyAt)), iReady: !!m.rdy[uid], oppReady: !!m.rdy[opp], win: m.win };
    if ((m.st === 'q' || m.st === 'reveal') && m.qs[m.k]) {
      const q = qText(m.qs[m.k]);
      v.q = q; v.left = m.st === 'q' ? Math.max(0, QMS - (now() - m.qAt)) : 0;
      const mine = m.ans[uid][m.k]; v.myPick = mine ? mine.p : null; v.oppDone = !!m.ans[opp][m.k];
      if (m.st === 'reveal') { v.right = qRight(m.qs[m.k]); v.myPts = mine ? mine.pts : 0; const o = m.ans[opp][m.k]; v.oppPick = o ? o.p : -1; v.oppPts = o ? o.pts : 0; }
    }
    if (m.st === 'done') v.hist = m.qs.map((q, i) => ({ q: qText(q).q, me: (m.ans[uid][i] || {}).ok, opp: (m.ans[opp][i] || {}).ok }));
    return v;
  }
  function pushMatch(m, only) {
    for (const id of only ? [only] : [m.a, m.b]) if (!isBot(id)) sendTo(id, matchView(m, id));
  }
  function pushAll() {
    const T = cur(), t = now();
    const ids = new Set(T.players.filter((id) => !isBot(id)));
    for (const [uid, at] of watchers) { if (t - at > 20 * 60000) watchers.delete(uid); else ids.add(uid); }
    for (const uid of ids) { const u = db.users[uid]; const v = pubTour(T, uid); v.admin = !!(u && canAdmin(u)); sendTo(uid, v); }
  }

  Object.assign(handlers, {
    quiz(sock, m, u) {
      watchers.set(u.id, now());
      const T = cur(); const v = pubTour(T, u.id); v.admin = canAdmin(u); send(sock, v);
      const mm = T.status === 'run' && myMatch(T, u.id); if (mm) send(sock, matchView(mm, u.id));
    },
    quizJoin(sock, m, u) {
      let T = cur();
      if (T.status === 'done') T = newTour();
      if (T.status !== 'reg') return send(sock, { type: 'error', text: 'Запись закрыта — турнир уже идёт. Дождись следующего.' });
      if (T.players.includes(u.id)) return;
      if (T.players.length >= SIZE) return send(sock, { type: 'error', text: 'Мест нет' });
      T.players.push(u.id); watchers.set(u.id, now());
      if (T.players.length >= SIZE) startTour(T); else { save(); pushAll(); }
    },
    quizLeave(sock, m, u) {
      const T = cur();
      if (T.status !== 'reg') return send(sock, { type: 'error', text: 'Турнир уже начался — выйти нельзя' });
      T.players = T.players.filter((x) => x !== u.id); save(); pushAll();
    },
    quizReady(sock, m, u) {
      const T = cur(); const mm = T.status === 'run' && myMatch(T, u.id);
      if (!mm || mm.st !== 'ready') return;
      mm.rdy[u.id] = true; pushMatch(mm); tick();
    },
    quizAns(sock, m, u) {
      const T = cur(); const mm = T.status === 'run' && myMatch(T, u.id);
      if (!mm || Number(m.k) !== mm.k) return;
      const pick = Math.floor(Number(m.pick));
      if (!(pick >= 0 && pick < 4)) return;
      if (answer(mm, u.id, pick)) { pushMatch(mm); tick(); }
    },
    // только владелец и главный админ: добить сетку тестовыми ботами (боты призы не получают)
    quizBots(sock, m, u) {
      if (!canAdmin(u)) return;
      const T = cur(); if (T.status !== 'reg') return send(sock, { type: 'error', text: 'Турнир уже идёт' });
      let i = 0; while (T.players.length < SIZE) { const id = 'qbot_' + (i++); if (!T.players.includes(id)) T.players.push(id); }
      startTour(T);
    },
    quizCancel(sock, m, u) {
      if (!canAdmin(u)) return;
      newTour(); pushAll(); send(sock, { type: 'toast', text: 'Турнир сброшен, открыта новая запись' });
    },
  });

  if (!Z().cur) newTour();
  return { tick, _state: Z };
}

module.exports = { install, SIZE, QN, PRIZES };
