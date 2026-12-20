/* Mafia QAV — «Базар Блот»: лобби, стол, базар (торг), взятки, счёт. Карты и видео — общие с «Дураком» (durak.js) */

const B_SUITS = ['S', 'C', 'D', 'H'];
const B_SUIT_NAME = { S: 'Пики', C: 'Трефы', D: 'Бубны', H: 'Черви', N: 'Без козыря' };
const B_MODE_NAME = { '1v1': '1 на 1', '3': '3 игрока', '2v2': '2 на 2' };
const bSuit = (s) => (s === 'N' ? 'БК' : SUIT_CH[s]);
const bBidTxt = (b) => (b.pass ? 'Пас' : b.take ? `Взял(а) ${bSuit(b.suit)}` : `${b.val === 25 ? 'Капут' : b.val} ${bSuit(b.suit)}`);
const bContr = (h) => (h.take ? `козырь ${bSuit(h.suit)}` : `${h.val === 25 ? 'капут' : h.val} ${bSuit(h.suit)}`);
const DECL_BTNS = [['terz', 'Терц'], ['50', '50'], ['100', '100'], ['four', 'Четыре одинаковые']];

// ======================= Лобби блота =======================
function viewBlotLobby() {
  const me = S.me, L = (S.dtables || []).filter((t) => t.kind === 'blot');
  const list = L.length ? L.map((t) => `
      <div class="table-card ${t.status !== 'lobby' ? 'busy' : ''}" data-bjoin="${t.id}">
        <div class="tc-host">${av(t.hostAvatar, 46)}</div>
        <div class="tc-main"><div class="tc-name">${esc(t.name)}</div>
          <div class="tc-meta">${B_MODE_NAME[t.mode] || ''} · до ${t.target} · ${t.media ? '🎥 с камерами' : '🔇 тихий стол'}</div></div>
        <div class="tc-side"><div class="tc-count">${t.players}<small>/${t.max}</small></div><div class="tc-status">${t.status === 'lobby' ? 'Ждут игроков' : 'Идёт игра'}</div></div>
      </div>`).join('')
    : `<div class="empty">♠♥<br>Пока нет столов блота.<br>Открой свой — можно сразу с ботами.</div>`;
  return `
    <div class="koz-strip"><div>${KOZ(26)}</div><div><b>${(me.kozyri || 0).toLocaleString(window.LOCALE || 'ru')} козырей</b><br><span>Блот — игр: ${me.bGames || 0} · Побед: ${me.bWins || 0}</span></div></div>
    <button class="btn primary wide big-btn" id="bCreateBtn">${IC('plus', 20)} Открыть стол блота</button>
    <div class="section-title">Столы блота <button class="link" id="refreshBtn">обновить</button></div>
    <div class="tables">${list}</div>
    <button class="btn ghost wide" id="bRules" style="margin-bottom:10px">📖 Правила Базар Блота</button>
    <div class="hint">Армянский Базар Блот: 2 на 2 и втроём — 32 карты, 1 на 1 — «Блот 2», 24 карты. Создатель стола выбирает, до скольких очков играть, и может добавить ботов. Победители получают 15 козырей, остальные — 5. Игра с ботами — без наград.</div>`;
}
function bindBlotLobby(a) {
  $('#bRules') && ($('#bRules').onclick = blotRules);
  $('#bCreateBtn') && ($('#bCreateBtn').onclick = blotCreateModal);
  a.querySelectorAll('[data-bjoin]').forEach((el) => (el.onclick = () => send({ type: 'dJoin', id: el.dataset.bjoin })));
}
const BLOT_RULES = [
  '2 на 2 — колода 32 карты (от 7 до туза), по 8 карт, партнёры сидят напротив. Втроём — 32 карты, по 10 карт, каждый за себя, 2 лишние карты достаются тому, кто взял последнюю взятку.',
  '1 на 1 («Блот 2») — колода 24 карты (без семёрок и восьмёрок), по 8 карт. Базара нет: раздают по 5 карт и открывают одну. По очереди: взять её масть козырем или пас. Если оба пас — второй круг: можно назвать другую масть, сдающий во втором круге обязан выбрать. Взявший получает открытую карту и ещё 2, соперник — 3. 8 карт остаются неразданными.',
  '1 на 1: взявший козырь должен набрать строго больше соперника (взятки + комбинации). Набрал — каждый получает свои очки, а 8 неразданных карт — взявшему. Не набрал — сопернику 16 и все комбинации, взявшему 0. Четыре одинаковые в игре вдвоём не считаются.',
  'Базар (2 на 2 и втроём): по кругу, начиная с игрока после сдающего, называют число от 8 и масть козыря или «без козыря» (БК) — либо «пас». Каждая новая ставка выше прежней хотя бы на 1. Число × 10 — сколько очков обещает взять твоя сторона.',
  'Капут — обещание взять все взятки. Выше капута ставок нет.',
  'Контра — противник заказавшего говорит её в любой момент торга, и торг сразу заканчивается: ставка ×2. Заказавшая сторона может ответить реконтрой — ×4. Без козыря: ×2, контра ×3, реконтра ×5.',
  'Если все сказали «пас» — пересдача.',
  'Ход: в масть ходить обязательно. Нет масти — нужно бить козырем (и перебивать старшим козырем, если можешь). Если взятку уже берёт партнёр — козырять не обязательно. Если ходят козырем — нужно положить козырь старше, если он есть. Без козыря — только масть.',
  'Сила в козыре: В(валет) 20, 9 — 14, Т 11, 10 — 10, К 4, Д 3, 8 и 7 — 0. В простой масти: Т 11, 10 — 10, К 4, Д 3, В 2. Без козыря туз стоит 19. Последняя взятка +10. Всего в раздаче 162.',
  'Комбинации: сайт не подсказывает — смотри в свои карты сам. В первой взятке, до своей карты, нажми «📣 Объявить» и выбери: Терц (3 подряд одной масти) 20, 50 (4 подряд), 100 (5 подряд и больше), Четыре одинаковые (валеты 200, девятки 140, тузы 110, 10/К/Д 100; без козыря: тузы 190, 10/К/Д/В 100).',
  'Во второй взятке, до своей карты, нажми «👁 Показать» и выбери карты комбинации. Показал правильно — все видят карты и плюс очки. Показал неправильно или не показал — не засчитано. Засчитываются комбинации только той стороны, у которой самая старшая.',
  'Блот-реблот (К и Д козыря) — 20. Перед тем как положить первую из них, нажми «Сказать «Блот»», со второй — «Реблот». Не сказал — не засчитано.',
  'Кнопка «👁 Последняя взятка» показывает, кто какую карту положил в прошлой взятке.',
  'Контракт выполнен (2 на 2, втроём), если взятки + комбинации твоей стороны ≥ ставка × 10. Счёт в десятках: заказчик получает ставку × множитель + свои очки, защита — свои. С контрой выигравшая сторона забирает всё. Не выполнил — заказчик 0, всё уходит защите.',
  'Капут (все взятки) — раздача стоит 25 вместо 16 и +9 сверху.',
  'Игра идёт до 101, 151, 201 или 301 — выбирает создатель стола. Побеждает тот, кто первым дошёл до цели (если дошли оба — у кого больше).',
];
function blotRules() {
  modal(`<div class="m-title">📖 Базар Блот</div><ol class="d-rules">${BLOT_RULES.map((r) => `<li>${r}</li>`).join('')}</ol><button class="btn primary wide" data-close>Понятно</button>`);
}
function blotCreateModal() {
  modal(`<div class="m-title">Новый стол блота</div>
    <label class="lbl">Название</label><input id="bcName" maxlength="30" placeholder="Например: Блот у Арама">
    <label class="lbl">Игроки</label><div class="seg" id="bcMode"><button data-v="1v1">1 на 1</button><button data-v="3">3 игрока</button><button class="on" data-v="2v2">2 на 2</button></div>
    <label class="lbl">До скольких очков</label><div class="seg" id="bcTarget">${[101, 151, 201, 301].map((n) => `<button class="${n === 301 ? 'on' : ''}" data-v="${n}">${n}</button>`).join('')}</div>
    <label class="lbl">Стол</label><div class="seg" id="bcMedia"><button class="on" data-v="1">🎥 С камерами и голосом</button><button data-v="0">🔇 Тихий</button></div>
    <div class="row"><button class="btn ghost" data-close>Отмена</button><button class="btn primary" id="bcGo">Создать</button></div>`);
  const seg = (id) => { const r = $(id); r.querySelectorAll('button').forEach((b) => (b.onclick = () => { r.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); })); return () => r.querySelector('.on').dataset.v; };
  const gMode = seg('#bcMode'), gT = seg('#bcTarget'), gMedia = seg('#bcMedia');
  $('#bcGo').onclick = () => { send({ type: 'bCreate', name: $('#bcName').value, mode: gMode(), target: Number(gT()), media: gMedia() === '1' }); closeModal(); };
}

