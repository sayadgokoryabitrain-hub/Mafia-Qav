/* Mafia QAV — «Дурак»: лобби, стол, карты, подарки */

const SUIT_CH = { S: '♠', C: '♣', D: '♦', H: '♥' };
// буквы на картах — как принято во всём мире: J Q K A (на всех языках одинаково)
const RANK_EN = { T: '10', J: 'J', Q: 'Q', K: 'K', A: 'A' };
const cardRank = (c) => RANK_EN[c[0]] || c[0];
const isRed = (c) => c[1] === 'D' || c[1] === 'H';

// ---------- классические карты: очки (пипсы) как на настоящей колоде, картинки на J Q K, большой туз ----------
const PIPS = (() => {
  const L = 36, R = 64, C = 50;
  const p6 = [[L, 28], [R, 28], [L, 70], [R, 70], [L, 112], [R, 112]];
  return {
    6: p6, 7: [...p6, [C, 48]], 8: [...p6, [C, 48], [C, 92]],
    9: [[L, 27], [R, 27], [L, 56], [R, 56], [C, 70], [L, 84], [R, 84], [L, 113], [R, 113]],
    T: [[L, 27], [R, 27], [C, 41], [L, 56], [R, 56], [L, 84], [R, 84], [C, 99], [L, 113], [R, 113]],
  };
})();
// половинка фигуры (верх); низ — та же половинка, повёрнутая на 180°, как на настоящих картах
function courtHalf(rank, red, sym) {
  const robe = red ? '#c0262d' : '#1f3c88', robe2 = red ? '#7a1418' : '#0f2357', trim = '#e8b84a', skin = '#f3d2b0';
  const hair = rank === 'Q' ? '#c98a2b' : rank === 'K' ? '#8a8f99' : '#5a3a1e';
  let head = '', extra = '';
  if (rank === 'K') {
    head = `<path d="M40 31 L42 22 L46 28 L50 20 L54 28 L58 22 L60 31Z" fill="${trim}" stroke="#7a5410" stroke-width=".6"/><circle cx="50" cy="24" r="1.4" fill="#c0262d"/>`
      + `<path d="M43 44 Q50 54 57 44 L56 40 Q50 45 44 40Z" fill="${hair}"/>`;   // борода
    extra = `<path d="M64 40 L64 66" stroke="${trim}" stroke-width="2"/><circle cx="64" cy="38" r="2.6" fill="${trim}"/>`;   // скипетр
  } else if (rank === 'Q') {
    head = `<path d="M42 31 Q50 25 58 31 L56 27 L53 30 L50 25 L47 30 L44 27Z" fill="${trim}"/>`
      + `<path d="M40 34 Q38 52 42 60 L44 40Z M60 34 Q62 52 58 60 L56 40Z" fill="${hair}"/>`;   // длинные волосы
    extra = `<circle cx="63" cy="50" r="3.2" fill="#e0314c"/><circle cx="63" cy="50" r="1.2" fill="${trim}"/><path d="M63 53 L63 64" stroke="#2a8a66" stroke-width="1.4"/>`;   // цветок
  } else {
    head = `<path d="M39 32 Q50 20 61 32 L58 33 Q50 27 42 33Z" fill="${robe}"/><path d="M58 26 Q66 18 70 24" stroke="${trim}" stroke-width="1.6" fill="none"/>`;   // берет с пером
    extra = `<path d="M36 46 L36 66" stroke="#8a8f99" stroke-width="2"/><path d="M33 46 L39 46" stroke="${trim}" stroke-width="2"/>`;   // алебарда
  }
  return `<g>
    <path d="M30 70 L32 54 Q34 46 44 45 L56 45 Q66 46 68 54 L70 70Z" fill="${robe}"/>
    <path d="M44 45 L50 70 L56 45" fill="${robe2}"/><path d="M32 56 Q50 62 68 56" stroke="${trim}" stroke-width="2.2" fill="none"/>
    <path d="M47 45 L50 52 L53 45" fill="#fff"/>
    <circle cx="50" cy="37" r="7.4" fill="${skin}"/>
    <circle cx="47.4" cy="36.4" r=".9" fill="#222"/><circle cx="52.6" cy="36.4" r=".9" fill="#222"/><path d="M48 40.6 Q50 42 52 40.6" stroke="#9a4a3a" stroke-width=".8" fill="none"/>
    ${head}${extra}
    <text x="33" y="34" font-size="11" text-anchor="middle" fill="currentColor">${sym}</text>
  </g>`;
}
function cardArt(c) {
  const r = c[0], sym = SUIT_CH[c[1]], red = isRed(c);
  if (r === 'A') return `<text x="50" y="90" font-size="62" text-anchor="middle" fill="currentColor">${sym}</text>`
    + (c[1] === 'S' ? '<circle cx="50" cy="70" r="34" fill="none" stroke="currentColor" stroke-width=".8" opacity=".35"/>' : '');
  if (r === 'J' || r === 'Q' || r === 'K') {
    const half = courtHalf(r, red, sym);
    return `<rect x="24" y="16" width="52" height="108" rx="3" fill="${red ? '#fff4ef' : '#f2f5ff'}" stroke="${red ? '#c0262d' : '#1f3c88'}" stroke-width="1.4"/>
      <clipPath id="ct${r}${c[1]}"><rect x="24.7" y="16.7" width="50.6" height="106.6" rx="2.5"/></clipPath>
      <g clip-path="url(#ct${r}${c[1]})"><g transform="translate(50 70) scale(.86) translate(-50 -70)">${half}<g transform="rotate(180 50 70)">${half}</g></g></g>
      <path d="M24 70 H76" stroke="${red ? '#c0262d' : '#1f3c88'}" stroke-width=".7" opacity=".6"/>`;
  }
  return (PIPS[r] || []).map(([x, y]) => `<text x="${x}" y="${y + 7}" font-size="19" text-anchor="middle" fill="currentColor"${y > 70 ? ` transform="rotate(180 ${x} ${y})"` : ''}>${sym}</text>`).join('');
}
function cardHtml(c, cls = '', attrs = '') {
  return `<div class="dcard nt ${isRed(c) ? 'red' : ''} ${cls}" data-card="${c}" ${attrs}><span class="dc-tl">${cardRank(c)}<i>${SUIT_CH[c[1]]}</i></span><svg class="dc-art" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">${cardArt(c)}</svg><span class="dc-br">${cardRank(c)}<i>${SUIT_CH[c[1]]}</i></span></div>`;
}
const backHtml = (style, cls = '') => `<div class="dcard back back-${style || 'classic'} ${cls}"></div>`;
const KOZ = (s = 14) => `<span class="koz" style="font-size:${s}px">🃏</span>`;

