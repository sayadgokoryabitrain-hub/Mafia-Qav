/* Mafia Cup — клиент */
'use strict';

// Адрес сервера. Пусто = тот же сайт, откуда открыто приложение.
// Для сборки в App Store / Google Play можно указать, например: 'wss://mafia.example.com/ws'
const SERVER_URL = '';

const ROLE = {
  mafia:    { name: 'Мафия',          team: 'mafia', desc: 'Ночью вместе с мафией выбираешь жертву. Днём притворяйся мирным.' },
  don:      { name: 'Дон мафии',      team: 'mafia', desc: 'Глава мафии: решающий голос ночью и каждую ночь ищешь шерифа.' },
  doctor:   { name: 'Доктор',         team: 'city',  desc: 'Каждую ночь лечишь одного игрока. Одного и того же два раза подряд нельзя.' },
  sheriff:  { name: 'Шериф',          team: 'city',  desc: 'Каждую ночь проверяешь одного игрока: мафия он или нет.' },
  civilian: { name: 'Мирный житель',  team: 'city',  desc: 'Найди мафию по разговору и голосуй против неё днём.' },
};
const PHASE = {
  roles: 'Раздача ролей', free: 'Балаган', speech: 'Речь', vote: 'Голосование',
  lastword: 'Последнее слово', night: 'Ночь', morning: 'Утро', ended: 'Игра окончена',
  defense: 'Оправдание', voteall: 'Выгнать или оставить',
};

const S = {
  me: null, token: localStorage.getItem('mafia_token'), shop: null, avatars: [], ice: [],
  tables: [], table: null, tab: 'play', feed: [], top: [], devPayments: false,
  needRegister: false, regAvatar: null, timeOffset: 0, chatOpen: false, unread: 0,
  myMicOff: false, myCamOff: false, facing: 'user', donMode: false,
  layout: (() => { try { return localStorage.getItem('mc_layout') || 'round'; } catch (e) { return 'round'; } })(),
};

// ---------- Telegram Mini App ----------
const TGA = window.Telegram && window.Telegram.WebApp;
const IN_TG = !!(TGA && TGA.initData);
const URLP = new URLSearchParams(location.search);
// Версия из Google Play (TWA): без покупок коинов и доната — так требуют правила Google
const IS_PLAY = (() => {
  try {
    if (URLP.get('app') === 'play') sessionStorage.setItem('mc_play', '1');   // только для будущей версии в Google Play
    return sessionStorage.getItem('mc_play') === '1';
  } catch (e) { return false; }
})();
if (IN_TG) {
  try {
    TGA.ready(); TGA.expand();
    TGA.disableVerticalSwipes && TGA.disableVerticalSwipes();   // чтобы свайп вниз не закрывал игру
    TGA.setHeaderColor && TGA.setHeaderColor('#070b1a');
    TGA.setBackgroundColor && TGA.setBackgroundColor('#070b1a');
    TGA.BackButton.onClick(() => onBack());
    document.documentElement.classList.add('in-tg');
  } catch (e) { console.warn(e); }
}
function onBack() {
  if (!$('#modal').classList.contains('hidden')) return closeModal();
  if (S.table) return $('#gLeave')?.click();
  if (S.tab !== 'play') return goTab('play');
}
function syncBackButton() {
  if (!IN_TG) return;
  const show = !!S.table || (S.me && S.tab !== 'play');
  try { show ? TGA.BackButton.show() : TGA.BackButton.hide(); } catch (e) {}
}
function openTgLink(url) { if (IN_TG) TGA.openTelegramLink(url); else window.open(url, '_blank'); }

// ---------- Установка на телефон / ПК (PWA) ----------
const IS_STANDALONE = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const UA = navigator.userAgent;
const IS_IOS = /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
const IS_ANDROID = /Android/i.test(UA);
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; if (typeof S !== 'undefined' && S.me && !S.table) render(); });
window.addEventListener('appinstalled', () => { installEvt = null; localStorage.setItem('mc_installed', '1'); toast('Mafia Cup установлен! Ищи иконку на экране'); });

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = () => $('#app');

// ======================= Связь с сервером =======================
let sock = null, reconnectDelay = 500;
function connect() {
  const url = SERVER_URL || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
  sock = new WebSocket(url);
  sock.onopen = () => {
    reconnectDelay = 500;
    const m = { type: 'auth', token: S.token };
    const pending = sessionStorage.getItem('mc_pending');
    if (pending) m.pending = pending;
    if (IN_TG) m.tg = TGA.initData;
    else if (URLP.get('login') && !S.usedLogin) { m.code = URLP.get('login'); S.usedLogin = true; }
    send(m);
  };
  sock.onmessage = (e) => { try { onMessage(JSON.parse(e.data)); } catch (err) { console.error(err); } };
  sock.onclose = () => {
    setTimeout(connect, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 2, 5000);
  };
}
function send(m) { if (sock && sock.readyState === 1) sock.send(JSON.stringify(m)); }

function onMessage(m) {
  switch (m.type) {
    case 'needRegister':
      S.needRegister = true; S.token = null; S.bot = m.bot || S.bot; localStorage.removeItem('mafia_token'); render(); break;
    case 'banned':
      S.banned = m.text; S.table = null; RTC.stopAll(); closeModal(); sock.onclose = null; render(); break;
    case 'loginCode':
      if (IN_TG) TGA.openLink(m.url); else window.open(m.url, '_blank');
      break;
    case 'invite': onInvite(m); break;
    case 'webLoginLink':
      sessionStorage.setItem('mc_pending', m.code);
      S.waitingLogin = true; if (!S.me) renderRegister();
      openTgLink(m.link);
      break;
    case 'loginOk':
      sessionStorage.removeItem('mc_pending');
      S.token = m.token; localStorage.setItem('mafia_token', m.token); S.waitingLogin = false;
      send({ type: 'auth', token: m.token });
      break;
    case 'modList': S.mod = m; if ((S.tab === 'mod' || S.tab === 'admin') && !S.table) render(); break;
    case 'adminStats': S.adm = m; if (S.tab === 'admin' && !S.table) render(); break;
    case 'adminFound': S.admFound = m.list; if (S.tab === 'admin' && !S.table) render(); break;
    case 'adminPromos': S.admPromos = m.list; if (S.tab === 'admin' && !S.table) render(); break;
    case 'payFail': payProblem(m.text); break;
    case 'staffList': applyRoles(m.roles); S.staffL = m; if (S.tab === 'admin' && !S.table) render(); break;
    case 'roles': applyRoles(m.roles); if (!S.table) render(); break;
    case 'staffTickets': S.stTk = m; if (S.tab === 'admin' && !S.table) render(); if (S.openTicket) refreshTicketModal(); break;
    case 'myTickets': S.myTk = m.list; if (S.tab === 'support' && !S.table) render(); if (S.openMyTicket) openMyTicket(S.openMyTicket); break;
    case 'liveTables': S.live = m.list; if (S.tab === 'admin' && !S.table) render(); break;
    case 'ticketPing': toast('Новое сообщение в обращениях'); if (S.tab === 'admin' && S.admTab === 'tickets') send({ type: 'staffTickets' }); break;
    case 'ticketAnswer': vibrate(80); modal(`<div class="notice">${ART.sticker('gift', 0).slice(0, 0)}<div class="m-title">Ответ администрации</div><p class="muted">По обращению «${esc(m.subject)}»</p><div class="tk-answer">${esc(m.text)}</div><div class="row"><button class="btn ghost" data-close>Закрыть</button><button class="btn primary" id="taOpen">Открыть переписку</button></div></div>`); $('#taOpen').onclick = () => { closeModal(); S.openMyTicket = m.id; goTab('support'); }; break;
    case 'warning': vibrate([200, 100, 200]); modal(`<div class="notice warn-modal">${IC('lock', 46)}<div class="m-title">Предупреждение от администрации</div><p>${esc(m.reason)}</p><p class="muted">Активных предупреждений: <b>${m.count}/3</b>. При 3 предупреждениях за 30 дней — бан на 1 день.</p><button class="btn danger wide" data-close>Понятно</button></div>`); break;
    case 'modPing': if (S.tab === 'mod') send({ type: 'modList' }); else toast('Новая жалоба — Профиль → Модерация'); break;
    case 'hello':
      S.token = m.token; localStorage.setItem('mafia_token', m.token);
      if (URLP.get('install') && !S.installAsked && !IS_STANDALONE) { S.installAsked = true; setTimeout(() => modal(`<div class="notice">${installIcon().replace('app-ico', 'app-ico big')}<div class="m-title">Установить Mafia Cup</div><button class="btn gold wide" id="instGo">Установить</button><button class="btn ghost wide" data-close style="margin-top:8px">Позже</button></div>`) || ($('#instGo').onclick = () => { closeModal(); installApp(); }), 900); }
      send({ type: 'friendsList' }); applyRoles(m.roles); S.meAt = Date.now(); S.me = m.user; S.shop = m.shop; S.avatars = m.avatars; S.ice = m.iceServers;
      S.devPayments = m.devPayments; S.minPlayers = m.minPlayers; S.maxPlayers = m.maxPlayers;
      S.bot = m.bot; S.appLink = m.appLink; S.publicUrl = m.publicUrl; S.adminContact = m.adminContact;
      S.needRegister = false; S.waitingLogin = false; sessionStorage.removeItem('mc_pending');
      if (URLP.get('login')) history.replaceState(null, '', location.pathname);
      render();
      if (!S.me.agreed) askAgree();
      else maybeOfferInstall();
      if (URLP.get('t') && !S.joinedFromUrl) { S.joinedFromUrl = true; send({ type: 'join', id: URLP.get('t') }); }
      if (/^\d+$/.test(URLP.get('g') || '') && !S.joinedFromUrl) { S.joinedFromUrl = true; send({ type: 'startParam', p: 'g' + URLP.get('g') }); }
      break;
    case 'me': S.meAt = Date.now(); if ($('#enModal') && m.user && m.user.energy !== S.me?.energy) setTimeout(() => energyModal(), 0); S.me = m.user; if (!S.table) render(); else if ($('#game')) updateGame(); break;
    case 'tables': S.tables = m.tables; S.dtables = m.dtables || []; if (!S.table) render(); break;
    case 'dtable': onDTable(m.table); break;
    case 'dgiftFx': durakGiftFx(m); break;
    case 'm3Go': onM3Go(m); break;
    case 'm3Extra': onM3Extra(m); break;
    case 'm3NoHearts': onM3NoHearts(m); break;
    case 'm3Top': onM3Top(m); break;
    case 'table': onTable(m.table); break;
    case 'left':
      leaveCleanup(); if (m.text) toast(m.text); render(); break;
    case 'chat':
      S.feed.push({ chat: true, ...m });
      if (!S.chatOpen) S.unread++;
      renderFeed(); break;
    case 'signal': RTC.onSignal(m.from, m.data); break;
    case 'top': S.top = m.list; if (S.tab === 'tour' && S.tourTab === 'rating' && !S.table) render(); break;
    case 'tour': S.tour = m; if (S.tab === 'tour' && !S.table) render(); break;
    case 'tree': S.tree = m; if (S.tab === 'ny' && !S.table) render(); break;
    case 'trees': S.trees = m; if (S.tab === 'ny' && !S.table) render(); break;
    case 'digResult': onDig(m); break;
    case 'treeDrop': S.feed.push({ sys: true, text: 'Игрушки на ёлку: ' + m.drops.map((d) => d.name).join(', ') }); renderFeed(); toast('Новые игрушки на ёлку: ' + m.drops.map((d) => d.name).join(', ')); break;
    case 'tasks': S.tasks = m; if (S.tab === 'ny' && !S.table) render(); break;
    case 'spinResult': onSpin(m); break;
    case 'giftIn': vibrate(80); showGiftIn(m); break;
    case 'profileOf': showProfileOf(m.user); break;
    case 'react': showReact(m.from, m.r); break;
    case 'donors': S.donors = m.list; if (S.tab === 'shop' && !S.table) render(); break;
    case 'clans': S.clans = m; if (S.tab === 'clan' && !S.table) render(); break;
    case 'notice': showNotice(m.text); break;
    case 'invoice': onInvoice(m); break;
    case 'needPassword': askPassword(m.id); break;
    case 'toast': toast(m.text); break;
    case 'noEnergy': Object.assign(S.me, { energy: m.energy, energyMax: m.energyMax, energyNext: m.energyNext }); S.meAt = Date.now(); energyModal(true); break;
    case 'accountDeleted':
      localStorage.removeItem('mafia_token'); sessionStorage.clear();
      alert('Аккаунт удалён. Все твои данные стёрты.'); location.href = '/';
      break;
    case 'error': toast(m.text, true); break;
    case 'pwResetDone':
      modal(`<div class="m-title">Новый пароль</div><p class="muted">Передай игроку. После входа пусть сменит его в Профиле.</p>
        <div class="pw-show nt">Логин: <b>${esc(m.login)}</b><br>Пароль: <b>${esc(m.password)}</b></div>
        <button class="btn primary wide" id="pwCopy">Копировать</button><button class="btn ghost wide" data-close>Закрыть</button>`);
      $('#pwCopy').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(`${m.login} / ${m.password}`); toast('Скопировано'); };
      break;
    default: if (typeof onSocialMessage === 'function') onSocialMessage(m);   // друзья, сообщения, звонки — social.js
  }
}

