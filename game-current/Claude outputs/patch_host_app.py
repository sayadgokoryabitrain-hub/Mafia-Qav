import io,sys,re
p=sys.argv[1]; s=io.open(p,encoding='utf-8').read()
def R(o,n,c=1):
    global s
    assert s.count(o)==c,(o[:100],s.count(o)); s=s.replace(o,n)
# --- ведущий в центре стола ---
R("  const W = stage.clientWidth, H = stage.clientHeight, n = tiles.length;",
  "  const hsId = hostSeatId(S.table), hostEl = hsId ? tiles.find((el) => el.dataset.id === hsId) : null;\n  const ring = hostEl ? tiles.filter((el) => el !== hostEl) : tiles;   // ведущий сидит в центре стола, игроки — по кругу\n  tiles.forEach((el) => el.classList.toggle('center-host', el === hostEl));\n  const W = stage.clientWidth, H = stage.clientHeight, n = ring.length;")
R("  const meIdx = Math.max(0, S.table.players.findIndex((p) => p.id === S.me.id));",
  "  const meIdx = Math.max(0, ring.findIndex((el) => el.dataset.id === S.me.id));")
R("    return tiles.map((_, i) => {","    return ring.map((_, i) => {")
R("  tiles.forEach((el, i) => { el.style.width = w + 'px'; el.style.height = h + 'px'; el.style.left = (pts[i][0] - w / 2) + 'px'; el.style.top = (pts[i][1] - h / 2) + 'px'; });",
  """  ring.forEach((el, i) => { el.style.width = w + 'px'; el.style.height = h + 'px'; el.style.left = (pts[i][0] - w / 2) + 'px'; el.style.top = (pts[i][1] - h / 2) + 'px'; });
  if (hostEl) {   // ведущий — в середине стола, чуть крупнее игроков, если хватает места
    const hw = Math.max(52, Math.min(w * 1.2, (W - 2 * w) * 0.85, ((H - 2 * h) * 0.85) / 1.25)), hh = hw * 1.25;
    hostEl.style.width = hw + 'px'; hostEl.style.height = hh + 'px'; hostEl.style.left = (W - hw) / 2 + 'px'; hostEl.style.top = (H - hh) / 2 + 'px';
  }""")
# --- баннер ведущего: ночные ходы построчно ---
lines=s.split('\n')
idx=[i for i,l in enumerate(lines) if l.startswith("    s = `Ночь. Мафия:")]
assert len(idx)==1
lines[idx[0]]="    const sn = (id) => '№' + seatNo(t, id);\n    s = `Ночь — 🔫 ${mv.length ? [...new Set(mv)].map(sn).join(', ') : '…'} · 💉 ${h.doctor ? sn(h.doctor) : '…'} · 🔍 ${h.sheriff ? sn(h.sheriff) : '…'} · 🎩 ${h.don ? sn(h.don) : '…'} ${h.done ? '✅ все сходили.' : '⏳ ждём ходы.'} Подробно — «📋 Журнал ведущего».`;"
s='\n'.join(lines)
R("  b.innerHTML = html;\n  b.style.display = html ? '' : 'none';",
  """  b.innerHTML = html;\n  b.style.display = html ? '' : 'none';\n  b.classList.toggle('mod', !!(t.isMod && t.status === 'game'));   // у ведущего баннер не обрезается — видно все ходы
  // заявки за стол — наверху, сразу видно создателю стола
  const RQ = t.status === 'lobby' && t.hostId === S.me.id ? t.requests || [] : [];
  if (RQ.length) {
    b.insertAdjacentHTML('afterbegin', `<div class="req-box"><div class="req-h">📝 Заявки за стол: ${RQ.length}</div>${RQ.map((r) => `<div class="req">${av(r.avatar, 34)}<b class="nt">${esc(r.name)}</b><button class="btn small primary" data-req-ok="${r.id}">Принять</button><button class="btn small ghost" data-req-no="${r.id}">Отклонить</button></div>`).join('')}</div>`);
    b.style.display = ''; b.classList.add('mod');
    b.querySelectorAll('[data-req-ok]').forEach((x) => (x.onclick = () => send({ type: 'reqAnswer', id: x.dataset.reqOk, accept: true })));
    b.querySelectorAll('[data-req-no]').forEach((x) => (x.onclick = () => send({ type: 'reqAnswer', id: x.dataset.reqNo, accept: false })));
  }""")