// ======================= Стол =======================
function onBTable(t) {
  const first = !S.dtable || S.dtable.id !== t.id || S.dtable.kind !== 'blot';
  const prev = S.dtable && S.dtable.kind === 'blot' ? S.dtable : null;
  S.dtable = t; S.table = t;   // S.table нужен видеосвязи (RTC)
  if (t.media) RTC.sync(t); else if (RTC.local) RTC.stopAll();
  if (first || !$('#durak.blot')) render(); else updateBlot();
  if (prev && prev.phase !== 'dealEnd' && t.phase === 'dealEnd') blotSfx('deal');
  if (t.status === 'ended' && prev && prev.status === 'game') blotResults(t);
  if (prev && prev.status === 'lobby' && t.status === 'game') { S.bSwap = null; toast('Игра началась! Базар открыт'); }
  if (prev && (prev.phase === 'bid' || prev.phase === 'take' || prev.phase === 'kontra') && t.phase === 'play') toast(`Козырь: ${t.trump === 'N' ? 'без козыря' : SUIT_CH[t.trump]}${t.high.take ? ' · взял(а) ' + pnameB(t, t.high.seat) : ' · ' + (t.high.val === 25 ? 'капут' : t.high.val)}${t.kontra === 2 ? ' · реконтра' : t.kontra ? ' · контра' : ''}`);
  if (t.phase === 'play' && t.decls && prev && prev.decls) for (const d of t.decls) { const was = prev.decls.find((x) => x.seat === d.seat && x.type === d.type && !x.shown && !x.failed); if (was && d.shown && d.seat !== t.mySeat) toast(`${pnameB(t, d.seat)} показывает ${d.shown.name} +${d.shown.value}`); }
  if (t.phase === 'play' && t.turn === t.mySeat && !(prev && prev.phase === 'play' && prev.turn === t.mySeat)) blotSfx('turn');
}
function blotSfx(kind) { try { if (navigator.vibrate && kind === 'turn') navigator.vibrate(30); } catch (e) {} }