// ======================= Общие элементы =======================
let toastTimer;
function toast(text, bad) {
  const t = $('#toast');
  t.textContent = text; t.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.className = ''), 2600);
}
function modal(html) {
  const m = $('#modal');
  m.innerHTML = `<div class="modal-bg" data-close></div><div class="modal-card">${html}</div>`;
  m.classList.remove('hidden');
  m.onclick = (e) => { if (e.target.hasAttribute('data-close')) closeModal(); };
}
function closeModal() { $('#modal').classList.add('hidden'); $('#modal').innerHTML = ''; }
const ROLE_BADGE = {
  owner:   ['ВЛАДЕЛЕЦ', 'rb-owner', 'crown'], head: ['ГЛ. АДМИН', 'rb-head', 'clan'],
  cur_inv: ['КУРАТОР', 'rb-cur', 'users'], cur_sup: ['КУРАТОР', 'rb-cur', 'users'],
  inv:     ['СЛЕДОВАТЕЛЬ', 'rb-inv', 'lock'], sup: ['ПОДДЕРЖКА', 'rb-sup', 'chat'],
};
const ROLE_NAMES = { owner: 'Владелец проекта', head: 'Главный администратор', cur_inv: 'Куратор следователей', cur_sup: 'Куратор поддержки', inv: 'Следователь', sup: 'Техподдержка' };
function roleOfU(u) { return u.role || (u.admin ? 'owner' : null); }
// свои роли владельца приходят с сервера
const RB_COLOR = { red: 'rb-head', gold: 'rb-gold', blue: 'rb-inv', green: 'rb-sup', purple: 'rb-cur', grey: 'rb-grey' };
function applyRoles(roles) {
  if (!roles) return;
  S.roles = roles;
  for (const [id, r] of Object.entries(roles)) if (r.custom) { ROLE_NAMES[id] = r.name; ROLE_BADGE[id] = [r.badge || r.name.toUpperCase(), RB_COLOR[r.color] || 'rb-cur', 'user']; }
}
// значок спонсора: золотая монета с $, цвет по месту в топе; по нажатию — какое место
function donorBadge(place) {
  const cls = place === 1 ? 'dp1' : place === 2 ? 'dp2' : place === 3 ? 'dp3' : '';
  return `<span class="donor-badge ${cls}" data-donor="${place || ''}" title="Спонсор Mafia Cup${place ? ' · ' + place + ' место' : ''}">$</span>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('.donor-badge');
  if (!b) return;
  e.stopPropagation(); e.preventDefault();
  const p = Number(b.dataset.donor);
  toast(p ? `💵 Спонсор Mafia Cup · ${p} место в топе спонсоров` : '💵 Спонсор Mafia Cup');
}, true);
function badges(u) {
  const r = roleOfU(u), b = r && ROLE_BADGE[r];
  return (b ? `<span class="admin-badge ${b[1]}" title="${ROLE_NAMES[r]}">${ART.icon(b[2], 11)}${b[0]}</span>` : '') +
    (u.donor && !r ? donorBadge(u.donorPlace) : '');
}
function vipName(u) { const r = roleOfU(u); return `<span class="${r ? 'admin-name ' + (ROLE_BADGE[r]?.[1] || '') + '-n' : u.vip ? 'vip-name' : ''}${u.nickFx ? ' nfx nfx-' + u.nickFx : ''}">${esc(u.name)}${u.vip && !r ? ART.icon('crown', 13, 'vip-ic') : ''}</span>${badges(u)}`; }
const can = (perm) => !!(S.me && S.me.perms && (S.me.perms.includes('all') || S.me.perms.includes(perm)));

// ======================= Экраны =======================
function render() {
  if (S.banned) {
    app().innerHTML = `<div class="register center"><div class="reg-logo">${ART.logo(200)}</div><div class="m-title">Доступ закрыт</div><p class="muted">${esc(S.banned)}</p></div>`;
    return;
  }
  setTimeout(syncBackButton, 0);
  if (S.dtable && typeof renderDurak === 'function') return renderDurak();
  if (S.m3g && typeof renderM3 === 'function' && M3) return renderM3();   // «Пиратский клад» — match3.js   // стол «Дурака» — durak.js
  if (S.table) return renderGame();
  if (!S.me) return S.needRegister ? renderRegister() : null;
  renderMain();
}

function av(id, size) { return ART.avatar(id, size); }
const IC = (n, s, c) => ART.icon(n, s, c);
const COIN = (s) => ART.coin(s);

function renderRegister() {
  const mode = S.authMode || 'tg';
  const tabs = IN_TG ? '' : `<div class="auth-tabs">
      <button class="${mode === 'tg' ? 'on' : ''}" data-amode="tg">${IC('chat', 16)} Telegram</button>
      <button class="${mode !== 'tg' ? 'on' : ''}" data-amode="login">${IC('user', 16)} Логин и пароль</button></div>`;
  let body;
  if (mode === 'tg') body = S.waitingLogin ? `
          <div class="m-title center">Подтверди вход в Telegram</div>
          <p class="muted center">Открылся бот — нажми там «Старт». После этого игра откроется здесь сама.</p>
          <div class="spinner"></div>
          <button class="btn ghost wide" id="tgAgain">Открыть бота ещё раз</button>`
        : `
          <div class="m-title center">Вход через Telegram</div>
          <p class="muted center">Регистрация не нужна: имя возьмём из Telegram. Аккаунт привязан к твоему Telegram — заходи с любого устройства, ничего не потеряется.</p>
          <button class="btn tg wide" id="tgLogin">${IC('chat', 20)} Войти через Telegram</button>`;
  else if (mode === 'login') body = `
          <div class="m-title center">Вход по логину</div>
          <input id="aLogin" placeholder="Логин" autocomplete="username" maxlength="20" autocapitalize="off" spellcheck="false">
          <input id="aPass" type="password" placeholder="Пароль" autocomplete="current-password" maxlength="64">
          <button class="btn primary wide" id="aLoginGo">Войти</button>
          <div class="auth-links"><button class="link" data-amode="reg">Регистрация</button><button class="link" data-amode="forgot">Забыл пароль?</button></div>`;
  else if (mode === 'reg') body = `
          <div class="m-title center">Регистрация</div>
          <input id="aLogin" placeholder="Логин (латиница, цифры, _)" autocomplete="username" maxlength="20" autocapitalize="off" spellcheck="false">
          <input id="aPass" type="password" placeholder="Пароль (от 6 символов)" autocomplete="new-password" maxlength="64">
          <input id="aPass2" type="password" placeholder="Повтори пароль" autocomplete="new-password" maxlength="64">
          <label class="check"><input type="checkbox" id="aAgree"> <span>Мне есть 18 лет, я принимаю правила</span></label>
          <p class="muted small">В игре включаются камеры и микрофоны. Играть можно только с 18 лет. Запрещено: непристойное на камере, оскорбления, угрозы, спам. За нарушения — бан.</p>
          <button class="btn primary wide" id="aRegGo">Создать аккаунт</button>
          <div class="auth-links"><button class="link" data-amode="login">Уже есть аккаунт? Войти</button></div>`;
  else body = `
          <div class="m-title center">Восстановление пароля</div>
          <p class="muted center">Если к аккаунту привязан Telegram, бот пришлёт ссылку для входа. Если нет — напиши в поддержку администрации.</p>
          <input id="aLogin" placeholder="Логин" maxlength="20" autocapitalize="off" spellcheck="false">
          <button class="btn primary wide" id="aForgotGo">Прислать ссылку</button>
          <div class="auth-links"><button class="link" data-amode="login">Назад ко входу</button></div>`;
  app().innerHTML = `
    <div class="register">
      <div class="reg-logo">${ART.logo(250)}</div>
      <p class="muted center">Классическая мафия с видеокамерами</p>
      ${window.langPicker ? langPicker() : ''}
      ${tabs}
      <div class="tg-card">${body}
      </div>
      <div class="legal-links"><a href="/privacy" target="_blank" rel="noopener">Политика конфиденциальности</a></div>
    </div>`;
  app().querySelectorAll('[data-amode]').forEach((el) => (el.onclick = () => { S.authMode = el.dataset.amode; renderRegister(); }));
  $('#tgLogin') && ($('#tgLogin').onclick = () => send({ type: 'webLogin' }));
  $('#tgAgain') && ($('#tgAgain').onclick = () => send({ type: 'webLogin' }));
  const val = (id) => ($(id) ? $(id).value.trim() : '');
  const enter = (btn) => app().querySelectorAll('.tg-card input').forEach((i) => (i.onkeydown = (e) => { if (e.key === 'Enter') $(btn) && $(btn).click(); }));
  if ($('#aLoginGo')) { enter('#aLoginGo'); $('#aLoginGo').onclick = () => {
    if (!val('#aLogin') || !$('#aPass').value) return toast('Введи логин и пароль', true);
    send({ type: 'pwLogin', login: val('#aLogin'), password: $('#aPass').value });
  }; }
  if ($('#aRegGo')) { enter('#aRegGo'); $('#aRegGo').onclick = () => {
    const l = val('#aLogin'), p1 = $('#aPass').value, p2 = $('#aPass2').value;
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(l)) return toast('Логин: от 3 до 20 латинских букв, цифр или _', true);
    if (p1.length < 6) return toast('Пароль: от 6 до 64 символов', true);
    if (p1 !== p2) return toast('Пароли не совпадают', true);
    if (!$('#aAgree').checked) return toast('Подтверди, что тебе есть 18 лет', true);
    send({ type: 'pwRegister', login: l, password: p1, agree: true });
  }; }
  if ($('#aForgotGo')) { enter('#aForgotGo'); $('#aForgotGo').onclick = () => { if (val('#aLogin')) send({ type: 'pwRecover', login: val('#aLogin') }); }; }
}
document.addEventListener('visibilitychange', () => {
  // свернули приложение или погас экран — камеру не шлём, у всех видно аватар; вернулись — камера снова
  if (S.table && RTC.local) { RTC.applyLocal(); renderGrid(); }
  // вернулись из Telegram — проверим, подтверждён ли вход
  if (!document.hidden && !S.me && sessionStorage.getItem('mc_pending')) send({ type: 'auth', token: S.token, pending: sessionStorage.getItem('mc_pending') });
});

// Кнопка «Войти через Telegram» (работает после /setdomain в BotFather)
function mountTgWidget(sel) {
  const box = $(sel);
  if (!box || !S.bot || IN_TG) return;
  window.onTgAuth = (user) => send({ type: 'auth', widget: user, token: S.token });
  const sc = document.createElement('script');
  sc.async = true; sc.src = 'https://telegram.org/js/telegram-widget.js?22';
  sc.setAttribute('data-telegram-login', S.bot);
  sc.setAttribute('data-size', 'large');
  sc.setAttribute('data-radius', '12');
  sc.setAttribute('data-onauth', 'onTgAuth(user)');
  sc.setAttribute('data-request-access', 'write');
  box.appendChild(sc);
}

const TABS = [['play', 'cards', 'Играть'], ['ny', 'tree', 'Ёлка'], ['tour', 'trophy', 'Турниры'], ['shop', 'shop', 'Магазин'], ['clan', 'clan', 'Клан'], ['profile', 'user', 'Профиль']];

function renderMain() {
  const me = S.me;
  const views = { play: viewPlay, ny: viewNY, tour: viewTour, shop: viewShop, vip: viewVip, clan: viewClan, profile: viewProfile, mod: viewMod, admin: viewAdmin, support: viewSupport, friends: () => viewFriends(), dm: () => viewDM() };
  const scroll = $('.content')?.scrollTop || 0;
  const sameTab = S.lastTab === S.tab; S.lastTab = S.tab;
  app().innerHTML = `
    <div class="main">
      <header class="topbar">
        <div class="garland">${Array.from({ length: 18 }, (_, i) => `<i style="--d:${(i % 4) * 0.35}s" class="b${i % 4}"></i>`).join('')}</div>
        <button class="me-chip" data-tab="profile"><span class="av-sm frame-${me.frame || 'none'}">${av(me.avatar, 34)}</span>
          <span class="me-txt">${vipName(me)}${me.clan ? `<small class="clan-tag">[${esc(me.clan.tag)}]</small>` : ''}</span></button>
        <div class="tb-right">
          <button class="crown-btn friends-btn ${S.tab === 'friends' || S.tab === 'dm' ? 'on' : ''}" data-tab="friends" title="Друзья">${IC('users', 18)}${(me.friendReqs || 0) + (me.dmUnread || 0) ? `<i class="fb-badge">${(me.friendReqs || 0) + (me.dmUnread || 0)}</i>` : ''}</button>
          <button class="crown-btn music-btn ${Music.on ? 'on' : ''}" id="musicBtn" title="Музыка">${IC(Music.on ? 'music' : 'musicOff', 18)}</button>
          <button class="crown-btn ${me.vip ? 'on' : ''}" data-tab="vip" title="Premium">${IC('crown', 18)}</button>
          <button class="energy-chip ${me.energyUnlimited ? 'inf' : me.energy ? '' : 'empty'}" id="energyBtn" title="Энергия">⚡<b>${me.energyUnlimited ? '∞' : `${me.energy}/${me.energyMax}`}</b></button>
          <button class="coins" id="coinsBtn">${COIN(18)} <b id="coinsVal">${shortNum(me.coins)}</b> <span class="plus">${IC('plus', 14)}</span></button>
        </div>
      </header>
      <main class="content">${(views[S.tab] || viewPlay)()}</main>
      <nav class="tabbar">${TABS.map(([id, ic, label]) => `<button class="${S.tab === id ? 'on' : ''}" data-tab="${id}">${IC(ic, 22)}<span>${label}</span></button>`).join('')}</nav>
    </div>`;
  if (sameTab) $('.content').scrollTop = scroll;
  app().querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => goTab(b.dataset.tab)));
  $('#musicBtn').onclick = () => { Music.toggle(); render(); };
  $('#energyBtn').onclick = () => energyModal();
  $('#coinsBtn').onclick = () => { goTab('shop'); setTimeout(() => $('#packs')?.scrollIntoView({ behavior: 'smooth' }), 60); };
  bindMain();
}
function goTab(tab) {
  S.tab = tab;
  if (tab === 'tour') send({ type: 'tour' });
  if (tab === 'clan') send({ type: 'clans' });
  if (tab === 'play') send({ type: 'tables' });
  if (tab === 'mod') send({ type: 'modList' });
  if (tab === 'admin') {
    if (can('stats')) send({ type: 'adminStats' });
    if (can('all')) send({ type: 'adminPromos' });
    if (can('reports')) send({ type: 'modList' });
    if (can('tickets')) send({ type: 'staffTickets' });
    if (can('spectate')) send({ type: 'liveTables' });
    if (can('staff') || can('all')) send({ type: 'staffList' });
  }
  if (tab === 'support') send({ type: 'myTickets' });
  if (tab === 'friends') send({ type: 'friendsList' });
  if (tab === 'shop') send({ type: 'donors' });
  if (tab === 'ny') { send({ type: 'tasks' }); send({ type: 'tree' }); if (S.nyTab === 'trees') send({ type: 'trees' }); }
  render();
}
// в верхней панели крупные суммы коротко: 12 345 → 12K, 735 335 → 735K, 1 250 000 → 1.2M
function shortNum(n) { n = Number(n) || 0; return n >= 1e6 ? (Math.floor(n / 1e5) / 10) + 'M' : n >= 1e4 ? Math.floor(n / 1000) + 'K' : n.toLocaleString(window.LOCALE || 'ru'); }
function updateTopCoins() { const c = $('#coinsVal'); if (c && S.me) c.textContent = shortNum(S.me.coins); }

function countdown(ts) {
  const ms = Math.max(0, ts - Date.now());
  const d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24, m = Math.floor(ms / 60000) % 60;
  return d ? `${d} д ${h} ч` : `${h} ч ${m} мин`;
}

function viewPlay() {
  if (S.game !== 'mini') S.game = 'mafia';
  const gsw = `<div class="seg big game-switch"><button class="${S.game === 'mafia' ? 'on' : ''}" data-game="mafia">🎭 Мафия</button><button class="${S.game === 'mini' ? 'on' : ''}" data-game="mini">🎲 Мини-игры</button></div>`;
  if (S.game === 'mini') {
    if (S.mini === 'durak' && typeof viewDurakLobby === 'function') return gsw + `<button class="link back-mini" id="miniBack">‹ Мини-игры</button>` + viewDurakLobby();
    if (S.mini === 'm3' && typeof viewM3Lobby === 'function') return gsw + viewM3Lobby();
    return gsw + viewMiniMenu();
  }
  return gsw + viewPlayMafia();
}
function viewPlayMafia() {
  const list = S.tables.length
    ? S.tables.map((t) => `
      <div class="table-card ${t.status !== 'lobby' ? 'busy' : ''}" data-join="${t.id}">
        <div class="tc-host">${av(t.hostAvatar, 46)}${t.locked ? `<span class="tc-lock">${IC('lock', 12)}</span>` : ''}</div>
        <div class="tc-main">
          <div class="tc-name">${esc(t.name)}</div>
          <div class="tc-sub">Создал: ${esc(t.host)}${t.hostAdmin ? ' <span class="admin-badge">АДМИН</span>' : t.hostVip ? ' <span class="vip-mini">PREMIUM</span>' : ''}</div>
        </div>
        <div class="tc-side">
          <div class="tc-count">${t.count}<small>/${t.max}</small></div>
          <div class="tc-status">${t.status === 'lobby' ? 'Ждут игроков' : 'Идёт игра'}</div>
        </div>
      </div>`).join('')
    : `<div class="empty">${IC('snow', 30)}<br>Пока нет открытых столов.<br>Создай свой — друзья увидят его здесь.</div>`;
  return `
    <div class="ny-hero">
      <div class="ny-hero-txt"><div class="ny-kicker">Новогодний сезон</div><div class="ny-title">Кубок недели</div>
        <div class="ny-sub">Играй, набирай очки и забирай призы</div></div>
      <button class="btn gold small" data-tab="tour">${IC('trophy', 16)} Турнир</button>
    </div>
    <div class="ny-strip" data-tab="ny">${ART.sticker('gift', 40)}<div><b>${S.me.freeSpin ? 'Бесплатный спин рулетки ждёт!' : 'Новогодняя рулетка и задания'}</b><br><span>Призы, подарки и рамка «Дед Мороз» за квест</span></div><span class="arrow">›</span></div>
    <button class="btn primary wide big-btn" id="createBtn">${IC('plus', 20)} Открыть стол</button>
    <div class="section-title">Открытые столы <button class="link" id="refreshBtn">обновить</button></div>
    <div class="tables">${list}</div>
    ${IS_STANDALONE || localStorage.getItem('mc_installed') ? '' : `<div class="install-strip" id="installStrip">${installIcon()}<div><b>Установи Mafia Cup</b><br><span>${IS_IOS ? 'Иконка на экране iPhone' : IS_ANDROID ? 'Приложение на Android — одним нажатием' : 'Приложение на телефон или ПК'} · без Telegram</span></div><span class="btn small gold">Установить</span></div>`}
    ${S.me.vip ? '' : `<div class="premium-strip" data-tab="vip">${IC('crown', 22)}<div><b>Mafia Cup Premium</b><br><span>x2 коинов, золотой ник, закрытые столы</span></div><span class="arrow">›</span></div>`}
    <div class="hint">Игра начинается от ${S.minPlayers || 4} игроков. В лобби камеры и микрофоны уже включены — можно общаться до начала игры. Свои можно выключить кнопками внизу.</div>`;
}

// ---------- Турниры ----------
function viewTour() {
  const T = S.tour;
  S.tourTab = S.tourTab || 'week';
  const seg = `<div class="seg big">${[['week', 'Кубок недели'], ['clan', 'Клановый'], ['rating', 'Рейтинг']].map(([id, l]) => `<button class="${S.tourTab === id ? 'on' : ''}" data-tt="${id}">${l}</button>`).join('')}</div>`;
  if (S.tourTab === 'rating') return seg + viewTop();
  if (!T) return seg + `<div class="empty">Загрузка…</div>`;
  if (S.tourTab === 'week') {
    const w = T.week;
    const podium = [1, 0, 2].map((i) => {
      const p = w.top[i];
      return `<div class="pod pod${i + 1}">${p ? `<div class="pod-av frame-${p.frame || 'none'}">${av(p.avatar, i === 0 ? 64 : 52)}</div><div class="pod-name">${esc(p.name)}</div><div class="pod-pts">${p.pts} очк.</div>` : '<div class="pod-av empty-av">?</div><div class="pod-name muted">—</div>'}
        <div class="pod-base"><b>${i + 1}</b><span>${COIN(14)} ${w.prizes[i].toLocaleString(window.LOCALE || 'ru')}</span></div></div>`;
    }).join('');
    return seg + `
      <div class="cup-card">
        <div class="cup-head"><div><div class="ny-kicker">Еженедельный турнир</div><div class="cup-title">Mafia Cup · Неделя</div></div>
          <div class="cup-timer">${IC('clock', 16)} ${countdown(w.ends)}</div></div>
        <div class="podium">${podium}</div>
        <div class="cup-note">1 место также получает <b>Рамку чемпиона</b>. Победа = ${T.rules.win} очка, поражение = ${T.rules.loss}.</div>
      </div>
      <div class="my-place">Ты: <b>${w.me.place ? w.me.place + ' место' : 'ещё не играл'}</b> · ${w.me.pts} очк. · ${w.me.wins} побед</div>
      <div class="section-title">Таблица</div>
      ${w.top.length ? `<div class="top-list">${w.top.map((u, i) => rowPlayer(u, i, `${u.pts}`)).join('')}</div>` : '<div class="empty">Сыграй первую игру на этой неделе — и попадёшь в таблицу.</div>'}
      ${historyBlock(T.history.filter((h) => h.type === 'week'))}`;
  }
  const c = T.clan;
  return seg + `
    <div class="cup-card clan-cup">
      <div class="cup-head"><div><div class="ny-kicker">Ежемесячный турнир</div><div class="cup-title">Клановый Кубок</div></div>
        <div class="cup-timer">${IC('clock', 16)} ${countdown(c.ends)}</div></div>
      <div class="prize-row">${c.prizes.map((p, i) => `<div class="prize p${i + 1}"><b>${i + 1}</b><span>${COIN(14)} ${p.toLocaleString(window.LOCALE || 'ru')}</span><small>каждому</small></div>`).join('')}</div>
      <div class="cup-note">Очки клана — сумма очков всех участников за месяц. Призы получает <b>каждый</b> участник клана из топ-3.</div>
    </div>
    ${c.myClan ? `<div class="my-place">Твой клан: <b>${c.place ? c.place + ' место' : '—'}</b></div>` : `<div class="premium-strip" data-tab="clan">${IC('clan', 22)}<div><b>Ты без клана</b><br><span>Вступи или создай свой, чтобы участвовать</span></div><span class="arrow">›</span></div>`}
    <div class="section-title">Кланы</div>
    ${c.top.length ? `<div class="top-list">${c.top.map((k, i) => rowClan(k, i)).join('')}</div>` : '<div class="empty">Кланов пока нет. Создай первый!</div>'}
    ${historyBlock(T.history.filter((h) => h.type === 'clan'))}`;
}
function rowPlayer(u, i, score) {
  return `<div class="top-row ${u.id === S.me.id ? 'mine' : ''}" data-prof="${u.id}">
    <div class="place">${i < 3 ? `<span class="medal m${i + 1}">${i + 1}</span>` : i + 1}</div>
    <div class="av-sm frame-${u.frame || 'none'}">${av(u.avatar, 34)}</div>
    <div class="tr-name">${vipName(u)}${u.clanTag ? ` <small class="clan-tag">[${esc(u.clanTag)}]</small>` : ''}<div class="ri-sub">${u.wins} побед из ${u.games}</div></div>
    <div class="tr-rating">${score}</div></div>`;
}
function rowClan(k, i) {
  return `<div class="top-row ${k.id === S.me.clan?.id ? 'mine' : ''}" ${S.tab === 'clan' && !S.me.clan ? `data-cjoin="${k.id}"` : ''}>
    <div class="place">${i < 3 ? `<span class="medal m${i + 1}">${i + 1}</span>` : i + 1}</div>
    ${ART.emblemSvg(k.emblem, k.color, 36)}
    <div class="tr-name"><b>${esc(k.name)}</b> <small class="clan-tag">[${esc(k.tag)}]</small> ${k.level > 1 ? clanDecor(k.level, 18) : ''}<div class="ri-sub">${k.members} участн. · ур. ${k.level || 1}</div></div>
    <div class="tr-rating">${S.tab === 'clan' && !S.me.clan ? `<span class="btn small">Вступить</span>` : k.pts}</div></div>`;
}
function historyBlock(list) {
  if (!list.length) return '';
  return `<div class="section-title">Прошлые победители</div>${list.map((h) => `<div class="hist"><span>${esc(h.id)}</span>${h.top.map((x, i) => `<b>${i + 1}. ${esc(x.tag ? '[' + x.tag + '] ' : '')}${esc(x.name)}</b>`).join(' ')}</div>`).join('')}`;
}

function viewTop() {
  if (!S.top.length) { send({ type: 'top' }); return `<div class="empty">Рейтинг появится после первых игр.</div>`; }
  return `<div class="top-list">${S.top.map((u, i) => rowPlayer(u, i, u.rating)).join('')}</div>`;
}

// ---------- Кланы ----------
function viewClan() {
  const C = S.clans;
  if (!C) return `<div class="empty">Загрузка…</div>`;
  if (C.mine) {
    const c = C.mine, owner = c.owner === S.me.id;
    return `
      <div class="clan-hero" style="--cc:${esc(c.color)}">
        ${ART.emblemSvg(c.emblem, c.color, 84)}
        <div class="clan-name">${esc(c.name)}</div><div class="clan-tag big">[${esc(c.tag)}]</div>
        ${c.desc ? `<div class="muted">${esc(c.desc)}</div>` : ''}
        <div class="stats clan-stats"><div><b>${c.members.length}/${C.max}</b><span>участников</span></div><div><b>${c.pts}</b><span>очков за месяц</span></div><div><b>${c.place || '—'}</b><span>место</span></div></div>
        <div class="clan-level">${clanDecor(c.level, 30)}<b>Уровень ${c.level}</b>${c.level < c.levels.length ? `<div class="lvl-bar"><i style="width:${Math.min(100, Math.round(((c.xp - c.levels[c.level - 1]) / (c.levels[c.level] - c.levels[c.level - 1])) * 100))}%"></i></div><small>${c.xp.toLocaleString(window.LOCALE || 'ru')} / ${c.levels[c.level].toLocaleString(window.LOCALE || 'ru')}</small>` : '<small>максимальный</small>'}</div>
      </div>
      <div class="section-title">Казна клана</div>
      <div class="donate-card clan-bank">
        <div class="donate-top">${COIN(30)}<div><b>${c.bank.toLocaleString(window.LOCALE || 'ru')} коинов в казне</b><br><span>Вклады повышают уровень клана. Глава дарит из казны подарки всем участникам.</span></div></div>
        <div class="row"><input id="cDepSum" type="number" min="10" step="10" placeholder="Сколько вложить"><button class="btn gold" id="cDep">Вложить</button></div>
        ${owner ? `<div class="ri-sub">Подарить всем (${c.members.length} чел.) из казны:</div><div class="gift-grid small">${S.shop.gifts.map((g) => `<button class="gift-cell" data-cgift="${g.id}">${ART.sticker(g.id, 38)}<small>${(g.price * c.members.length).toLocaleString(window.LOCALE || 'ru')}</small></button>`).join('')}</div>` : ''}
        ${(c.log || []).length ? `<div class="clan-log">${c.log.map((l) => `<div>${esc(l.text)}</div>`).join('')}</div>` : ''}
      </div>
      <button class="btn gold wide" data-tab="tour" onclick="S.tourTab='clan'">${IC('trophy', 18)} Клановый турнир</button>
      <div class="section-title">Участники</div>
      <div class="top-list">${c.members.map((u, i) => `<div class="top-row ${u.id === S.me.id ? 'mine' : ''}">
        <div class="av-sm frame-${u.frame || 'none'}">${av(u.avatar, 34)}</div>
        <div class="tr-name">${vipName(u)}${u.owner ? ' <span class="vip-mini">ГЛАВА</span>' : ''}<div class="ri-sub">${u.pts} очков за неделю</div></div>
        ${owner && !u.owner ? `<button class="btn small ghost" data-ckick="${u.id}">Исключить</button>` : ''}</div>`).join('')}</div>
      <button class="btn ghost wide" id="clanLeave" style="margin-top:18px">${IC('exit', 18)} Выйти из клана</button>`;
  }
  return `
    <div class="clan-hero empty-clan">${ART.emblemSvg('snow', '#bfe9ff', 72)}
      <div class="clan-name">Кланы Mafia Cup</div>
      <div class="muted">Объединяйся с друзьями, играйте вместе и боритесь за Клановый Кубок каждый месяц.</div>
      <button class="btn primary wide" id="clanNew" style="margin-top:14px">${IC('plus', 18)} Создать клан · ${COIN(16)} ${C.price}</button>
    </div>
    <div class="section-title">Вступить в клан</div>
    ${C.list.length ? `<div class="top-list">${C.list.map((k, i) => rowClan(k, i)).join('')}</div>` : '<div class="empty">Кланов пока нет — стань первым.</div>'}`;
}

function openClanCreate() {
  S.newClan = S.newClan || { emblem: 'crown', color: ART.EMBLEM_COLORS[0] };
  const nc = S.newClan;
  modal(`<div class="m-title">Новый клан</div>
    <div class="clan-preview" id="cPrev">${ART.emblemSvg(nc.emblem, nc.color, 72)}</div>
    <label class="lbl">Название</label><input id="kName" maxlength="24" placeholder="Например, Семья Корлеоне">
    <label class="lbl">Тег (2–4 символа)</label><input id="kTag" maxlength="4" placeholder="KRL" style="text-transform:uppercase">
    <label class="lbl">Эмблема</label>
    <div class="em-grid">${ART.EMBLEM_IDS.map((e) => `<button class="em ${e === nc.emblem ? 'sel' : ''}" data-em="${e}">${ART.emblemSvg(e, nc.color, 40)}</button>`).join('')}</div>
    <label class="lbl">Цвет</label>
    <div class="col-grid">${ART.EMBLEM_COLORS.map((c) => `<button class="col ${c === nc.color ? 'sel' : ''}" data-col="${c}" style="background:${c}"></button>`).join('')}</div>
    <div class="row"><button class="btn ghost" data-close>Отмена</button><button class="btn primary" id="kGo">Создать · ${S.clans.price}</button></div>`);
  const keep = () => ({ n: $('#kName').value, t: $('#kTag').value });
  $('#modal').querySelectorAll('[data-em]').forEach((b) => (b.onclick = () => { const k = keep(); nc.emblem = b.dataset.em; openClanCreate(); $('#kName').value = k.n; $('#kTag').value = k.t; }));
  $('#modal').querySelectorAll('[data-col]').forEach((b) => (b.onclick = () => { const k = keep(); nc.color = b.dataset.col; openClanCreate(); $('#kName').value = k.n; $('#kTag').value = k.t; }));
  $('#kGo').onclick = () => { send({ type: 'clanCreate', name: $('#kName').value, tag: $('#kTag').value, emblem: nc.emblem, color: nc.color }); closeModal(); };
}

// ---------- Магазин ----------
const FRAME_NAMES = { champion: 'Рамка чемпиона', premium: 'Рамка Premium' };
function viewShop() {
  const sh = S.shop, me = S.me;
  const frameCard = (f) => {
    const own = me.frames.includes(f.id), on = me.frame === f.id;
    return `<div class="shop-item">${f.tag ? `<div class="bonus ny">${f.tag}</div>` : ''}<div class="frame-demo frame-${f.id}">${av(me.avatar, 64)}</div>
      <div class="si-name">${f.name}</div>
      ${own ? `<button class="btn small ${on ? '' : 'ghost'}" data-wear="${on ? '' : f.id}">${on ? 'Снять' : 'Надеть'}</button>`
            : f.price ? `<button class="btn small gold" data-buy="${f.id}">${COIN(14)} ${f.price}</button>` : `<div class="ri-sub">${f.how}</div>`}</div>`;
  };
  const specials = [
    { id: 'premium', name: 'Рамка Premium', how: 'С подпиской Premium' },
    { id: 'champion', name: 'Рамка чемпиона', how: '1 место Кубка недели' },
  ];
  return `
    <div class="ny-hero shop-hero"><div class="ny-hero-txt"><div class="ny-kicker">Новогодняя коллекция</div><div class="ny-title">Рамки и карты</div>
      <div class="ny-sub">Гирлянда и Снежная — только до конца праздников</div></div>${IC('gift', 42, 'gift-ic')}</div>
    <div class="section-title">Рамки для камеры</div>
    <div class="grid2">${sh.frames.map(frameCard).join('')}${specials.map(frameCard).join('')}</div>
    ${energyShop()}
    ${nickFxShop()}
    <div class="section-title">Мои карты ролей <small class="muted">не продаются</small></div>
    <div class="cards-row">${sh.roleCards.map((c) => `<div class="card-item">
      <div class="card-art">${ART.roleCard(c.id, 104)}${me.roleCards[c.id] ? `<span class="card-count">×${me.roleCards[c.id]}</span>` : ''}</div>
      <div class="ri-sub">${c.desc}</div>
      </div>`).join('')}</div>
    <div class="hint">Карты ролей дают только за игру: задания, рулетка и ивент «Наряди ёлку». За деньги — только красота, чтобы игра была честной.</div>
${IS_PLAY ? '<div id="packs"></div>' : `    <div class="section-title" id="packs">Донат криптой</div>
    <div class="donate-card">
      <div class="donate-top">${IC('gift', 34, 'gift-ic')}<div><b>Поддержи Mafia Cup</b><br><span>Любая сумма, оплата USDT, TON, BTC и другой криптой через Crypto Bot. За каждый $1 — ${sh.donate.coinsPerUsd} коинов и значок спонсора 💵</span></div></div>
      <div class="donate-presets">${sh.donate.presets.map((v) => `<button class="btn small ${S.donateSum === v ? 'gold' : ''}" data-dsum="${v}">$${v}</button>`).join('')}</div>
      <div class="row"><input id="dSum" type="number" min="${sh.donate.min}" max="${sh.donate.max}" step="1" placeholder="Своя сумма, $" value="${S.donateSum || ''}"><button class="btn primary" id="dGo">Поддержать</button></div>
      <div class="ri-sub" id="dCoins">${S.donateSum ? `Ты получишь ${(S.donateSum * sh.donate.coinsPerUsd).toLocaleString(window.LOCALE || 'ru')} коинов` : ''}</div>
      ${S.me.donatedUsd ? `<div class="ri-sub">Ты уже поддержал проект на $${S.me.donatedUsd}. Спасибо!</div>` : ''}
    </div>
    ${(S.donors || []).length ? `<div class="section-title">Топ спонсоров</div><div class="top-list">${S.donors.map((u, i) => `<div class="top-row ${u.id === S.me.id ? 'mine' : ''}"><div class="place">${i < 3 ? `<span class="medal m${i + 1}">${i + 1}</span>` : i + 1}</div><div class="av-sm">${av(u.avatar, 34)}</div><div class="tr-name">${vipName(u)}</div><div class="tr-rating">$${u.usd}</div></div>`).join('')}</div>` : ''}
    <div class="section-title">Пакеты коинов</div>
    <div class="grid2">${sh.packs.map((p) => `<div class="shop-item pack ${p.hot ? 'hot' : ''}" data-pay="${p.id}">
      ${p.bonus ? `<div class="bonus">${p.bonus}</div>` : ''}<div class="pack-stack">${COIN(30)}${COIN(30)}${p.coins >= 7000 ? COIN(30) : ''}</div>
      <div class="pack-coins">${p.coins.toLocaleString(window.LOCALE || 'ru')}</div>
      <div class="btn small primary">$${p.usdt}</div></div>`).join('')}</div>
    <div class="hint">Оплата через Crypto Bot: USDT, TON, BTC, ETH и другая крипта. Коины приходят автоматически после оплаты.</div>
    <div class="section-title">Не получается оплатить криптой?</div>
    <div class="contact-card">
      <div>Напиши администратору в Telegram — можно оплатить другим способом. После оплаты админ пополнит твой счёт вручную, и ты тоже получишь <b>значок спонсора 💵</b>.</div>
      <button class="btn tg wide" id="contactAdmin">${IC('chat', 18)} Написать администратору в Telegram</button>
      <button class="btn wide" data-tab="support">${IC('chat', 18)} Или обращение в поддержку прямо здесь</button>
    </div>
`}    <div class="section-title">Промокод</div>
    <div class="row promo-row"><input id="promoIn" maxlength="20" placeholder="Введи промокод" style="text-transform:uppercase"><button class="btn gold" id="promoGo">Активировать</button></div>`;
}

// ---------- Энергия ----------
function energyLeft() { const me = S.me; return Math.max(0, (me.energyNext || 0) - (Date.now() - (S.meAt || Date.now()))); }
function fmtMs(ms) { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
function energyBar(me) {
  if (me.energyUnlimited) return '<div class="en-bar inf">⚡ ∞ — с Premium энергия бесконечная</div>';
  return `<div class="en-bar">${Array.from({ length: me.energyMax }, (_, i) => `<i class="${i < me.energy ? 'on' : ''}">⚡</i>`).join('')}</div>`;
}
function energyShop() {
  const me = S.me, E = S.shop.energy; if (!E) return '';
  return `<div class="section-title">Энергия</div>
    <div class="energy-card">${energyBar(me)}
      <div class="ri-sub">1 партия = 1 энергия. +1 энергия каждые ${E.regenMin} минут. С Premium — без ограничений.</div>
      ${me.energyUnlimited ? '' : `<div class="fx-btns" style="flex-direction:row"><button class="btn small" data-enbuy="1" ${me.energy >= me.energyMax ? 'disabled' : ''}>+1 ⚡ · ${COIN(12)}${E.price1}</button><button class="btn small gold" data-enbuy="full" ${me.energy >= me.energyMax ? 'disabled' : ''}>Полная ⚡ · ${COIN(12)}${E.priceFull}</button></div>`}
    </div>`;
}
let enTimer = null;
function energyModal(blocked) {
  const me = S.me, E = S.shop.energy;
  clearInterval(enTimer);
  modal(`<div class="notice" id="enModal"><div class="en-big">⚡</div>
    <div class="m-title">${blocked ? 'Энергия закончилась' : 'Энергия'}</div>
    ${energyBar(me)}
    ${me.energyUnlimited ? '' : `<p class="muted">${me.energy >= me.energyMax ? 'Энергия полная — можно играть!' : `Следующая энергия через <b id="enLeft">${fmtMs(energyLeft())}</b>`}</p>
    <p class="muted small-note">1 партия = 1 энергия · +1 каждые ${E.regenMin} мин · с Premium — бесконечно</p>
    <button class="btn wide" data-enbuy="1" ${me.energy >= me.energyMax ? 'disabled' : ''}>+1 энергия · ${COIN(14)} ${E.price1}</button>
    <button class="btn gold wide" data-enbuy="full" style="margin-top:8px" ${me.energy >= me.energyMax ? 'disabled' : ''}>Полная энергия · ${COIN(14)} ${E.priceFull}</button>
    <button class="btn primary wide" id="enVip" style="margin-top:8px">${IC('crown', 18)} Premium — энергия без ограничений</button>`}
    <button class="btn ghost wide" data-close style="margin-top:8px">${blocked ? 'Подожду' : 'Закрыть'}</button></div>`);
  bindEnergyBuy($('#modal'));
  $('#enVip') && ($('#enVip').onclick = () => { closeModal(); goTab('vip'); });
  enTimer = setInterval(() => {
    const el = $('#enLeft'); if (!el) return clearInterval(enTimer);
    const left = energyLeft(); el.textContent = fmtMs(left);
    if (left <= 0) { clearInterval(enTimer); send({ type: 'profile' }); }
  }, 1000);
}
function bindEnergyBuy(root) {
  root.querySelectorAll('[data-enbuy]').forEach((b) => (b.onclick = () => {
    const full = b.dataset.enbuy === 'full', E = S.shop.energy;
    if (S.me.coins < (full ? E.priceFull : E.price1)) { toast('Не хватает коинов', true); return goTab('shop'); }
    send({ type: 'energyBuy', full });
  }));
}
function nickFxShop() {
  const L = S.shop.nickFx || [], me = S.me;
  if (!L.length) return '';
  const left = me.nickFx ? Math.ceil((me.nickFxUntil - Date.now()) / 86400000) : 0;
  return `<div class="section-title">Эффекты ника <small class="muted">авторские</small></div>
    ${me.nickFx ? `<div class="hint" style="margin-top:0">Сейчас у тебя: <b>${esc((L.find((f) => f.id === me.nickFx) || {}).name || '')}</b> — ещё ${left} дн.</div>` : ''}
    <div class="fx-grid">${L.map((f) => `<div class="fx-card ${me.nickFx === f.id ? 'on' : ''}">
      <div class="fx-prev"><span class="nfx nfx-${f.id} nt">${esc(me.name)}</span></div>
      <div class="fx-name">${f.emoji} ${f.name}</div><div class="ri-sub">${f.desc}</div>
      <div class="fx-btns"><button class="btn small" data-fxb="${f.id}" data-days="7">7 дн. · ${COIN(12)}${f.price7}</button><button class="btn small gold" data-fxb="${f.id}" data-days="30">30 дн. · ${COIN(12)}${f.price30}</button></div>
      <button class="link fx-gift" data-fxg="${f.id}">🎁 Подарить другу</button></div>`).join('')}</div>`;
}
function fxGiftModal(fxId) {
  const f = (S.shop.nickFx || []).find((x) => x.id === fxId); if (!f) return;
  const fr = (S.friends && S.friends.friends) || [];
  if (!fr.length) return toast('Сначала добавь друзей — дарить можно только им', true);
  modal(`<div class="m-title">Подарить «${f.name}» ${f.emoji}</div>
    <div class="fx-friends">${fr.map((x) => `<label class="radio"><input type="radio" name="fxTo" value="${x.id}"> <span class="av-sm">${av(x.avatar, 28)}</span> ${vipName(x)}</label>`).join('')}</div>
    <div class="seg"><button class="on" data-fxd="7">7 дн. · ${f.price7}</button><button data-fxd="30">30 дн. · ${f.price30}</button></div>
    <div class="row"><button class="btn ghost" data-close>Отмена</button><button class="btn gold" id="fxGo">Подарить</button></div>`);
  let days = 7;
  $('#modal').querySelectorAll('[data-fxd]').forEach((b) => (b.onclick = () => { days = Number(b.dataset.fxd); $('#modal').querySelectorAll('[data-fxd]').forEach((x) => x.classList.toggle('on', x === b)); }));
  $('#fxGo').onclick = () => {
    const to = ($('#modal').querySelector('[name=fxTo]:checked') || {}).value;
    if (!to) return toast('Выбери друга', true);
    send({ type: 'nickFxBuy', id: f.id, days, to }); closeModal();
  };
}
function viewVip() {
  const sh = S.shop, me = S.me;
  const until = me.vip ? new Date(me.vipUntil).toLocaleDateString(window.LOCALE || 'ru') : null;
  const perkIc = { coin: COIN(22), crown: IC('crown', 22), frame: IC('user', 22), lock: IC('lock', 22), clock: IC('clock', 22), clan: IC('clan', 22) };
  return `
    <div class="vip-card ${me.vip ? 'active' : ''}">
      <div class="vip-shine"></div>
      <div class="vip-top"><span class="vip-brand">MAFIA CUP</span><span class="vip-chip"></span></div>
      <div class="vip-crown">${IC('crown', 46)}</div>
      <div class="vip-title">PREMIUM</div>
      <div class="vip-holder">${esc(me.name)}</div>
      <div class="vip-until">${me.vip ? `Активна до ${until}` : 'Не активна'}</div>
    </div>
    <div class="perks">${sh.vipPerks.map(([ic, t]) => `<div class="perk"><span class="perk-ic">${perkIc[ic] || ''}</span>${esc(t)}</div>`).join('')}</div>
    ${sh.vip.map((v) => `<div class="row-item vip-offer ${v.best ? 'best' : ''}">${v.best ? '<div class="bonus">Выгодно</div>' : ''}
      <div class="ri-ic gold-ic">${IC('crown', 26)}</div>
      <div class="ri-main"><div class="ri-name">${v.name}</div><div class="ri-sub">${me.vip ? 'Продлит текущую подписку' : 'Включится сразу'}</div></div>
      <button class="btn small gold" data-buy="${v.id}">${COIN(14)} ${v.price}</button></div>`).join('')}`;
}

function viewProfile() {
  const me = S.me;
  const wr = me.games ? Math.round((me.wins / me.games) * 100) : 0;
  return `
    <div class="profile-head"><div class="av-big frame-${me.frame || 'none'}">${av(me.avatar, 100)}</div>
      <div class="pname">${vipName(me)}</div>${me.clan ? `<div class="clan-tag big">[${esc(me.clan.tag)}] ${esc(me.clan.name)}</div>` : ''}</div>
    <div class="stats">
      <div><b>${me.rating}</b><span>рейтинг</span></div>
      <div><b>${me.games}</b><span>игр</span></div>
      <div><b>${wr}%</b><span>побед</span></div>
    </div>
    ${badgeShelf(me.badges)}
    ${giftShelf(me.gifts, me.giftsCount)}
    <label class="lbl">Имя</label>
    <div class="row"><input id="pName" maxlength="20" value="${esc(me.name)}"><button class="btn" id="pSave">Сохранить</button></div>
    <label class="lbl">Персонаж</label>
    <div class="avatars">${String(me.avatar).startsWith('u:') ? `<button class="av sel">${av(me.avatar, 52)}</button>` : ''}${S.avatars.map((a) => `<button class="av ${a === me.avatar ? 'sel' : ''}" data-pav="${a}">${av(a, 52)}</button>`).join('')}
      <button class="av av-upload" id="avUpload" title="Загрузить своё фото">${IC('cam', 26)}<span>Своё фото</span></button></div>
    <input type="file" id="avFile" accept="image/*" hidden>
    <p class="muted small-note av-note">Своё фото: только приличное и только твоё — за нарушение аватарку сбросят и могут забанить.</p>
    <div class="section-title">Язык</div>
    ${window.langPicker ? langPicker() : ''}
    <div class="section-title">Камера и микрофон</div>
    <button class="btn wide" id="mediaSetBtn">${IC('mic', 18)} Проверить и выбрать камеру и микрофон</button>
    <button class="btn wide" id="musicProf" style="margin-top:8px">${IC(Music.on ? 'music' : 'musicOff', 18)} Музыка в меню: ${Music.on ? 'вкл' : 'выкл'}</button>
    <div class="section-title">Как играть</div>
    <div class="roles-mini">${['mafia', 'don', 'doctor', 'sheriff', 'civilian'].map((r) => `<div class="rm" data-role="${r}">${ART.roleCard(r, 64)}</div>`).join('')}</div>
    <div class="hint">Днём сначала балаган (говорят все), потом каждый по очереди произносит речь, затем голосование. Ночью камеры гаснут — мафия выбирает жертву, доктор лечит, шериф проверяет. Нажми на карту, чтобы прочитать о роли.</div>
    <div class="section-title">Вход по логину и паролю</div>
    ${me.login ? `<div class="row-item"><div class="ri-ic">${IC('user', 24)}</div><div class="ri-main"><div class="ri-name">Логин: <span class="nt">${esc(me.login)}</span></div><div class="ri-sub">Заходи на сайт с этим логином и паролем — без Telegram</div></div></div>` : `<div class="hint" style="margin-top:0">Задай логин и пароль, чтобы заходить на сайт без Telegram.</div>`}
    <div class="pw-form">
      ${me.login ? '' : `<input id="pwLogin" placeholder="Логин (латиница, цифры, _)" maxlength="20" autocapitalize="off" spellcheck="false" autocomplete="username">`}
      ${me.hasPw ? `<input id="pwOld" type="password" placeholder="Старый пароль" maxlength="64" autocomplete="current-password">` : ''}
      <input id="pwNew" type="password" placeholder="${me.hasPw ? 'Новый пароль' : 'Пароль (от 6 символов)'}" maxlength="64" autocomplete="new-password">
      <button class="btn wide" id="pwSave">${me.hasPw ? 'Сменить пароль' : 'Сохранить логин и пароль'}</button>
    </div>
    <div class="section-title">Telegram</div>
    ${me.tg ? `<div class="row-item"><div class="ri-ic">${IC('chat', 24)}</div><div class="ri-main"><div class="ri-name">Привязан${me.tg.username ? ' · @' + esc(me.tg.username) : ''}</div><div class="ri-sub">Один аккаунт в боте, в Telegram и на сайте</div></div></div>`
      : `<div class="row-item"><div class="ri-main"><div class="ri-name">Не привязан</div><div class="ri-sub">Привяжи, чтобы не потерять коины и играть с любого устройства</div></div></div><button class="btn tg wide" id="tgLink">${IC('chat', 18)} Привязать Telegram</button>`}
    ${IS_STANDALONE ? '' : `<button class="btn gold wide" id="installBtn" style="margin-top:14px">${IC('plus', 18)} Установить приложение на телефон / ПК</button>`}
    <button class="btn wide" data-tab="support" style="margin-top:14px">${IC('chat', 18)} Поддержка — написать администрации</button>
    ${me.role ? `<button class="btn danger wide" data-tab="admin" style="margin-top:10px">${IC('clan', 18)} Админ-панель · ${ROLE_NAMES[me.role]}</button>` : ''}
    ${IN_TG ? '' : `<button class="btn ghost wide" id="logout" style="margin-top:10px">Выйти из аккаунта</button>`}
    <div class="legal-links"><a href="/privacy" target="_blank" rel="noopener">Политика конфиденциальности</a> · <button class="link danger-link" id="delAcc">Удалить аккаунт</button></div>`;
}

function bindMain() {
  const a = app();
  a.querySelectorAll('[data-game]').forEach((b) => (b.onclick = () => { S.game = b.dataset.game; if (S.game === 'mini') S.mini = null; send({ type: 'tables' }); render(); }));
  a.querySelectorAll('[data-mini]').forEach((b) => (b.onclick = () => { S.mini = b.dataset.mini; S.m3Scrolled = false; render(); }));
  $('#miniBack') && ($('#miniBack').onclick = () => { S.mini = null; render(); });
  if (S.tab === 'play' && S.game === 'mini' && S.mini === 'durak' && typeof bindDurakLobby === 'function') bindDurakLobby(a);
  if (S.tab === 'play' && S.game === 'mini' && S.mini === 'm3' && typeof bindM3Lobby === 'function') bindM3Lobby(a);
  if (typeof bindSocial === 'function') bindSocial(a);
  a.querySelectorAll('[data-join]').forEach((el) => (el.onclick = () => send({ type: 'join', id: el.dataset.join })));
  a.querySelectorAll('[data-buy]').forEach((el) => (el.onclick = () => confirmBuy(el.dataset.buy)));
  a.querySelectorAll('[data-wear]').forEach((el) => (el.onclick = () => send({ type: 'profile', frame: el.dataset.wear || null })));
  bindEnergyBuy(a);
  a.querySelectorAll('[data-fxb]').forEach((el) => (el.onclick = () => {
    const f = S.shop.nickFx.find((x) => x.id === el.dataset.fxb), d = Number(el.dataset.days);
    if (confirm(`Включить эффект «${f.name}» на ${d} дн. за ${d === 30 ? f.price30 : f.price7} коинов?`)) send({ type: 'nickFxBuy', id: f.id, days: d });
  }));
  a.querySelectorAll('[data-fxg]').forEach((el) => (el.onclick = () => { if (!S.friends) send({ type: 'friendsList' }); setTimeout(() => fxGiftModal(el.dataset.fxg), S.friends ? 0 : 400); }));
  a.querySelectorAll('[data-pay]').forEach((el) => (el.onclick = () => send({ type: 'pay', id: el.dataset.pay })));
  a.querySelectorAll('[data-dsum]').forEach((el) => (el.onclick = () => { S.donateSum = Number(el.dataset.dsum); render(); }));
  $('#dSum') && ($('#dSum').oninput = (e) => { S.donateSum = Number(e.target.value) || 0; const c = $('#dCoins'); if (c) c.textContent = S.donateSum ? `Ты получишь ${(S.donateSum * S.shop.donate.coinsPerUsd).toLocaleString(window.LOCALE || 'ru')} коинов` : ''; });
  $('#dGo') && ($('#dGo').onclick = () => { const v = Number($('#dSum').value); if (!v) return toast('Выбери сумму', true); send({ type: 'pay', usd: v }); });
  a.querySelectorAll('[data-pav]').forEach((el) => (el.onclick = () => send({ type: 'profile', avatar: el.dataset.pav })));
  a.querySelectorAll('[data-tt]').forEach((el) => (el.onclick = () => { S.tourTab = el.dataset.tt; if (S.tourTab === 'rating') send({ type: 'top' }); render(); }));
  a.querySelectorAll('[data-cjoin]').forEach((el) => (el.onclick = () => send({ type: 'clanJoin', id: el.dataset.cjoin })));
  a.querySelectorAll('[data-ckick]').forEach((el) => (el.onclick = () => { if (confirm('Исключить игрока из клана?')) send({ type: 'clanKick', id: el.dataset.ckick }); }));
  a.querySelectorAll('[data-role]').forEach((el) => (el.onclick = () => showRole(el.dataset.role)));
  $('#clanNew') && ($('#clanNew').onclick = openClanCreate);
  $('#contactAdmin') && ($('#contactAdmin').onclick = contactAdmin);
  $('#promoGo') && ($('#promoGo').onclick = () => { const c = $('#promoIn').value.trim(); if (c) send({ type: 'promoRedeem', code: c }); });
  a.querySelectorAll('[data-mwarn]').forEach((el) => (el.onclick = () => warnForm(el.dataset.mwarn, el.dataset.mname)));
  a.querySelectorAll('[data-avreset]').forEach((el) => (el.onclick = () => { if (confirm('Сбросить аватарку игрока?')) send({ type: 'avatarReset', id: el.dataset.avreset }); }));
  a.querySelectorAll('[data-spect]').forEach((el) => (el.onclick = () => send({ type: 'spectate', id: el.dataset.spect })));
  a.querySelectorAll('[data-tk]').forEach((el) => (el.onclick = () => openStaffTicket(el.dataset.tk)));
  a.querySelectorAll('[data-mytk]').forEach((el) => (el.onclick = () => openMyTicket(el.dataset.mytk)));
  $('#tkNew') && ($('#tkNew').onclick = () => send({ type: 'ticketCreate', subject: $('#tkSubj').value, text: $('#tkText').value }));
  a.querySelectorAll('[data-setrole]').forEach((el) => (el.onclick = () => roleForm(el.dataset.setrole)));
  a.querySelectorAll('[data-rup]').forEach((el) => (el.onclick = () => roleStep(el.dataset.rup, 1)));
  a.querySelectorAll('[data-rdown]').forEach((el) => (el.onclick = () => roleStep(el.dataset.rdown, -1)));
  a.querySelectorAll('[data-redit]').forEach((el) => (el.onclick = () => roleEditForm(el.dataset.redit)));
  a.querySelectorAll('[data-rdel]').forEach((el) => (el.onclick = () => { if (confirm('Удалить роль? Все с этой ролью будут сняты из команды.')) send({ type: 'roleDelete', id: el.dataset.rdel }); }));
  $('#roleNew') && ($('#roleNew').onclick = () => roleEditForm(null));
  $('#teamFindGo') && ($('#teamFindGo').onclick = () => { S.admQ = $('#teamFind').value; send({ type: 'adminFind', q: S.admQ }); });
  a.querySelectorAll('[data-adt]').forEach((el) => (el.onclick = () => { S.admTab = el.dataset.adt; render(); }));
  $('#admFindGo') && ($('#admFindGo').onclick = () => { S.admQ = $('#admFind').value; send({ type: 'adminFind', q: S.admQ }); });
  $('#admFind') && ($('#admFind').onkeydown = (e) => { if (e.key === 'Enter') $('#admFindGo').click(); });
  a.querySelectorAll('[data-admtop]').forEach((el) => (el.onclick = () => adminTopupForm(el.dataset.admtop)));
  a.querySelectorAll('[data-admbonus]').forEach((el) => (el.onclick = () => adminBonusForm(el.dataset.admbonus)));
  a.querySelectorAll('[data-pwreset]').forEach((el) => (el.onclick = () => { if (confirm('Сбросить пароль игроку? Старый перестанет работать.')) send({ type: 'adminPwReset', id: el.dataset.pwreset }); }));
  $('#promoNew') && ($('#promoNew').onclick = () => send({ type: 'adminPromoCreate', code: $('#pCode').value, coins: Number($('#pCoins').value), uses: Number($('#pUses').value), days: Number($('#pDays').value) }));
  a.querySelectorAll('[data-pdel]').forEach((el) => (el.onclick = () => { if (confirm('Удалить промокод ' + el.dataset.pdel + '?')) send({ type: 'adminPromoDelete', code: el.dataset.pdel }); }));
  a.querySelectorAll('[data-pcopy]').forEach((el) => (el.onclick = () => { navigator.clipboard?.writeText(el.dataset.pcopy); toast('Промокод скопирован'); }));
  $('#installStrip') && ($('#installStrip').onclick = installApp);
  $('#installBtn') && ($('#installBtn').onclick = installApp);
  a.querySelectorAll('[data-prof]').forEach((el) => (el.onclick = () => { if (el.dataset.prof !== S.me.id) send({ type: 'profileOf', id: el.dataset.prof }); }));
  a.querySelectorAll('[data-nyt]').forEach((el) => (el.onclick = () => { S.nyTab = el.dataset.nyt; if (S.nyTab === 'trees') send({ type: 'trees' }); render(); }));
  a.querySelectorAll('.tslot').forEach((el) => (el.onclick = () => treeSlotPicker(el.dataset.slot)));
  a.querySelectorAll('[data-paint]').forEach((el) => (el.onclick = () => send({ type: 'treePaint', paint: el.dataset.paint })));
  a.querySelectorAll('[data-dig]').forEach((el) => (el.onclick = () => send({ type: 'dig', cell: Number(el.dataset.dig) })));
  a.querySelectorAll('[data-like]').forEach((el) => (el.onclick = (e) => { e.stopPropagation(); send({ type: 'treeLike', id: el.dataset.like }); }));
  a.querySelectorAll('[data-treeof]').forEach((el) => (el.onclick = () => { if (el.dataset.treeof !== S.me.id) send({ type: 'profileOf', id: el.dataset.treeof }); }));
  a.querySelectorAll('[data-claim]').forEach((el) => (el.onclick = () => send({ type: 'taskClaim', id: el.dataset.claim })));
  $('#questClaim') && ($('#questClaim').onclick = () => send({ type: 'questClaim' }));
  $('#spinBtn') && ($('#spinBtn').onclick = () => { if (S.spinning) return; S.spinning = true; $('#spinBtn').disabled = true; send({ type: 'spin' }); });
  $('#cDep') && ($('#cDep').onclick = () => send({ type: 'clanDeposit', amount: Number($('#cDepSum').value) }));
  a.querySelectorAll('[data-cgift]').forEach((el) => (el.onclick = () => {
    const g = S.shop.gifts.find((x) => x.id === el.dataset.cgift);
    if (confirm(`Подарить всем «${g.name}» из казны за ${g.price * S.clans.mine.members.length} коинов?`)) send({ type: 'clanGiftAll', item: g.id });
  }));
  a.querySelectorAll('[data-mban]').forEach((el) => (el.onclick = () => { if (confirm('Забанить игрока?')) send({ type: 'ban', id: el.dataset.mban, days: Number(el.dataset.days), reason: 'жалобы игроков' }); }));
  a.querySelectorAll('[data-dismiss]').forEach((el) => (el.onclick = () => send({ type: 'dismiss', id: el.dataset.dismiss })));
  a.querySelectorAll('[data-unban]').forEach((el) => (el.onclick = () => send({ type: 'unban', id: el.dataset.unban })));
  $('#clanLeave') && ($('#clanLeave').onclick = () => { if (confirm('Выйти из клана?')) send({ type: 'clanLeave' }); });
  $('#createBtn') && ($('#createBtn').onclick = openCreate);
  $('#refreshBtn') && ($('#refreshBtn').onclick = () => send({ type: 'tables' }));
  $('#mediaSetBtn') && ($('#mediaSetBtn').onclick = () => mediaSettings());
  $('#musicProf') && ($('#musicProf').onclick = () => { Music.toggle(); render(); });
  $('#delAcc') && ($('#delAcc').onclick = () => {
    modal(`<div class="m-title">Удалить аккаунт?</div>
      <p class="muted">Будут навсегда удалены: профиль, коины, рейтинг, подарки, рамки, друзья, переписка и твоя аватарка. Восстановить будет нельзя.</p>
      <p class="muted">Чтобы подтвердить, напиши <b class="nt">DELETE</b>:</p>
      <input id="delConfirm" maxlength="10" autocomplete="off" autocapitalize="characters">
      <div class="row"><button class="btn ghost" data-close>Отмена</button><button class="btn danger" id="delGo">Удалить навсегда</button></div>`);
    $('#delGo').onclick = () => send({ type: 'deleteAccount', confirm: $('#delConfirm').value });
  });
  $('#avUpload') && ($('#avUpload').onclick = () => $('#avFile').click());
  $('#avFile') && ($('#avFile').onchange = (e) => { const f = e.target.files[0]; if (f) uploadAvatar(f); e.target.value = ''; });
  $('#pSave') && ($('#pSave').onclick = () => { send({ type: 'profile', name: $('#pName').value }); toast('Сохранено'); });
  $('#tgLink') && ($('#tgLink').onclick = () => send({ type: 'webLogin' }));
  $('#pwSave') && ($('#pwSave').onclick = () => {
    const np = $('#pwNew').value;
    if (np.length < 6) return toast('Пароль: от 6 до 64 символов', true);
    send({ type: 'pwSet', login: $('#pwLogin') ? $('#pwLogin').value.trim() : undefined, old: $('#pwOld') ? $('#pwOld').value : undefined, password: np });
  });
  $('#logout') && ($('#logout').onclick = () => {
    if (!confirm(S.me.tg || S.me.hasPw ? 'Выйти из аккаунта?' : 'Выйти? Без сохранённого входа аккаунт не восстановить.')) return;
    localStorage.removeItem('mafia_token'); location.reload();
  });
}

// своя аватарка: обрезаем по центру до квадрата 256×256 и сжимаем прямо в браузере
function uploadAvatar(file) {
  if (!/^image\//.test(file.type)) return toast('Выбери картинку', true);
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = () => {
    URL.revokeObjectURL(url);
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - side) / 2, sy = (img.naturalHeight - side) / 2.6;   // чуть выше центра — там обычно лицо
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(img, sx, Math.max(0, sy), side, side, 0, 0, 256, 256);
    let q = 0.86, data = c.toDataURL('image/jpeg', q);
    while (data.length > 180000 && q > 0.4) { q -= 0.1; data = c.toDataURL('image/jpeg', q); }
    send({ type: 'avatarUpload', data });
    toast('Загружаем…');
  };
  img.onerror = () => { URL.revokeObjectURL(url); toast('Не удалось открыть картинку', true); };
  img.src = url;
}

function viewMod() {
  const M = S.mod;
  if (!can('reports')) return '<div class="empty">Нет доступа</div>';
  if (!M) return '<div class="empty">Загрузка…</div>';
  const R = { nude: 'Непристойное на камере', abuse: 'Оскорбления', cheat: 'Нечестная игра', spam: 'Спам', other: 'Другое' };
  return `<div class="section-title">Открытые жалобы (${M.reports.length}) <button class="link" data-tab="mod">обновить</button></div>
    ${M.reports.length ? M.reports.map((r) => `<div class="report">
      <div class="rep-top"><div class="av-sm">${av(r.target.avatar, 34)}</div><div class="ri-main"><b>${esc(r.target.name)}</b>${r.target.tg ? ' · @' + esc(r.target.tg) : ''}<div class="ri-sub">жалоб всего: ${r.target.reports}</div></div></div>
      <div><span class="mk bad">${R[r.reason]}</span> от ${esc(r.from.name)} · ${new Date(r.t).toLocaleString(window.LOCALE || 'ru')}${r.table ? ' · ' + esc(r.table) : ''}</div>
      ${r.note ? `<div class="muted">«${esc(r.note)}»</div>` : ''}
      <div class="row">${can('warn') ? `<button class="btn small" data-mwarn="${r.target.id}" data-mname="${esc(r.target.name)}">Предупредить</button>` : ''}${can('warn') && String(r.target.avatar).startsWith('u:') ? `<button class="btn small" data-avreset="${r.target.id}">Сбросить аватар</button>` : ''}${can('ban') ? `<button class="btn small danger" data-mban="${r.target.id}" data-days="1">Бан 1 д</button><button class="btn small danger" data-mban="${r.target.id}" data-days="7">7 д</button>` : ''}${can('banLong') ? `<button class="btn small danger" data-mban="${r.target.id}" data-days="-1">Навсегда</button>` : ''}<button class="btn small ghost" data-dismiss="${r.id}">Отклонить</button></div>
    </div>`).join('') : '<div class="empty">Жалоб нет</div>'}
    <div class="section-title">Забаненные (${M.banned.length})</div>
    ${M.banned.map((b) => `<div class="top-row"><div class="av-sm">${av(b.avatar, 34)}</div><div class="tr-name">${esc(b.name)}<div class="ri-sub">${b.until === -1 ? 'навсегда' : 'до ' + new Date(b.until).toLocaleDateString(window.LOCALE || 'ru')} · ${esc(b.reason || '')}</div></div>${can('unban') ? `<button class="btn small" data-unban="${b.id}">Разбанить</button>` : ''}</div>`).join('') || '<div class="empty">Никого</div>'}`;
}

// ---------- Ёлка: рулетка, задания, квест ----------
function viewNY() {
  S.nyTab = S.nyTab || 'tree';
  const seg = `<div class="seg big">${[['tree', 'Моя ёлка'], ['trees', 'Ёлки игроков'], ['wheel', 'Рулетка']].map(([id, l]) => `<button class="${S.nyTab === id ? 'on' : ''}" data-nyt="${id}">${l}</button>`).join('')}</div>`;
  if (S.nyTab === 'tree') return seg + viewMyTree();
  if (S.nyTab === 'trees') return seg + viewTrees();
  return seg + viewWheel();
}

function countdownLong(ts) { const ms = Math.max(0, ts - Date.now()); const d = Math.floor(ms / 86400000); return d ? `${d} дн. ${Math.floor(ms / 3600000) % 24} ч` : `${Math.floor(ms / 3600000)} ч ${Math.floor(ms / 60000) % 60} мин`; }

function viewMyTree() {
  const T = S.tree;
  if (!T) return '<div class="empty">Загрузка…</div>';
  const t = T.tree, cat = T.catalog;
  const inv = cat.decor.filter((d) => t.inv[d.id] > 0);
  const rar = { common: 'обычная', rare: 'редкая', legendary: 'легендарная' };
  return `
    <div class="tree-head">
      <div><div class="ny-kicker">Ивент «Наряди ёлку»</div><div class="cup-title">${T.active ? 'До финала ' + countdownLong(T.until) : 'Ивент завершён'}</div></div>
      <div class="tree-score"><b>${t.score}</b><span>очков${T.place ? ' · ' + T.place + ' место' : ''}</span></div>
    </div>
    <div class="tree-stage">${ART.tree(t, 280, T.active)}<div class="tree-likes">♥ ${t.likes}</div></div>
    <div class="ri-sub center">Нажми на место на ёлке, чтобы повесить игрушку</div>
    <div class="section-title">Покраска</div>
    <div class="paints">${cat.paints.map((p) => { const has = t.paints.includes(p.id); const c = ART.PAINT[p.id]; return `<button class="paint ${t.paint === p.id ? 'on' : ''} ${has ? '' : 'locked'}" ${has ? `data-paint="${p.id}"` : ''} title="${esc(p.name)}"><i style="background:linear-gradient(160deg,${c[0]},${c[2]})"></i><small>${esc(p.name)}${has ? '' : ' ' + IC('lock', 10)}</small></button>`; }).join('')}</div>
    <div class="section-title">Поиск подарков <small class="muted">${T.dig.left} из 3 сегодня</small></div>
    <div class="dig-field">${Array.from({ length: 9 }, (_, i) => { const o = T.dig.opened[i]; return o === undefined ? `<button class="snow-pile" data-dig="${i}" ${T.dig.left ? '' : 'disabled'}></button>` : `<div class="snow-pile open">${o ? (o.startsWith('paint:') ? `<i class="paint-dot" style="background:${ART.PAINT[o.slice(6)][1]}"></i>` : ART.decor(o, 40)) : '<small>пусто</small>'}</div>`; }).join('')}</div>
    <div class="section-title">Мои игрушки</div>
    ${inv.length ? `<div class="gift-grid">${inv.map((d) => `<div class="gift-cell r-${d.rarity}">${ART.decor(d.id, 40)}<b>${esc(d.name)}</b><small>×${t.inv[d.id]} · ${rar[d.rarity]} · ${d.pts} очк.</small></div>`).join('')}</div>` : '<div class="empty small-empty">Игрушки выпадают за игры (победа — 2 шт.), задания и поиск подарков</div>'}
    <div class="section-title">Призы финала</div>
    <div class="prizes-tree">${cat.prizes.map((p) => `<div class="pt">${ART.badge(p.kind, 48)}<div><b>${p.places[0] === p.places[1] ? p.places[0] + ' место' : p.places[0] + '–' + p.places[1] + ' места'}</b><br><span>${esc(p.name)} · ${COIN(12)} ${p.coins.toLocaleString(window.LOCALE || 'ru')}</span></div></div>`).join('')}</div>
    <div class="hint">Очки = игрушки + краска + разнообразие (+3 за каждый вид) + лайки (+5). Ничего нельзя купить за деньги — только выиграть игрой.</div>`;
}

function viewTrees() {
  const L = S.trees;
  if (!L) { send({ type: 'trees' }); return '<div class="empty">Загрузка…</div>'; }
  if (!L.list.length) return '<div class="empty">Пока никто не нарядил ёлку — будь первым!</div>';
  return `<div class="trees-grid">${L.list.map((x, i) => `<div class="tree-card ${x.id === S.me.id ? 'mine' : ''}" data-treeof="${x.id}">
      <div class="tc-place">${i < 3 ? `<span class="medal m${i + 1}">${i + 1}</span>` : i + 1}</div>
      ${ART.tree(x.tree, 120)}
      <div class="tc-who">${vipName(x)}</div>
      <div class="tc-pts"><b>${x.tree.score}</b> очк.</div>
      ${x.id !== S.me.id ? `<button class="btn small ${L.liked.includes(x.id) ? '' : 'primary'}" data-like="${x.id}">♥ ${x.tree.likes}</button>` : `<span class="ri-sub">♥ ${x.tree.likes}</span>`}
    </div>`).join('')}</div>
    <div class="hint">Лайкай ёлки, которые нравятся: 1 лайк одной ёлке в день, до 10 лайков в день.</div>`;
}

function treeSlotPicker(slot) {
  const T = S.tree, t = T.tree, kind = slot === 'top' ? 'top' : slot[0];
  const cur = slot === 'top' ? t.top : kind === 'o' ? t.slots[+slot.slice(1)] : t.under[+slot.slice(1)];
  const items = T.catalog.decor.filter((d) => d.slot === kind && t.inv[d.id] > 0);
  const where = { top: 'верхушку', o: 'ветку', u: 'место под ёлкой' }[kind];
  modal(`<div class="m-title">Что повесить на ${where}?</div>
    ${items.length ? `<div class="gift-grid">${items.map((d) => `<button class="gift-cell r-${d.rarity}" data-put="${d.id}">${ART.decor(d.id, 44)}<b>${esc(d.name)}</b><small>×${t.inv[d.id]} · ${d.pts} очк.</small></button>`).join('')}</div>`
      : `<div class="empty small-empty">Нет подходящих игрушек. ${kind === 'top' ? 'Нужна «Звезда-верхушка» (легендарная).' : kind === 'u' ? 'Нужны подарки.' : ''} Играй и ищи подарки!</div>`}
    <div class="row">${cur ? '<button class="btn ghost" id="takeOff">Снять</button>' : ''}<button class="btn ghost" data-close>Закрыть</button></div>`);
  $('#modal').querySelectorAll('[data-put]').forEach((b) => (b.onclick = () => { send({ type: 'treePlace', slot, item: b.dataset.put }); closeModal(); }));
  $('#takeOff') && ($('#takeOff').onclick = () => { send({ type: 'treePlace', slot, item: null }); closeModal(); });
}

function onDig(m) {
  const cell = document.querySelector(`[data-dig="${m.cell}"]`);
  if (cell) cell.classList.add('digging');
  Music.ding();
  setTimeout(() => toast(m.found ? `Нашёл: ${m.found.name}!` : 'Здесь пусто… попробуй другой сугроб'), 350);
}

function viewWheel() {
  const me = S.me, R = S.shop.roulette, T = S.tasks;
  const spinLabel = me.freeSpin ? 'Крутить бесплатно' : me.spins ? `Крутить (билет ×${me.spins})` : IS_PLAY ? 'Бесплатный спин — завтра' : `Крутить за ${R.spinPrice}`;
  const spinOff = IS_PLAY && !me.freeSpin && !me.spins;
  const q = T ? T.quest : null;
  return `
    <div class="ny-hero ny-big"><div class="ny-hero-txt"><div class="ny-kicker">С Новым 2027 годом!</div><div class="ny-title">Новогодняя ёлка</div><div class="ny-sub">Рулетка, задания и подарки</div></div>${ART.sticker('tree', 64)}</div>
    <div class="section-title">Новогодняя рулетка</div>
    <div class="wheel-box">
      <div class="wheel-pointer"></div>
      <div id="wheel" style="transform:rotate(${S.wheelAngle || 0}deg)">${ART.wheel(R.prizes, 280)}</div>
      <button class="btn ${me.freeSpin ? 'gold' : 'primary'} wide" id="spinBtn" ${spinOff ? 'disabled' : ''}>${me.freeSpin || spinOff ? '' : COIN(16)} ${spinLabel}</button>
      <div class="ri-sub center">1 бесплатный спин каждый день. Билеты дают за задания.</div>
    </div>
    <div class="section-title">Задания на сегодня</div>
    ${T ? T.list.map((t) => `<div class="task ${t.claimed ? 'done' : ''}">
      <div class="task-main"><b>${esc(t.text)}</b><div class="lvl-bar"><i style="width:${Math.round((t.progress / t.goal) * 100)}%"></i></div>
        <small>${t.progress}/${t.goal} · награда ${COIN(12)} ${t.coins}${t.spins ? ' + спин' : ''}</small></div>
      ${t.claimed ? '<span class="vip-mini">ГОТОВО</span>' : t.progress >= t.goal ? `<button class="btn small gold" data-claim="${t.id}">Забрать</button>` : ''}
    </div>`).join('') : '<div class="empty">Загрузка…</div>'}
    ${q ? `<div class="section-title">Новогодний квест</div>
    <div class="quest">
      <div class="quest-frame frame-santa">${av(me.avatar, 64)}</div>
      <div class="task-main"><b>${esc(q.title)}</b><div class="lvl-bar gold"><i style="width:${Math.min(100, Math.round((q.games / q.goal) * 100))}%"></i></div>
        <small>${Math.min(q.games, q.goal)}/${q.goal} игр · награда: рамка «Дед Мороз» (не продаётся)</small></div>
      ${q.claimed ? '<span class="vip-mini">ПОЛУЧЕНО</span>' : q.games >= q.goal ? '<button class="btn small gold" id="questClaim">Забрать</button>' : ''}
    </div>` : ''}`;
}

function onSpin(m) {
  const n = S.shop.roulette.prizes.length, seg = 360 / n;
  const target = 360 - (m.index * seg + seg / 2);           // сектор под стрелку сверху
  const base = Math.ceil((S.wheelAngle || 0) / 360) * 360 + 360 * 5;
  S.wheelAngle = base + target;
  const w = $('#wheel');
  if (w) { w.style.transition = 'transform 4s cubic-bezier(.17,.67,.2,1)'; w.style.transform = `rotate(${S.wheelAngle}deg)`; }
  Music.ding();
  setTimeout(() => {
    S.spinning = false;
    modal(`<div class="notice">${ART.sticker('gift', 70)}<div class="m-title">Твой приз</div><p class="win-text">${esc(m.text)}</p><button class="btn gold wide" data-close>Ура!</button></div>`);
    send({ type: 'tasks' });
  }, 4200);
}

// ---------- Подарки ----------
function badgeShelf(badges) {
  if (!badges || !badges.length) return '';
  return `<div class="section-title">Эмблемы</div><div class="badges">${badges.map((b) => `<div class="badge-cell">${ART.badge(b.kind, 60)}<small>${esc(b.name)}</small></div>`).join('')}</div>`;
}
function giftShelf(gifts, count) {
  if (!gifts || !gifts.length) return `<div class="section-title">Подарки</div><div class="empty small-empty">Пока нет подарков</div>`;
  return `<div class="section-title">Подарки <small class="muted">${count || gifts.length}</small></div>
    <div class="gift-shelf">${gifts.map((g) => `<div class="gift-cell" title="от ${esc(g.from)}">${String(g.g).startsWith('frame:') ? `<div class="mini-frame frame-${esc(g.g.slice(6))}"></div>` : ART.sticker(g.g, 40)}<small>${esc(g.from)}</small></div>`).join('')}</div>`;
}
function giftPicker(p) {
  const sh = S.shop;
  modal(`<div class="m-title">Подарок для ${esc(p.name)}</div><p class="muted">У тебя ${COIN(14)} ${S.me.coins.toLocaleString(window.LOCALE || 'ru')}</p>
    <div class="gift-grid">${sh.gifts.map((g) => `<button class="gift-cell" data-g="${g.id}">${ART.sticker(g.id, 46)}<b>${esc(g.name)}</b><small>${COIN(11)} ${g.price}</small></button>`).join('')}</div>
    <div class="section-title">Или рамку</div>
    <div class="gift-grid">${sh.frames.map((f) => `<button class="gift-cell" data-g="frame:${f.id}"><div class="mini-frame frame-${f.id}"></div><b>${esc(f.name)}</b><small>${COIN(11)} ${f.price}</small></button>`).join('')}</div>
    <button class="btn ghost wide" data-close style="margin-top:12px">Закрыть</button>`);
  $('#modal').querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => { send({ type: 'giftSend', to: p.id, item: b.dataset.g }); closeModal(); }));
}
function showGiftIn(m) {
  const pic = String(m.item).startsWith('frame:') ? `<div class="mini-frame big frame-${esc(m.item.slice(6))}">${av(S.me.avatar, 70)}</div>` : ART.sticker(m.item, 90);
  modal(`<div class="notice gift-in">${pic}<div class="m-title">Тебе подарок!</div><p><b>${esc(m.from)}</b> дарит тебе ${esc(m.label)}</p><button class="btn gold wide" data-close>Спасибо!</button></div>`);
}
function showProfileOf(u) {
  modal(`<div class="profile-head"><div class="av-big frame-${u.frame || 'none'}">${av(u.avatar, 84)}</div><div class="pname">${vipName(u)}</div>
      ${u.clanTag ? `<div class="clan-tag big">[${esc(u.clanTag)}]</div>` : ''}<div class="ri-sub">Рейтинг ${u.rating} · ${u.wins} побед из ${u.games}</div></div>
    ${badgeShelf(u.badges)}
    ${u.tree && u.tree.score ? `<div class="section-title">Ёлка · ${u.tree.score} очк.</div><div class="center">${ART.tree(u.tree, 170)}</div>` : ''}
    ${giftShelf(u.gifts, u.giftsCount)}
    <div class="row"><button class="btn ghost" data-close>Закрыть</button><button class="btn gold" id="pgGift">${IC('gift', 16)} Подарить</button></div>`);
  $('#pgGift').onclick = () => giftPicker(u);
}
function clanDecor(level, size = 24) {
  const id = ['', '', 'ball', 'tree', 'star', 'deer'][Math.min(5, level)] || '';
  return id ? `<span class="clan-decor">${ART.sticker(id, size)}</span>` : '';
}

// ---------- Реакции за столом ----------
function showReact(from, r) {
  const t = S.table; if (!t) return;
  const p = t.players.find((x) => x.id === from);
  S.feed.push({ chat: true, reaction: r, name: p ? p.name : '', admin: p && p.admin });
  renderFeed();
  const tile = document.querySelector(`.tile[data-id="${from}"]`);
  if (!tile) return;
  const el = document.createElement('div');
  el.className = 'fly-react'; el.innerHTML = ART.sticker(r, 54);
  tile.appendChild(el);
  setTimeout(() => el.remove(), 1800);
}

function installIcon() { return `<img src="icon-192.png" alt="" class="app-ico">`; }

// один раз после входа предложим установить (не в установленном приложении)
function maybeOfferInstall() {
  if (IS_STANDALONE || localStorage.getItem('mc_install_offered') || localStorage.getItem('mc_installed')) return;
  localStorage.setItem('mc_install_offered', '1');
  setTimeout(() => {
    if (S.table || !$('#modal').classList.contains('hidden')) return;
    modal(`<div class="notice">${installIcon().replace('app-ico', 'app-ico big')}<div class="m-title">Установи Mafia Cup</div>
      <p class="muted">Иконка на экране — заходи в игру в одно касание, даже без Telegram. Аккаунт, коины и ёлка — те же.</p>
      <button class="btn gold wide" id="ioGo">Установить</button><button class="btn ghost wide" data-close style="margin-top:8px">Позже</button></div>`);
    $('#ioGo').onclick = () => { closeModal(); installApp(); };
  }, 2500);
}

async function installApp() {
  if (IS_STANDALONE) return toast('Приложение уже установлено');
  // Android, Chrome/Edge на ПК — системное окно установки
  if (installEvt) {
    installEvt.prompt();
    const r = await installEvt.userChoice.catch(() => ({}));
    if (r.outcome === 'accepted') localStorage.setItem('mc_installed', '1');
    installEvt = null; render();
    return;
  }
  // внутри Telegram установить нельзя — откроем сайт в браузере с тем же аккаунтом
  if (IN_TG) {
    const canTgIcon = TGA.addToHomeScreen && TGA.isVersionAtLeast && TGA.isVersionAtLeast('8.0');
    modal(`<div class="notice">${installIcon().replace('app-ico', 'app-ico big')}<div class="m-title">Установка из браузера</div>
      <p class="muted">Внутри Telegram приложение не ставится. Нажми кнопку — игра откроется в ${IS_IOS ? 'Safari' : 'браузере'} уже с твоим аккаунтом, там нажми «Установить».</p>
      <button class="btn gold wide" id="ioDl">Скачать приложение</button>
      <button class="btn wide" id="ioBrowser" style="margin-top:8px">Открыть в браузере</button>
      ${canTgIcon ? '<button class="btn wide" id="ioTg" style="margin-top:8px">Или иконка Telegram-версии на экран</button>' : ''}
      <button class="btn ghost wide" data-close style="margin-top:8px">Закрыть</button></div>`);
    $('#ioBrowser').onclick = () => { send({ type: 'loginCode' }); closeModal(); };
    $('#ioDl').onclick = () => { TGA.openLink(location.origin + '/download'); closeModal(); };
    $('#ioTg') && ($('#ioTg').onclick = () => { try { TGA.addToHomeScreen(); } catch (e) {} closeModal(); });
    return;
  }
  // iPhone / iPad: только вручную через «Поделиться»
  if (IS_IOS) {
    const safari = /Safari/.test(UA) && !/CriOS|FxiOS|EdgiOS|YaBrowser/.test(UA);
    modal(`<div class="m-title">Установка на iPhone</div>
      ${safari ? '' : '<p class="warn">Открой эту страницу в <b>Safari</b> — в других браузерах iPhone установка может не работать.</p>'}
      <a class="btn gold wide" href="/download/MafiaCup.mobileconfig">Скачать на iPhone</a>
      <p class="muted small-note">Потом: Настройки → «Профиль загружен» → «Установить». Или вручную:</p>
      <div class="ios-steps">
        <div class="ios-step"><span class="num">1</span><div>Нажми <b>«Поделиться»</b> внизу экрана</div><div class="ios-ic">${iosShareIcon()}</div></div>
        <div class="ios-step"><span class="num">2</span><div>Пролистай и выбери <b>«На экран „Домой“»</b></div><div class="ios-ic">${IC('plus', 26)}</div></div>
        <div class="ios-step"><span class="num">3</span><div>Нажми <b>«Добавить»</b> — иконка Mafia Cup появится на экране</div><div class="ios-ic">${installIcon()}</div></div>
      </div>
      <p class="muted">При первом запуске войди через Telegram — аккаунт тот же.</p>
      <button class="btn gold wide" data-close>Понятно</button>
      <div class="ios-arrow">↓</div>`);
    return;
  }
  // другие браузеры (Firefox, Яндекс и т.д.)
  modal(`<div class="m-title">Установка приложения</div>
    ${IS_ANDROID ? '<a class="btn gold wide" href="/download">Скачать приложение для Android</a><p class="muted small-note">Или через меню браузера:</p>' : ''}
    <div class="ios-steps">
      <div class="ios-step"><span class="num">1</span><div>Открой меню браузера <b>⋮</b> (справа вверху)</div></div>
      <div class="ios-step"><span class="num">2</span><div>Выбери <b>«Установить приложение»</b> или <b>«Добавить на главный экран»</b></div></div>
      <div class="ios-step"><span class="num">3</span><div>Подтверди — иконка Mafia Cup появится на экране / рабочем столе</div></div>
    </div>
    <p class="muted">Лучше всего установка работает в Chrome, Edge и Samsung Internet.</p>
    <button class="btn gold wide" data-close>Понятно</button>`);
}
function iosShareIcon() {
  return `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#4ea8ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v8h14v-8"/></svg>`;
}