// ======================= Лобби дурака =======================
function viewDurakLobby() {
  const me = S.me, L = (S.dtables || []).filter((t) => t.kind !== 'blot');   // столы блота — в своём лобби
  const list = L.length ? L.map((t) => `
      <div class="table-card ${t.status !== 'lobby' ? 'busy' : ''}" data-djoin="${t.id}">
        <div class="tc-host">${av(t.hostAvatar, 46)}</div>
        <div class="tc-main"><div class="tc-name">${esc(t.name)}</div>
          <div class="tc-meta">${t.media ? '🎥 с камерами' : '🔇 тихий стол'}${t.transfer ? ' · переводной' : ' · подкидной'}</div></div>
        <div class="tc-side"><div class="tc-count">${t.players}<small>/${t.max}</small></div><div class="tc-status">${t.status === 'lobby' ? 'Ждут игроков' : 'Идёт игра'}</div></div>
      </div>`).join('')
    : `<div class="empty">🃏<br>Пока нет столов дурака.<br>Создай свой — можно играть даже вдвоём.</div>`;
  const D = S.shop.durak || { backs: [] };
  return `
    <div class="koz-strip"><div>${KOZ(26)}</div><div><b>${(me.kozyri || 0).toLocaleString(window.LOCALE || 'ru')} козырей</b><br><span>Игр: ${me.dGames || 0} · Побед: ${me.dWins || 0} · Дураком: ${me.dFools || 0}</span></div></div>
    <button class="btn primary wide big-btn" id="dCreateBtn">${IC('plus', 20)} Открыть стол дурака</button>
    <div class="section-title">Столы дурака <button class="link" id="refreshBtn">обновить</button></div>
    <div class="tables">${list}</div>
    <div class="section-title">Рубашки карт <small class="muted">за козыри</small></div>
    <div class="backs-grid">${D.backs.map((b) => `<button class="back-opt ${me.dBack === b.id ? 'on' : ''}" data-dback="${b.id}">${backHtml(b.id)}<span>${b.name}</span><small>${me.dBacks.includes(b.id) ? (me.dBack === b.id ? 'выбрана' : 'выбрать') : `${KOZ(11)} ${b.kozyri}`}</small></button>`).join('')}</div>
    <button class="btn ghost wide" id="dRules" style="margin-bottom:10px">📖 Правила игры</button>
    <div class="hint">Подкидной дурак, 36 карт, от 2 до 4 игроков. Партия стоит 1 энергию. Первый вышедший получает 15 козырей, остальные — 10, дурак — ничего 🤡. Козыри тратятся на рубашки карт и подарки за столом.</div>`;
}
function bindDurakLobby(a) {
  $('#dRules') && ($('#dRules').onclick = durakRules);
  $('#dCreateBtn') && ($('#dCreateBtn').onclick = durakCreateModal);
  a.querySelectorAll('[data-djoin]').forEach((el) => (el.onclick = () => send({ type: 'dJoin', id: el.dataset.djoin })));
  a.querySelectorAll('[data-dback]').forEach((el) => (el.onclick = () => {
    const b = S.shop.durak.backs.find((x) => x.id === el.dataset.dback);
    if (!S.me.dBacks.includes(b.id) && !confirm(`Купить рубашку «${b.name}» за ${b.kozyri} козырей?`)) return;
    send({ type: 'dBackBuy', id: b.id });
  }));
}
const DURAK_RULES = ["Колода 36 карт, каждому раздают по 6. Нижняя карта колоды открыта — её масть козырь.", "В первой партии первым ходит тот, у кого младший козырь. В следующих — ходят под дурака: прошлый дурак отбивается первым.", "Бить можно старшей картой той же масти или любым козырем. Козырь бьётся только старшим козырем.", "Подкидывать можно карты того же достоинства, что уже лежат на столе. В первом отбое — не больше 5 карт, потом не больше 6 и не больше, чем карт у отбивающегося.", "Не можешь отбиться — бери все карты со стола, остальные могут ещё подкинуть. Ход переходит к следующему за тобой.", "Отбился — бито, и ты ходишь следующим. После каждого кона все добирают до 6 карт: сначала тот, кто ходил, отбивающийся — последним.", "Переводной: пока ты ничего не отбил, можно положить карту того же достоинства и перевести атаку на следующего игрока — или просто показать козырь этого достоинства.", "Кто остался с картами последним, когда колода кончилась, — дурак."];
function durakRules() {
  modal(`<div class="m-title">📖 Правила игры</div><ol class="d-rules">${DURAK_RULES.map((r) => `<li>${r}</li>`).join('')}</ol><button class="btn primary wide" data-close>Понятно</button>`);
}
function durakCreateModal() {
  modal(`<div class="m-title">Новый стол дурака</div>
    <label class="lbl">Название</label><input id="dcName" maxlength="30" placeholder="Например: Дурак у Карена">
    <label class="lbl">Игроков</label><div class="seg" id="dcMax">${[2, 3, 4].map((n) => `<button class="${n === 4 ? 'on' : ''}" data-v="${n}">${n}</button>`).join('')}</div>
    <label class="lbl">Стол</label><div class="seg" id="dcMedia"><button class="on" data-v="1">🎥 С камерами и голосом</button><button data-v="0">🔇 Тихий</button></div>
    <label class="check opt-check"><input type="checkbox" id="dcTransfer"> <span>Переводной — можно перевести атаку картой того же достоинства</span></label>
    <div class="row"><button class="btn ghost" data-close>Отмена</button><button class="btn primary" id="dcGo">Создать</button></div>`);
  const seg = (id) => { const r = $(id); r.querySelectorAll('button').forEach((b) => (b.onclick = () => { r.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); })); return () => r.querySelector('.on').dataset.v; };
  const gMax = seg('#dcMax'), gMedia = seg('#dcMedia');
  $('#dcGo').onclick = () => { send({ type: 'dCreate', name: $('#dcName').value, max: Number(gMax()), media: gMedia() === '1', transfer: $('#dcTransfer').checked }); closeModal(); };
}

