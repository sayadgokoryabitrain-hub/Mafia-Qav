import io,sys
p=sys.argv[1]; s=io.open(p,encoding='utf-8').read()
def R(o,n,c=1):
    global s
    assert s.count(o)==c,(o[:90],s.count(o)); s=s.replace(o,n)
R("    if (m.hostMode !== undefined) t.hostMode = !!m.hostMode;\n",
  "    if (m.hostMode !== undefined) t.hostMode = !!m.hostMode;\n    t.approval = !!m.approval;   // вход по заявкам\n")
R("    if (m.sportMode !== undefined) t.sportMode = !!m.sportMode;\n    if (m.times",
  "    if (m.sportMode !== undefined) t.sportMode = !!m.sportMode;\n    if (m.approval !== undefined) { t.approval = !!m.approval; if (!t.approval) t.requests.clear(); }\n    if (m.times")
R("""    if (t.status !== 'lobby') return send(sock, { type: 'error', text: 'Игра уже идёт' });
    if (t.isFull()) return send(sock, { type: 'error', text: 'Стол заполнен' });
    if (where.has(u.id)) leave(u.id);
    t.addPlayer(u.id); where.set(u.id, t.id);""","""    if (t.status !== 'lobby') return send(sock, { type: 'error', text: 'Игра уже идёт' });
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
    t.addPlayer(u.id); where.set(u.id, t.id);""")
R("  leave(sock, m, u) { leave(u.id);","""  // создатель стола отвечает на заявку: принять — игрок сразу садится за стол, отклонить — ему приходит ответ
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
  leave(sock, m, u) { leave(u.id);""")
io.open(p,'w',encoding='utf-8',newline='').write(s); print('server ok')