function renderBlot() {
  const t = S.dtable;
  app().innerHTML = `<div id="durak" class="durak blot ${t.media ? 'media' : 'quiet'}">
    <header class="d-head">
      <button class="icon-btn" id="dLeave">${IC('back', 20)}</button>
      <div class="d-title"><div class="nt">${esc(t.name)}</div><small id="dSub"></small></div>
      <div class="d-timer" id="dTimer"></div>
    </header>
    <div class="b-score" id="bScore"></div>
    <div class="b-board" id="bBoard"><div class="b-seats" id="bSeats"></div><div class="b-mid" id="bMid"></div></div>
    <div class="d-status" id="dStatus"></div>
    <div class="d-me" id="dMe"></div>
    <div class="b-panel" id="bPanel"></div>
    <div class="d-hand" id="dHand"></div>
    <div class="d-chat ${S.dChatOpen ? 'open' : ''}" id="dChat"><div class="d-chat-list" id="dChatList"></div>
      <form id="dChatForm" class="d-chat-form"><input id="dChatIn" maxlength="200" placeholder="Сообщение…" autocomplete="off"><button class="btn small primary">➤</button></form></div>
    <button class="d-chat-btn" id="dChatBtn">💬<i id="dChatBadge"></i></button>
  </div>`;
  $('#dLeave').onclick = () => { if (S.dtable.status !== 'game' || confirm('Выйти из партии? Вместо тебя доиграет бот.')) send({ type: 'leave' }); };
  $('#dChatBtn').onclick = () => { S.dChatOpen = !S.dChatOpen; S.dChatSeen = (S.dtable.chat || []).length; $('#dChat').classList.toggle('open', S.dChatOpen); updateBlot(); };
  $('#dChatForm').onsubmit = (e) => { e.preventDefault(); const v = $('#dChatIn').value.trim(); if (v) send({ type: 'dSay', text: v }); $('#dChatIn').value = ''; };
  clearInterval(S.dTick); S.dTick = setInterval(blotTick, 500);
  updateBlot();
}
function blotTick() {
  const t = S.dtable, el = $('#dTimer');
  if (!t || !el || t.kind !== 'blot') return clearInterval(S.dTick);
  const on = t.status === 'game' && ['bid', 'play', 'kontra'].includes(t.phase);
  const left = on ? Math.max(0, Math.ceil((t.deadline - Date.now()) / 1000)) : 0;
  el.textContent = on ? left : '';
  el.classList.toggle('warn', on && left <= 5);
}

// место за столом относительно меня: снизу я, дальше по кругу
function bPos(t, seat) {
  const me = t.mySeat >= 0 ? t.mySeat : 0, rel = (seat - me + t.max) % t.max;
  if (rel === 0) return 'bottom';
  if (t.max === 2) return 'top';
  if (t.max === 3) return rel === 1 ? 'left' : 'right';
  return ['bottom', 'left', 'top', 'right'][rel];
}
const bSideName = (t, s) => {
  if (!t.teams) { const p = t.players.find((x) => x.seat === s); return p ? p.name : '?'; }
  const a = t.players.find((x) => x.seat === s), b = t.players.find((x) => x.seat === s + 2);
  return `${a ? a.name : '?'} + ${b ? b.name : '?'}`;
};
const bMySide = (t) => (t.mySeat < 0 ? -1 : t.teams ? t.mySeat % 2 : t.mySeat);
const bLastBid = (t, seat) => { for (let i = t.bids.length - 1; i >= 0; i--) if (t.bids[i].seat === seat) return t.bids[i]; return null; };

function bSeatHtml(t, p) {
  const game = t.status === 'game';
  const pos = bPos(t, p.seat);
  const act = game && (t.actors || []).includes(p.seat);
  const lb = game && (t.phase === 'bid' || t.phase === 'kontra' || t.phase === 'take') ? bLastBid(t, p.seat) : null;
  const team = t.teams ? `<span class="b-team t${p.side}">${p.side === bMySide(t) ? 'мы' : 'они'}</span>` : '';
  const tag = game && t.high && t.high.seat === p.seat && t.phase !== 'bid' ? `<span class="b-tag">${t.high.take ? 'козырь' : t.high.val === 25 ? 'Капут' : t.high.val} ${bSuit(t.high.suit)}${t.kontra === 2 ? ' ×4' : t.kontra ? ' ×2' : ''}</span>` : '';
  return `<div class="d-seat b-seat pos-${pos} ${act ? 'wait' : ''} ${p.connected ? '' : 'off'} ${S.bSwap === p.seat ? 'swap' : ''}" data-seat="${p.id}" data-bseat="${p.seat}">
    <div class="d-av">${t.media && !p.bot ? `<video playsinline autoplay muted></video>${pos === 'bottom' ? '' : '<audio autoplay></audio>'}` : ''}<div class="d-avimg">${av(p.avatar, 54)}</div>
      ${game && t.dealer === p.seat ? '<span class="b-dealer" title="сдаёт">D</span>' : ''}${p.clown ? '<span class="d-clown">🤡</span>' : ''}</div>
    <div class="d-name">${vipName(p)}</div>
    <div class="b-info">${team}${game && t.phase !== 'bid' && t.phase !== 'kontra' ? `<span class="b-tr">взяток ${p.tricks}</span>` : ''}${tag}</div>
    ${lb ? `<div class="b-bubble ${lb.pass ? 'pass' : ''}">${bBidTxt(lb)}</div>` : ''}
    ${game && pos !== 'bottom' && p.cards ? `<div class="d-cards">${Array.from({ length: Math.min(p.cards, 8) }, () => backHtml(p.back, 'mini')).join('')}<b>${p.cards}</b></div>` : ''}
  </div>`;
}