// ======================= Стол =======================
function onDTable(t) {
  const first = !S.dtable || S.dtable.id !== t.id;
  const prevStatus = S.dtable && S.dtable.status;
  S.dtable = t; S.table = t;   // S.table нужен видеосвязи (RTC)
  if (t.media) RTC.sync(t); else if (RTC.local) RTC.stopAll();
  if (first || !$('#durak')) render(); else updateDurak();
  if (t.status === 'ended' && prevStatus === 'game') durakResults(t);
  if (t.status === 'game' && prevStatus === 'lobby') { S.dSel = null; toast(`Игра началась! Козырь — ${SUIT_CH[t.trump]}${t.firstRound ? ' · первый отбой — до 5 карт' : ''}`); }
}

function renderDurak() {
  const t = S.dtable;
  app().innerHTML = `<div id="durak" class="durak ${t.media ? 'media' : 'quiet'}">
    <header class="d-head">
      <button class="icon-btn" id="dLeave">${IC('back', 20)}</button>
      <div class="d-title"><div class="nt">${esc(t.name)}</div><small id="dSub"></small></div>
      <div class="d-timer" id="dTimer"></div>
    </header>
    <div class="d-opps" id="dOpps"></div>
    <div class="d-center"><div class="d-deck" id="dDeck"></div><div class="d-table" id="dTable"></div><div class="d-discard" id="dDiscard"></div></div>
    <div class="d-status" id="dStatus"></div>
    <div class="d-me" id="dMe"></div>
    <div class="d-actions" id="dActions"></div>
    <div class="d-hand" id="dHand"></div>
    <div class="d-chat ${S.dChatOpen ? 'open' : ''}" id="dChat"><div class="d-chat-list" id="dChatList"></div>
      <form id="dChatForm" class="d-chat-form"><input id="dChatIn" maxlength="200" placeholder="Сообщение…" autocomplete="off"><button class="btn small primary">➤</button></form></div>
    <button class="d-chat-btn" id="dChatBtn">💬<i id="dChatBadge"></i></button>
  </div>`;
  $('#dLeave').onclick = () => { if (t.status !== 'game' || confirm('Выйти из партии? Ты станешь дураком.')) send({ type: 'leave' }); };
  $('#dChatBtn').onclick = () => { S.dChatOpen = !S.dChatOpen; S.dChatSeen = (S.dtable.chat || []).length; $('#dChat').classList.toggle('open', S.dChatOpen); updateDurak(); };
  $('#dChatForm').onsubmit = (e) => { e.preventDefault(); const v = $('#dChatIn').value.trim(); if (v) send({ type: 'dSay', text: v }); $('#dChatIn').value = ''; };
  clearInterval(S.dTick); S.dTick = setInterval(durakTick, 500);
  updateDurak();
}

