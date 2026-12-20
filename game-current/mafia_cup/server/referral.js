// Mafia QAV — новогодний конкурс приглашений (добавлено 17.12.2026).
// У каждого игрока своя реферальная ссылка. Новый игрок, пришедший по ней, засчитывается пригласившему,
// когда сыграет первую партию (мафия, дурак или блот) — так боты и пустые аккаунты не считаются.
// До 31 декабря 23:59 (Ереван) идёт конкурс: 1 место — 1000 💎, 2 место — 500 💎, 3 место — 250 💎.
// Призы выдаются автоматически сразу после окончания, победителям приходит уведомление в игре и в Telegram.
// При равенстве выше тот, кто набрал это число раньше.

const END = Date.UTC(2026, 11, 31, 20, 0, 0);   // 1 января 2027, 00:00 по Еревану (UTC+4)
const PRIZES = [1000, 500, 250];
const REF_RE = /^[0-9a-f]{6,24}$/;

function install(ctx) {
  const { db, save, send, sendTo, handlers, publicCard, roleOf, now, TG, config, clients } = ctx;
  const Z = () => db.refContest || (db.refContest = { paid: false, results: null });
  const played = (x) => x && ((x.games || 0) + (x.dGames || 0) + (x.bGames || 0)) > 0;

  // Привязать нового игрока к пригласившему. Вызывается из auth только для свежих аккаунтов.
  function attach(u, code) {
    code = String(code || '').replace(/^r_/, '').trim().toLowerCase();
    if (!u || u.refBy || !REF_RE.test(code) || code === u.id) return;
    const r = db.users[code];
    if (!r) return;
    if (r.tgId && u.tgId && r.tgId === u.tgId) return;
    u.refBy = r.id; u.refAt = now();
    (r.refs = r.refs || []).push(u.id);
    save();
    sendTo(r.id, { type: 'toast', text: `🎉 ${u.name} пришёл по твоей ссылке! Засчитается после первой партии` });
  }

  // Засчитанные приглашения игрока за время конкурса, по времени прихода
  function qualified(r) {
    return (r.refs || []).map((id) => db.users[id]).filter((x) => x && played(x) && (x.refAt || 0) < END).sort((a, b) => a.refAt - b.refAt);
  }

  function board() {
    const rows = [];
    for (const r of Object.values(db.users)) {
      if (!r.refs || !r.refs.length) continue;
      const q = qualified(r);
      if (!q.length) continue;
      rows.push({ id: r.id, n: q.length, at: q[q.length - 1].refAt });
    }
    rows.sort((a, b) => b.n - a.n || a.at - b.at);
    return rows;
  }

  function linkOf(u) {
    const tg = TG.appLink('r_' + u.id);
    const web = config.publicUrl ? `${config.publicUrl}/?r=${u.id}` : '';
    return { tg, web };
  }

  handlers.refInfo = (sock, m, u) => {
    const z = Z();
    const rows = z.paid && z.results ? z.results : board().slice(0, 20);
    const top = rows.slice(0, 20).map((r, i) => ({ ...cardOf(r.id), n: r.n, place: i + 1, prize: PRIZES[i] || 0 }));
    const mine = board();
    const myPlace = mine.findIndex((r) => r.id === u.id) + 1;
    const all = (u.refs || []).map((id) => db.users[id]).filter(Boolean);
    send(sock, {
      type: 'refInfo', end: END, now: now(), prizes: PRIZES, paid: !!z.paid,
      link: linkOf(u), my: { n: qualified(u).length, pending: all.filter((x) => !played(x)).length, place: myPlace || 0 },
      top, admin: ['owner', 'head'].includes(roleOf(u)),
    });
  };

  function cardOf(id) { const c = publicCard(id) || {}; return { id, name: c.name, avatar: c.avatar, frame: c.frame, vip: c.vip }; }

  // Выдача призов после окончания конкурса
  function payout() {
    const z = Z();
    if (z.paid || now() < END) return;
    const rows = board().slice(0, 3);
    z.results = rows.map((r, i) => ({ id: r.id, n: r.n, prize: PRIZES[i] }));
    z.paid = true; z.paidAt = now();
    rows.forEach((r, i) => {
      const x = db.users[r.id]; if (!x) return;
      x.diamonds = (x.diamonds || 0) + PRIZES[i];
      const text = `🏆 Конкурс приглашений: ты на ${i + 1} месте (${r.n} друзей)! Приз: +${PRIZES[i]} 💎`;
      if (clients.has(x.id)) sendTo(x.id, { type: 'notice', text });
      else (x.inbox = x.inbox || []).push({ text, t: now() });
      if (x.tgId) TG.sendMessage(x.tgId, `🏆 <b>Mafia QAV</b>\nКонкурс приглашений завершён — ты на <b>${i + 1} месте</b> (${r.n} друзей).\nПриз: <b>+${PRIZES[i]} 💎</b> уже на балансе!`);
    });
    save();
    console.log('🏆 Конкурс приглашений завершён, призы выданы:', z.results.map((r) => `${r.id}=${r.prize}`).join(', ') || 'нет участников');
  }
  setInterval(payout, 60000);
  setTimeout(payout, 5000);

  return { attach };
}

module.exports = { install, END };
