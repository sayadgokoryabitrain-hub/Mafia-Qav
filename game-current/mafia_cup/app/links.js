/* Mafia QAV — «Наши новости»: иконки Telegram-канала, Instagram и вики на Fandom (добавлено 16.12.2026).
   Ссылки задаёт владелец или главный администратор: Админ-панель → «Соцсети». Хранятся на сервере (db.links),
   у игроков обновляются сразу, без перезапуска. Пока ссылка не задана — у иконки подпись «скоро».
   Где видно: вкладка «Играть» (вверху) и «Профиль» (внизу). */
(function () {
  if (typeof S === 'undefined') return;
  const esc2 = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const T = {
    ru: { title: 'Наши новости', soon: 'скоро', tg: 'Telegram', ig: 'Instagram', wiki: 'Вики', sub: 'Подписывайся — там все обновления, турниры и розыгрыши' },
    hy: { title: 'Մեր նորությունները', soon: 'շուտով', tg: 'Telegram', ig: 'Instagram', wiki: 'Վիքի', sub: 'Բաժանորդագրվիր՝ այնտեղ են բոլոր թարմացումները, մրցաշարերը և խաղարկությունները' },
    en: { title: 'Our news', soon: 'soon', tg: 'Telegram', ig: 'Instagram', wiki: 'Wiki', sub: 'Follow us for updates, tournaments and giveaways' },
  };
  const tr = () => { try { const l = localStorage.getItem('mc_lang'); if (T[l]) return T[l]; } catch (e) {} return T.ru; };

  // --- иконки (SVG) ---
  const ICONS = {
    telegram: (s) => `<svg width="${s}" height="${s}" viewBox="0 0 48 48"><defs><linearGradient id="lkTg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#37aee2"/><stop offset="1" stop-color="#1e96c8"/></linearGradient></defs><circle cx="24" cy="24" r="24" fill="url(#lkTg)"/><path d="M10.5 23.4l23.3-9c1.1-.4 2 .3 1.7 1.9l-4 18.7c-.3 1.3-1.1 1.6-2.2 1l-6-4.4-2.9 2.8c-.3.3-.6.6-1.2.6l.4-6.1 11.1-10c.5-.4-.1-.7-.7-.3L16.3 26.3l-5.9-1.8c-1.3-.4-1.3-1.3.1-1.1z" fill="#fff"/></svg>`,
    instagram: (s) => `<svg width="${s}" height="${s}" viewBox="0 0 48 48"><defs><radialGradient id="lkIg" cx="0.3" cy="1.05" r="1.2"><stop offset="0" stop-color="#fdd56b"/><stop offset="0.25" stop-color="#fa9b3c"/><stop offset="0.5" stop-color="#e8355f"/><stop offset="0.75" stop-color="#c22e9e"/><stop offset="1" stop-color="#5b4bd6"/></radialGradient></defs><rect width="48" height="48" rx="13" fill="url(#lkIg)"/><rect x="11" y="11" width="26" height="26" rx="8" fill="none" stroke="#fff" stroke-width="3"/><circle cx="24" cy="24" r="6.3" fill="none" stroke="#fff" stroke-width="3"/><circle cx="31.6" cy="16.4" r="1.9" fill="#fff"/></svg>`,
    wikipedia: (s) => `<svg width="${s}" height="${s}" viewBox="0 0 48 48"><defs><linearGradient id="lkFd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fa005a"/><stop offset="1" stop-color="#ffc500"/></linearGradient></defs><circle cx="24" cy="24" r="24" fill="url(#lkFd)"/><path d="M24 10c3 4 9 7 9 15a9 9 0 0 1-18 0c0-4 2-7 4-9 0 3 1 5 3 6-1-5 0-9 2-12z" fill="#fff"/></svg>`,
  };
  const ORDER = [['telegram', 'tg'], ['instagram', 'ig'], ['wikipedia', 'wiki']];
  // ссылка «Вики» по умолчанию — наша вики на Fandom (если в админке не задана другая)
  const DEF = { telegram: 'https://t.me/MafiaQavnews', instagram: 'https://www.instagram.com/mafiaqav/', wikipedia: 'https://mafiaqav.fandom.com/ru/wiki/Mafia_QAV' };
  const getLinks = () => Object.assign({}, DEF, Object.fromEntries(Object.entries(S.links || {}).filter(([, v]) => v)));

  function open(kind) {
    const url = getLinks()[kind];
    if (!url) { if (typeof toast === 'function') toast(tr().soon + '…'); return; }
    const TGA = window.Telegram && window.Telegram.WebApp;
    const inTg = !!(TGA && TGA.initData);
    try {
      if (inTg && /^https:\/\/t\.me\//i.test(url) && TGA.openTelegramLink) return TGA.openTelegramLink(url);
      if (inTg && TGA.openLink) return TGA.openLink(url);
    } catch (e) {}
    window.open(url, '_blank', 'noopener');
  }

  function block(variant) {
    const t = tr(), L = getLinks();
    const btn = ([k, n], size) => `<button class="lk-btn ${L[k] ? '' : 'off'}" data-lk="${k}" title="${esc2(t[n])}">${ICONS[k](size)}<span>${esc2(t[n])}</span>${L[k] ? '' : `<small>${esc2(t.soon)}</small>`}</button>`;
    if (variant === 'bar') return `<div class="lk-bar"><span class="lk-bar-t">📢 ${esc2(t.title)}</span><div class="lk-row">${ORDER.map((x) => btn(x, 30)).join('')}</div></div>`;
    return `<div class="lk-card"><div class="lk-title">📢 ${esc2(t.title)}</div><div class="lk-sub">${esc2(t.sub)}</div><div class="lk-row big">${ORDER.map((x) => btn(x, 46)).join('')}</div></div>`;
  }

  // --- вставка на экраны «Играть» и «Профиль» ---
  const origPlay = window.viewPlay;
  if (typeof origPlay === 'function') window.viewPlay = function () { return block('bar') + origPlay.apply(this, arguments); };
  const origProfile = window.viewProfile;
  if (typeof origProfile === 'function') window.viewProfile = function () { return origProfile.apply(this, arguments) + block('card'); };

  // клики — один обработчик на весь документ
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-lk]');
    if (b) { e.preventDefault(); open(b.dataset.lk); }
  });

  // --- админ-панель → «Соцсети» ---
  window.viewAdminLinks = function () {
    const L = S.links || {};
    const f = (k, label, ph) => `<label class="lk-f"><span>${ICONS[k](22)} ${label}</span><input id="lkIn_${k}" value="${esc2(L[k] || '')}" placeholder="${ph}" inputmode="url" autocomplete="off"></label>`;
    return `<div class="lk-admin">
      <p class="muted">Эти ссылки видят все игроки — иконки на вкладке «Играть» и в «Профиле». Пустое поле = иконка с подписью «скоро».</p>
      ${f('telegram', 'Telegram-канал', 'https://t.me/имя_канала')}
      ${f('instagram', 'Instagram', 'https://instagram.com/имя')}
      ${f('wikipedia', 'Вики (Fandom)', 'https://mafiaqav.fandom.com/ru/wiki/Mafia_QAV')}
      <button class="btn gold wide" id="lkSave">Сохранить</button></div>`;
  };
  function bindAdmin() {
    const b = document.getElementById('lkSave'); if (!b) return;
    b.onclick = () => {
      const v = (k) => ((document.getElementById('lkIn_' + k) || {}).value || '').trim();
      b.disabled = true;
      send({ type: 'adminLinks', telegram: v('telegram'), instagram: v('instagram'), wikipedia: v('wikipedia') });
      setTimeout(() => { b.disabled = false; }, 1500);
    };
  }
  const origRenderMain = window.renderMain;
  window.renderMain = function () { origRenderMain.apply(this, arguments); if (S.tab === 'admin' && S.admTab === 'links') bindAdmin(); };

  // --- сообщения сервера ---
  const origSocial = window.onSocialMessage;
  window.onSocialMessage = function (m) {
    if (m && m.type === 'links') {
      S.links = m.links || {};
      if (m.saved && typeof toast === 'function') toast('Ссылки сохранены ✅');
      if (!S.table && (S.tab === 'play' || S.tab === 'profile' || S.tab === 'admin') && typeof render === 'function') render();
      return;
    }
    if (typeof origSocial === 'function') origSocial(m);
  };

  // --- стили ---
  const css = `
  .lk-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 12px;padding:8px 10px;border-radius:14px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1)}
  .lk-bar-t{font-weight:700;font-size:14px;white-space:nowrap}
  .lk-row{display:flex;gap:6px}
  .lk-row.big{justify-content:space-around;gap:10px;margin-top:10px}
  .lk-btn{position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;background:none;border:0;color:inherit;padding:2px 4px;cursor:pointer;font:inherit;transition:transform .15s}
  .lk-btn:active{transform:scale(.92)}
  .lk-btn span{font-size:10px;opacity:.85}
  .lk-bar .lk-btn span{display:none}
  .lk-btn svg{display:block;border-radius:50%;box-shadow:0 2px 8px rgba(0,0,0,.35)}
  .lk-btn.off svg{filter:grayscale(.85);opacity:.5}
  .lk-btn small{position:absolute;top:-4px;right:-6px;font-size:8px;padding:1px 4px;border-radius:6px;background:#2a3355;color:#cfd6ff}
  .lk-card{margin:16px 0 8px;padding:14px;border-radius:16px;background:linear-gradient(160deg,rgba(255,255,255,.08),rgba(255,255,255,.03));border:1px solid rgba(255,255,255,.12);text-align:center}
  .lk-title{font-weight:800;font-size:16px}
  .lk-sub{font-size:12px;opacity:.7;margin-top:4px}
  .lk-card .lk-btn span{font-size:12px}
  .lk-admin{display:flex;flex-direction:column;gap:12px;margin-top:10px}
  .lk-f{display:flex;flex-direction:column;gap:6px}
  .lk-f span{display:flex;align-items:center;gap:8px;font-weight:600}
  .lk-f input{width:100%;box-sizing:border-box}`;
  const st = document.createElement('style'); st.id = 'lkStyles'; st.textContent = css; document.head.appendChild(st);
})();