function durakTick() {
  const t = S.dtable, el = $('#dTimer');
  if (!t || !el) return clearInterval(S.dTick);
  const left = t.status === 'game' ? Math.max(0, Math.ceil((t.deadline - Date.now()) / 1000)) : 0;
  el.textContent = t.status === 'game' ? left : '';
  el.classList.toggle('warn', left <= 5 && t.status === 'game');
}

const pname = (t, id) => { const p = t.players.find((x) => x.id === id); return p ? p.name : '?'; };
function seatHtml(t, p, me) {
  const allBeaten = t.table.length && t.table.every((x) => x.d) && !t.taking;
  const role = t.status !== 'game' ? '' : p.out ? 'вышел 🎉' : t.passed.includes(p.id) ? (allBeaten ? 'бито ✓' : 'пас ✓') : p.id === t.defender ? (t.taking ? 'берёт' : 'отбивается') : p.id === t.attacker ? 'ходит' : '';
  const wait = t.status === 'game' && t.waiting.includes(p.id);
  return `<div class="d-seat ${wait ? 'wait' : ''} ${p.connected ? '' : 'off'}" data-seat="${p.id}">
    <div class="d-av">${t.media ? `<video playsinline autoplay muted></video><audio autoplay></audio>` : ''}<div class="d-avimg">${av(p.avatar, 54)}</div>${p.clown ? '<span class="d-clown">🤡</span>' : ''}</div>
    <div class="d-name">${vipName(p)}</div>
    ${t.status === 'game' && !me ? `<div class="d-cards">${p.cards ? Array.from({ length: Math.min(p.cards, 8) }, () => backHtml(p.back, 'mini')).join('') : ''}<b>${p.cards}</b></div>` : ''}
    ${role ? `<div class="d-role ${role === 'ходит' ? 'att' : role === 'отбивается' || role === 'берёт' ? 'def' : ''}">${role}</div>` : ''}
  </div>`;
}