// ---------- Команда: роли ----------
function warnForm(id, name) {
  modal(`<div class="m-title">Предупреждение: ${esc(name)}</div><p class="muted">Игрок увидит причину. 3 предупреждения за 30 дней — автобан на 1 день.</p>
    <div class="sheet">${['Оскорбления в чате или голосом', 'Непристойное на камере', 'Подсказки / слив ролей', 'Срыв игры, уход посреди партии', 'Спам / реклама'].map((r, i) => `<label class="radio"><input type="radio" name="wr" value="${r}" ${i ? '' : 'checked'}> ${r}</label>`).join('')}</div>
    <input id="wOther" maxlength="120" placeholder="Или своя причина">
    <div class="row"><button class="btn ghost" data-close>Отмена</button><button class="btn danger" id="wGo">Выдать предупреждение</button></div>`);
  $('#wGo').onclick = () => { const reason = $('#wOther').value.trim() || $('#modal').querySelector('[name=wr]:checked').value; send({ type: 'warn', id, reason }); closeModal(); };
}
function viewTeam() {
  const L = S.staffL;
  if (!L) return '<div class="empty">Загрузка…</div>';
  const found = S.admFound || [];
  const canSet = (r) => !r || L.assignable.includes(r);
  return `
    <div class="hint" style="margin-top:0">Ты можешь назначать: ${L.assignable.length ? L.assignable.map((r) => `<b>${ROLE_NAMES[r]}</b>`).join(', ') : 'никого'}.</div>
    <div class="row"><input id="teamFind" placeholder="Найти игрока: ник, @telegram, ID" value="${esc(S.admQ || '')}"><button class="btn primary" id="teamFindGo">Найти</button></div>
    ${found.length ? `<div class="top-list" style="margin-top:10px">${found.map((x) => `<div class="adm-user"><div class="av-sm">${av(x.avatar, 38)}</div><div class="tr-name">${vipName(x)}<div class="ri-sub">${x.tg ? '@' + esc(x.tg) + ' · ' : ''}${x.role ? ROLE_NAMES[x.role] : 'игрок'} · предупр. ${x.warnings}/3</div></div>${x.role !== 'owner' && canSet(x.role) && L.assignable.length ? `<button class="btn small gold" data-setrole="${x.id}">Роль</button>` : ''}</div>`).join('')}</div>` : ''}
    <div class="section-title">Команда (${L.members.length})</div>
    ${L.members.length ? `<div class="top-list">${L.members.map((x) => `<div class="adm-user">
      <div class="av-sm">${av(x.avatar, 38)}${x.online ? '<i class="online-dot"></i>' : ''}</div>
      <div class="tr-name">${vipName(x)}<div class="ri-sub">${x.roleName}${x.tg ? ' · @' + esc(x.tg) : ''}</div>
        <div class="ri-sub">${x.role === 'sup' || x.role === 'cur_sup' ? `ответов: ${x.answered} · закрыто: ${x.closed}` : x.role === 'inv' || x.role === 'cur_inv' ? `предупреждений выдано: ${x.warnsGiven}` : `ответов: ${x.answered} · предупр.: ${x.warnsGiven}`}</div></div>
      <div class="adm-btns">${S.me.role === 'owner' ? `<button class="btn small ghost" data-rup="${x.id}" title="Повысить">▲</button><button class="btn small ghost" data-rdown="${x.id}" title="Понизить">▼</button>` : ''}${canSet(x.role) ? `<button class="btn small" data-setrole="${x.id}">Изменить</button>` : ''}</div>
    </div>`).join('')}</div>` : '<div class="empty small-empty">В команде пока никого — найди игрока выше и назначь роль</div>'}
    ${S.me.role === 'owner' ? ownerRolesView() : ''}
    ${L.log.length ? `<div class="section-title">Журнал команды</div>${L.log.map((l) => `<div class="log-row"><span><b>${esc(l.by)}</b> <small class="muted">(${ROLE_NAMES[l.role] || ''})</small>: ${esc(l.text)}</span><small>${new Date(l.t).toLocaleString(window.LOCALE || 'ru')}</small></div>`).join('')}` : ''}`;
}
const PERM_NAMES = { stats: 'Статистика', reports: 'Жалобы игроков', warn: 'Предупреждения', kick: 'Убирать со стола', mute: 'Отключать чат', ban: 'Бан до 7 дней', banLong: 'Бан навсегда', unban: 'Разбан', spectate: 'Наблюдать за столами', tickets: 'Отвечать на обращения', ticketsAll: 'Все обращения', staff: 'Видеть команду', staffLog: 'Журнал команды' };
const RANK_LEVELS = [[75, 'Высокий — выше кураторов'], [55, 'Средний — как кураторы'], [35, 'Базовый — как следователи'], [15, 'Низкий — ниже всех']];
function ownerRolesView() {
  const roles = Object.entries(S.roles || {}).filter(([, r]) => r.custom).sort((a, b) => b[1].rank - a[1].rank);
  return `<div class="section-title">Свои роли <button class="link" id="roleNew">+ создать</button></div>
    <div class="hint" style="margin-top:0">Создавай любые роли — менеджер, модератор, ведущий — и выбирай, что им можно. Назначить роль: найди игрока выше и нажми «Роль».</div>
    ${roles.length ? `<div class="top-list">${roles.map(([id, r]) => `<div class="adm-user"><div class="tr-name"><span class="admin-badge ${RB_COLOR[r.color] || 'rb-cur'} nt">${esc(r.badge || r.name)}</span> <b class="nt">${esc(r.name)}</b>
      <div class="ri-sub">${r.perms.length ? r.perms.map((p) => PERM_NAMES[p] || p).join(', ') : 'без прав (только значок)'}</div></div>
      <div class="adm-btns"><button class="btn small" data-redit="${id}">Изменить</button><button class="btn small danger" data-rdel="${id}">Удалить</button></div></div>`).join('')}</div>` : '<div class="empty small-empty">Своих ролей пока нет</div>'}`;
}
function roleEditForm(id) {
  const r = (id && S.roles[id]) || { name: '', badge: '', rank: 35, perms: ['reports', 'warn'], color: 'purple' };
  const all = (S.staffL && S.staffL.allPerms) || Object.keys(PERM_NAMES);
  modal(`<div class="m-title">${id ? 'Изменить роль' : 'Новая роль'}</div>
    <label class="lbl">Название</label><input id="reName" maxlength="30" placeholder="Например, Менеджер" value="${esc(r.name)}">
    <label class="lbl">Значок у ника (до 12 букв)</label><input id="reBadge" maxlength="12" placeholder="МЕНЕДЖЕР" value="${esc(r.badge || '')}">
    <label class="lbl">Уровень</label><select id="reRank">${RANK_LEVELS.map(([v, t]) => `<option value="${v}" ${Math.abs(r.rank - v) < 10 ? 'selected' : ''}>${t}</option>`).join('')}</select>
    <label class="lbl">Цвет значка</label><div class="color-pick">${Object.keys(RB_COLOR).map((c) => `<label><input type="radio" name="reColor" value="${c}" ${r.color === c ? 'checked' : ''}><span class="admin-badge ${RB_COLOR[c]}">Aa</span></label>`).join('')}</div>
    <label class="lbl">Что можно этой роли</label>
    <div class="perm-list">${all.map((p) => `<label class="check"><input type="checkbox" value="${p}" ${r.perms.includes(p) ? 'checked' : ''}> <span>${PERM_NAMES[p] || p}</span></label>`).join('')}</div>
    <div class="row"><button class="btn ghost" data-close>Отмена</button><button class="btn primary" id="reSave">Сохранить</button></div>`);
  $('#reSave').onclick = () => {
    const perms = [...$('#modal').querySelectorAll('.perm-list input:checked')].map((i) => i.value);
    const color = ($('#modal').querySelector('[name=reColor]:checked') || {}).value || 'purple';
    send({ type: 'roleSave', id, name: $('#reName').value, badge: $('#reBadge').value, rank: Number($('#reRank').value), perms, color });
    closeModal();
  };
}
// повысить/понизить на одну ступень (только владелец)
function roleStep(id, dir) {
  const x = (S.staffL.members || []).find((y) => y.id === id); if (!x) return;
  const rk = (r) => S.roles[r]?.rank || 0, cur = rk(x.role);
  const pool = (S.staffL.assignable || []).filter((r) => (dir > 0 ? rk(r) > cur : rk(r) < cur));
  let next = null;
  if (pool.length) {
    const target = dir > 0 ? Math.min(...pool.map(rk)) : Math.max(...pool.map(rk));
    const tier = pool.filter((r) => rk(r) === target);
    const BR = { inv: 'cur_inv', sup: 'cur_sup', cur_inv: 'inv', cur_sup: 'sup' };   // ветки: следователи и поддержка
    next = tier.includes(BR[x.role]) ? BR[x.role] : tier[0];
  }
  if (dir > 0 && !next) return toast('Выше уже некуда — это самая высокая роль');
  const text = next ? `${x.name}: «${ROLE_NAMES[x.role]}» → «${ROLE_NAMES[next]}»?` : `Снять ${x.name} с роли?`;
  if (confirm(text)) send({ type: 'staffSet', id, role: next || null });
}
function roleForm(id) {
  const L = S.staffL;
  const x = [...(S.admFound || []), ...L.members].find((y) => y.id === id); if (!x) return;
  modal(`<div class="m-title">Роль: ${esc(x.name)}</div><p class="muted">Сейчас: ${x.role ? ROLE_NAMES[x.role] : 'игрок'}</p>
    <div class="sheet">${L.assignable.map((r) => `<button class="btn wide ${x.role === r ? 'gold' : ''}" data-pick="${r}">${ROLE_NAMES[r]}</button>`).join('')}
    ${x.role ? '<button class="btn danger wide" data-pick="">Снять с роли</button>' : ''}</div>
    <button class="btn ghost wide" data-close>Отмена</button>`);
  $('#modal').querySelectorAll('[data-pick]').forEach((b) => (b.onclick = () => {
    const r = b.dataset.pick;
    if (confirm(r ? `Назначить ${x.name}: «${ROLE_NAMES[r]}»?` : `Снять ${x.name} с роли?`)) { send({ type: 'staffSet', id, role: r || null }); closeModal(); send({ type: 'adminFind', q: S.admQ || '' }); }
  }));
}
function viewLiveGames() {
  const L = S.live || [];
  return `<div class="hint" style="margin-top:0">Зайди за стол невидимым наблюдателем: видишь камеры, слышишь игроков, читаешь все чаты (включая мафию) и видишь роли. Игроки видят значок «👁 модерация наблюдает».</div>
    <div class="section-title">Столы сейчас (${L.length}) <button class="link" data-tab="admin">обновить</button></div>
    ${L.length ? L.map((t) => `<div class="table-card"><div class="tc-icon">${IC('users', 20)}</div><div class="tc-main"><div class="tc-name">${esc(t.name)}</div>
      <div class="tc-sub">${t.status === 'lobby' ? 'лобби' : (PHASE[t.phase] || '') + (t.day ? ' · день ' + t.day : '')} · ${t.count}/${t.max} игроков${t.spectators ? ' · 👁 ' + t.spectators : ''}${t.reports ? ` · <b class="r-mafia">жалоб: ${t.reports}</b>` : ''}</div></div>
      <button class="btn small primary" data-spect="${t.id}">Наблюдать</button></div>`).join('') : '<div class="empty">Сейчас никто не играет</div>'}`;
}

