import sys,io
p=sys.argv[1]
s=io.open(p,encoding='utf-8').read()
def rep(old,new,cnt=1):
    global s
    assert s.count(old)==cnt,(old[:60],s.count(old))
    s=s.replace(old,new)
rep("const { DurakTable } = require('./durak');","const { DurakTable } = require('./durak');\nconst { BlotTable } = require('./blot');   // «Базар Блот»")
rep("  cardBack: (id) => (db.users[id] && db.users[id].dBack) || 'classic',\n",
"""  cardBack: (id) => (db.users[id] && db.users[id].dBack) || 'classic',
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
""")
rep("  if (d) { d.removePlayer(uid); if (!d.count) { clearTimeout(d.timer); dtables.delete(tid); } broadcastTables(); }",
    "  if (d) { d.removePlayer(uid); if (!d.count) { clearTimeout(d.timer); if (d.destroy) d.destroy(); dtables.delete(tid); } broadcastTables(); }")
rep("dGames: u.dGames || 0, dWins: u.dWins || 0, dFools: u.dFools || 0,","dGames: u.dGames || 0, dWins: u.dWins || 0, dFools: u.dFools || 0, bGames: u.bGames || 0, bWins: u.bWins || 0,")
rep("""    if (String(m.id || '').startsWith('d_')) return handlers.dJoin(sock, m, u);""","""    if (String(m.id || '').startsWith('d_') || String(m.id || '').startsWith('b_')) return handlers.dJoin(sock, m, u);   // стол дурака или блота""")
anchor="  create(sock, m, u) {\n    if (!energyUnlimited(u) && energyOf(u) < 1) return send(sock, { type: 'noEnergy', ...energyInfo(u) });"
rep(anchor, """  // ---------- «Базар Блот» (столы лежат вместе со столами дурака, id начинается с b_) ----------
  bCreate(sock, m, u) {
    stopSpectate(u.id);
    if (where.has(u.id)) leave(u.id);
    const t = new BlotTable({ id: 'b_' + rid(4), name: clean(m.name, 30) || `Блот у ${u.name}`, hostId: u.id, mode: String(m.mode || '2v2'), target: Number(m.target) || 301, media: !!m.media, hub });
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
    t.act(u.id, { do: String(m.do || ''), card: String(m.card || ''), val: Number(m.val), suit: String(m.suit || '') });
  },

"""+anchor)
io.open(p,'w',encoding='utf-8',newline='').write(s)
print('patched')