function updateDurak() {
  const t = S.dtable; if (!t || !$('#durak')) return;
  const me = t.players.find((p) => p.id === S.me.id);
  $('#dSub').textContent = `${t.media ? '🎥' : '🔇'} ${t.transfer ? 'переводной' : 'подкидной'} · ${t.players.length}/${t.max}`;
  // соперники (кроме меня) — keep video elements
  const opps = t.players.filter((p) => p.id !== S.me.id);
  const box = $('#dOpps');
  const ids = opps.map((p) => p.id).join(',');
  if (box.dataset.ids !== ids) { box.dataset.ids = ids; box.innerHTML = opps.map((p) => seatHtml(t, p, false)).join(''); }
  else opps.forEach((p) => {
    const el = box.querySelector(`[data-seat="${p.id}"]`); if (!el) return;
    const tmp = document.createElement('div'); tmp.innerHTML = seatHtml(t, p, false);
    const fresh = tmp.firstElementChild;
    el.className = fresh.className;
    ['.d-name', '.d-cards', '.d-role'].forEach((sel) => { const a = el.querySelector(sel), b = fresh.querySelector(sel); if (a && b) a.outerHTML = b.outerHTML; else if (a) a.remove(); else if (b) el.appendChild(b); });
    const cl = el.querySelector('.d-clown'); if (p.clown && !cl) el.querySelector('.d-av').insertAdjacentHTML('beforeend', '<span class="d-clown">🤡</span>'); if (!p.clown && cl) cl.remove();
  });
  box.querySelectorAll('[data-seat]').forEach((el) => (el.onclick = () => durakSeatMenu(el.dataset.seat)));

  // колода и козырь
  $('#dDeck').innerHTML = t.status === 'game' ? `${t.deck ? `<div class="deck-stack">${backHtml(me && me.back)}<b>${t.deck}</b></div>` : ''}${t.trumpCard ? `<div class="trump ${t.deck ? '' : 'used'}">${cardHtml(t.trumpCard)}</div>` : ''}<div class="trump-suit ${isRed('x' + t.trump) ? 'red' : ''}">${SUIT_CH[t.trump] || ''}</div>` : '';
  $('#dDiscard').innerHTML = t.status === 'game' && t.discard ? `<div class="discard">${backHtml('classic', 'tilt')}<small>бито ${t.discard}</small></div>` : '';

  // стол
  const iDef = t.defender === S.me.id && !t.taking;
  if (t.status === 'lobby') {
    $('#dTable').innerHTML = `<div class="d-lobby"><div class="m-title">Ждём игроков ${t.players.length}/${t.max}</div>
      <div class="d-lobby-list">${t.players.map((p) => `<span>${av(p.avatar, 30)} ${vipName(p)}${p.id === t.hostId ? ' 👑' : ''}</span>`).join('')}</div>
      ${t.hostId === S.me.id ? `<button class="btn primary wide" id="dStart" ${t.players.length < 2 ? 'disabled' : ''}>Начать игру${t.players.length < 2 ? ' (минимум 2)' : ''}</button>` : '<div class="muted">Игру начнёт создатель стола</div>'}
      <button class="btn ghost wide" id="dInvite" style="margin-top:8px">${IC('users', 18)} Позвать друзей</button></div>`;
    $('#dStart') && ($('#dStart').onclick = () => send({ type: 'dStart' }));
    $('#dInvite').onclick = () => { if (!S.friends) send({ type: 'friendsList' }); setTimeout(() => { modal(`<div class="m-title">Позвать друзей</div>${inviteFriendsBlock()}<button class="btn ghost wide" data-close>Закрыть</button>`); bindInviteFriends(); }, S.friends ? 0 : 400); };
  } else if (t.status === 'ended') {
    $('#dTable').innerHTML = `<div class="d-lobby"><div class="m-title">${t.durak ? `🤡 Дурак — <span class="nt">${esc(pname(t, t.durak))}</span>` : 'Ничья'}</div><div class="muted">Новая партия начнётся в лобби через несколько секунд</div></div>`;
  } else {
    $('#dTable').innerHTML = t.table.length ? t.table.map((p, i) => `<div class="pair ${iDef && !p.d && S.dSel && canBeat(p.a, S.dSel, t.trump) ? 'target' : ''}" data-pair="${i}">${cardHtml(p.a, 'att')}${p.d ? cardHtml(p.d, 'def') : ''}</div>`).join('')
      : `<div class="d-empty muted">${t.attacker === S.me.id ? 'Твой ход — выбери карту' : `Ходит ${esc(pname(t, t.attacker))}`}</div>`;
    $('#dTable').querySelectorAll('[data-pair]').forEach((el) => (el.onclick = () => { if (iDef && S.dSel) defendOn(Number(el.dataset.pair)); }));
  }

  // статус и мои кнопки
  let st = '';
  if (t.status === 'game') {
    if (me && me.out) st = 'Ты вышел(ла) без карт 🎉 Смотри, кто останется дураком';
    else if (t.defender === S.me.id) st = t.taking ? 'Ты берёшь карты — остальные могут подкинуть' : 'Отбивайся: выбери карту, потом карту на столе — или бери';
    else if (t.waiting.includes(S.me.id)) st = t.table.length ? (t.taking ? `${pname(t, t.defender)} берёт — можно подкинуть` : 'Подкинь карту того же достоинства или скажи «Бито»') : 'Твой ход — выбери карту';
    else if (t.passed.includes(S.me.id) && t.waiting.length) st = 'Ждём, пока все нажмут кнопку';
    if (!st) st = t.defender ? `Отбивается ${pname(t, t.defender)}` : '';   // своя подсказка игроку важнее
    if (t.table.length && (t.taking || t.table.every((x) => x.d))) {
      const voters = t.players.filter((p) => p.id !== t.defender && !p.out && p.cards > 0 && p.connected).length;
      st += ` · ${t.taking ? 'Пас' : 'Бито'}: ${t.passed.length}/${voters}`;
    }
  }
  $('#dStatus').textContent = st;
  $('#dMe').innerHTML = me ? `<div class="d-seat me ${t.waiting.includes(S.me.id) ? 'wait' : ''}" data-seat="${me.id}"><div class="d-av">${t.media ? '<video playsinline autoplay muted></video>' : ''}<div class="d-avimg">${av(me.avatar, 44)}</div>${me.clown ? '<span class="d-clown">🤡</span>' : ''}</div>
    <div class="d-name">${vipName(me)} · ${KOZ(12)} ${(S.me.kozyri || 0)}</div>
    ${t.media ? `<button class="ctl small ${S.myMicOff ? 'off' : 'live'}" id="dMic">${IC(S.myMicOff ? 'micOff' : 'mic', 18)}</button><button class="ctl small ${S.myCamOff ? 'off' : ''}" id="dCam">${IC(S.myCamOff ? 'camOff' : 'cam', 18)}</button>` : ''}</div>` : '';
  $('#dMic') && ($('#dMic').onclick = () => { S.myMicOff = !S.myMicOff; RTC.applyLocal(); updateDurak(); });
  $('#dCam') && ($('#dCam').onclick = () => { S.myCamOff = !S.myCamOff; RTC.applyLocal(); updateDurak(); });

  // действия
  let act = '';
  if (t.status === 'game' && me && !me.out) {
    if (t.defender === S.me.id && !t.taking && t.table.some((p) => !p.d)) act += `<button class="btn primary" id="dTake">Беру</button>`;
    if (t.transfer && t.defender === S.me.id && !t.taking && S.dSel && canTransfer(t, S.dSel)) act += `<button class="btn gold" id="dTransfer">Перевести <span class="nt">${cardRank(S.dSel)}${SUIT_CH[S.dSel[1]]}</span></button>`;
    const showT = t.transfer && t.defender === S.me.id && !t.taking ? t.hand.find((c) => c[1] === t.trump && !(t.shown || []).includes(c) && canTransfer(t, c, true)) : null;
    if (showT) act += `<button class="btn" id="dShow" data-c="${showT}">Показать козырь <span class="nt">${cardRank(showT)}${SUIT_CH[showT[1]]}</span></button>`;
    if (t.defender !== S.me.id && t.table.length && t.waiting.includes(S.me.id) && !t.passed.includes(S.me.id)) act += `<button class="btn ${t.taking ? '' : 'gold'}" id="dPass">${t.taking || t.table.some((p) => !p.d) ? 'Пас' : 'Бито'}</button>`;
  }
  $('#dActions').innerHTML = act;
  $('#dTake') && ($('#dTake').onclick = () => { S.dSel = null; send({ type: 'dAct', do: 'take' }); });
  $('#dPass') && ($('#dPass').onclick = () => send({ type: 'dAct', do: 'pass' }));
  $('#dTransfer') && ($('#dTransfer').onclick = () => { send({ type: 'dAct', do: 'transfer', card: S.dSel }); S.dSel = null; });
  $('#dShow') && ($('#dShow').onclick = () => { send({ type: 'dAct', do: 'transfer', card: $('#dShow').dataset.c, show: true }); S.dSel = null; });

  // рука
  if (S.dSel && !t.hand.includes(S.dSel)) S.dSel = null;
  const playable = new Set(t.canThrow || []);
  if (iDef) t.hand.forEach((c) => { if (t.table.some((p) => !p.d && canBeat(p.a, c, t.trump)) || canTransfer(t, c)) playable.add(c); });
  const n = t.hand.length;
  $('#dHand').innerHTML = t.status === 'game' ? t.hand.map((c, i) => {
    const rot = n > 1 ? (i - (n - 1) / 2) * Math.min(3.5, 18 / n) : 0;
    const cw = durakCardW(), ml = i ? Math.min(-Math.round(cw * 0.3), -(cw - (Math.min(window.innerWidth, 680) - 30 - cw * 0.5) / n)) : 0;
    return cardHtml(c, `${playable.has(c) ? 'ok' : 'no'} ${S.dSel === c ? 'sel' : ''}`, `style="--r:${rot}deg;--i:${i};margin-left:${ml.toFixed(0)}px"`);
  }).join('') : '';
  $('#dHand').querySelectorAll('[data-card]').forEach((el) => (el.onclick = () => handTap(el.dataset.card, playable)));

  // чат
  const chat = t.chat || [];
  $('#dChatList').innerHTML = [...(t.log || []).slice(-4).map((l) => `<div class="d-log">${esc(l.text)}</div>`), ...chat.slice(-30).map((m) => `<div class="d-msg"><b class="${m.nickFx ? 'nfx nfx-' + m.nickFx : ''}">${esc(m.name)}:</b> <span class="nt">${esc(m.text)}</span></div>`)].join('');
  const l = $('#dChatList'); l.scrollTop = l.scrollHeight;
  const unread = S.dChatOpen ? 0 : Math.max(0, chat.length - (S.dChatSeen || 0));
  $('#dChatBadge').textContent = unread || '';
  if (S.dChatOpen) S.dChatSeen = chat.length;
  durakVideos();
}