// ---------- Обращения: сотрудники ----------
const TK_ST = { open: ['Новое', 'st-open'], progress: ['В работе', 'st-prog'], closed: ['Закрыто', 'st-closed'] };
function viewStaffTickets() {
  const T = S.stTk;
  if (!T) return '<div class="empty">Загрузка…</div>';
  return `<div class="hint" style="margin-top:0">Ответы уходят игроку от имени <b>«Администрация Mafia Cup»</b> — в игру и в Telegram.${T.all ? ' Ты видишь все обращения и кто их ведёт.' : ''}</div>
    ${T.list.length ? T.list.map((t) => `<div class="ticket-row ${t.waiting ? 'waiting' : ''}" data-tk="${t.id}">
      <div class="tr-name"><b><span class="nt">${esc(t.subject)}</span></b><div class="ri-sub">${esc(t.userName || '?')}${t.userTg ? ' · @' + esc(t.userTg) : ''} · ${new Date(t.updated).toLocaleString(window.LOCALE || 'ru')}${T.all && t.assigneeName ? ' · ведёт: ' + esc(t.assigneeName) : ''}</div></div>
      <span class="tk-st ${TK_ST[t.status][1]}">${t.waiting ? 'Ждёт ответа' : TK_ST[t.status][0]}</span></div>`).join('') : '<div class="empty">Обращений нет</div>'}`;
}
function openStaffTicket(id) { S.openTicket = id; refreshTicketModal(true); }
function refreshTicketModal(force) {
  const t = (S.stTk?.list || []).find((x) => x.id === S.openTicket);
  if (!t) return;
  if (!force && $('#modal').classList.contains('hidden')) { S.openTicket = null; return; }
  const draft = $('#stReply')?.value || '';
  modal(`<div class="m-title"><span class="nt">${esc(t.subject)}</span></div><div class="ri-sub">${esc(t.userName)}${t.userTg ? ' · @' + esc(t.userTg) : ''} · ${TK_ST[t.status][0]}${t.assigneeName ? ' · ведёт ' + esc(t.assigneeName) : ''}</div>
    <div class="tk-chat">${t.msgs.map((x) => `<div class="tk-msg ${x.from}"><div class="nt">${esc(x.text)}</div><small>${x.from === 'staff' ? 'Администрация' + (x.staffName ? ' (' + esc(x.staffName) + ')' : '') : esc(t.userName)} · ${new Date(x.t).toLocaleString(window.LOCALE || 'ru')}</small></div>`).join('')}</div>
    ${t.status !== 'closed' ? `<textarea id="stReply" rows="3" maxlength="1500" placeholder="Ответ от имени администрации…">${esc(draft)}</textarea>
    <div class="row">${!t.assignee ? '<button class="btn" id="stTake">Взять себе</button>' : ''}<button class="btn ghost" id="stClose">Закрыть</button><button class="btn primary" id="stSend">Ответить</button></div>` : '<div class="ri-sub center">Обращение закрыто</div>'}
    <button class="btn ghost wide" data-close style="margin-top:8px">Назад</button>`);
  const c = $('.tk-chat'); if (c) c.scrollTop = c.scrollHeight;
  $('#stTake') && ($('#stTake').onclick = () => send({ type: 'ticketTake', id: t.id }));
  $('#stClose') && ($('#stClose').onclick = () => { if (confirm('Закрыть обращение?')) send({ type: 'ticketClose', id: t.id }); });
  $('#stSend') && ($('#stSend').onclick = () => { const v = $('#stReply').value.trim(); if (v) { $('#stReply').value = ''; send({ type: 'staffReply', id: t.id, text: v }); } });
}