function updateBlot() {
  const t = S.dtable; if (!t || t.kind !== 'blot' || !$('#durak.blot')) return;
  const me = t.players.find((p) => p.id === S.me.id);
  $('#dSub').textContent = `${B_MODE_NAME[t.mode]} · до ${t.target} · ${t.media ? '🎥' : '🔇'} · ${t.players.length}/${t.max}`;

  // счёт
  if (t.status === 'lobby') $('#bScore').innerHTML = '';
  else {
    const sides = t.teams ? [0, 1] : t.players.map((p) => p.seat);
    $('#bScore').innerHTML = `<div class="b-sc">${sides.map((s) => `<div class="${s === bMySide(t) ? 'me' : ''} ${t.winnerSide === s ? 'win' : ''}"><span class="nt">${esc(bSideName(t, s))}</span><b>${t.scores[s] || 0}</b></div>`).join('')}</div>
      <div class="b-contract">${t.high && t.phase !== 'bid' && t.phase !== 'take' ? `${t.high.take ? `Козырь взял(а) ${esc(pnameB(t, t.high.seat))}:` : 'Контракт:'} <b class="${t.trump === 'H' || t.trump === 'D' ? 'red' : ''}">${t.high.take ? bSuit(t.trump) : bContr(t.high)}</b>${t.kontra === 2 ? ' · реконтра' : t.kontra ? ' · контра' : ''}` : t.phase === 'bid' ? 'Базар' : t.phase === 'take' ? 'Выбор козыря' : ''}<span class="muted"> · раздача ${t.dealNo || 0}</span>
      ${t.history && t.history.length ? `<button class="link" id="bHist">история</button>` : ''}</div>`;
    $('#bHist') && ($('#bHist').onclick = () => blotHistory(t));
  }

  // места — видео-элементы не пересоздаём
  const box = $('#bSeats');
  const key = t.players.map((p) => p.id + ':' + p.seat).join(',') + '|' + t.mySeat;
  const others = t.players.filter((p) => p.id !== S.me.id);
  if (box.dataset.k !== key) { box.dataset.k = key; box.innerHTML = others.map((p) => bSeatHtml(t, p)).join(''); }
  else others.forEach((p) => {
    const el = box.querySelector(`[data-seat="${p.id}"]`); if (!el) return;
    const tmp = document.createElement('div'); tmp.innerHTML = bSeatHtml(t, p);
    const fresh = tmp.firstElementChild;
    el.className = fresh.className;
    ['.d-name', '.b-info', '.b-bubble', '.d-cards', '.b-dealer'].forEach((sel) => { const a = el.querySelector(sel), b = fresh.querySelector(sel); if (a && b) a.outerHTML = b.outerHTML; else if (a) a.remove(); else if (b) (sel === '.b-dealer' ? el.querySelector('.d-av') : el).appendChild(b); });
  });
  box.querySelectorAll('[data-bseat]').forEach((el) => (el.onclick = () => blotSeatTap(Number(el.dataset.bseat), el.dataset.seat)));

  // центр стола (в лобби и в итогах раздачи места прячем — их закрывает панель)
  const mid = $('#bMid');
  $('#bBoard').classList.toggle('over', t.status !== 'game' || t.phase === 'dealEnd');
  if (t.status === 'lobby') {
    const host = t.hostId === S.me.id;
    const seats = Array.from({ length: t.max }, (_, s) => t.players.find((p) => p.seat === s) || null);
    mid.innerHTML = `<div class="d-lobby b-lobby"><div class="m-title">Ждём игроков ${t.players.length}/${t.max}</div>
      <div class="b-lseats">${seats.map((p, s) => `<button class="b-lseat ${t.teams ? 't' + (s % 2) : ''} ${S.bSwap === s ? 'swap' : ''}" data-lseat="${s}">${p ? `${av(p.avatar, 28)} <span class="nt">${esc(p.name)}</span>${p.id === t.hostId ? ' 👑' : ''}` : '<span class="muted">свободно</span>'}${t.teams ? `<small>команда ${s % 2 + 1}</small>` : ''}</button>`).join('')}</div>
      ${host && t.teams ? '<div class="muted small">Нажми на два места, чтобы поменять игроков (кто с кем в команде)</div>' : ''}
      ${host ? `<div class="row"><button class="btn" id="bAddBot" ${t.players.length >= t.max ? 'disabled' : ''}>🤖 Добавить бота</button>${t.players.some((p) => p.bot) ? '<button class="btn ghost" id="bDelBots">Убрать ботов</button>' : ''}</div>
        <button class="btn primary wide" id="dStart" ${t.players.length < t.max ? 'disabled' : ''}>Начать игру${t.players.length < t.max ? ` (нужно ${t.max})` : ''}</button>` : '<div class="muted">Игру начнёт создатель стола</div>'}
      ${t.players.some((p) => p.bot) ? '<div class="muted small">Игра с ботами — тестовая: без наград и энергии</div>' : ''}
      <button class="btn ghost wide" id="dInvite" style="margin-top:8px">${IC('users', 18)} Позвать друзей</button></div>`;
    $('#dStart') && ($('#dStart').onclick = () => send({ type: 'dStart' }));
    $('#bAddBot') && ($('#bAddBot').onclick = () => send({ type: 'bBot' }));
    $('#bDelBots') && ($('#bDelBots').onclick = () => send({ type: 'bBot', remove: true }));
    mid.querySelectorAll('[data-lseat]').forEach((el) => (el.onclick = () => { if (host) blotSwapTap(Number(el.dataset.lseat)); }));
    $('#dInvite').onclick = () => { if (!S.friends) send({ type: 'friendsList' }); setTimeout(() => { modal(`<div class="m-title">Позвать друзей</div>${inviteFriendsBlock()}<button class="btn ghost wide" data-close>Закрыть</button>`); bindInviteFriends(); }, S.friends ? 0 : 400); };
  } else if (t.phase === 'dealEnd' && t.dealResult) {
    mid.innerHTML = blotDealHtml(t);
  } else if (t.status === 'ended') {
    mid.innerHTML = `<div class="d-lobby"><div class="m-title">🏆 Победа: <span class="nt">${esc(bSideName(t, t.winnerSide))}</span></div><div class="muted">Новая партия начнётся в лобби через несколько секунд</div></div>`;
  } else {
    // взятка на столе: каждая карта лежит со стороны того, кто её положил
    const cards = (t.trick || []).map((x, i) => `<div class="b-tc from-${bPos(t, x.seat)}" style="z-index:${i + 1}">${cardHtml(x.card)}</div>`).join('');
    // кто что объявил в первой взятке (карты покажут после неё)
    // объявления: кто что сказал; показанные — с картами
    const ds = t.decls || [];
    const combos = ds.length && t.phase !== 'dealEnd' ? `<div class="b-combo-hint">${ds.map((d) => d.shown
      ? `<span class="b-shown">${esc(pnameB(t, d.seat))}: ${d.shown.cards.map((x) => cardRank(x) + SUIT_CH[x[1]]).join(' ')} ${d.shown.counted === false ? '✗' : '+' + d.shown.value}</span>`
      : `📣 ${esc(pnameB(t, d.seat))}: «${d.name}»${d.failed ? ' ✗' : ''}`).join(' · ')}</div>` : '';
    const up = t.phase === 'take' && t.upcard ? `<div class="b-up">${cardHtml(t.upcard)}<small>${t.takeRound === 1 ? 'Открытая карта — взять её масть козырем?' : 'Второй круг: назови другую масть'}</small></div>` : '';
    const lastBtn = t.lastTrick && (t.phase === 'play' || t.phase === 'trick') ? `<button class="b-last" id="bLast">👁 Последняя взятка</button>` : '';
    const trumpBadge = t.trump ? `<div class="b-trump ${t.trump === 'H' || t.trump === 'D' ? 'red' : ''}">${t.trump === 'N' ? 'БК' : SUIT_CH[t.trump]}</div>` : '';
    mid.innerHTML = `${up}${trumpBadge}${lastBtn}<div class="b-trick ${t.phase === 'trick' ? 'done to-' + bPos(t, t.turn) : ''}">${cards}</div>${combos}`;
    $('#bLast') && ($('#bLast').onclick = () => blotLastTrick(S.dtable));
  }
  // мои подсказки
  let st = '';
  if (t.status === 'game') {
    const mySide = bMySide(t);
    if (t.phase === 'bid') st = t.turn === t.mySeat ? `Твоя ставка: от ${t.minBid}${t.high ? ` · ставка ${bBidTxt(t.high)} — ${pnameB(t, t.high.seat)}` : ''}` : `Базар — говорит ${pnameB(t, t.turn)}${t.high ? ` · ставка ${bBidTxt(t.high)}` : ''}`;
    else if (t.phase === 'kontra') st = t.high && (t.teams ? t.high.seat % 2 : t.high.seat) === mySide ? 'Вам сказали контру! Ответь реконтрой или играйте так' : `Контра! Ждём ответа ${pnameB(t, t.high.seat)}`;
    else if (t.phase === 'take') st = t.turn === t.mySeat ? (t.mustChoose ? 'Ты сдаёшь — нужно выбрать козырь' : 'Берёшь козырь или пас?') : `Решает ${pnameB(t, t.turn)}`;
    else if (t.phase === 'play') st = t.turn === t.mySeat ? (t.canShow ? 'Твой ход · покажи объявленную комбинацию, пока не сходил' : t.canDeclare ? 'Твой ход · если есть комбинация — объяви, пока не сходил' : 'Твой ход') : `Ходит ${pnameB(t, t.turn)}`;
    else if (t.phase === 'trick') st = `Взятку берёт ${pnameB(t, t.turn)}`;
    else if (t.phase === 'dealEnd') st = t.winnerSide !== null ? 'Партия окончена!' : 'Следующая раздача через несколько секунд';
    // после первой взятки: какие комбинации засчитаны (во второй взятке)
  }
  $('#dStatus').textContent = st;

  // я
  $('#dMe').innerHTML = me ? `<div class="d-seat me ${(t.actors || []).includes(t.mySeat) && t.status === 'game' ? 'wait' : ''}" data-seat="${me.id}"><div class="d-av">${t.media ? '<video playsinline autoplay muted></video>' : ''}<div class="d-avimg">${av(me.avatar, 44)}</div></div>
    <div class="d-name">${vipName(me)}${t.status === 'game' && t.dealer === t.mySeat ? ' · сдаёшь' : ''}${t.status === 'game' && t.phase !== 'bid' ? ` · взяток ${me.tricks}` : ''}</div>
    ${t.media ? `<button class="ctl small ${S.myMicOff ? 'off' : 'live'}" id="dMic">${IC(S.myMicOff ? 'micOff' : 'mic', 18)}</button><button class="ctl small ${S.myCamOff ? 'off' : ''}" id="dCam">${IC(S.myCamOff ? 'camOff' : 'cam', 18)}</button>` : ''}</div>` : '';
  $('#dMic') && ($('#dMic').onclick = () => { S.myMicOff = !S.myMicOff; RTC.applyLocal(); updateBlot(); });
  $('#dCam') && ($('#dCam').onclick = () => { S.myCamOff = !S.myCamOff; RTC.applyLocal(); updateBlot(); });

  // панель базара
  $('#bPanel').innerHTML = blotPanelHtml(t);
  bindBlotPanel(t);

  // рука
  const legal = new Set(t.legal || []);
  const n = t.hand.length;
  const cw = durakCardW();
  $('#dHand').innerHTML = t.status === 'game' && t.phase !== 'dealEnd' ? t.hand.map((c, i) => {
    const rot = n > 1 ? (i - (n - 1) / 2) * Math.min(3.5, 18 / n) : 0;
    const ml = i ? Math.min(-Math.round(cw * 0.3), -(cw - (Math.min(window.innerWidth, 680) - 30 - cw * 0.5) / n)) : 0;
    const ok = t.phase === 'play' && t.turn === t.mySeat ? legal.has(c) : t.phase === 'bid' || t.phase === 'kontra';
    return cardHtml(c, `${ok ? 'ok' : 'no'} ${t.trump && t.trump !== 'N' && c[1] === t.trump ? 'trumpc' : ''}`, `style="--r:${rot}deg;--i:${i};margin-left:${ml.toFixed(0)}px"`);
  }).join('') : '';
  $('#dHand').querySelectorAll('[data-card]').forEach((el) => (el.onclick = () => {
    const c = el.dataset.card;
    if (t.phase !== 'play' || t.turn !== t.mySeat) return;
    if (!legal.has(c)) { if (navigator.vibrate) navigator.vibrate(20); toast(blotWhyNot(t)); return; }
    const bel = t.trump && c[1] === t.trump && (c[0] === 'K' || c[0] === 'Q');
    send({ type: 'bAct', do: 'play', card: c, say: bel && !!S.bSay });
    if (bel) S.bSay = false;
  }));

  // чат
  const chat = t.chat || [];
  $('#dChatList').innerHTML = [...(t.log || []).slice(-5).map((l) => `<div class="d-log">${esc(l.text)}</div>`), ...chat.slice(-30).map((m) => `<div class="d-msg"><b class="${m.nickFx ? 'nfx nfx-' + m.nickFx : ''}">${esc(m.name)}:</b> <span class="nt">${esc(m.text)}</span></div>`)].join('');
  const l = $('#dChatList'); l.scrollTop = l.scrollHeight;
  const unread = S.dChatOpen ? 0 : Math.max(0, chat.length - (S.dChatSeen || 0));
  $('#dChatBadge').textContent = unread || '';
  if (S.dChatOpen) S.dChatSeen = chat.length;
  durakVideos();
}
const pnameB = (t, seat) => { const p = t.players.find((x) => x.seat === seat); return p ? p.name : '?'; };