function durakCardW() { const w = window.innerWidth, h = window.innerHeight; return Math.round(Math.max(64, Math.min(104, w * 0.2, h * 0.115))); }
function canBeat(a, d, trump) { if (d[1] === a[1]) return ' 6789TJQKA'.indexOf(d[0]) > '6789TJQKA'.indexOf(a[0]); return d[1] === trump && a[1] !== trump; }
function canTransfer(t, c, show) {
  if (!t.transfer || t.defender !== S.me.id || t.taking || !t.table.length || t.table.some((p) => p.d)) return false;
  if (t.table.some((p) => p.a[0] !== c[0])) return false;
  const act = t.players.filter((p) => !p.out && p.cards > 0);
  const i = act.findIndex((p) => p.id === S.me.id), next = act[(i + 1) % act.length];
  return next && next.id !== S.me.id && next.cards >= t.table.length + (show ? 0 : 1);
}
function handTap(c, playable) {
  const t = S.dtable;
  if (!playable.has(c)) { if (navigator.vibrate) navigator.vibrate(20); return; }
  if (t.defender === S.me.id && !t.taking) {
    const targets = t.table.map((p, i) => (!p.d && canBeat(p.a, c, t.trump) ? i : -1)).filter((i) => i >= 0);
    if (targets.length === 1 && !canTransfer(t, c)) { send({ type: 'dAct', do: 'defend', idx: targets[0], card: c }); S.dSel = null; return; }
    S.dSel = S.dSel === c ? null : c; updateDurak(); return;
  }
  send({ type: 'dAct', do: 'attack', card: c });
}
function defendOn(i) { const c = S.dSel; S.dSel = null; send({ type: 'dAct', do: 'defend', idx: i, card: c }); }