// ---------- Поддержка: игрок ----------
function viewSupport() {
  const L = S.myTk;
  return `<div class="support-hero">${IC('chat', 30)}<div><b>Поддержка Mafia Cup</b><br><span>Вопрос, проблема с оплатой, жалоба на игрока — напиши, администрация ответит здесь и в Telegram.</span></div></div>
    <div class="donate-card">
      <b>Новое обращение</b>
      <input id="tkSubj" maxlength="60" placeholder="Тема: например, не пришли коины">
      <textarea id="tkText" rows="4" maxlength="1000" placeholder="Опиши подробно, что случилось"></textarea>
      <button class="btn primary wide" id="tkNew">Отправить</button>
    </div>
    <div class="section-title">Мои обращения</div>
    ${!L ? '<div class="empty">Загрузка…</div>' : L.length ? L.map((t) => `<div class="ticket-row" data-mytk="${t.id}"><div class="tr-name"><b><span class="nt">${esc(t.subject)}</span></b><div class="ri-sub">${new Date(t.updated).toLocaleString(window.LOCALE || 'ru')} · сообщений: ${t.msgs.length}</div></div>
      <span class="tk-st ${TK_ST[t.status][1]}">${t.msgs[t.msgs.length - 1].from === 'staff' && t.status !== 'closed' ? 'Есть ответ' : TK_ST[t.status][0]}</span></div>`).join('') : '<div class="empty small-empty">Обращений пока нет</div>'}`;
}
function openMyTicket(id) {
  S.openMyTicket = id;
  const t = (S.myTk || []).find((x) => x.id === id); if (!t) return;
  const draft = $('#myReply')?.value || '';
  modal(`<div class="m-title"><span class="nt">${esc(t.subject)}</span></div><div class="ri-sub">${TK_ST[t.status][0]}</div>
    <div class="tk-chat">${t.msgs.map((x) => `<div class="tk-msg ${x.from}"><div class="nt">${esc(x.text)}</div><small>${x.from === 'staff' ? 'Администрация Mafia Cup' : 'Ты'} · ${new Date(x.t).toLocaleString(window.LOCALE || 'ru')}</small></div>`).join('')}</div>
    <textarea id="myReply" rows="3" maxlength="1000" placeholder="${t.status === 'closed' ? 'Написать снова — обращение откроется' : 'Твой ответ…'}">${esc(draft)}</textarea>
    <div class="row">${t.status !== 'closed' ? '<button class="btn ghost" id="myClose">Вопрос решён</button>' : ''}<button class="btn primary" id="mySend">Отправить</button></div>
    <button class="btn ghost wide" data-close style="margin-top:8px">Назад</button>`);
  const c = $('.tk-chat'); if (c) c.scrollTop = c.scrollHeight;
  $('#modal').onclick = (e) => { if (e.target.hasAttribute('data-close')) { closeModal(); S.openMyTicket = null; } };
  $('#mySend').onclick = () => { const v = $('#myReply').value.trim(); if (v) { $('#myReply').value = ''; send({ type: 'ticketReply', id, text: v }); } };
  $('#myClose') && ($('#myClose').onclick = () => send({ type: 'ticketClose', id }));
}

// ---------- Связь с админом ----------
function contactAdmin() {
  const u = S.adminContact;
  if (!u) return toast('Админ ещё не указал свой Telegram — напиши боту @' + (S.bot || 'MafiaqavBOT'), true);
  openTgLink('https://t.me/' + u);
}
function payProblem(text) {
  modal(`<div class="notice"><div class="m-title">${esc(text || 'Оплата не прошла')}</div>
    <p class="muted">Напиши администратору в Telegram — договоритесь о другом способе оплаты. После оплаты он пополнит счёт вручную, и ты получишь значок спонсора 💵</p>
    <button class="btn tg wide" id="pfContact">${IC('chat', 18)} Написать администратору</button><button class="btn ghost wide" data-close style="margin-top:8px">Закрыть</button></div>`);
  $('#pfContact').onclick = () => { closeModal(); contactAdmin(); };
}

// ---------- Админ-панель ----------
function viewAdmin() {
  if (!S.me.role) return '<div class="empty">Нет доступа</div>';
  const tabs = [['stats', 'Статистика', can('stats')], ['tickets', 'Обращения', can('tickets')], ['games', 'Игры', can('spectate')], ['mod', 'Жалобы', can('reports')],
    ['team', 'Команда', can('staff') || can('all')], ['money', 'Пополнение', can('all')], ['promo', 'Промокоды', can('all')]].filter((x) => x[2]);
  if (!tabs.length) return `<div class="empty">У роли «${esc(ROLE_NAMES[S.me.role] || '')}» пока нет прав в админ-панели</div>`;
  if (!tabs.some((x) => x[0] === S.admTab)) S.admTab = tabs[0][0];
  const seg = `<div class="seg big scroll">${tabs.map(([id, l]) => `<button class="${S.admTab === id ? 'on' : ''}" data-adt="${id}">${l}</button>`).join('')}</div>`;
  const head = `<div class="admin-head">${IC('clan', 22)}<b>Админ-панель</b><span class="admin-badge ${ROLE_BADGE[S.me.role][1]}">${ROLE_NAMES[S.me.role]}</span><button class="link" data-tab="admin">обновить</button></div>`;
  if (S.admTab === 'mod') return head + seg + viewMod();
  if (S.admTab === 'tickets') return head + seg + viewStaffTickets();
  if (S.admTab === 'games') return head + seg + viewLiveGames();
  if (S.admTab === 'team') return head + seg + viewTeam();
  if (S.admTab === 'promo') return head + seg + admPromoView();
  if (S.admTab === 'money') return head + seg + admMoneyView();
  const A = S.adm;
  if (!A) return head + seg + '<div class="empty">Загрузка…</div>';
  const max = Math.max(1, ...A.last7.map((d) => d.games));
  const card = (v, l, cls = '') => `<div class="stat ${cls}"><b>${v}</b><span>${l}</span></div>`;
  return head + seg + `
    <div class="stat-grid">
      ${card(A.users, 'всего игроков')}${card(A.online, 'онлайн сейчас', 'green')}${card(A.inGame, 'играют сейчас', 'green')}
      ${card(A.newToday, 'новых сегодня')}${card(A.new7, 'новых за 7 дней')}${card(A.playedEver, 'хоть раз играли')}
      ${card(A.gamesToday, 'игр сегодня')}${card(A.games7, 'игр за 7 дней')}${card(A.gamesTotal, 'игр всего')}
      ${A.money ? card('$' + A.revenueCrypto, 'крипта', 'gold') + card('$' + A.revenueManual, 'вручную', 'gold') : card(A.ticketsOpen, 'открытых обращений') + card(A.staffCount, 'в команде')}${card(A.donors, 'спонсоров', 'gold')}
      ${card(A.vip, 'Premium')}${card(A.clans, 'кланов')}${card(A.tables, 'столов открыто')}
      ${card(A.reportsOpen, 'жалоб', A.reportsOpen ? 'red' : '')}${card(A.banned, 'в бане')}${card(A.coins.toLocaleString(window.LOCALE || 'ru'), 'коинов у игроков')}
    </div>
    <div class="section-title">Игры за 7 дней</div>
    <div class="bars">${A.last7.map((d) => `<div class="bar"><i style="height:${Math.round((d.games / max) * 100)}%"></i><b>${d.games}</b><small>${d.day}</small><em>+${d.newUsers}</em></div>`).join('')}</div>
    <div class="ri-sub">Под столбиками — новые игроки за день</div>
    ${A.payments.length ? `<div class="section-title">Последние ручные пополнения</div>${A.payments.map((p) => `<div class="log-row"><b>${esc(p.name || '?')}</b> $${p.usd} → ${p.coins} коинов<small>${new Date(p.t).toLocaleString(window.LOCALE || 'ru')}${p.note ? ' · ' + esc(p.note) : ''}</small></div>`).join('')}` : ''}
    <div class="section-title">Журнал действий админа</div>
    ${A.log.length ? A.log.map((l) => `<div class="log-row">${esc(l.text)}<small>${new Date(l.t).toLocaleString(window.LOCALE || 'ru')}</small></div>`).join('') : '<div class="empty small-empty">Пока пусто</div>'}`;
}
function admMoneyView() {
  const list = S.admFound || [];
  return `
    <div class="hint" style="margin-top:0">
      <b>Пополнение</b> — игрок перевёл тебе деньги (Telegram, карта и т.д.). Укажи сумму в долларах: он получит коины (${S.shop.donate.coinsPerUsd} за $1), <b>значок спонсора 💵</b> и место в топе спонсоров.<br>
      <b>Бонус</b> — просто коины в подарок, без значка спонсора.
    </div>
    <div class="row"><input id="admFind" placeholder="Ник, логин, @telegram или Telegram ID" value="${esc(S.admQ || '')}"><button class="btn primary" id="admFindGo">Найти</button></div>
    <div class="top-list" style="margin-top:12px">${list.map((x) => `<div class="adm-user">
      <div class="av-sm">${av(x.avatar, 40)}</div>
      <div class="tr-name">${vipName(x)}<div class="ri-sub">${x.tg ? '@' + esc(x.tg) + ' · ' : ''}${x.login ? 'логин <span class="nt">' + esc(x.login) + '</span> · ' : ''}ID ${x.tgId || '—'} · ${x.coins.toLocaleString(window.LOCALE || 'ru')} коинов · ${x.games} игр${x.donatedUsd ? ' · спонсор $' + x.donatedUsd : ''}${x.banned ? ' · В БАНЕ' : ''}</div></div>
      <div class="adm-btns"><button class="btn small gold" data-admtop="${x.id}">Пополнить</button><button class="btn small" data-admbonus="${x.id}">Бонус</button>${x.login && ['owner', 'head'].includes(S.me.role) ? `<button class="btn small ghost" data-pwreset="${x.id}">Сбросить пароль</button>` : ''}</div>
    </div>`).join('') || (S.admQ ? '<div class="empty small-empty">Никого не найдено</div>' : '')}</div>`;
}
function adminTopupForm(id) {
  const x = (S.admFound || []).find((y) => y.id === id); if (!x) return;
  const rate = S.shop.donate.coinsPerUsd;
  modal(`<div class="m-title">Пополнение: ${esc(x.name)}</div>
    <p class="muted">Игрок получит коины и значок спонсора. Сумма попадёт в топ спонсоров.</p>
    <label class="lbl">Сколько заплатил, $</label><input id="tuUsd" type="number" min="0.01" step="0.01" placeholder="например, 5">
    <label class="lbl">Коинов (пусто = ${rate} за $1)</label><input id="tuCoins" type="number" min="1" placeholder="авто">
    <label class="lbl">Заметка (необязательно)</label><input id="tuNote" maxlength="80" placeholder="например, перевод на карту">
    <div class="ri-sub" id="tuCalc"></div>
    <div class="row"><button class="btn ghost" data-close>Отмена</button><button class="btn gold" id="tuGo">Пополнить</button></div>`);
  const calc = () => { const u = Number($('#tuUsd').value) || 0, c = Number($('#tuCoins').value) || Math.floor(u * rate); $('#tuCalc').textContent = u ? `Игрок получит ${c.toLocaleString(window.LOCALE || 'ru')} коинов и +$${u} в спонсорах` : ''; };
  $('#tuUsd').oninput = calc; $('#tuCoins').oninput = calc;
  $('#tuGo').onclick = () => {
    const usd = Number($('#tuUsd').value); if (!usd) return toast('Укажи сумму', true);
    if (!confirm(`Пополнить ${x.name} на $${usd}?`)) return;
    send({ type: 'adminTopup', id, usd, coins: Number($('#tuCoins').value) || 0, note: $('#tuNote').value }); closeModal();
  };
}
function adminBonusForm(id) {
  const x = (S.admFound || []).find((y) => y.id === id); if (!x) return;
  modal(`<div class="m-title">Бонус: ${esc(x.name)}</div>
    <p class="muted">Просто коины, без значка спонсора. Минус — списать.</p>
    <label class="lbl">Коинов</label><input id="bnCoins" type="number" placeholder="например, 500">
    <label class="lbl">За что (игрок увидит)</label><input id="bnNote" maxlength="80" placeholder="например, победа в конкурсе">
    <div class="row"><button class="btn ghost" data-close>Отмена</button><button class="btn primary" id="bnGo">Начислить</button></div>`);
  $('#bnGo').onclick = () => { const c = Number($('#bnCoins').value); if (!c) return toast('Укажи количество', true); send({ type: 'adminBonus', id, coins: c, note: $('#bnNote').value }); closeModal(); };
}
function admPromoView() {
  const L = S.admPromos || [];
  return `
    <div class="donate-card">
      <b>Новый промокод</b><span class="ri-sub">Даёт коины, но не даёт значок спонсора</span>
      <div class="row"><input id="pCode" maxlength="20" placeholder="Код (пусто — случайный)" style="text-transform:uppercase"><input id="pCoins" type="number" min="1" placeholder="Коинов"></div>
      <div class="row"><input id="pUses" type="number" min="1" placeholder="Сколько активаций" value="10"><input id="pDays" type="number" min="0" placeholder="Дней (0 — без срока)" value="7"></div>
      <button class="btn gold wide" id="promoNew">Создать промокод</button>
    </div>
    <div class="section-title">Промокоды (${L.length})</div>
    ${L.length ? L.map((p) => { const exp = p.until && Date.now() > p.until, full = p.used >= p.uses; return `<div class="promo-item ${exp || full ? 'off' : ''}">
      <div class="tr-name"><b class="promo-code" data-pcopy="${esc(p.code)}">${esc(p.code)}</b><div class="ri-sub">${p.coins} коинов · ${p.used}/${p.uses} активаций · ${p.until ? (exp ? 'истёк' : 'до ' + new Date(p.until).toLocaleDateString(window.LOCALE || 'ru')) : 'без срока'}</div></div>
      <button class="btn small ghost" data-pdel="${esc(p.code)}">Удалить</button></div>`; }).join('') : '<div class="empty small-empty">Промокодов пока нет</div>'}`;
}

function showRole(r) {
  modal(`<div class="role-modal">${ART.roleCard(r, 170)}<div class="m-title">${ROLE[r].name}</div><p class="muted">${ROLE[r].desc}</p><button class="btn wide" data-close>Понятно</button></div>`);
}

function confirmBuy(id) {
  const sh = S.shop;
  const item = [...sh.frames, ...sh.roleCards, ...sh.vip].find((x) => x.id === id);
  if (!item) return;
  modal(`<div class="m-title">${esc(item.name)}</div><p class="muted">Цена: ${COIN(14)} ${item.price}. У тебя: ${COIN(14)} ${S.me.coins.toLocaleString(window.LOCALE || 'ru')}</p>
    <div class="row"><button class="btn ghost" data-close>Отмена</button><button class="btn gold" id="mBuy">Купить</button></div>`);
  $('#mBuy').onclick = () => { send({ type: 'buy', id }); closeModal(); };
}