function blotWhyNot(t) {
  const led = t.trick[0] && t.trick[0].card[1];
  if (led && t.hand.some((c) => c[1] === led)) return led === t.trump ? 'Нужно положить козырь — старше, если есть' : `Нужно ходить в масть ${SUIT_CH[led]}`;
  if (t.trump && t.trump !== 'N' && t.hand.some((c) => c[1] === t.trump)) return 'Масти нет — нужно бить козырем';
  return 'Этой картой сейчас ходить нельзя';
}

function blotPanelHtml(t) {
  if (t.status !== 'game') return '';
  const mySide = bMySide(t);
  let h = '';
  if (t.phase === 'bid' && t.turn === t.mySeat) {
    const min = t.minBid;
    if (S.bVal === undefined || S.bVal < min || S.bDeal !== t.dealNo) { S.bVal = Math.min(min, 25); S.bDeal = t.dealNo; }
    const v = S.bVal;
    h += `<div class="b-bid">
      <div class="b-step"><button class="btn small" id="bMinus" ${v <= min ? 'disabled' : ''}>−</button><b>${v === 25 ? 'Капут' : v}</b><button class="btn small" id="bPlus" ${v >= 25 ? 'disabled' : ''}>+</button>
        ${min <= 25 && v !== 25 ? '<button class="btn small ghost" id="bKaput">Капут</button>' : ''}</div>
      <div class="b-suits">${[...B_SUITS, 'N'].map((s) => `<button class="b-suit ${s === 'H' || s === 'D' ? 'red' : ''}" data-bs="${s}" ${min > 25 ? 'disabled' : ''}>${s === 'N' ? 'БК' : SUIT_CH[s]}<small>${B_SUIT_NAME[s]}</small></button>`).join('')}</div>
      <button class="btn wide" id="bPass">Пас</button></div>`;
  }
  if (t.phase === 'take' && t.turn === t.mySeat && t.upcard) {
    const up = t.upcard[1];
    h += `<div class="b-bid">${t.takeRound === 1
      ? `<button class="b-suit big ${up === 'H' || up === 'D' ? 'red' : ''}" data-take="${up}">${SUIT_CH[up]}<small>Взять козырь</small></button>`
      : `<div class="b-suits three">${B_SUITS.filter((x) => x !== up).map((x) => `<button class="b-suit ${x === 'H' || x === 'D' ? 'red' : ''}" data-take="${x}">${SUIT_CH[x]}<small>${B_SUIT_NAME[x]}</small></button>`).join('')}</div>`}
      ${t.mustChoose ? '<div class="muted small">Ты сдаёшь — пасовать нельзя</div>' : '<button class="btn wide" id="bPass">Пас</button>'}</div>`;
  }
  if (t.canKontra) h += `<button class="btn red wide b-kontra" id="bKontra">⚡ Контра (${bBidTxt(t.high)} ×2)</button>`;
  // комбинации: объявить нужно самому, до своей первой карты. Забыл — сгорает
  // Сайт не подсказывает, что у тебя есть: сам смотришь в карты и выбираешь, что объявить
  if (t.canDeclare) h += `<div class="b-decl"><span class="muted small">📣 Объявить:</span>${DECL_BTNS.filter(([k]) => !(t.mode === '1v1' && k === 'four')).map(([k, n]) => `<button class="btn small" data-decl="${k}">${n}</button>`).join('')}</div>`;
  if ((t.myDecl || []).length && (t.canDeclare || t.canShow)) h += `<div class="b-decl small">Ты объявил(а): ${t.myDecl.map((d) => `«${d.name}»${d.done ? ' ✓' : ''}`).join(', ')}</div>`;
  // во второй взятке — показать: выбрать карты
  if (t.canShow) h += `<div class="b-decl">${t.myDecl.filter((d) => !d.done).map((d) => `<button class="btn gold small" data-show="${d.id}">👁 Показать «${d.name}»</button>`).join('')}</div>`;
  // блот / реблот: сказать вслух, когда кладёшь короля или даму козыря (кнопку нажать перед ходом)
  if (t.phase === 'play' && t.trump && t.trump !== 'N' && t.turn === t.mySeat) {
    const word = t.beloteSaid ? 'Реблот' : 'Блот';
    h += `<button class="btn ${S.bSay ? 'gold' : 'ghost'} b-say" id="bSay">🗣 ${S.bSay ? '«' + word + '» — скажу с этой картой' : 'Сказать «' + word + '»'}</button>`;
  } else if (t.phase !== 'play') S.bSay = false;
  if (t.phase === 'kontra' && t.high && (t.teams ? t.high.seat % 2 : t.high.seat) === mySide) h += `<div class="row"><button class="btn gold" id="bRe">Реконтра ×4</button><button class="btn" id="bNoRe">Играем так</button></div>`;
  return h;
}
function bindBlotPanel(t) {
  document.querySelectorAll('#bPanel [data-decl]').forEach((b) => (b.onclick = () => send({ type: 'bAct', do: 'declare', kind: b.dataset.decl })));
  document.querySelectorAll('#bPanel [data-show]').forEach((b) => (b.onclick = () => blotShowPicker(S.dtable, b.dataset.show)));
  document.querySelectorAll('#bPanel [data-take]').forEach((b) => (b.onclick = () => send({ type: 'bAct', do: 'take', suit: b.dataset.take })));
  $('#bSay') && ($('#bSay').onclick = () => { S.bSay = !S.bSay; updateBlot(); });
  $('#bMinus') && ($('#bMinus').onclick = () => { S.bVal = Math.max(t.minBid, S.bVal - 1); updateBlot(); });
  $('#bPlus') && ($('#bPlus').onclick = () => { S.bVal = Math.min(25, S.bVal + 1); updateBlot(); });
  $('#bKaput') && ($('#bKaput').onclick = () => { S.bVal = 25; updateBlot(); });
  document.querySelectorAll('#bPanel [data-bs]').forEach((b) => (b.onclick = () => send({ type: 'bAct', do: 'bid', val: S.bVal, suit: b.dataset.bs })));
  $('#bPass') && ($('#bPass').onclick = () => send({ type: 'bAct', do: 'pass' }));
  $('#bKontra') && ($('#bKontra').onclick = () => { if (confirm('Сказать контру? Ставка удвоится, торг закончится.')) send({ type: 'bAct', do: 'kontra' }); });
  $('#bRe') && ($('#bRe').onclick = () => send({ type: 'bAct', do: 'rekontra' }));
  $('#bNoRe') && ($('#bNoRe').onclick = () => send({ type: 'bAct', do: 'nokontra' }));
}

