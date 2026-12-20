/* Mafia QAV — админ-панель → «Игроки»: все игроки списком для владельца и главного администратора.
   Новые сверху, кто когда зарегистрировался и заходил, сколько играл, баланс. Листается кнопкой «Показать ещё». */
(function () {
  if (typeof S === 'undefined') return;
  const esc2 = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const when = (t) => {
    if (!t) return '—';
    const d = new Date(t), now = new Date();
    const hm = d.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === now.toDateString()) return 'сегодня ' + hm;
    const y = new Date(now); y.setDate(now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return 'вчера ' + hm;
    return d.toLocaleDateString('ru', { day: '2-digit', month: '2-digit', year: d.getFullYear() === now.getFullYear() ? undefined : '2-digit' }) + ' ' + hm;
  };
  const ago = (t) => {
    if (!t) return 'давно';
    const s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 120) return 'только что';
    if (s < 3600) return Math.floor(s / 60) + ' мин назад';
    if (s < 86400) return Math.floor(s / 3600) + ' ч назад';
    if (s < 30 * 86400) return Math.floor(s / 86400) + ' дн назад';
    return when(t);
  };
  const st = () => (S.au || (S.au = { sort: 'new', filter: '', q: '', list: [], page: 0, loading: false, data: null }));
  function load(reset) {
    const A = st();
    if (A.loading) return;
    A.loading = true;
    if (reset) { A.page = 0; A.list = []; }
    send({ type: 'adminUsers', sort: A.sort, filter: A.filter, q: A.q, page: reset ? 0 : A.page + 1 });
  }

  window.viewAdminUsers = function () {
    const A = st(), D = A.data;
    if (!D) { load(true); return '<div class="empty">Загрузка игроков…</div>'; }
    const c = D.counts;
    const chip = (f, label, n) => `<button class="au-chip ${A.filter === f ? 'on' : ''}" data-auf="${f}">${label}<b>${n}</b></button>`;
    const sorts = [['new', 'Новые'], ['seen', 'Заходили'], ['games', 'Игры'], ['rich', 'Коины'], ['donors', 'Донат'], ['old', 'Старые']];
    return `<div class="au-chips">${chip('', 'Все', c.all)}${chip('online', '🟢 В сети', c.online)}${chip('today', 'Сегодня', c.today)}${chip('donors', '💵 Донаты', '')}${chip('banned', '⛔ Бан', c.banned)}</div>
      <div class="au-week muted">За 7 дней зарегистрировались: <b>${c.week}</b></div>
      <div class="row au-find"><input id="auQ" placeholder="Ник, логин, @telegram или ID" value="${esc2(A.q)}"><button class="btn primary" id="auGo">Найти</button></div>
      <div class="seg scroll au-sort">${sorts.map(([k, l]) => `<button class="${A.sort === k ? 'on' : ''}" data-aus="${k}">${l}</button>`).join('')}</div>
      <div class="au-total muted">Показано ${A.list.length} из ${D.total}</div>
      <div class="au-list">${A.list.length ? A.list.map(row).join('') : '<div class="empty">Никого не нашли</div>'}</div>
      ${D.more ? `<button class="btn ghost wide" id="auMore" ${A.loading ? 'disabled' : ''}>${A.loading ? 'Загрузка…' : 'Показать ещё 30'}</button>` : ''}`;
  };
  function row(x) {
    const games = (x.games || 0) + (x.dGames || 0);
    const via = x.tg ? `<span class="au-tg">@${esc2(x.tg)}</span>` : x.tgId ? '<span class="au-tg">Telegram</span>' : x.login ? `<span class="au-tg">логин ${esc2(x.login)}</span>` : '<span class="au-tg">гость</span>';
    return `<button class="au-row ${x.banned ? 'banned' : ''}" data-auid="${esc2(x.id)}">
      <span class="au-av av-sm frame-${x.frame || 'none'}">${av(x.avatar, 40)}${x.online ? '<i class="au-on"></i>' : ''}</span>
      <span class="au-main">
        <span class="au-name">${vipName(x)}${x.banned ? ' <span class="au-ban">БАН</span>' : ''}${x.warnings ? ` <span class="au-warn">⚠️${x.warnings}</span>` : ''}</span>
        <span class="au-sub">${via} · ID ${esc2(x.id)}</span>
        <span class="au-sub">📅 Регистрация: <b>${when(x.created)}</b></span>
        <span class="au-sub">${x.online ? (x.table ? '🟢 в сети, за столом' : '🟢 в сети') : '🕓 Заходил: ' + ago(x.lastSeen)}</span>
      </span>
      <span class="au-stats"><b>${games}</b><small>игр</small><b>${x.coins}</b><small>коинов</small>${x.diamonds ? `<b>${x.diamonds}</b><small>💎</small>` : ''}${x.donatedUsd ? `<b>$${x.donatedUsd}</b><small>донат</small>` : ''}</span>
    </button>`;
  }
  function bind() {
    const root = document.getElementById('app'); if (!root) return;
    const A = st();
    root.querySelectorAll('[data-auf]').forEach((b) => (b.onclick = () => { A.filter = b.dataset.auf; load(true); }));
    root.querySelectorAll('[data-aus]').forEach((b) => (b.onclick = () => { A.sort = b.dataset.aus; load(true); }));
    const go = () => { A.q = (document.getElementById('auQ') || {}).value || ''; load(true); };
    const g = document.getElementById('auGo'); if (g) g.onclick = go;
    const q = document.getElementById('auQ'); if (q) q.onkeydown = (e) => { if (e.key === 'Enter') go(); };
    const more = document.getElementById('auMore'); if (more) more.onclick = () => { more.disabled = true; more.textContent = 'Загрузка…'; load(false); };
    // нажали на игрока — его профиль (там же действия модерации)
    root.querySelectorAll('[data-auid]').forEach((b) => (b.onclick = () => send({ type: 'profileOf', id: b.dataset.auid })));
  }

  const origRenderMain = window.renderMain;
  window.renderMain = function () {
    origRenderMain();
    if (S.tab === 'admin' && S.admTab === 'users') bind();
  };
  const origGoTab = window.goTab;
  window.goTab = function (tab) { if (tab === 'admin' && S.au) S.au.data = null; origGoTab(tab); };

  function onMsg(m) {
    if (m.type !== 'adminUsers') return false;
    const A = st();
    A.loading = false; A.data = m; A.page = m.page;
    A.list = m.page === 0 ? m.list : A.list.concat(m.list.filter((x) => !A.list.some((y) => y.id === x.id)));
    if (S.tab === 'admin' && S.admTab === 'users' && !S.table) {
      render();   // render сам сохраняет прокрутку списка
    }
    return true;
  }
  const origSocial = window.onSocialMessage;
  window.onSocialMessage = function (m) { if (!onMsg(m) && typeof origSocial === 'function') origSocial(m); };
})();