# --- журнал ведущего ---
R("  $('#gJournal').onclick = () => journalModal();","  $('#gJournal').onclick = () => (S.table.hostJournal ? hostJournalModal() : journalModal());")
R("function journalModal() {","""// журнал ведущего: все ходы по порядку — кто кого выставил, как голосовали, кто в кого стрелял ночью, кого лечили и проверяли
function hostJournalModal() {
  const t = S.table, H = t.hostJournal || [];
  const html = H.map((e) => (e.kind === 'head' ? `<div class="hj-h">${esc(e.text)}</div>` : `<div class="hj-e k-${e.kind}">${esc(e.text)}</div>`)).join('');
  modal(`<div class="m-title">📋 Журнал ведущего</div><div class="muted small">Видишь только ты. Все ходы по порядку, номера — места за столом.</div>
    <div class="hj" id="hjList">${html || '<div class="empty small-empty">Пока пусто — ходы появятся, когда начнётся игра</div>'}</div>
    <div class="row"><button class="btn ghost" id="hjGame">Журнал игры</button><button class="btn primary" data-close>Закрыть</button></div>`);
  const l = $('#hjList'); if (l) l.scrollTop = l.scrollHeight;
  $('#hjGame').onclick = () => journalModal();
}
function journalModal() {""")
R("    html += `<button class=\"btn primary wide\" id=\"aHostNext\">Дальше ▶ ${nextTxt}</button>`;",
  "    html += `<button class=\"btn primary wide\" id=\"aHostNext\">Дальше ▶ ${nextTxt}</button>`;\n    html += `<button class=\"btn ghost wide\" id=\"aHJ\">📋 Журнал ведущего — все ходы</button>`;")
R("  $('#aInvite') && ($('#aInvite').onclick = () => send({ type: 'invite' }));",
  """  $('#aInvite') && ($('#aInvite').onclick = () => send({ type: 'invite' }));
  $('#aHJ') && ($('#aHJ').onclick = () => hostJournalModal());
""")
# --- заявки в лобби ---
R("    html += `<button class=\"btn ghost wide invite-btn\" id=\"aInvite\">${IC('users', 18)} Позвать друзей</button>`;",
  """    html += `<button class="btn ghost wide invite-btn" id="aInvite">${IC('users', 18)} Позвать друзей</button>`;
    if (t.approval) html += `<div class="ri-sub center">📝 Стол по заявкам: приглашённые друзья садятся сразу, остальные ждут твоего ответа</div>`;""")
R("${t.hostMode ? ' · с ведущим' : ''}</div>","${t.hostMode ? ' · с ведущим' : ''}${t.approval ? ' · 📝 по заявкам' : ''}</div>")
# --- создание стола и настройки ---
R("""    <label class="check opt-check"><input type="checkbox" id="cHost"> <span>Игра с ведущим — ты сидишь в центре стола без номера и ведёшь игру</span></label>""",
  """    <label class="check opt-check"><input type="checkbox" id="cHost"> <span>Игра с ведущим — ты сидишь в центре стола без номера и ведёшь игру</span></label>
    <label class="check opt-check"><input type="checkbox" id="cApproval"> <span>Вход по заявкам — ты принимаешь или отклоняешь каждого, кто хочет сесть за стол</span></label>""")
R("gameType: gt, hostMode: $('#cHost').checked });","gameType: gt, hostMode: $('#cHost').checked, approval: $('#cApproval').checked });")
i=s.index('id="tsHost"'); j=s.index('</label>',i)+len('</label>')
s=s[:j]+"""
    <label class="check opt-check"><input type="checkbox" id="tsApproval" ${S.table.approval ? 'checked' : ''}> <span>Вход по заявкам — ты принимаешь или отклоняешь каждого, кто хочет сесть за стол</span></label>"""+s[j:]
R("hostMode: $('#tsHost').checked, sportMode: $('#tsSport').checked,","hostMode: $('#tsHost').checked, sportMode: $('#tsSport').checked, approval: $('#tsApproval').checked,")
# --- чат на телефоне: шапка с кнопкой закрытия ---
R("""          <div id="feed" class="feed"></div>
          <form id="chatForm" class="chat-form">""","""          <div class="feed-head"><b>💬 Чат стола</b><button type="button" class="icon-btn" id="feedClose">✕</button></div>
          <div id="feed" class="feed"></div>
          <form id="chatForm" class="chat-form">""")
R("  $('#gJournal').onclick","  $('#feedClose').onclick = () => $('#cChat').click();\n  $('#gJournal').onclick")
io.open(p,'w',encoding='utf-8',newline='').write(s); print('app ok')