function durakVideos() {
  const t = S.dtable; if (!t || !t.media || !$('#durak')) return;
  document.querySelectorAll('#durak [data-seat]').forEach((el) => {
    const id = el.dataset.seat, v = el.querySelector('video'), a = el.querySelector('audio');
    if (!v) return;
    const stream = id === S.me.id ? RTC.local : RTC.remoteStream(id);
    const hasVid = id === S.me.id ? stream && !S.myCamOff && RTC.hasVideo(id) : stream && RTC.hasVideo(id);
    if (stream && v.srcObject !== stream) { v.srcObject = stream; v.play().catch(() => {}); }
    el.querySelector('.d-av').classList.toggle('has-vid', !!hasVid);
    if (a && id !== S.me.id) { if (stream && a.srcObject !== stream) a.srcObject = stream; a.muted = false; if (stream && a.paused) a.play().catch(() => RTC.needAudioUnlock()); }
  });
}

// ---------- подарки за столом ----------
function durakSeatMenu(id) {
  const t = S.dtable; if (id === S.me.id) return;
  const p = t.players.find((x) => x.id === id); if (!p) return;
  const G = (S.shop.durak && S.shop.durak.gifts) || [];
  modal(`<div class="sheet-head"><div class="av-sm">${av(p.avatar, 44)}</div><div><div class="m-title">${vipName(p)}</div><div class="ri-sub">Подари что-нибудь — увидят все за столом</div></div></div>
    <div class="dgifts">${G.map((g) => `<div class="dgift"><span class="dg-e">${g.emoji}</span><b>${g.name}</b>
      <div class="row"><button class="btn small" data-dg="${g.id}" data-pay="kozyri">${KOZ(12)} ${g.kozyri}</button><button class="btn small gold" data-dg="${g.id}" data-pay="coins">${COIN(12)} ${g.coins}</button></div></div>`).join('')}</div>
    <div class="row"><button class="btn" id="dsFriend">${IC('users', 16)} В друзья</button><button class="btn ghost" id="dsReport">Пожаловаться</button></div>
    <button class="btn ghost wide" data-close>Закрыть</button>`);
  $('#modal').querySelectorAll('[data-dg]').forEach((b) => (b.onclick = () => { send({ type: 'dGift', to: id, item: b.dataset.dg, pay: b.dataset.pay }); closeModal(); }));
  $('#dsFriend').onclick = () => { send({ type: 'friendRequest', id }); closeModal(); };
  $('#dsReport').onclick = () => { closeModal(); if (typeof reportForm === 'function') reportForm(p); };
}
function durakGiftFx(m) {
  const box = $('#durak'); if (!box) return;
  const from = box.querySelector(`[data-seat="${m.from}"]`), to = box.querySelector(`[data-seat="${m.to}"]`);
  const rb = box.getBoundingClientRect();
  const pt = (el, dflt) => { if (!el) return dflt; const r = el.getBoundingClientRect(); return [r.left + r.width / 2 - rb.left, r.top + r.height / 3 - rb.top]; };
  const [x0, y0] = pt(from, [rb.width / 2, rb.height - 80]), [x1, y1] = pt(to, [rb.width / 2, 80]);
  const fx = document.createElement('div');
  fx.className = 'gift-fly'; fx.textContent = m.emoji;
  fx.style.left = x0 + 'px'; fx.style.top = y0 + 'px';
  box.appendChild(fx);
  requestAnimationFrame(() => { fx.style.transform = `translate(${x1 - x0}px, ${y1 - y0}px) rotate(540deg) scale(1.6)`; });
  setTimeout(() => { fx.classList.add('hit'); if (m.item === 'tomato') to && to.classList.add('splat'); }, 900);
  setTimeout(() => { fx.remove(); to && to.classList.remove('splat'); }, 2200);
  toast(`${m.fromName} → ${pname(S.dtable, m.to)}: ${m.emoji} ${m.name}`);
}

function durakResults(t) {
  const R = (t.results || []).slice().sort((a, b) => a.place - b.place);
  modal(`<div class="notice"><div class="m-title">${t.durak === S.me.id ? '🤡 Ты остался дураком!' : R[0] && R[0].id === S.me.id ? '🏆 Ты вышел первым!' : 'Партия окончена'}</div>
    <div class="d-res">${R.map((r) => `<div class="${r.durak ? 'fool' : ''} ${r.id === S.me.id ? 'me' : ''}"><span>${r.durak ? '🤡' : r.place === 1 ? '🥇' : r.place === 2 ? '🥈' : '🥉'}</span><b class="nt">${esc(pname(t, r.id))}</b><span>${r.kozyri ? `+${r.kozyri} ${KOZ(12)}` : '—'}</span></div>`).join('')}</div>
    <button class="btn primary wide" data-close>Ещё партию</button></div>`);
}