function openCreate() {
  const vip = S.me.vip;
  const opts = [];
  for (let i = S.minPlayers || 4; i <= (S.maxPlayers || 12); i++) opts.push(i);
  modal(`<div class="m-title">Открыть стол</div>
    <label class="lbl">Название</label><input id="cName" maxlength="30" placeholder="Стол ${esc(S.me.name)}">
    <label class="lbl">Максимум игроков</label>
    <select id="cMax">${opts.map((n) => `<option ${n === 10 ? 'selected' : ''}>${n}</option>`).join('')}</select>
    <label class="lbl">Пароль ${vip ? '' : '(только Premium)'}</label>
    <input id="cPass" maxlength="20" placeholder="${vip ? 'без пароля — открытый стол' : 'Доступно с Premium'}" ${vip ? '' : 'disabled'}>
    <label class="check opt-check"><input type="checkbox" id="cReveal"> <span>Показывать роль убитых и выгнанных<br><small class="muted">Если выключено — роль выбывшего не видна до конца игры</small></span></label>
    <div class="row"><button class="btn ghost" data-close>Отмена</button><button class="btn primary" id="cGo">Открыть</button></div>`);
  $('#cGo').onclick = () => {
    send({ type: 'create', name: $('#cName').value, max: Number($('#cMax').value), password: $('#cPass').value, revealRoles: $('#cReveal').checked });
    closeModal();
  };
}

function askPassword(id) {
  modal(`<div class="m-title">Закрытый стол</div><input id="jPass" placeholder="Пароль" maxlength="20">
    <div class="row"><button class="btn ghost" data-close>Отмена</button><button class="btn primary" id="jGo">Войти</button></div>`);
  $('#jGo').onclick = () => { send({ type: 'join', id, password: $('#jPass').value }); closeModal(); };
}

function onInvoice(m) {
  if (m.url) {
    modal(`<div class="m-title">${m.kind === 'donate' ? 'Донат' : 'Оплата'} $${m.usdt}</div><p class="muted">Откроется Crypto Bot — плати USDT, TON, BTC или другой криптой. После оплаты ${m.coins.toLocaleString(window.LOCALE || 'ru')} коинов придут автоматически (до 15 секунд).</p>
      <div class="row"><button class="btn ghost" data-close>Закрыть</button><button class="btn primary" id="payGo">Оплатить</button></div>`);
    $('#payGo').onclick = () => { openTgLink(m.url); closeModal(); };
  } else {
    modal(`<div class="m-title">Тестовая оплата</div><p class="muted">Crypto Bot ещё не подключён на сервере. Это тестовый режим: нажми, чтобы зачислить ${m.coins.toLocaleString(window.LOCALE || 'ru')} коинов без денег.</p>
      <div class="row"><button class="btn ghost" data-close>Отмена</button><button class="btn primary" id="devPay">Зачислить (тест)</button></div>`);
    $('#devPay').onclick = () => { send({ type: 'devPaid', id: m.id }); closeModal(); };
  }
}

function showNotice(text) {
  modal(`<div class="notice">${IC('gift', 54, 'gift-ic')}<div class="m-title">Подарок от Mafia Cup</div><p>${esc(text)}</p><button class="btn gold wide" data-close>Забрать</button></div>`);
}

// ======================= Игровой экран =======================
function onTable(t) {
  const first = !S.table;
  const prev = S.table;
  S.table = t;
  S.timeOffset = t.now - Date.now();
  if (first) { S.feed = []; S.chatOpen = false; S.unread = 0; S.donMode = false; }
  // новые события лога в ленту
  const lastT = prev ? Math.max(0, ...prev.log.map((l) => l.t)) : 0;
  for (const l of t.log) if (!prev || l.t > lastT) S.feed.push({ sys: true, text: l.text, t: l.t });
  if (prev && prev.phase !== t.phase) { S.donMode = false; if (t.phase === 'roles') { vibrate(200); S.dealUntil = Date.now() + 2500; setTimeout(() => { const ms = dealCards(); S.dealUntil = Date.now() + ms; setTimeout(() => S.table && renderOverlay(), ms + 30); }, 60); } if (t.phase === 'speech' && t.speaker === S.me.id) { vibrate([100, 60, 100]); toast('Твоя речь!'); } if (t.phase === 'defense' && t.speaker === S.me.id) { vibrate([100, 60, 100]); toast('Твоё оправдание!'); } }
  if (first || !$('#game')) renderGame(); else { updateGame(); renderFeed(); }
  RTC.sync(t);
}
function vibrate(p) {
  try {
    if (IN_TG && TGA.HapticFeedback) { Array.isArray(p) ? TGA.HapticFeedback.notificationOccurred('success') : TGA.HapticFeedback.impactOccurred(p > 100 ? 'heavy' : 'light'); return; }
    navigator.vibrate && navigator.vibrate(p);
  } catch (e) {}
}

function renderGame() {
  setTimeout(syncBackButton, 0);
  app().innerHTML = `
    <div id="game" class="game">
      <header class="g-head">
        <button class="icon-btn" id="gLeave" title="Выйти">${IC('back', 20)}</button>
        <div class="g-title"><div id="gName"></div><div id="gPhase" class="g-phase"></div></div>
        <div id="gTimer" class="g-timer"></div>
        <button class="icon-btn" id="gLayout" title="Вид стола"></button>
        <button class="icon-btn" id="gJournal" title="Журнал">📜</button>
      </header>
      <div id="banner" class="banner"></div>
      <div id="stage" class="stage"><div id="felt" class="felt"><div class="felt-deck"><i></i><i></i><i></i></div><div class="felt-logo">MAFIA CUP</div></div><div id="grid" class="grid"></div></div>
      <div id="actions" class="actions"></div>
      <div id="feedWrap" class="feed-wrap">
        <div id="feed" class="feed"></div>
        <form id="chatForm" class="chat-form"><input id="chatIn" maxlength="200" placeholder="Сообщение…" autocomplete="off"><button class="btn small">➤</button></form>
      </div>
      <div class="g-bottom">
        <button class="ctl" id="cMic">${IC('mic', 22)}</button>
        <button class="ctl" id="cCam">${IC('cam', 22)}</button>
        <button class="ctl" id="cFlip">${IC('flip', 22)}</button>
        <button class="ctl" id="cReact">${IC('smile', 22)}</button>
        <button class="ctl" id="cSet" title="Камера и микрофон">⚙</button>
        <button class="ctl" id="cChat">${IC('chat', 22)}<span id="unread" class="unread"></span></button>
      </div>
      <div id="reactBar" class="react-bar hidden">${ART.REACTIONS.map((r) => `<button data-react="${r}">${ART.sticker(r, 36)}</button>`).join('')}
      </div>
      <div id="overlay"></div>
    </div>`;
  $('#gLeave').onclick = () => {
    if (S.table.spectator) { send({ type: 'spectateStop' }); leaveCleanup(); S.tab = 'admin'; render(); return; }
    const inGame = S.table.status === 'game' && S.table.players.find((p) => p.id === S.me.id)?.alive;
    if (inGame && !confirm('Выйти из игры? Ты выбываешь из партии.')) return;
    send({ type: 'leave' }); leaveCleanup(); render();
  };
  $('#gJournal').onclick = () => journalModal();
  $('#gLayout').onclick = () => { S.layout = S.layout === 'grid' ? 'round' : 'grid'; try { localStorage.setItem('mc_layout', S.layout); } catch (e) {} renderGrid(); };
  if (window.ResizeObserver) { if (S.stageRO) S.stageRO.disconnect(); S.stageRO = new ResizeObserver(() => layoutStage()); S.stageRO.observe($('#stage')); }
  $('#chatForm').onsubmit = (e) => { e.preventDefault(); const v = $('#chatIn').value.trim(); if (v) send({ type: 'chat', text: v }); $('#chatIn').value = ''; };
  $('#cMic').onclick = () => { S.myMicOff = !S.myMicOff; RTC.applyLocal(); updateControls(); };
  $('#cCam').onclick = () => { S.myCamOff = !S.myCamOff; RTC.applyLocal(); updateControls(); };
  $('#cFlip').onclick = () => RTC.flip();
  $('#cReact').onclick = () => $('#reactBar').classList.toggle('hidden');
  $('#cSet').onclick = () => mediaSettings();
  document.querySelectorAll('[data-react]').forEach((b) => (b.onclick = () => { send({ type: 'react', r: b.dataset.react }); $('#reactBar').classList.add('hidden'); }));
  $('#cChat').onclick = () => { S.chatOpen = !S.chatOpen; S.unread = 0; $('#feedWrap').classList.toggle('open', S.chatOpen); renderFeed(); };
  updateGame();
  renderFeed();
}

const RNAME = { mafia: 'Мафия', don: 'Дон', doctor: 'Доктор', sheriff: 'Шериф', civilian: 'Мирный' };
function balanceSummary(t) {
  const b = t.balance; if (!b) return '';
  const n = Math.max(t.players.length, t.minPlayers || 4);
  const civ = Math.max(0, n - b.mafia - (b.doctor ? 1 : 0) - (b.sheriff ? 1 : 0));
  const parts = [];
  if (b.don) parts.push('Дон'); const m = b.mafia - (b.don ? 1 : 0); if (m > 0) parts.push(m > 1 ? `Мафия ×${m}` : 'Мафия');
  if (b.doctor) parts.push('Доктор'); if (b.sheriff) parts.push('Шериф'); if (civ) parts.push(civ > 1 ? `Мирные ×${civ}` : 'Мирный');
  const st = t.settings || {};
  return `<b>Роли на ${n} игроков:</b> ${parts.join(', ')}${st.balanceMode === 'custom' ? ' <small>(свой баланс)</small>' : ''}
    <div class="ri-sub">${st.revealRoles ? 'Роли выбывших видны' : 'Роли выбывших скрыты'} · ${st.openVote ? 'открытое голосование' : 'голоса видны после итога'} · ${st.mafiaNight ? 'ночью мафия видит друг друга' : 'ночью камеры у всех выключены'}</div>`;
}
function tableSettingsModal() {
  const t = S.table, st = t.settings || {}, cb = st.customBalance || t.balance || { mafia: 1, don: false, doctor: true, sheriff: true };
  modal(`<div class="m-title">Настройки стола</div>
    <label class="lbl">Баланс ролей</label>
    <div class="seg"><button class="${st.balanceMode !== 'custom' ? 'on' : ''}" data-bm="classic">Классический</button><button class="${st.balanceMode === 'custom' ? 'on' : ''}" data-bm="custom">Свой</button></div>
    <div id="tsCustom" class="ts-custom ${st.balanceMode === 'custom' ? '' : 'hidden'}">
      <div class="row"><span>Мафия (вместе с Доном)</span><div class="stepper"><button class="btn small" data-mf="-1">−</button><b id="tsMafia">${cb.mafia}</b><button class="btn small" data-mf="1">+</button></div></div>
      <label class="check"><input type="checkbox" id="tsDon" ${cb.don ? 'checked' : ''}> <span>Дон мафии</span></label>
      <label class="check"><input type="checkbox" id="tsDoc" ${cb.doctor ? 'checked' : ''}> <span>Доктор</span></label>
      <label class="check"><input type="checkbox" id="tsSher" ${cb.sheriff ? 'checked' : ''}> <span>Шериф</span></label>
      <div class="ri-sub">Мафии всегда меньше, чем остальных — иначе игра закончится сразу.</div>
    </div>
    <label class="check opt-check"><input type="checkbox" id="tsReveal" ${st.revealRoles ? 'checked' : ''}> <span>Показывать роль убитых и выгнанных</span></label>
    <label class="check opt-check"><input type="checkbox" id="tsOpen" ${st.openVote ? 'checked' : ''}> <span>Открытое голосование — видно, кто за кого голосует</span></label>
    <label class="check opt-check"><input type="checkbox" id="tsNight" ${st.mafiaNight ? 'checked' : ''}> <span>Ночью мафия видит и слышит друг друга (остальные — нет)</span></label>
    <div class="row"><button class="btn ghost" data-close>Отмена</button><button class="btn primary" id="tsSave">Сохранить</button></div>`);
  let mode = st.balanceMode === 'custom' ? 'custom' : 'classic';
  $('#modal').querySelectorAll('[data-bm]').forEach((b) => (b.onclick = () => { mode = b.dataset.bm; $('#modal').querySelectorAll('[data-bm]').forEach((x) => x.classList.toggle('on', x === b)); $('#tsCustom').classList.toggle('hidden', mode !== 'custom'); }));
  $('#modal').querySelectorAll('[data-mf]').forEach((b) => (b.onclick = () => { const el = $('#tsMafia'); el.textContent = Math.max(1, Math.min(5, Number(el.textContent) + Number(b.dataset.mf))); }));
  $('#tsSave').onclick = () => {
    send({ type: 'tableSettings', balanceMode: mode, customBalance: { mafia: Number($('#tsMafia').textContent), don: $('#tsDon').checked, doctor: $('#tsDoc').checked, sheriff: $('#tsSher').checked },
      revealRoles: $('#tsReveal').checked, openVote: $('#tsOpen').checked, mafiaNight: $('#tsNight').checked });
    closeModal(); toast('Настройки сохранены');
  };
}
function journalModal() {
  const t = S.table, J = t.journal || [];
  const nm = (id) => { const p = t.players.find((x) => x.id === id); return p ? `<b class="nt">${esc(p.name)}</b>` : '?'; };
  const rl = (r) => (r ? ` <small class="muted">(${RNAME[r] || r})</small>` : '');
  const days = {};
  for (const e of J) (days[e.day] = days[e.day] || []).push(e);
  const html = Object.keys(days).sort((a, b) => b - a).map((d) => `<div class="jr-day"><div class="jr-h">День ${d}</div>${days[d].map((e) => e.type === 'vote'
    ? `<div class="jr-block"><div class="jr-t">🗳 ${e.round === 3 ? 'Выгнать или оставить?' : e.round === 2 ? 'Переголосование' : 'Голосование'}</div>${e.votes.map(([a, b]) => `<div class="jr-v">${nm(a)} → ${b === 'skip' ? '<i>воздержался</i>' : b === 'all' ? '<i>выгнать</i>' : b === 'none' ? '<i>оставить</i>' : b ? nm(b) : '<i>не голосовал</i>'}</div>`).join('')}
       <div class="jr-r">${e.out ? `Выгнали: ${nm(e.out)}${rl(e.role)}` : e.outs ? `Выгнали: ${e.outs.map((id, k) => nm(id) + rl(e.roles && e.roles[k])).join(', ')}` : e.tie ? `Ничья: ${e.tie.map(nm).join(', ')}` : 'Никого не выгнали'}</div></div>`
    : `<div class="jr-block"><div class="jr-t">🌙 Ночь</div><div class="jr-r">${e.killed ? `Убит(а): ${nm(e.killed)}${rl(e.role)}` : e.saved ? 'Доктор спас жертву' : 'Мафия никого не убила'}</div></div>`).join('')}</div>`).join('');
  modal(`<div class="m-title">Журнал игры</div><div class="journal">${html || '<div class="empty small-empty">Пока пусто — журнал заполнится после первого голосования</div>'}</div><button class="btn ghost wide" data-close>Закрыть</button>`);
}
function myPlayer() { return S.table.players.find((p) => p.id === S.me.id); }

function updateGame() {
  const t = S.table, me = myPlayer();
  $('#gName').innerHTML = esc(t.name) + (t.spectatorsCount && !t.spectator ? ' <span class="eye-mod" title="Модерация наблюдает">👁 модерация</span>' : '');
  const phase = t.status === 'lobby' ? `Лобби · ${t.players.length}/${t.max}` : `${PHASE[t.phase] || ''}${t.day ? ' · день ' + t.day : ''}`;
  $('#gPhase').textContent = phase;
  $('#game').classList.toggle('night', t.phase === 'night');
  $('#game').classList.toggle('lobby', t.status === 'lobby');
  const ci = $('#chatIn');
  if (ci) {
    const dead = t.status === 'game' && me && !me.alive;
    const ph = dead ? 'Пишешь выбывшим — живые не видят' : t.status === 'game' && t.phase === 'night' && (t.myRole === 'mafia' || t.myRole === 'don') && me && me.alive ? 'Чат мафии…' : 'Сообщение…';
    if (ci.placeholder !== ph) ci.placeholder = ph;
    ci.classList.toggle('dead-chat', dead);
  }
  renderBanner();
  renderGrid();
  renderActions();
  renderOverlay();
  updateControls();
  tick();
}

function renderBanner() {
  const t = S.table, b = $('#banner');
  let html = '';
  if (t.spectator) html = `👁 <b>Ты наблюдаешь как модератор.</b> Видишь роли и все чаты. Нажми на игрока для действий.`;
  else if (t.spectatorsCount && t.status !== 'lobby' && t.phase !== 'night') html = '';
  if (t.spectator) {} else if (t.status === 'lobby') {
    const need = Math.max(0, t.minPlayers - t.players.length);
    html = need ? `Ждём игроков: нужно ещё <b>${need}</b>. Камеры и микрофоны включены — общайтесь, пока ждёте. Выключить свои — кнопками внизу.` : `Можно начинать! ${t.hostId === S.me.id ? 'Нажми «Начать игру».' : 'Ждём создателя стола.'}`;
  } else if (t.phase === 'free') html = '<b>Балаган!</b> Микрофоны открыты у всех — спорьте и обсуждайте.';
  else if (t.phase === 'speech') { const p = t.players.find((x) => x.id === t.speaker); html = p ? (p.id === S.me.id ? '<b>Твоя речь.</b> Остальные молчат и слушают.' : `Говорит <b>${esc(p.name)}</b>. Остальные молчат.`) : ''; }
  else if (t.phase === 'defense') { const p = t.players.find((x) => x.id === t.speaker); html = p ? (p.id === S.me.id ? '<b>Твоё оправдание.</b> Объясни, почему ты не мафия. Остальные слушают.' : `Ничья! Оправдывается <b>${esc(p.name)}</b>. Остальные молчат.`) : ''; }
  else if (t.phase === 'vote' && t.voteRound === 2) html = `<b>Переголосование.</b> Выбери одного из игроков с ничьей: ${candNames(t)}. Проголосовали: ${t.votedCount || 0}`;
  else if (t.phase === 'vote') html = `Нажми на игрока, которого хочешь выгнать. Проголосовали: ${t.votedCount || 0}`;
  else if (t.phase === 'voteall') {
    const v = t.votes ? Object.values(t.votes) : null;
    const w = groupWord(t);
    html = `<b>Снова ничья:</b> ${candNames(t)}. Выгнать ${w} или оставить ${w}? Чтобы выгнать, нужно больше половины голосов.` +
      (v ? ` Выгнать: <b>${v.filter((x) => x === 'all').length}</b> · Оставить: <b>${v.filter((x) => x === 'none').length}</b>` : ` Проголосовали: ${t.votedCount || 0}`);
  }
  else if (t.phase === 'lastword') { const p = t.players.find((x) => x.id === t.eliminated); html = p ? (p.id === S.me.id ? '<b>Твоё последнее слово.</b> Микрофон открыт, остальные слушают.' : `Последнее слово — <b>${esc(p.name)}</b>. Остальные молчат.`) : ''; }
  else if (t.phase === 'night') html = nightText();
  else if (t.phase === 'morning') html = esc(t.log[t.log.length - 1]?.text || '');
  else if (t.status === 'ended') html = t.winner === 'mafia' ? '<b>Победила мафия!</b>' : '<b>Победили мирные!</b>';
  b.innerHTML = html;
  b.style.display = html ? '' : 'none';
}

// «обоих», «троих»… — о ком именно голосование при второй ничьей
function groupWord(t) {
  const n = (t.candidates || []).length;
  return { 2: 'обоих', 3: 'троих', 4: 'четверых', 5: 'пятерых', 6: 'шестерых' }[n] || 'всех';
}
function candNames(t) {
  return (t.candidates || []).map((id) => { const p = t.players.find((x) => x.id === id); return p ? `<b class="nt">${esc(p.name)}</b>` : ''; }).filter(Boolean).join(', ');
}

function nightText() {
  const t = S.table, me = myPlayer();
  if (!me || !me.alive) return 'Ночь. Ты выбыл и наблюдаешь.';
  const r = t.myRole;
  if (r === 'mafia' || r === 'don') {
    if (r === 'don' && S.donMode) return t.donCheck ? 'Проверка сделана — результат на карточке игрока.' : 'Выбери, кого проверить на шерифа.';
    return t.myNight ? 'Цель выбрана. Обсуди с мафией в чате.' : 'Выбери жертву. Мафия видит голоса друг друга.';
  }
  if (r === 'doctor') return t.myNight ? 'Ты выбрал, кого лечить.' : 'Выбери, кого вылечить этой ночью.';
  if (r === 'sheriff') return t.myNight ? 'Проверка сделана — результат на карточке игрока.' : 'Выбери, кого проверить.';
  return 'Город спит. Мирные ждут утра…';
}

// --- плитки игроков (видео-элементы не пересоздаём) ---
function renderGrid() {
  if (S.dtable) { if (typeof durakVideos === 'function') durakVideos(); return; }
  const t = S.table, grid = $('#grid');
  if (!grid) return;
  const n = t.players.length;
  grid.dataset.n = n;
  grid.className = 'grid ' + (n <= 2 ? 'g1' : n <= 4 ? 'g2' : n <= 9 ? 'g3' : 'g4');
  const ids = new Set(t.players.map((p) => p.id));
  for (const el of [...grid.children]) if (!ids.has(el.dataset.id)) el.remove();
  t.players.forEach((p, i) => {
    let tile = grid.querySelector(`[data-id="${p.id}"]`);
    if (!tile) {
      tile = document.createElement('div');
      tile.className = 'tile'; tile.dataset.id = p.id;
      // видео всегда без звука (так браузеры разрешают автозапуск), звук идёт через отдельный <audio>
      tile.innerHTML = `<video playsinline autoplay muted></video>${p.id === S.me.id ? '' : '<audio autoplay playsinline></audio>'}
        <div class="t-av"></div><div class="t-num"></div><div class="t-role"></div><div class="t-votes"></div>
        <div class="t-name"></div><div class="t-mic"></div><div class="t-dead">выбыл</div><div class="t-mark"></div><div class="t-hat"></div>`;
      tile.onclick = () => onTileClick(p.id);
      const v = tile.querySelector('video');
      const stream = p.id === S.me.id ? RTC.local : RTC.remoteStream(p.id);
      v.muted = true;
      if (stream) { v.srcObject = stream; v.play().catch(() => {}); }
    }
    if (grid.children[i] !== tile) grid.insertBefore(tile, grid.children[i] || null);
    updateTile(tile, p, i);
  });
  layoutStage();
}

// ---------- Стол: игроки сидят вокруг овального стола (или обычная сетка — переключатель в шапке) ----------
function layoutStage() {
  const stage = $('#stage'), grid = $('#grid'), felt = $('#felt');
  if (!stage || !grid || !S.table || S.dtable) return;
  const round = S.layout !== 'grid';
  stage.classList.toggle('round', round);
  const lb = $('#gLayout'); if (lb) lb.textContent = round ? '▦' : '◯';
  const tiles = [...grid.children];
  if (!round) { stage._lay = null; tiles.forEach((el) => { el.style.left = el.style.top = el.style.width = el.style.height = ''; }); return; }
  const W = stage.clientWidth, H = stage.clientHeight, n = tiles.length;
  if (!W || !H || !n) return;
  // я сижу внизу по центру, остальные — по кругу по часовой стрелке в порядке мест
  const meIdx = Math.max(0, S.table.players.findIndex((p) => p.id === S.me.id));
  const key = [W, H, tiles.map((el) => el.dataset.id).join(','), meIdx].join('|');
  if (stage._lay === key && !tiles.some((el) => !el.style.width)) return;   // ничего не поменялось — не пересчитываем
  stage._lay = key;
  // места расставляем равномерно по длине овала (а не по углу) — так на широком экране никто не толпится по краям
  const pos = (w, h) => {
    const a = Math.max(0, W / 2 - w / 2 - 4), b = Math.max(0, H / 2 - h / 2 - 4), M = 240;
    const P = [], L = [0];
    for (let j = 0; j <= M; j++) { const ang = Math.PI / 2 + (2 * Math.PI * j) / M; P.push([W / 2 + a * Math.cos(ang), H / 2 + b * Math.sin(ang)]); if (j) L.push(L[j - 1] + Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1])); }
    const total = L[M] || 1;
    return tiles.map((_, i) => {
      const k = (i - meIdx + n) % n, want = (total * k) / n;
      let j = 1; while (j < M && L[j] < want) j++;
      const f = (want - L[j - 1]) / ((L[j] - L[j - 1]) || 1);
      return [P[j - 1][0] + (P[j][0] - P[j - 1][0]) * f, P[j - 1][1] + (P[j][1] - P[j - 1][1]) * f];
    });
  };
  // самый крупный размер карточек, при котором соседи не налезают друг на друга
  let w = Math.min(W * 0.4, H * 0.3, 190), h, pts;
  for (; w > 44; w -= 3) {
    h = w * 1.25; pts = pos(w, h);
    let ok = true;
    for (let i = 0; i < n && ok; i++) for (let j = i + 1; j < n && ok; j++) {
      if (Math.abs(pts[i][0] - pts[j][0]) < w + 4 && Math.abs(pts[i][1] - pts[j][1]) < h + 4) ok = false;
    }
    if (ok) break;
  }
  h = w * 1.25; pts = pos(w, h);
  // на маленьком экране при большом столе карточки стали бы крошечными — тогда обычная сетка
  if (w < 56 && n > 8) { stage.classList.remove('round'); stage._lay = null; tiles.forEach((el) => { el.style.left = el.style.top = el.style.width = el.style.height = ''; }); return; }
  tiles.forEach((el, i) => { el.style.width = w + 'px'; el.style.height = h + 'px'; el.style.left = (pts[i][0] - w / 2) + 'px'; el.style.top = (pts[i][1] - h / 2) + 'px'; });
  const fw = Math.max(60, W - w * 1.5), fh = Math.max(50, H - h * 1.5);
  felt.style.width = fw + 'px'; felt.style.height = fh + 'px';
  felt.style.left = (W - fw) / 2 + 'px'; felt.style.top = (H - fh) / 2 + 'px';
}