function blotSwapTap(s) {
  if (S.bSwap === undefined || S.bSwap === null) { S.bSwap = s; updateBlot(); return; }
  if (S.bSwap !== s) send({ type: 'bSwap', a: S.bSwap, b: s });
  S.bSwap = null; updateBlot();
}
function blotSeatTap(seat, id) {
  const t = S.dtable;
  if (t.status === 'lobby' && t.hostId === S.me.id) return blotSwapTap(seat);
  const p = t.players.find((x) => x.id === id);
  if (p && !p.bot) durakSeatMenu(id);
}

function blotDealHtml(t) {
  const r = t.dealResult;
  const sides = t.teams ? [0, 1] : t.players.map((p) => p.seat);
  const name = (s) => esc(bSideName(t, s));
  return `<div class="d-lobby b-deal"><div class="m-title">${r.take ? (r.made ? `✅ ${esc(pnameB(t, r.bidder))} набрал(а) больше` : `❌ ${esc(pnameB(t, r.bidder))} не набрал(а) больше`) : r.made ? '✅ Контракт выполнен' : '❌ Контракт не выполнен'}</div>
    <div class="muted">${esc(pnameB(t, r.bidder))}: ${r.take ? 'козырь' : r.kaput ? 'капут' : r.val} ${bSuit(r.suit)}${r.take ? ` · 8 лишних карт (${r.talonPts}) — ${esc(pnameB(t, r.talonTo))}` : ''}${r.kontra === 2 ? ' · реконтра' : r.kontra ? ' · контра' : ''}${r.kaputSide >= 0 ? ' · КАПУТ!' : ''}</div>
    <table class="b-tab"><tr><th></th><th>Взятки</th><th>Очки</th><th>Комб.</th><th>+</th><th>Итог</th></tr>
    ${sides.map((s) => `<tr class="${s === bMySide(t) ? 'me' : ''}"><td class="nt">${name(s)}</td><td>${r.tricks[s]}</td><td>${r.pts[s]}</td><td>${r.comb[s] || ''}</td><td><b>+${r.gain[s]}</b></td><td>${r.scores[s]}</td></tr>`).join('')}</table>
    ${t.winnerSide !== null ? `<div class="m-title">🏆 ${name(t.winnerSide)}</div>` : ''}</div>`;
}
function blotHistory(t) {
  const sides = t.teams ? [0, 1] : t.players.map((p) => p.seat);
  modal(`<div class="m-title">История раздач</div><table class="b-tab"><tr><th>#</th><th>Контракт</th>${sides.map((s) => `<th class="nt">${esc(bSideName(t, s))}</th>`).join('')}</tr>
    ${t.history.map((h) => `<tr><td>${h.n}</td><td>${h.take ? 'козырь' : h.val === 25 ? 'капут' : h.val} ${bSuit(h.suit)}${h.kontra ? ' ×' + (h.kontra === 2 ? 4 : 2) : ''} ${h.made ? '✅' : '❌'}</td>${sides.map((s) => `<td>+${h.gain[s]}</td>`).join('')}</tr>`).join('')}
    <tr class="me"><td></td><td>Всего</td>${sides.map((s) => `<td><b>${t.scores[s]}</b></td>`).join('')}</tr></table><button class="btn primary wide" data-close>Закрыть</button>`);
}
function blotResults(t) {
  const won = t.results && t.results.find((r) => r.id === S.me.id);
  modal(`<div class="notice"><div class="m-title">${won && won.won ? '🏆 Победа!' : 'Партия окончена'}</div>
    <div class="d-res">${(t.results || []).slice().sort((a, b) => b.won - a.won || b.score - a.score).map((r) => `<div class="${r.id === S.me.id ? 'me' : ''}"><span>${r.won ? '🥇' : '·'}</span><b class="nt">${esc(pnameB(t, r.seat))}</b><span>${r.score} · ${r.kozyri ? `+${r.kozyri} ${KOZ(12)}` : '—'}</span></div>`).join('')}</div>
    <button class="btn primary wide" data-close>Ещё партию</button></div>`);
}

