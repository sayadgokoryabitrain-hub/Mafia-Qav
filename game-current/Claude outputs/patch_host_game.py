import io,sys
p=sys.argv[1]; s=io.open(p,encoding='utf-8').read()
def R(o,n,c=1):
    global s
    assert s.count(o)==c,(o[:90],s.count(o)); s=s.replace(o,n)
# 1. fields
R("    this.hostMode = false;          // игра с живым ведущим: создатель стола ведёт игру и сам переключает фазы",
  "    this.hostMode = false;          // игра с живым ведущим: создатель стола ведёт игру и сам переключает фазы\n    this.approval = false;          // вход по заявкам: создатель стола принимает или отклоняет каждого\n    this.requests = new Map();      // заявки: id → { id, name, avatar, at }")
# 2. host journal reset
R("    this.journal = [];\n    this.night = { mafia: {}, doctor: null, sheriff: null, don: null };",
  "    this.journal = [];\n    this.hjournal = [];   // журнал ведущего: все ходы по порядку (видит только ведущий)\n    this.night = { mafia: {}, doctor: null, sheriff: null, don: null };")
# helper
R("  nm(id) {","  // запись в журнал ведущего\n  hl(text, kind = '') { (this.hjournal = this.hjournal || []).push({ day: this.day, phase: this.phase, kind, text, t: Date.now() }); if (this.hjournal.length > 400) this.hjournal.shift(); }\n  nm(id) {")
# night markers
R("    this.addLog('Город засыпает. Просыпается мафия…');","    this.addLog('Город засыпает. Просыпается мафия…');\n    this.hl(`Ночь ${this.day}`, 'head');")
R("  startDay() {\n","  startDay() {\n    this.hl(`День ${this.day + 1}`, 'head');\n")
# night actions
R("""      if (this.sportMode && this.night.mafia[uid]) return;   // выстрел один и без права передумать
      this.night.mafia[uid] = target;
    }""","""      if (this.sportMode && this.night.mafia[uid]) return;   // выстрел один и без права передумать
      if (this.night.mafia[uid] !== target) this.hl(`🔫 ${r === 'don' ? 'Дон' : 'Мафия'} ${this.nm(uid)} → ${this.nm(target)}`, 'mafia');
      this.night.mafia[uid] = target;
    }""")
R("    if (r === 'doctor') { if (target === this.lastHealed) return; this.night.doctor = target; }",
  "    if (r === 'doctor') { if (target === this.lastHealed) return; if (this.night.doctor !== target) this.hl(`💉 Доктор ${this.nm(uid)} лечит ${this.nm(target)}`, 'doctor'); this.night.doctor = target; }")
R("    if (r === 'sheriff') { if (target === uid || this.night.sheriff) return; this.night.sheriff = target; p.checks.push({ id: target, mafia: isMafia(t.role) }); }",
  "    if (r === 'sheriff') { if (target === uid || this.night.sheriff) return; this.night.sheriff = target; p.checks.push({ id: target, mafia: isMafia(t.role) }); this.hl(`🔍 Шериф ${this.nm(uid)} проверил ${this.nm(target)} — ${isMafia(t.role) ? 'МАФИЯ' : 'мирный'}`, 'sheriff'); }")
R("    this.night.don = target;\n    p.checks.push({ id: target, sheriff: t.role === 'sheriff' });",
  "    this.night.don = target;\n    p.checks.push({ id: target, sheriff: t.role === 'sheriff' });\n    this.hl(`🎩 Дон ${this.nm(uid)} проверил ${this.nm(target)} — ${t.role === 'sheriff' ? 'ШЕРИФ' : 'не шериф'}`, 'don');")
R("    this.addLog('Город просыпается. ' + text);","    this.addLog('Город просыпается. ' + text);\n    this.hl('☀️ ' + text, 'result');")
# nominate
R("    this.addLog(`🗳 ${this.nm(by)} выставляет кандидатуру ${this.nm(target)}${byMod ? ' (ведущий)' : ''}.`);",
  "    this.addLog(`🗳 ${this.nm(by)} выставляет кандидатуру ${this.nm(target)}${byMod ? ' (ведущий)' : ''}.`);\n    this.hl(`🗳 ${this.nm(by)} выставил ${this.nm(target)}`, 'nom');")
# votes
R("    this.addLog('Кто как голосовал: ' + detail);",
  "    this.addLog('Кто как голосовал: ' + detail);\n    this.hl('🗳 Голосование: ' + voteList.map(([a, b]) => `${this.nm(a)} → ${b === 'skip' ? 'воздержался' : b === 'all' ? 'всех' : b === 'none' ? 'никого' : b ? this.nm(b) : '—'}`).join('; '), 'vote');")
# view: host journal + approval/requests
R("      balance: this.balance(), journal: this.journal.slice(-60),",
  "      balance: this.balance(), journal: this.journal.slice(-60),\n      hostJournal: this.isMod(forId) || this.seesAll(forId) ? (this.hjournal || []).slice(-200) : null,\n      approval: this.approval, requests: forId === this.hostId && this.status === 'lobby' ? [...this.requests.values()] : [],")
R("      hostVip: this.hub.isVip(this.hostId), hostMode: this.hostMode, sportMode: this.sportMode,",
  "      hostVip: this.hub.isVip(this.hostId), hostMode: this.hostMode, sportMode: this.sportMode, approval: this.approval,")
io.open(p,'w',encoding='utf-8',newline='').write(s); print('game ok')