// Раздача карт: карты разлетаются с центра стола к каждому игроку, потом твоя карта переворачивается
function dealCards() {
  const stage = $('#stage'), grid = $('#grid');
  if (!stage || !grid || matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
  const tiles = [...grid.children], sr = stage.getBoundingClientRect();
  const cx = sr.width / 2, cy = sr.height / 2, step = Math.min(140, 1400 / Math.max(1, tiles.length)), dur = 650;
  tiles.forEach((tile, i) => {
    const r = tile.getBoundingClientRect();
    const dx = r.left - sr.left + r.width / 2 - cx, dy = r.top - sr.top + r.height / 2 - cy;
    const c = document.createElement('div');
    c.className = 'deal-card'; c.style.left = cx + 'px'; c.style.top = cy + 'px';
    stage.appendChild(c);
    const rot = 300 + Math.round(Math.random() * 120);
    const an = c.animate([
      { transform: 'translate(-50%,-50%) scale(.7) rotate(0deg)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(.8) rotate(0deg)', opacity: 1, offset: 0.12 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1) rotate(${rot}deg)`, opacity: 1, offset: 0.8 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.4) rotate(${rot}deg)`, opacity: 0 },
    ], { duration: dur, delay: i * step, easing: 'cubic-bezier(.25,.8,.3,1)', fill: 'both' });
    an.onfinish = () => { c.remove(); tile.classList.add('dealt'); setTimeout(() => tile.classList.remove('dealt'), 500); };
  });
  vibrate(40);
  return tiles.length * step + dur;
}

function updateTile(tile, p, i) {
  const t = S.table;
  const isBlocked = (S.me.blocked || []).includes(p.id);
  const camOn = !isBlocked && t.cams.includes(p.id) && (p.id !== S.me.id || !S.myCamOff) && RTC.hasVideo(p.id);
  const speaking = t.speakers.includes(p.id);
  const avEl = tile.querySelector('.t-av');
  if (avEl.dataset.a !== p.avatar) { avEl.innerHTML = av(p.avatar, 64); avEl.dataset.a = p.avatar; }
  tile.querySelector('.t-num').textContent = i + 1;
  tile.querySelector('.t-name').innerHTML = `${p.clanTag ? `<small class="clan-tag">[${esc(p.clanTag)}]</small> ` : ''}${vipName(p)}${p.id === t.hostId && t.status === 'lobby' ? ' <small class="host">хост</small>' : ''}${p.connected ? '' : ' <small>нет связи</small>'}`;
  const r = p.role && ROLE[p.role];
  tile.querySelector('.t-role').innerHTML = r ? r.name : '';
  tile.querySelector('.t-role').className = 't-role r-' + (p.role || '');
  tile.querySelector('.t-role').style.display = r ? '' : 'none';
  tile.querySelector('.t-mic').innerHTML = IC(speaking ? 'mic' : 'micOff', 14, speaking ? 'live' : '');
  tile.className = 'tile frame-' + (p.frame || 'none') +
    (camOn ? ' cam-on' : '') + (p.alive ? '' : ' dead') + (p.id === S.me.id ? ' me' : '') +
    ((t.phase === 'speech' || t.phase === 'defense') && t.speaker === p.id ? ' speaker' : '') + (t.phase === 'lastword' && t.eliminated === p.id ? ' speaker' : '') +
    (t.candidates && t.candidates.includes(p.id) && ['defense', 'vote', 'voteall'].includes(t.phase) ? ' candidate' : '') +
    (isTargetable(p) ? ' targetable' : '') + (selectedTarget() === p.id ? ' selected' : '') +
    (r && (p.role === 'mafia' || p.role === 'don') && t.status === 'game' ? ' mafia-mate' : '') +
    (p.id !== S.me.id && p.connected && !t.spectator && RTC.linkBad(p.id) ? ' no-link' : '') +
    (p.id === S.me.id && RTC.local && !RTC.micReal() ? ' mic-dead' : '');
  // открытое голосование днём: за кого голосует игрок и сколько голосов у него
  const vEl = tile.querySelector('.t-votes');
  if (t.phase === 'vote' && t.votes) {
    const idx = (id) => t.players.findIndex((x) => x.id === id) + 1;
    const mine = t.votes[p.id], got = Object.values(t.votes).filter((x) => x === p.id).length;
    vEl.innerHTML = (mine ? `<span class="vt-out">${mine === 'skip' ? '✋' : '→ №' + idx(mine)}</span>` : '') + (got ? `<span class="vt-in">${got}</span>` : '');
  } else vEl.innerHTML = '';
  // голоса мафии ночью
  const marks = [];
  if (t.mafiaVotes) { const c = Object.values(t.mafiaVotes).filter((x) => x === p.id).length; if (c) marks.push(`<span class="mk kill">цель ×${c}</span>`); }
  if (t.checks) for (const c of t.checks) if (c.id === p.id) {
    if (c.mafia === true) marks.push('<span class="mk bad">МАФИЯ</span>');
    if (c.mafia === false) marks.push('<span class="mk good">мирный</span>');
    if (c.sheriff === true) marks.push('<span class="mk sher">ШЕРИФ</span>');
    if (c.sheriff === false) marks.push('<span class="mk">не шериф</span>');
  }
  if (t.phase === 'night' && t.lastHealed === p.id) marks.push('<span class="mk">лечил вчера</span>');
  tile.querySelector('.t-mark').innerHTML = marks.join('');
  const v = tile.querySelector('video');
  const stream = p.id === S.me.id ? RTC.local : RTC.remoteStream(p.id);
  v.muted = true;
  if (stream && v.srcObject !== stream) { v.srcObject = stream; v.play().catch(() => {}); }
  if (p.id !== S.me.id) {
    const au = tile.querySelector('audio');
    if (au) {
      if (stream && au.srcObject !== stream) au.srcObject = stream;
      const hear = speaking && !isBlocked;
      au.muted = !hear;
      if (hear && stream && au.paused) au.play().catch(() => RTC.needAudioUnlock());
    }
  }
  tile.classList.toggle('blocked', isBlocked);
}

function selectedTarget() {
  const t = S.table;
  if (t.phase === 'vote') return t.myVote;
  if (t.phase === 'night') return S.donMode ? t.donCheck : t.myNight;
  return null;
}

function isTargetable(p) {
  const t = S.table, me = myPlayer();
  if (!me || !me.alive || !p.alive || t.status !== 'game') return false;
  if (t.phase === 'vote') return p.id !== me.id && (!t.candidates || t.candidates.includes(p.id));
  if (t.phase === 'night') {
    const r = t.myRole;
    if (r === 'don' && S.donMode) return !t.donCheck && p.id !== me.id;
    if (r === 'mafia' || r === 'don') return !(p.role === 'mafia' || p.role === 'don');
    if (r === 'doctor') return p.id !== t.lastHealed;
    if (r === 'sheriff') return !t.myNight && p.id !== me.id;
  }
  return false;
}

function onTileClick(id) {
  if (id === S.me.id && RTC.local && !RTC.micReal()) return mediaSettings();
  const t = S.table;
  const p = t.players.find((x) => x.id === id);
  if (!p) return;
  if (!isTargetable(p)) { if (id !== S.me.id) playerSheet(p); return; }
  if (t.phase === 'vote') send({ type: 'vote', target: id });
  else if (t.phase === 'night') send({ type: S.donMode ? 'donCheck' : 'night', target: id });
  vibrate(30);
}

// Меню игрока: жалоба, блокировка, бан (для админа), убрать со стола (для хоста в лобби)
function playerSheet(p) {
  const t = S.table;
  const blocked = (S.me.blocked || []).includes(p.id);
  const canKick = t.status === 'lobby' && t.hostId === S.me.id;
  modal(`<div class="sheet-head"><div class="av-sm">${av(p.avatar, 44)}</div><div><div class="m-title">${esc(p.name)}</div><div class="ri-sub">Рейтинг ${p.rating || '—'}</div></div></div>
    <div class="sheet">
      ${canKick ? `<button class="btn wide" id="psKick">${IC('exit', 18)} Убрать со стола</button>` : ''}
      ${p.id !== S.me.id ? `<div class="row">${(S.friendIds || []).includes(p.id) ? `<button class="btn" id="psDm">${IC('chat', 18)} Написать</button>` : `<button class="btn" id="psFriend">${IC('users', 18)} В друзья</button>`}</div>` : ''}
      <button class="btn gold wide" id="psGift">${IC('gift', 18)} Подарить подарок</button>
      <button class="btn wide" id="psReport">${IC('lock', 18)} Пожаловаться</button>
      <button class="btn wide ${blocked ? '' : 'ghost'}" id="psBlock">${blocked ? 'Разблокировать' : 'Заблокировать (не видеть и не слышать)'}</button>
      ${can('warn') ? `<div class="section-title">Модерация</div>
        <div class="row"><button class="btn" id="psWarn">Предупредить</button>${can('kick') ? '<button class="btn" id="psSKick">Убрать со стола</button>' : ''}</div>
        <div class="row"><button class="btn" data-mute="30">Чат −30 мин</button><button class="btn" data-mute="120">−2 часа</button></div>
        ${String(p.avatar).startsWith('u:') ? '<button class="btn wide" id="psAvReset">Сбросить аватарку</button>' : ''}` : ''}
      ${can('ban') ? `<div class="row"><button class="btn danger" data-ban="1">Бан 1 д</button><button class="btn danger" data-ban="7">7 д</button>${can('banLong') ? '<button class="btn danger" data-ban="-1">Навсегда</button>' : ''}</div>` : ''}
      <button class="btn ghost wide" data-close>Закрыть</button>
    </div>`);
  $('#psKick') && ($('#psKick').onclick = () => { send({ type: 'kick', id: p.id }); closeModal(); });
  $('#psBlock').onclick = () => { send({ type: 'block', id: p.id }); closeModal(); };
  $('#psFriend') && ($('#psFriend').onclick = () => { send({ type: 'friendRequest', id: p.id }); closeModal(); });
  $('#psDm') && ($('#psDm').onclick = () => { closeModal(); openDM(p.id); });
  $('#psReport').onclick = () => reportForm(p);
  $('#psGift').onclick = () => giftPicker(p);
  $('#psWarn') && ($('#psWarn').onclick = () => warnForm(p.id, p.name));
  $('#psAvReset') && ($('#psAvReset').onclick = () => { if (confirm('Сбросить аватарку игрока?')) { send({ type: 'avatarReset', id: p.id }); closeModal(); } });
  $('#psSKick') && ($('#psSKick').onclick = () => { const r = prompt('Причина (игрок увидит):', 'нарушение правил'); if (r !== null) { send({ type: 'staffKick', id: p.id, reason: r }); closeModal(); } });
  $('#modal').querySelectorAll('[data-mute]').forEach((b) => (b.onclick = () => { send({ type: 'staffMute', id: p.id, minutes: Number(b.dataset.mute) }); closeModal(); }));
  $('#modal').querySelectorAll('[data-ban]').forEach((b) => (b.onclick = () => {
    if (confirm(`Забанить ${p.name}?`)) { send({ type: 'ban', id: p.id, days: Number(b.dataset.ban), reason: 'решение модератора' }); closeModal(); }
  }));
}
function reportForm(p) {
  const reasons = [['nude', 'Непристойное на камере'], ['abuse', 'Оскорбления / агрессия'], ['cheat', 'Подсказки / нечестная игра'], ['spam', 'Спам / реклама'], ['other', 'Другое']];
  modal(`<div class="m-title">Жалоба на ${esc(p.name)}</div>
    <div class="sheet">${reasons.map(([k, l]) => `<label class="radio"><input type="radio" name="rr" value="${k}" ${k === 'abuse' ? 'checked' : ''}> ${l}</label>`).join('')}</div>
    <input id="rNote" maxlength="200" placeholder="Комментарий (необязательно)">
    <div class="row"><button class="btn ghost" data-close>Отмена</button><button class="btn danger" id="rGo">Отправить</button></div>`);
  $('#rGo').onclick = () => {
    send({ type: 'report', id: p.id, reason: $('#modal').querySelector('[name=rr]:checked').value, note: $('#rNote').value });
    closeModal();
  };
}
function onInvite(m) {
  const text = `Заходи в Mafia Cup — играем в мафию с камерами за столом «${m.name}»!`;
  const link = m.link || m.web;
  const hasFriends = typeof inviteFriendsBlock === 'function' && (S.friends?.friends || []).some((f) => f.online);
  if (IN_TG && m.link && !hasFriends) return openTgLink(`https://t.me/share/url?url=${encodeURIComponent(m.link)}&text=${encodeURIComponent(text)}`);
  modal(`<div class="m-title">Позвать друзей</div>${typeof inviteFriendsBlock === 'function' ? inviteFriendsBlock() : ''}
    ${link ? `<p class="muted">Ссылка откроет игру прямо в Telegram и посадит за этот стол.</p>
    <input id="invLink" readonly value="${esc(link)}">
    <div class="row"><button class="btn" id="invCopy">Копировать</button><button class="btn primary" id="invTg">Отправить в Telegram</button></div>` : ''}
    <button class="btn ghost wide" data-close style="margin-top:8px">Закрыть</button>`);
  $('#invCopy') && ($('#invCopy').onclick = () => { navigator.clipboard?.writeText(link); toast('Ссылка скопирована'); });
  $('#invTg') && ($('#invTg').onclick = () => openTgLink(`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`));
  if (typeof bindInviteFriends === 'function') bindInviteFriends();
}
function askAgree() {
  modal(`<div class="notice"><div class="m-title">Добро пожаловать в Mafia Cup</div>
    <p class="muted">В игре включаются камеры и микрофоны. Играть можно только с 18 лет. Запрещено: непристойное на камере, оскорбления, угрозы, спам. За нарушения — бан.</p>
    <label class="radio"><input type="checkbox" id="agr"> Мне есть 18 лет, я принимаю правила</label>
    <button class="btn primary wide" id="agrGo">Продолжить</button></div>`);
  $('#modal').onclick = null;
  $('#agrGo').onclick = () => { if (!$('#agr').checked) return toast('Отметь галочку', true); send({ type: 'agree' }); closeModal(); maybeOfferInstall(); };
}

function renderActions() {
  const t = S.table, me = myPlayer(), a = $('#actions');
  let html = '';
  if (t.spectator) { a.innerHTML = `<button class="btn ghost wide" id="specStop">${IC('exit', 18)} Перестать наблюдать</button>`; $('#specStop').onclick = () => $('#gLeave').click(); return; }
  if (t.status === 'lobby') {
    if (t.hostId === S.me.id) {
      const can = t.players.length >= t.minPlayers;
      html = `<button class="btn primary wide" id="aStart" ${can ? '' : 'disabled'}>Начать игру ${can ? '' : `(минимум ${t.minPlayers})`}</button>`;
    } else html = `<div class="muted center">Игру начнёт создатель стола</div>`;
    html += `<div class="lobby-sum">${balanceSummary(t)}</div>`;
    if (t.hostId === S.me.id) html += `<button class="btn ghost wide" id="aSettings">⚙ Настройки стола</button>`;
    html += `<button class="btn ghost wide invite-btn" id="aInvite">${IC('users', 18)} Позвать друзей</button>`;
  } else if (t.status === 'game' && me && t.phase === 'lastword' && t.eliminated === me.id) {
    // последнее слово: игрок уже выбыл, но говорит — даём «Пас»
    html = `<div class="muted center">Твоё последнее слово — тебя слышат все.</div><button class="btn wide" id="aPass">Пас — закончить речь</button>`;
  } else if (t.status === 'game' && me && me.alive) {
    if ((t.phase === 'speech' || t.phase === 'defense') && t.speaker === me.id)
      html = `<button class="btn wide" id="aPass">Пас — закончить речь</button>`;
    else if (t.phase === 'vote')
      html = `<button class="btn ghost wide ${t.myVote === 'skip' ? 'sel' : ''}" id="aSkip">Воздержаться</button>`;
    else if (t.phase === 'voteall')
      html = `<div class="seg"><button class="${t.myVote === 'all' ? 'on' : ''}" id="aAll">Выгнать ${groupWord(t)}</button><button class="${t.myVote === 'none' ? 'on' : ''}" id="aNone">Оставить ${groupWord(t)}</button></div>`;
    else if (t.phase === 'free')
      html = `<button class="btn ${t.mySkip ? 'gold' : 'ghost'} wide" id="aSkipFree">${t.mySkip ? 'Ты за пропуск' : 'Пропустить балаган'} · ${t.freeSkip || 0}/${t.skipNeed}</button>`;
    else if (t.phase === 'night' && t.myRole === 'don')
      html = `<div class="seg"><button class="${!S.donMode ? 'on' : ''}" id="dKill">Выбрать жертву</button><button class="${S.donMode ? 'on' : ''}" id="dCheck">Искать шерифа</button></div>`;
  } else if (t.status === 'game' && me && !me.alive && t.eliminated !== me.id) {
    html = `<div class="muted center">Ты выбыл. Можно смотреть до конца игры.</div>`;
  }
  a.innerHTML = html;
  $('#aStart') && ($('#aStart').onclick = async () => { await RTC.unlock(); send({ type: 'start' }); });
  $('#aInvite') && ($('#aInvite').onclick = () => send({ type: 'invite' }));
  $('#aPass') && ($('#aPass').onclick = () => send({ type: 'pass' }));
  $('#aSkip') && ($('#aSkip').onclick = () => send({ type: 'vote', target: 'skip' }));
  $('#aAll') && ($('#aAll').onclick = () => { send({ type: 'vote', target: 'all' }); vibrate(30); });
  $('#aNone') && ($('#aNone').onclick = () => { send({ type: 'vote', target: 'none' }); vibrate(30); });
  $('#aSkipFree') && ($('#aSkipFree').onclick = () => send({ type: 'skipFree' }));
  $('#aSettings') && ($('#aSettings').onclick = () => tableSettingsModal());
  $('#dKill') && ($('#dKill').onclick = () => { S.donMode = false; updateGame(); });
  $('#dCheck') && ($('#dCheck').onclick = () => { S.donMode = true; updateGame(); });
}

function renderOverlay() {
  const t = S.table, o = $('#overlay');
  if (t.phase === 'roles' && t.myRole) {
    if (o.dataset.k === 'roles') return;
    if (S.dealUntil && Date.now() < S.dealUntil) { o.className = ''; o.innerHTML = ''; o.dataset.k = ''; return; }   // сначала раздача карт
    const r = ROLE[t.myRole];
    const mates = t.players.filter((p) => p.id !== S.me.id && (p.role === 'mafia' || p.role === 'don'));
    o.innerHTML = `<div class="role-reveal team-${r.team}"><div class="rc-sub">Твоя роль</div>
      <div class="rr-card flip-in">${ART.roleCard(t.myRole, 210)}</div>
      <div class="rc-desc">${r.desc}</div>
      ${mates.length ? `<div class="rc-mates">Твоя семья: ${mates.map((m) => esc(m.name)).join(', ')}</div>` : ''}</div>`;
    o.className = 'show'; o.dataset.k = 'roles';
  } else if (t.status === 'ended') {
    const win = (t.winner === 'mafia') === (t.myRole === 'mafia' || t.myRole === 'don');
    o.innerHTML = `<div class="end-card ${win ? 'win' : 'lose'}">
      <div class="end-cards">${ART.roleCard(t.winner === 'mafia' ? 'mafia' : 'sheriff', 92)}</div>
      <div class="rc-name">${t.winner === 'mafia' ? 'Победила мафия' : 'Победили мирные'}</div>
      <div class="rc-desc">${win ? 'Ты победил!' : 'Ты проиграл'}</div>
      <div class="end-roles">${t.players.map((p) => `<div class="er">${av(p.avatar, 26)} <span>${esc(p.name)}</span><b class="r-${p.role}">${ROLE[p.role]?.name || ''}</b></div>`).join('')}</div>
      <button class="btn small ghost" id="ovClose">Скрыть</button></div>`;
    o.className = S.endHidden === t.log.length ? '' : 'show'; o.dataset.k = 'end';
    $('#ovClose').onclick = () => { S.endHidden = t.log.length; o.className = ''; };
  } else { o.className = ''; o.innerHTML = ''; o.dataset.k = ''; S.endHidden = null; }
}

function renderFeed() {
  const f = $('#feed'); if (!f) return;
  f.innerHTML = S.feed.slice(-80).map((m) => m.sys
    ? `<div class="msg sys">${esc(m.text)}</div>`
    : m.reaction ? `<div class="msg react-msg"><b class="${m.admin ? 'admin-name' : ''}">${esc(m.name)}</b> ${ART.sticker(m.reaction, 26)}</div>`
    : m.channel === 'gift' ? `<div class="msg gift-msg">${ART.sticker(String(m.gift).startsWith('frame:') ? 'star' : m.gift, 26)} <b>${esc(m.name)}</b> ${esc(m.text)}</div>`
    : `<div class="msg ${m.channel}">${m.channel === 'mafia' ? '<i class="ch">мафия</i> ' : m.channel === 'dead' ? '<i class="ch">выбывшие</i> ' : ''}<b class="${m.admin ? 'admin-name' : m.vip ? 'vip-name' : ''}${m.nickFx ? ' nfx nfx-' + m.nickFx : ''}">${esc(m.name)}</b>${badges(m)}<b>:</b> <span class="nt">${esc(m.text)}</span></div>`).join('');
  f.scrollTop = f.scrollHeight;
  const u = $('#unread'); if (u) { u.textContent = S.unread || ''; u.style.display = S.unread ? '' : 'none'; }
}

function updateControls() {
  const t = S.table; if (!t || !$('#cMic')) return;
  const allowed = t.speakers.includes(S.me.id);
  $('#cMic').className = 'ctl' + (S.myMicOff ? ' off' : '') + (allowed && !S.myMicOff ? ' live' : '');
  $('#cMic').innerHTML = IC(S.myMicOff ? 'micOff' : 'mic', 22);
  $('#cCam').innerHTML = IC(S.myCamOff ? 'camOff' : 'cam', 22);
  $('#cCam').className = 'ctl' + (S.myCamOff ? ' off' : '');
  const hasMedia = !!RTC.local;
  for (const id of ['cMic', 'cCam', 'cFlip']) $('#' + id).style.visibility = hasMedia ? '' : 'hidden';
}

function tick() {
  const t = S.table, el = $('#gTimer');
  if (!t || !el) return;
  if (!t.phaseEnds || t.status === 'lobby') { el.textContent = ''; return; }
  const left = Math.max(0, Math.ceil((t.phaseEnds - (Date.now() + S.timeOffset)) / 1000));
  el.textContent = left;
  el.classList.toggle('low', left <= 5);
}
setInterval(tick, 250);

function leaveCleanup() { S.table = null; S.dtable = null; RTC.stopAll(); S.myMicOff = false; S.myCamOff = false; send({ type: 'tables' }); }

// Подсказка, если камера или микрофон не включились: понятная причина и что делать
async function mediaHelp(st) {
  // одно из устройств работает — играем с ним, без всплывающих окон
  if (st.video && !st.audio) return toast('Микрофон недоступен — играешь с камерой, без голоса');
  if (!st.video && st.audio) return toast('Камера недоступна — играешь с микрофоном, другие видят твою аватарку');
  if (IN_TG) return cameraHelp();
  let e = st.error || '';
  // браузер мог запомнить запрет — тогда объясняем, как разрешить
  try {
    const q = async (n) => (await navigator.permissions.query({ name: n })).state;
    const [cam, mic] = await Promise.all([q('camera').catch(() => ''), q('microphone').catch(() => '')]);
    if ((!st.video && cam === 'denied') || (!st.audio && mic === 'denied')) e = 'NotAllowedError';
  } catch (x) {}
  let title, text;
  if (e === 'Insecure') { title = 'Камера не доступна по этой ссылке'; text = 'Браузер разрешает камеру только на защищённом сайте. Открой игру по адресу https://mafiaqav.fun'; }
  else if (e === 'NotAllowedError' || e === 'SecurityError') {
    title = 'Нет разрешения на камеру и микрофон';
    text = 'Нажми на значок замка или камеры слева в адресной строке → разреши «Камера» и «Микрофон» → нажми «Повторить». В Windows также проверь: Параметры → Конфиденциальность → Камера и Микрофон → разрешить браузеру.';
  } else if (e === 'NotReadableError' || e === 'TrackStartError' || e === 'AbortError') {
    title = 'Камера или микрофон заняты'; text = 'Их сейчас использует другая программа (Zoom, Skype, Discord, OBS или другая вкладка). Закрой её и нажми «Повторить».';
  } else if (!st.video && st.audio) {
    if (localStorage.getItem('mc_nocam_ok')) return;
    title = 'Камера не найдена'; text = 'Микрофон работает — играешь с голосом, а другие видят твою аватарку. Подключи веб-камеру и нажми «Повторить», если хочешь, чтобы тебя видели.';
  } else if (st.video && !st.audio) { title = 'Микрофон не найден'; text = 'Камера работает, но без микрофона тебя не услышат. Подключи микрофон или гарнитуру и нажми «Повторить».'; }
  else { title = 'Камера и микрофон не найдены'; text = 'Подключи веб-камеру или гарнитуру и нажми «Повторить». Пока можно играть через чат.'; }
  modal(`<div class="notice"><div class="m-title">${title}</div><p class="muted">${text}</p>
    <button class="btn primary wide" id="mediaRetry">Повторить</button>
    <button class="btn ghost wide" id="mediaOk" style="margin-top:8px">Играть так</button></div>`);
  $('#mediaRetry').onclick = () => location.reload();   // место за столом сохранится
  $('#mediaOk').onclick = () => { if (!st.video && st.audio) localStorage.setItem('mc_nocam_ok', '1'); closeModal(); };
}
function cameraHelp() {
  modal(`<div class="notice"><div class="m-title">Камера не включилась</div>
    <p class="muted">Разреши Telegram доступ к камере и микрофону в настройках телефона. Если не помогло — открой игру в браузере: аккаунт и место за столом сохранятся.</p>
    <button class="btn primary wide" id="openBrowser">Открыть в браузере</button><button class="btn ghost wide" data-close style="margin-top:8px">Играть без камеры</button></div>`);
  $('#openBrowser').onclick = () => { send({ type: 'loginCode' }); closeModal(); };
}