// последняя взятка: кто какую карту положил и кто забрал. После первой взятки — ещё и показанные комбинации
function blotLastTrick(t) {
  if (!t || !t.lastTrick) return;
  const L = t.lastTrick;
  const shown = (t.decls || []).filter((d) => d.shown).map((d) => ({ seat: d.seat, ...d.shown, counted: d.shown.counted !== false }));
  modal(`<div class="m-title">Последняя взятка</div>
    <div class="b-lt">${L.cards.map((x) => `<div class="${x.seat === L.winner ? 'win' : ''}">${cardHtml(x.card)}<span class="nt">${esc(pnameB(t, x.seat))}</span>${x.seat === L.winner ? '<b>забрал(а)</b>' : ''}</div>`).join('')}</div>
    ${shown.length ? `<div class="m-title" style="font-size:16px">Комбинации</div><div class="b-lc">${shown.map((c) => `<div class="${c.counted ? '' : 'off'}"><span class="nt">${esc(pnameB(t, c.seat))}: ${c.name}${c.suit ? ' ' + SUIT_CH[c.suit] : ''} ${c.counted ? '+' + c.value : '— не засчитано'}</span><div class="b-lcc">${c.cards.map((x) => cardHtml(x)).join('')}</div></div>`).join('')}</div>` : ''}
    <button class="btn primary wide" data-close>Закрыть</button>`);
}

// показать объявленную комбинацию: игрок сам выбирает карты из своих 8 (и той, что ушла в первую взятку)
function blotShowPicker(t, id) {
  const d = (t.myDecl || []).find((x) => x.id === id); if (!d) return;
  S.bPick = [];
  const cards = (t.startHand || []).slice();
  modal(`<div class="m-title">Показать «${d.name}»</div><div class="muted small">Выбери карты комбинации. Если выберешь неправильно — комбинация не засчитается.</div>
    <div class="b-pick">${cards.map((c) => cardHtml(c, '', `data-pk="${c}"`)).join('')}</div>
    <div class="row"><button class="btn ghost" data-close>Отмена</button><button class="btn primary" id="bPickGo" disabled>Показать</button></div>`);
  document.querySelectorAll('#modal [data-pk]').forEach((el) => (el.onclick = () => {
    const c = el.dataset.pk, i = S.bPick.indexOf(c);
    if (i >= 0) S.bPick.splice(i, 1); else S.bPick.push(c);
    el.classList.toggle('sel', i < 0);
    $('#bPickGo').disabled = !S.bPick.length;
  }));
  $('#bPickGo').onclick = () => { send({ type: 'bAct', do: 'show', id, cards: S.bPick.slice() }); closeModal(); };
}