// ======================= Видеосвязь (WebRTC, каждый с каждым) =======================
const RTC = {
  local: null, localPromise: null, peers: new Map(), streams: new Map(), pendingIce: new Map(), retries: new Map(), wd: null,
  remoteCam: new Map(),   // id → включена ли камера у собеседника (он сам сообщает); выключена — показываем аватар
  lastCam: null,

  // моя камера реально показывает картинку: не выключена кнопкой, вкладка/экран не свёрнуты, камера живая
  myCamLive() {
    const v = this.local && this.local.getVideoTracks()[0];
    return !!v && !v._fake && v.readyState === 'live' && !S.myCamOff && !document.hidden;
  },
  // сообщаем собеседникам, включена ли камера (только при изменении или новому собеседнику)
  announceCam(to) {
    const on = this.myCamLive();
    if (to) return send({ type: 'signal', to, data: { cam: on } });
    if (on === this.lastCam) return;
    this.lastCam = on;
    for (const id of this.peers.keys()) send({ type: 'signal', to: id, data: { cam: on } });
  },

  async unlock() { // вызывается по нажатию — разрешает звук на iOS
    try { const a = new (window.AudioContext || window.webkitAudioContext)(); await a.resume(); a.close(); } catch (e) {}
  },

  needAudioUnlock() {
    if ($('#unlockAudio')) return;
    const b = document.createElement('button');
    b.id = 'unlockAudio'; b.className = 'btn primary unlock'; b.textContent = 'Включить звук';
    b.onclick = () => { RTC.playAll(); b.remove(); };
    $('#game')?.appendChild(b);
  },

  // запустить все видео и звуки за столом (после нажатия браузер это разрешает)
  playAll() {
    document.querySelectorAll('.tile video').forEach((v) => { if (v.paused && v.srcObject) v.play().catch(() => {}); });
    document.querySelectorAll('.tile audio').forEach((a) => { if (a.paused && a.srcObject && !a.muted) a.play().catch(() => {}); });
    setTimeout(() => { if (![...document.querySelectorAll('.tile audio')].some((a) => !a.muted && a.paused && a.srcObject)) $('#unlockAudio')?.remove(); }, 300);
  },

  getLocal() {
    if (this.localPromise) return this.localPromise;
    this.localPromise = (async () => {
      const V = { facingMode: S.facing, width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { ideal: 20, max: 24 } };
      const A = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
      const camId = localStorage.getItem('mc_cam'), micId = localStorage.getItem('mc_mic');   // выбранные в «Камера и микрофон»
      if (camId) { V.deviceId = { ideal: camId }; delete V.facingMode; }
      if (micId) A.deviceId = { ideal: micId };
      let stream = null, err = null, gotVideo = false, gotAudio = false;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) err = { name: 'Insecure' };
      else {
        // сначала смотрим, какие устройства вообще есть, чтобы не просить лишнего и не показывать запрос дважды
        let hasV = true, hasA = true;
        try {
          const devs = await navigator.mediaDevices.enumerateDevices();
          if (devs.length) { hasV = devs.some((d) => d.kind === 'videoinput'); hasA = devs.some((d) => d.kind === 'audioinput'); }
        } catch (e) {}
        const tries = [];
        if (hasV && hasA) tries.push({ video: V, audio: A }, { audio: A }, { video: V });   // не вышло вместе — пробуем по одному
        else if (hasA) tries.push({ audio: A });
        else if (hasV) tries.push({ video: V });
        else err = { name: 'NotFoundError' };
        for (const c of tries) {
          try { stream = await navigator.mediaDevices.getUserMedia(c); break; }
          catch (e) { console.warn('getUserMedia', Object.keys(c).join('+'), e.name); if (!err || err.name === 'NotFoundError') err = e; if (e.name === 'NotAllowedError' || e.name === 'SecurityError') break; }
        }
      }
      if (stream) {
        gotVideo = stream.getVideoTracks().length > 0; gotAudio = stream.getAudioTracks().length > 0;
        const fake = this.fakeStream();   // недостающую дорожку заменяем пустой, чтобы связь работала одинаково
        if (!gotVideo) fake.getVideoTracks().forEach((t) => stream.addTrack(t));
        if (!gotAudio) fake.getAudioTracks().forEach((t) => stream.addTrack(t));
      } else stream = this.fakeStream();
      this.mediaState = { video: gotVideo, audio: gotAudio, error: err && err.name };
      if (!gotVideo || !gotAudio) mediaHelp(this.mediaState);
      this.local = stream;
      stream.getTracks().forEach((tr) => this.watchTrack(tr));
      this.applyLocal();
      this.startMeter();
      if (S.table) renderGrid();
      updateControls();
      return stream;
    })();
    return this.localPromise;
  },

  fakeStream() { // пустые дорожки, чтобы связь работала и без камеры
    const c = Object.assign(document.createElement('canvas'), { width: 16, height: 12 });
    c.getContext('2d').fillRect(0, 0, 16, 12);
    const v = c.captureStream(1).getVideoTracks()[0];
    v.enabled = false; v._fake = true;
    let a;
    try { const ctx = new AudioContext(); const d = ctx.createMediaStreamDestination(); a = d.stream.getAudioTracks()[0]; a._fake = true; } catch (e) {}
    return new MediaStream(a ? [v, a] : [v]);
  },

  hasVideo(id) {
    const s = id === S.me.id ? this.local : this.streams.get(id);
    if (!s) return false;
    const v = s.getVideoTracks()[0];
    if (!v || v._fake || v.readyState !== 'live') return false;
    if (id === S.me.id) return !document.hidden;
    return this.remoteCam.get(id) !== false && !v.muted;   // собеседник выключил камеру / свернул экран — аватар, а не чёрный квадрат
  },

  remoteStream(id) { return this.streams.get(id) || null; },

  applyLocal() {
    const t = S.table; if (!this.local || !t) return;
    const mic = t.speakers.includes(S.me.id) && !S.myMicOff;
    const cam = t.cams.includes(S.me.id) && !S.myCamOff && !document.hidden;
    this.local.getAudioTracks().forEach((tr) => (tr.enabled = mic && !tr._fake));
    this.local.getVideoTracks().forEach((tr) => (tr.enabled = cam && !tr._fake));
    this.applySenders();
    this.announceCam();
  },

  // Ночью мафия видит и слышит только своих: остальным игрокам видео и звук вообще не отправляются
  applySenders() {
    const t = S.table; if (!t || !this.local) return;
    const only = t.mafiaNight && !t.spectator ? new Set([...(t.cams || []), ...(t.spectatorIds || [])]) : null;
    for (const [id, pc] of this.peers) {
      const allow = !only || only.has(id);
      for (const tr of pc.getTransceivers()) {
        const kind = tr.receiver && tr.receiver.track && tr.receiver.track.kind;
        if (!kind || !tr.sender || tr.stopped) continue;
        const want = allow ? (kind === 'audio' ? this.local.getAudioTracks()[0] : this.local.getVideoTracks()[0]) || null : null;
        if (tr.sender.track !== want) tr.sender.replaceTrack(want).catch(() => {});
      }
    }
  },

  async flip() {
    if (!this.local) return;
    S.facing = S.facing === 'user' ? 'environment' : 'user';
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: S.facing, width: { ideal: 480 }, height: { ideal: 360 } } });
      const nt = s.getVideoTracks()[0];
      const old = this.local.getVideoTracks()[0];
      for (const pc of this.peers.values()) {
        const sender = pc.getSenders().find((x) => x.track && x.track.kind === 'video');
        if (sender) await sender.replaceTrack(nt);
      }
      if (old) { this.local.removeTrack(old); old.stop(); }
      this.local.addTrack(nt); this.watchTrack(nt);
      this.applyLocal(); renderGrid();
    } catch (e) { toast('Не удалось переключить камеру', true); }
  },

  // Синхронизация с состоянием стола
  async sync(t) {
    const mediaNeeded = t.status === 'game' || t.status === 'ended' || t.status === 'lobby';   // в лобби тоже видим и слышим друг друга
    if (!mediaNeeded) { if (this.local || this.peers.size) this.stopAll(); return; }
    if (t.spectator) {   // наблюдатель: только принимаем видео и звук, сам ничего не отправляет
      const ids = new Set(t.players.map((p) => p.id));
      for (const id of [...this.peers.keys()]) if (!ids.has(id)) this.closePeer(id);
      for (const id of ids) if (!this.peers.has(id)) this.call(id);
      return;
    }
    await this.getLocal();
    if (!S.table) return;
    this.applyLocal();
    const ids = new Set([...S.table.players.map((p) => p.id), ...(S.table.spectatorIds || [])]);
    for (const id of [...this.peers.keys()]) if (!ids.has(id)) this.closePeer(id);
    for (const id of ids) {
      if ((S.table.spectatorIds || []).includes(id)) continue;   // наблюдатели звонят сами
      if (id === S.me.id || this.peers.has(id)) continue;
      if (S.me.id < id) this.call(id); // звонит тот, у кого id меньше
    }
  },

  createPeer(id) {
    const pc = new RTCPeerConnection({ iceServers: S.ice });
    this.peers.set(id, pc);
    if (this.local) for (const tr of this.local.getTracks()) pc.addTrack(tr, this.local);
    else { pc.addTransceiver('audio', { direction: 'recvonly' }); pc.addTransceiver('video', { direction: 'recvonly' }); }
    pc.onicecandidate = (e) => { if (e.candidate) send({ type: 'signal', to: id, data: { ice: e.candidate } }); };
    pc.ontrack = (e) => {
      let s = this.streams.get(id);
      if (!s) { s = e.streams[0] || new MediaStream(); this.streams.set(id, s); }
      if (!s.getTracks().includes(e.track)) s.addTrack(e.track);
      e.track.onunmute = () => S.table && renderGrid();
      e.track.onmute = () => S.table && renderGrid();   // кадры перестали приходить — показываем аватар
      e.track.onended = () => S.table && renderGrid();
      if (S.table) renderGrid();
    };
    pc._t = Date.now();
    setTimeout(() => this.applySenders(), 0);
    pc.onconnectionstatechange = () => {
      pc._t = Date.now();
      if (pc.connectionState === 'connected' && !(S.table && S.table.spectator)) this.announceCam(id);
      if (pc.connectionState === 'failed') this.reconnect(id);
      if (S.table) renderGrid();
    };
    this.startWatchdog();
    return pc;
  },

  // переподключение к игроку: звонит тот, у кого id меньше (второй ждёт и тоже пробует через время)
  reconnect(id) {
    this.closePeer(id);
    if (!S.table) return;
    const n = (this.retries.get(id) || 0) + 1; this.retries.set(id, n);
    const delay = Math.min(15000, 1000 * n);
    setTimeout(() => {
      if (!S.table || this.peers.has(id) || !S.table.players.some((p) => p.id === id)) return;
      if (S.me.id < id) this.call(id);
    }, delay);
  },
  // раз в 4 секунды проверяем связь: «disconnected» дольше 6 с или зависшее подключение дольше 20 с — пересоединяем
  startWatchdog() {
    if (this.wd) return;
    this.wd = setInterval(() => {
      if (!S.table) { clearInterval(this.wd); this.wd = null; return; }
      for (const [id, pc] of this.peers) {
        const age = Date.now() - pc._t, st = pc.connectionState;
        if (st === 'connected') { this.retries.delete(id); continue; }
        if (S.me.id < id && ((st === 'disconnected' && age > 6000) || ((st === 'new' || st === 'connecting') && age > 20000))) this.reconnect(id);
      }
      renderGrid();
      this.audioCheck();
    }, 4000);
  },
  micReal() { return !!(this.local && this.local.getAudioTracks().some((t) => !t._fake && t.readyState === 'live')); },
  // полоска громкости на своей плитке: видно, что микрофон ловит голос
  startMeter() {
    if (this.meter || !this.micReal()) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const an = ctx.createAnalyser(); an.fftSize = 256;
      ctx.createMediaStreamSource(new MediaStream(this.local.getAudioTracks().filter((t) => !t._fake))).connect(an);
      const buf = new Uint8Array(an.fftSize);
      this.meter = { ctx, t: setInterval(() => {
        if (!S.table || !this.local) { clearInterval(this.meter.t); ctx.close().catch(() => {}); this.meter = null; return; }
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        an.getByteTimeDomainData(buf); let sum = 0; for (const x of buf) sum += (x - 128) * (x - 128);
        const lvl = Math.min(1, Math.sqrt(sum / buf.length) / 30);
        const me = document.querySelector('.tile.me'); if (me) me.style.setProperty('--lvl', (S.myMicOff ? 0 : lvl).toFixed(2));
      }, 120) };
    } catch (e) {}
  },
  // Самолечение звука: раз в 4 с смотрим по каждому игроку, идёт ли голос в обе стороны.
  // Пакеты идут всегда (даже когда микрофон закрыт правилами — это тишина), поэтому «ноль байт» = связь сломана.
  async audioCheck() {
    const t = S.table; if (!t || t.spectator) return;
    if (!this.pst) this.pst = new Map();
    let worstIn = 0, worstOut = 0;
    for (const [id, pc] of this.peers) {
      if (pc.connectionState !== 'connected') { this.pst.delete(id); continue; }
      let inA = 0, outA = 0;
      try { (await pc.getStats()).forEach((r) => { if (r.type === 'inbound-rtp' && r.kind === 'audio') inA += r.bytesReceived || 0; if (r.type === 'outbound-rtp' && r.kind === 'audio') outA += r.bytesSent || 0; }); } catch (e) { continue; }
      const prev = this.pst.get(id) || { inA: -1, outA: -1, badIn: 0, badOut: 0, fixes: 0, at: 0 };
      const sendsAudio = pc.getSenders().some((x) => x.track && x.track.kind === 'audio');   // ночью мафия намеренно не шлёт звук остальным
      const badIn = t.speakers.includes(id) && prev.inA >= 0 && inA <= prev.inA ? prev.badIn + 4 : 0;
      const badOut = sendsAudio && prev.outA >= 0 && outA <= prev.outA ? prev.badOut + 4 : 0;
      const st = { ...prev, inA, outA, badIn, badOut };
      worstIn = Math.max(worstIn, badIn); worstOut = Math.max(worstOut, badOut);
      // голос не идёт 8 с — пересобираем соединение с этим игроком (не чаще раза в 20 с, до 5 раз)
      if ((badIn >= 8 || badOut >= 8) && st.fixes < 5 && Date.now() - st.at > 20000) {
        st.fixes++; st.at = Date.now(); st.badIn = st.badOut = 0; st.inA = st.outA = -1;
        console.warn('audio heal', id, { badIn, badOut });
        if (S.me.id < id) { this.closePeer(id); this.call(id); }
        else send({ type: 'signal', to: id, data: { renego: true } });   // звонит тот, у кого id меньше — попросим его
      }
      this.pst.set(id, st);
    }
    // мой микрофон пропал (занят другой программой, звонок на телефоне, отключили гарнитуру) — пробуем вернуть
    const allowed = t.speakers.includes(S.me.id) && !S.myMicOff;
    if (allowed && this.local && !this.micReal() && !this.micFixing && Date.now() - (this.micFixAt || 0) > 10000) {
      this.micFixing = true; this.micFixAt = Date.now();
      try {
        const id = localStorage.getItem('mc_mic');
        const nt = (await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...(id ? { deviceId: { ideal: id } } : {}) } })).getAudioTracks()[0];
        if (nt) {
          for (const pc of this.peers.values()) {
            const tr = pc.getTransceivers().find((x) => (x.sender.track && x.sender.track.kind === 'audio') || (x.receiver.track && x.receiver.track.kind === 'audio'));
            if (tr) await tr.sender.replaceTrack(nt).catch(() => {});
          }
          this.local.getAudioTracks().forEach((o) => { this.local.removeTrack(o); try { o.stop(); } catch (e) {} });
          this.local.addTrack(nt); this.watchTrack(nt);
          if (this.meter) { clearInterval(this.meter.t); this.meter.ctx.close().catch(() => {}); this.meter = null; }
          this.startMeter(); this.applyLocal(); renderGrid();
          toast('Микрофон снова подключён');
        }
      } catch (e) {}
      this.micFixing = false;
    }
    // если починить не вышло — один раз тихо отправим техотчёт администрации
    if (!S.autoDiag && typeof runDiag === 'function' && (worstIn >= 16 || worstOut >= 16 || (allowed && this.local && !this.micReal() && this.peers.size))) {
      S.autoDiag = true;
      runDiag(worstOut >= 16 ? 'my-audio-not-sent' : worstIn >= 16 ? 'no-audio-from-others' : 'my-mic-not-working').catch(() => {});
    }
  },
  // микрофон «умер» (ended) — отметим, чтобы проверка вернула его
  watchTrack(tr) {
    if (tr && tr.kind === 'audio') tr.onended = () => { this.micFixAt = 0; renderGrid(); };
    if (tr && tr.kind === 'video') tr.onended = () => { this.applyLocal(); renderGrid(); };   // камеру забрала другая программа / звонок
  },
  linkBad(id) { const pc = this.peers.get(id); return !!pc && pc.connectionState !== 'connected' && Date.now() - pc._t > 5000; },

  async call(id) {
    const pc = this.createPeer(id);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    send({ type: 'signal', to: id, data: { sdp: pc.localDescription } });
  },

  async onSignal(from, data) {
    if (data && 'cam' in data) { this.remoteCam.set(from, !!data.cam); if (S.table) renderGrid(); return; }
    if (!(S.table && S.table.spectator)) await this.getLocal();
    if (!S.table) return;
    let pc = this.peers.get(from);
    if (data.renego) { if (S.me.id < from) { this.closePeer(from); this.call(from); } return; }   // собеседник не слышит — пересоединяемся
    try {
      if (data.sdp) {
        if (data.sdp.type === 'offer') {
          if (pc) this.closePeer(from);
          pc = this.createPeer(from);
          await pc.setRemoteDescription(data.sdp);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          send({ type: 'signal', to: from, data: { sdp: pc.localDescription } });
        } else if (pc) {
          await pc.setRemoteDescription(data.sdp);
        }
        for (const c of this.pendingIce.get(from) || []) await pc.addIceCandidate(c).catch(() => {});
        this.pendingIce.delete(from);
      } else if (data.ice) {
        if (pc && pc.remoteDescription) await pc.addIceCandidate(data.ice).catch(() => {});
        else { if (!this.pendingIce.has(from)) this.pendingIce.set(from, []); this.pendingIce.get(from).push(data.ice); }
      }
    } catch (e) { console.warn('signal', e); }
  },

  closePeer(id) {
    const pc = this.peers.get(id);
    if (pc) { try { pc.close(); } catch (e) {} }
    this.peers.delete(id); this.streams.delete(id); this.pendingIce.delete(id); this.remoteCam.delete(id);
  },

  stopAll() {
    for (const id of [...this.peers.keys()]) this.closePeer(id);
    if (this.local) this.local.getTracks().forEach((t) => t.stop());
    this.local = null; this.localPromise = null; this.lastCam = null;
    if (S.table) { document.querySelectorAll('.tile video').forEach((v) => (v.srcObject = null)); }
  },
};

// ======================= Старт =======================
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
connect();

// ======================= Новогодняя музыка =======================
// «Jingle Bells» (Дж. Пьерпонт, 1857 — общественное достояние), синтез колокольчиков через WebAudio
const Music = (() => {
  // Планировщик: ноты ставятся в очередь не больше чем на 0.4 с вперёд, поэтому остановка мгновенная.
  let ctx = null, master = null, timer = null, playing = false, idx = 0, nextT = 0;
  const on0 = localStorage.getItem('mc_music');
  const st = { on: on0 === null ? true : on0 === '1' };
  const N = { C4: 261.6, D4: 293.7, E4: 329.6, F4: 349.2, G4: 392, C5: 523.3, E5: 659.3, G3: 196 };
  const tune = [['E4',1],['E4',1],['E4',2],['E4',1],['E4',1],['E4',2],['E4',1],['G4',1],['C4',1.5],['D4',.5],['E4',4],
    ['F4',1],['F4',1],['F4',1.5],['F4',.5],['F4',1],['E4',1],['E4',1],['E4',.5],['E4',.5],['E4',1],['D4',1],['D4',1],['E4',1],['D4',2],['G4',2],
    ['E4',1],['E4',1],['E4',2],['E4',1],['E4',1],['E4',2],['E4',1],['G4',1],['C4',1.5],['D4',.5],['E4',4],
    ['F4',1],['F4',1],['F4',1.5],['F4',.5],['F4',1],['E4',1],['E4',1],['E4',.5],['E4',.5],['G4',1],['G4',1],['F4',1],['D4',1],['C4',4],[null,6]];
  const beat = 0.27;
  function ensureCtx() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return false; } }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }
  function bell(out, freq, t, dur, vol) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), g2 = ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq * 2; o2.type = 'triangle'; o2.frequency.value = freq * 4.01;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.5, dur * 1.8));
    g2.gain.value = 0.25; o2.connect(g2); g2.connect(g); o.connect(g); g.connect(out);
    o.start(t); o2.start(t); o.stop(t + 2); o2.stop(t + 2);
  }
  function tick() {
    if (!playing) return;
    while (nextT < ctx.currentTime + 0.4) {
      const [n, d] = tune[idx];
      if (n) { bell(master, N[n], nextT, d * beat, 0.11); if (idx % 4 === 0) bell(master, N.G3, nextT, beat, 0.035); }
      nextT += d * beat; idx = (idx + 1) % tune.length;
    }
  }
  function start() {
    if (playing || !ensureCtx() || ctx.state !== 'running') return;
    master = ctx.createGain(); master.gain.value = 1; master.connect(ctx.destination);
    playing = true; idx = 0; nextT = ctx.currentTime + 0.15;
    timer = setInterval(tick, 100); tick();
  }
  function stop() {
    if (!playing) return;
    playing = false; clearInterval(timer);
    // отключаем общий выход — всё, что уже стоит в очереди, замолкает сразу
    try { master.gain.setTargetAtTime(0, ctx.currentTime, 0.05); const m = master; setTimeout(() => m.disconnect(), 300); } catch (e) {}
    master = null;
  }
  function shouldPlay() { return st.on && !S.table && !S.m3g && !document.hidden; }   // в «Пиратском кладе» своя музыка   // за столом музыка не мешает разговору
  function sync() { shouldPlay() ? start() : stop(); }
  // браузеры разрешают звук только после нажатия — запускаем по первому касанию, если музыка включена
  document.addEventListener('pointerdown', () => { if (st.on && ensureCtx()) setTimeout(sync, 50); }, true);
  document.addEventListener('visibilitychange', sync);
  setInterval(sync, 1500);
  return {
    get on() { return st.on; },
    toggle() {
      st.on = !st.on; localStorage.setItem('mc_music', st.on ? '1' : '0');
      st.on ? (ensureCtx(), setTimeout(sync, 50)) : stop();
      toast(st.on ? 'Музыка включена' : 'Музыка выключена');
    },
    ding() {
      if (!ensureCtx()) return;
      const out = ctx.createGain(); out.connect(ctx.destination);
      const t = ctx.currentTime; [N.C5, N.E5, N.G4 * 2].forEach((f, i) => bell(out, f, t + i * 0.12, 0.3, 0.1));
      setTimeout(() => out.disconnect(), 2500);
    },
  };
})();

// ======================= Снег =======================
(function snow() {
  const c = document.getElementById('snow'); if (!c) return;
  const ctx = c.getContext('2d');
  let W, H, flakes = [];
  const DPR = Math.min(devicePixelRatio || 1, 1.5);   // снегу не нужна полная чёткость — экономим батарею телефона
  const resize = () => { W = c.width = innerWidth * DPR; H = c.height = innerHeight * DPR; };
  resize(); addEventListener('resize', resize);
  const N = Math.min(70, Math.round(innerWidth / 6));
  for (let i = 0; i < N; i++) flakes.push({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 2.2, s: 0.0006 + Math.random() * 0.0012, w: Math.random() * 6.28 });
  let last = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    // 30 кадров в секунду достаточно; за столом с камерами — 20, чтобы не мешать видео
    const inCall = S.table && (S.table.status === 'game' || S.table.status === 'lobby');
    if (ts - last < (inCall ? 50 : 33)) return;
    const k = last ? Math.min(3, (ts - last) / 16.7) : 1; last = ts;
    ctx.clearRect(0, 0, W, H);
    // в игре днём снег слабее, ночью — сильнее; в лобби/меню — обычный
    const inGame = S.table && S.table.status === 'game';
    const alpha = inGame ? (S.table.phase === 'night' ? 0.55 : 0.25) : 0.7;
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    for (const f of flakes) {
      f.y += f.s * k; f.w += 0.01 * k; f.x += Math.sin(f.w) * 0.0004 * k;
      if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
      ctx.beginPath(); ctx.arc(f.x * W, f.y * H, f.r * DPR, 0, 6.28); ctx.fill();
    }
  }
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) requestAnimationFrame(frame);
})();

// Любое касание экрана за столом «будит» звук: браузеры (особенно телефоны и Telegram) блокируют звук без нажатия
['pointerdown', 'touchend', 'keydown'].forEach((ev) => document.addEventListener(ev, () => { if (S.table && typeof RTC !== 'undefined') RTC.playAll(); }, { capture: true, passive: true }));
