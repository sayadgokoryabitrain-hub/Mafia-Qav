/* Mafia QAV — обновление «Соцсеть»: лента новостей, сторис на 24 часа, подписки, боевой пропуск.
   Подключается после app.js и social.js. Сервер — server/social.js и server/pass.js. */
(function () {
  if (typeof S === 'undefined' || typeof TABS === 'undefined') return;

  // ---------- вкладка «Лента» в нижнем меню ----------
  if (!TABS.some((t) => t[0] === 'feed')) TABS.splice(1, 0, ['feed', 'chat', 'Лента']);
  S.feedScope = S.feedScope || 'all';

  const ago = (t) => {
    const s = Math.max(1, Math.floor((Date.now() - t) / 1000));
    if (s < 60) return 'только что';
    if (s < 3600) return Math.floor(s / 60) + ' мин назад';
    if (s < 86400) return Math.floor(s / 3600) + ' ч назад';
    if (s < 7 * 86400) return Math.floor(s / 86400) + ' д назад';
    return new Date(t).toLocaleDateString(window.LOCALE || 'ru');
  };
  const nl = (s) => esc(s).replace(/\n/g, '<br>');
  const plural = (n, a, b, c) => { const k = n % 10, h = n % 100; return n + ' ' + (k === 1 && h !== 11 ? a : k >= 2 && k <= 4 && (h < 10 || h >= 20) ? b : c); };
  const reRender = (tabs) => { if (!S.table && tabs.includes(S.tab)) render(); };
  const frameName = (id) => {
    const sh = S.shop || {};
    const f = (sh.frames || []).concat(sh.diamondFrames || []).find((x) => x.id === id);
    return f ? f.name : (sh.passFrames && sh.passFrames[id]) || ({ premium: 'Premium', champion: 'Чемпион Кубка', santa: 'Дед Мороз' })[id] || id;
  };

  // ---------- картинка из галереи → сжатая webp/jpeg (до ~380 КБ) ----------
  function pickImage(cb, maxSide = 1080) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => {
      const file = inp.files && inp.files[0]; if (!file) return;
      if (!/^image\//.test(file.type)) return toast('Выбери картинку', true);
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        let w = img.naturalWidth, h = img.naturalHeight;
        const k = Math.min(1, maxSide / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h);
        const webp = c.toDataURL('image/webp', 0.8).startsWith('data:image/webp');
        const type = webp ? 'image/webp' : 'image/jpeg';
        let q = 0.82, data = c.toDataURL(type, q);
        while (data.length > 500000 && q > 0.35) { q -= 0.1; data = c.toDataURL(type, q); }
        if (data.length > 540000) { toast('Картинка слишком большая', true); return; }
        cb(data);
      };
      img.onerror = () => { URL.revokeObjectURL(url); toast('Не удалось открыть картинку', true); };
      img.src = url;
    };
    inp.click();
  }

  // =================== ЛЕНТА ===================
  function storiesBar() {
    const groups = S.stories || [];
    const mine = groups.find((g) => g.mine);
    const add = `<button class="st-item st-add" id="stAdd"><span class="st-ring ${mine ? 'has' : ''}"><span class="st-av">${av(S.me.avatar, 54)}</span><i class="st-plus">${IC('plus', 14)}</i></span><small>Ваша сторис</small></button>`;
    const others = groups.filter((g) => !g.mine).map((g, i) => `<button class="st-item" data-story="${esc(g.author.id)}"><span class="st-ring ${g.unseen ? 'new' : ''}"><span class="st-av frame-${g.author.frame || 'none'}">${av(g.author.avatar, 54)}</span></span><small>${esc(g.author.name)}</small></button>`).join('');
    return `<div class="stories-bar">${add}${mine ? `<button class="st-item" data-story="${esc(S.me.id)}"><span class="st-ring"><span class="st-av">${av(S.me.avatar, 54)}</span></span><small>Моя (${mine.items.length})</small></button>` : ''}${others}</div>`;
  }

  function postCard(p) {
    const a = p.author;
    const menu = [];
    if (p.canPin) menu.push(`<button data-pin="${p.id}">${p.pinned ? 'Открепить' : 'Закрепить вверху'}</button>`);
    if (p.canHide) menu.push(`<button data-hide="${p.id}">${p.hidden ? 'Вернуть в ленту' : 'Скрыть'}</button>`);
    if (p.canDel) menu.push(`<button class="danger-link" data-pdel="${p.id}">Удалить</button>`);
    if (!p.mine) menu.push(`<button data-prep="${p.id}">${p.reported ? 'Жалоба отправлена' : 'Пожаловаться'}</button>`);
    return `<article class="post ${p.pinned ? 'pinned' : ''} ${p.hidden ? 'hid' : ''}" data-post="${p.id}">
      ${p.pinned ? `<div class="post-pin">${IC('star', 13)} Закреплено</div>` : ''}
      ${p.hidden ? `<div class="post-pin hidtag">Скрыт модерацией${p.reports ? ' · жалоб: ' + p.reports : ''}</div>` : ''}
      <header class="post-head"><button class="post-au" data-prof="${esc(a.id)}"><span class="av-sm frame-${a.frame || 'none'}">${av(a.avatar, 40)}</span>
        <span class="post-nm"><b>${vipName(a)}</b>${a.clanTag ? `<small class="clan-tag">[${esc(a.clanTag)}]</small>` : ''}<small class="muted">${ago(p.t)}</small></span></button>
        ${menu.length ? `<button class="post-more" data-more="${p.id}">⋯</button><div class="post-menu hidden" id="pm_${p.id}">${menu.join('')}</div>` : ''}</header>
      ${p.text ? `<div class="post-text">${nl(p.text)}</div>` : ''}
      ${p.img ? `<button class="post-img" data-img="${esc(p.img)}"><img src="${esc(p.img)}" alt="" loading="lazy"></button>` : ''}
      <footer class="post-act"><button class="${p.liked ? 'on' : ''}" data-like="${p.id}"><span class="heart">${p.liked ? '❤️' : '🤍'}</span> ${p.likes}</button>
        <button data-cmt="${p.id}">💬 ${p.comments}</button></footer>
    </article>`;
  }

  function composer() {
    const d = S.draft || {};
    return `<div class="composer">
      <div class="cmp-row"><span class="av-sm frame-${S.me.frame || 'none'}">${av(S.me.avatar, 38)}</span>
        <textarea id="cmpText" maxlength="500" rows="${d.text ? 3 : 1}" placeholder="Что нового? Расскажи о победе, позови за стол…">${esc(d.text || '')}</textarea></div>
      ${d.img ? `<div class="cmp-img"><img src="${d.img}" alt=""><button id="cmpImgX">✕</button></div>` : ''}
      <div class="cmp-bar"><button class="btn small ghost" id="cmpPhoto">${IC('cam', 16)} Фото</button><span class="muted cmp-hint">до 3 постов в день</span>
        <button class="btn small primary" id="cmpGo">Опубликовать</button></div></div>`;
  }

  window.viewFeed = function viewFeed() {
    if (S.feedScope === 'user' && S.feedUser) return viewUserFeed();
    const list = S.feed2 && S.feed2.scope === S.feedScope ? S.feed2.posts : null;
    return `<div class="feed">
      <div class="feed-title"><b>Лента</b><button class="btn small" id="feedPass">⚔️ Пропуск${S.me.pass && S.me.pass.claimable ? `<i class="fb-badge">${S.me.pass.claimable}</i>` : ''}</button></div>
      ${storiesBar()}
      ${composer()}
      <div class="seg feed-seg"><button class="${S.feedScope === 'all' ? 'on' : ''}" data-scope="all">Все</button><button class="${S.feedScope === 'following' ? 'on' : ''}" data-scope="following">Подписки · ${S.me.following || 0}</button></div>
      ${list === null ? '<div class="muted center feed-empty">Загрузка…</div>'
        : list.length ? list.map(postCard).join('') + (S.feed2.more ? '<button class="btn wide ghost" id="feedMore">Показать ещё</button>' : '')
        : `<div class="feed-empty center"><div class="big-emoji">📰</div><div class="muted">${S.feedScope === 'following' ? 'Здесь будут посты тех, на кого ты подписан. Открой профиль игрока и нажми «Подписаться».' : 'Пока нет постов. Будь первым!'}</div></div>`}
    </div>`;
  };

  function viewUserFeed() {
    const f = S.feed2 && S.feed2.scope === 'user' && S.feed2.uid === S.feedUser ? S.feed2 : null;
    const u = f && f.user;
    return `<div class="feed">
      <button class="link back-mini" id="feedBack">‹ Лента</button>
      ${u ? `<div class="uf-head"><span class="av-big frame-${u.frame || 'none'} ${u.hasStory ? 'story-on' : ''}" ${u.hasStory ? `data-story="${esc(u.id)}"` : ''}>${av(u.avatar, 84)}</span>
        <div class="pname">${vipName(u)}</div>${socialStats(u)}${u.id !== S.me.id ? followBtn(u) : ''}</div>` : ''}
      ${!f ? '<div class="muted center feed-empty">Загрузка…</div>' : f.posts.length ? f.posts.map(postCard).join('') + (f.more ? '<button class="btn wide ghost" id="feedMore">Показать ещё</button>' : '') : '<div class="muted center feed-empty">Постов пока нет</div>'}
    </div>`;
  }

  const socialStats = (u) => `<div class="soc-stats"><button data-flist="followers" data-fid="${esc(u.id)}"><b>${u.followers || 0}</b><span>подписчиков</span></button>
    <button data-flist="following" data-fid="${esc(u.id)}"><b>${u.following || 0}</b><span>подписок</span></button><button data-uposts="${esc(u.id)}"><b>${u.posts || 0}</b><span>постов</span></button></div>`;
  const followBtn = (u) => `<button class="btn ${u.isFollowing ? 'ghost' : 'primary'} wide follow-btn" data-follow="${esc(u.id)}" data-on="${u.isFollowing ? 1 : 0}">${u.isFollowing ? '✓ Вы подписаны' : u.followsYou ? 'Подписаться в ответ' : '+ Подписаться'}</button>`;

  function loadFeed(scope, extra = {}) { send({ type: 'feed', scope, ...extra }); }
  function openUser(uid) { S.feedScope = 'user'; S.feedUser = uid; S.feed2 = null; closeModal(); if (S.tab !== 'feed') goTab('feed'); else render(); loadFeed('user', { uid }); }

  function bindFeed() {
    const root = app();
    const on = (sel, fn) => root.querySelectorAll(sel).forEach((b) => (b.onclick = (e) => fn(b, e)));
    on('[data-scope]', (b) => { S.feedScope = b.dataset.scope; S.feed2 = null; render(); loadFeed(S.feedScope); });
    on('#feedBack', () => { S.feedScope = 'all'; S.feedUser = null; S.feed2 = null; render(); loadFeed('all'); });
    on('#feedPass', () => goTab('pass'));
    on('#feedMore', () => { const ps = S.feed2.posts; const last = ps.filter((p) => !p.pinned).pop(); loadFeed(S.feed2.scope, { before: last ? last.t : 0, uid: S.feed2.uid }); });
    const ta = $('#cmpText');
    if (ta) { ta.oninput = () => { S.draft = S.draft || {}; S.draft.text = ta.value; ta.rows = ta.value ? 3 : 1; }; ta.onfocus = () => { ta.rows = 3; }; }
    on('#cmpPhoto', () => pickImage((data) => { S.draft = S.draft || {}; S.draft.text = ta ? ta.value : ''; S.draft.img = data; render(); }));
    on('#cmpImgX', () => { S.draft.img = null; render(); });
    on('#cmpGo', (b) => {
      const d = S.draft || {}; const text = (ta ? ta.value : '').trim();
      if (!text && !d.img) return toast('Напиши текст или добавь фото', true);
      b.disabled = true; send({ type: 'postCreate', text, img: d.img || null }); toast('Публикуем…');
    });
    on('#stAdd', () => storyComposer());
    on('[data-story]', (b) => openStories(b.dataset.story));
    on('[data-prof]', (b) => send({ type: 'profileOf', id: b.dataset.prof }));
    on('[data-like]', (b) => send({ type: 'postLike', id: b.dataset.like }));
    on('[data-cmt]', (b) => openComments(b.dataset.cmt));
    on('[data-img]', (b) => viewImage(b.dataset.img));
    on('[data-more]', (b) => { const m = $('#pm_' + b.dataset.more); root.querySelectorAll('.post-menu').forEach((x) => x !== m && x.classList.add('hidden')); m.classList.toggle('hidden'); });
    on('[data-pin]', (b) => send({ type: 'postPin', id: b.dataset.pin }));
    on('[data-hide]', (b) => send({ type: 'postHide', id: b.dataset.hide }));
    on('[data-prep]', (b) => send({ type: 'postReport', id: b.dataset.prep }));
    on('[data-pdel]', (b) => modal(`<div class="m-title">Удалить пост?</div><p class="muted">Его нельзя будет вернуть.</p><div class="row"><button class="btn ghost" data-close>Отмена</button><button class="btn danger" id="pdelOk">Удалить</button></div>`) || ($('#pdelOk').onclick = () => { send({ type: 'postDelete', id: b.dataset.pdel }); closeModal(); }));
    bindSocial(root);
  }
  function bindSocial(root) {
    root.querySelectorAll('[data-follow]').forEach((b) => (b.onclick = () => send({ type: b.dataset.on === '1' ? 'unfollow' : 'follow', id: b.dataset.follow })));
    root.querySelectorAll('[data-flist]').forEach((b) => (b.onclick = () => send({ type: 'followList', id: b.dataset.fid, kind: b.dataset.flist })));
    root.querySelectorAll('[data-uposts]').forEach((b) => (b.onclick = () => openUser(b.dataset.uposts)));
  }

  function viewImage(src) {
    modal(`<div class="img-view"><img src="${esc(src)}" alt=""></div><button class="btn ghost wide" data-close>Закрыть</button>`);
  }

  // ---------- комментарии ----------
  function openComments(id) {
    S.cmtOpen = id;
    modal(`<div class="m-title">Комментарии</div><div class="cmt-list" id="cmtList"><div class="muted center">Загрузка…</div></div>
      <div class="row cmt-row"><input id="cmtIn" maxlength="300" placeholder="Написать комментарий…"><button class="btn primary" id="cmtGo">${IC('chat', 16)}</button></div>`);
    send({ type: 'postComments', id });
    const go = () => { const v = $('#cmtIn').value.trim(); if (!v) return; send({ type: 'postComment', id, text: v }); $('#cmtIn').value = ''; };
    $('#cmtGo').onclick = go; $('#cmtIn').onkeydown = (e) => { if (e.key === 'Enter') go(); };
  }
  function fillComments(m) {
    const box = $('#cmtList'); if (!box || S.cmtOpen !== m.id) return;
    box.innerHTML = m.list.length ? m.list.map((c) => `<div class="cmt"><button class="av-sm frame-${c.author.frame || 'none'}" data-prof="${esc(c.author.id)}">${av(c.author.avatar, 32)}</button>
      <div class="cmt-body"><div><b>${vipName(c.author)}</b> <small class="muted">${ago(c.t)}</small>${c.canDel ? ` <button class="link danger-link" data-cdel="${c.id}">удалить</button>` : ''}</div><div>${nl(c.text)}</div></div></div>`).join('') : '<div class="muted center">Пока нет комментариев</div>';
    box.scrollTop = box.scrollHeight;
    box.querySelectorAll('[data-cdel]').forEach((b) => (b.onclick = () => send({ type: 'postCommentDelete', id: m.id, cid: b.dataset.cdel })));
    box.querySelectorAll('[data-prof]').forEach((b) => (b.onclick = () => send({ type: 'profileOf', id: b.dataset.prof })));
  }

  // ---------- подписчики ----------
  function showFollowList(m) {
    modal(`<div class="m-title">${m.kind === 'following' ? 'Подписки' : 'Подписчики'}</div>
      <div class="flist">${m.list.length ? m.list.map((u) => `<div class="fr-row"><button class="av-sm frame-${u.frame || 'none'}" data-prof="${esc(u.id)}">${av(u.avatar, 36)}</button><div class="fr-main">${vipName(u)}</div>
        ${u.id !== S.me.id ? `<button class="btn small ${u.isFollowing ? 'ghost' : 'primary'}" data-follow="${esc(u.id)}" data-on="${u.isFollowing ? 1 : 0}">${u.isFollowing ? '✓' : '+ Подписаться'}</button>` : ''}</div>`).join('') : '<div class="muted center">Пока никого</div>'}</div>
      <button class="btn ghost wide" data-close>Закрыть</button>`);
    const box = $('#modal');
    box.querySelectorAll('[data-prof]').forEach((b) => (b.onclick = () => send({ type: 'profileOf', id: b.dataset.prof })));
    box.querySelectorAll('[data-follow]').forEach((b) => (b.onclick = () => { send({ type: b.dataset.on === '1' ? 'unfollow' : 'follow', id: b.dataset.follow }); b.dataset.on = b.dataset.on === '1' ? '0' : '1'; b.textContent = b.dataset.on === '1' ? '✓' : '+ Подписаться'; b.className = 'btn small ' + (b.dataset.on === '1' ? 'ghost' : 'primary'); }));
  }

  // =================== СТОРИС ===================
  const BGS = { red: 'linear-gradient(160deg,#ff4d61,#7a0010)', night: 'linear-gradient(160deg,#1b2a5c,#070b1a)', gold: 'linear-gradient(160deg,#ffe9a8,#c48f22)', green: 'linear-gradient(160deg,#3ccf7a,#0d4a2a)', purple: 'linear-gradient(160deg,#b06bff,#2a0a4a)', blue: 'linear-gradient(160deg,#4ea8ff,#0a2a5a)' };
  function storyComposer() {
    S.stDraft = S.stDraft || { bg: 'red', text: '', img: null };
    const d = S.stDraft;
    modal(`<div class="m-title">Новая сторис</div><p class="muted">Видна всем 24 часа, потом удаляется сама. До 3 сторис в день.</p>
      <div class="st-prev" style="background:${d.img ? '#000' : BGS[d.bg]}">${d.img ? `<img src="${d.img}" alt="">` : ''}<div class="st-txt">${esc(d.text || (d.img ? '' : 'Твой текст'))}</div></div>
      <div class="row st-tools"><button class="btn small" id="stPhoto">${IC('cam', 16)} ${d.img ? 'Другое фото' : 'Фото'}</button>${d.img ? '<button class="btn small ghost" id="stNoPhoto">Без фото</button>' : ''}</div>
      ${d.img ? '' : `<div class="st-bgs">${Object.keys(BGS).map((k) => `<button class="${d.bg === k ? 'on' : ''}" data-bg="${k}" style="background:${BGS[k]}"></button>`).join('')}</div>`}
      <input id="stText" maxlength="140" placeholder="Подпись (необязательно)" value="${esc(d.text || '')}">
      <div class="row"><button class="btn ghost" data-close>Отмена</button><button class="btn primary" id="stGo">Опубликовать</button></div>`);
    $('#stPhoto').onclick = () => pickImage((data) => { d.img = data; d.text = $('#stText') ? $('#stText').value : d.text; storyComposer(); }, 1280);
    if ($('#stNoPhoto')) $('#stNoPhoto').onclick = () => { d.img = null; storyComposer(); };
    document.querySelectorAll('[data-bg]').forEach((b) => (b.onclick = () => { d.bg = b.dataset.bg; d.text = $('#stText').value; storyComposer(); }));
    $('#stText').oninput = () => { d.text = $('#stText').value; const t = document.querySelector('.st-prev .st-txt'); if (t) t.textContent = d.text || (d.img ? '' : 'Твой текст'); };
    $('#stGo').onclick = () => {
      d.text = $('#stText').value.trim();
      if (!d.img && !d.text) return toast('Добавь фото или текст', true);
      send({ type: 'storyCreate', img: d.img, text: d.text, bg: d.bg }); S.stDraft = null; closeModal(); toast('Публикуем…');
    };
  }

  let SV = null;   // просмотр сторис
  function openStories(uid) {
    const groups = S.stories || [];
    const gi = groups.findIndex((g) => g.author.id === uid);
    if (gi < 0) { send({ type: 'stories' }); return toast('Сторис уже нет', true); }
    closeStories();
    const el = document.createElement('div'); el.className = 'story-view'; el.id = 'storyView';
    document.body.appendChild(el);
    const g = groups[gi];
    const first = Math.max(0, g.items.findIndex((i) => !i.seen));
    SV = { gi, ii: g.mine ? 0 : first, el, timer: 0, start: 0, paused: false };
    showStory();
  }
  function closeStories() {
    if (!SV) return;
    clearTimeout(SV.timer); cancelAnimationFrame(SV.raf); SV.el.remove(); SV = null;
    if (S.tab === 'feed' && !S.table) render();
  }
  const STORY_MS = 6000;
  function showStory() {
    const groups = S.stories || [];
    const g = groups[SV.gi]; if (!g) return closeStories();
    const it = g.items[SV.ii]; if (!it) return closeStories();
    if (!it.seen && !g.mine) { it.seen = true; send({ type: 'storyView', id: it.id }); g.unseen = g.items.some((x) => !x.seen); }
    const a = g.author;
    SV.el.innerHTML = `<div class="sv-box" style="background:${it.img ? '#000' : BGS[it.bg] || BGS.red}">
      <div class="sv-bars">${g.items.map((x, i) => `<i><b style="width:${i < SV.ii ? 100 : 0}%"></b></i>`).join('')}</div>
      <div class="sv-head"><span class="av-sm frame-${a.frame || 'none'}">${av(a.avatar, 34)}</span><b>${esc(a.name)}</b><small>${ago(it.t)}</small><button class="sv-x" id="svX">✕</button></div>
      ${it.img ? `<img class="sv-img" src="${esc(it.img)}" alt="">` : ''}
      ${it.text ? `<div class="sv-text ${it.img ? 'cap' : ''}">${esc(it.text)}</div>` : ''}
      <button class="sv-tap l" id="svPrev"></button><button class="sv-tap r" id="svNext"></button>
      ${g.mine ? `<div class="sv-foot"><button class="btn small ghost" id="svViews">👁 ${it.views || 0}</button><button class="btn small danger" id="svDel">Удалить</button></div>`
        : `<div class="sv-foot"><button class="btn small ghost" id="svProf">Профиль</button></div>`}
    </div>`;
    $('#svX').onclick = closeStories;
    $('#svPrev').onclick = () => step(-1);
    $('#svNext').onclick = () => step(1);
    if ($('#svDel')) $('#svDel').onclick = () => { send({ type: 'storyDelete', id: it.id }); closeStories(); };
    if ($('#svViews')) $('#svViews').onclick = () => { SV.paused = true; send({ type: 'storyViewers', id: it.id }); };
    if ($('#svProf')) $('#svProf').onclick = () => { const id = a.id; closeStories(); send({ type: 'profileOf', id }); };
    const bar = SV.el.querySelectorAll('.sv-bars b')[SV.ii];
    SV.start = performance.now(); SV.paused = false;
    cancelAnimationFrame(SV.raf);
    const tickBar = (tm) => {
      if (!SV) return;
      if (SV.paused) { SV.start += 16; }
      const p = Math.min(1, (tm - SV.start) / STORY_MS);
      if (bar) bar.style.width = (p * 100) + '%';
      if (p >= 1) return step(1);
      SV.raf = requestAnimationFrame(tickBar);
    };
    SV.raf = requestAnimationFrame(tickBar);
  }
  function step(d) {
    if (!SV) return;
    const groups = S.stories || [];
    const g = groups[SV.gi];
    SV.ii += d;
    if (SV.ii >= g.items.length) { SV.gi += 1; SV.ii = 0; if (!groups[SV.gi]) return closeStories(); }
    if (SV.ii < 0) { SV.gi -= 1; if (SV.gi < 0) { SV.gi = 0; SV.ii = 0; } else SV.ii = groups[SV.gi].items.length - 1; }
    showStory();
  }
  function showViewers(m) {
    if (!SV) return;
    const box = document.createElement('div'); box.className = 'sv-viewers';
    box.innerHTML = `<div class="m-title">Просмотры · ${m.list.length}</div>${m.list.map((u) => `<div class="fr-row"><span class="av-sm">${av(u.avatar, 32)}</span><div class="fr-main">${vipName(u)}</div></div>`).join('') || '<div class="muted center">Пока никто</div>'}<button class="btn wide ghost" id="svvClose">Закрыть</button>`;
    SV.el.appendChild(box);
    box.querySelector('#svvClose').onclick = () => { box.remove(); if (SV) { SV.paused = false; } };
  }

  // =================== ПРОФИЛЬ: подписки и мои рамки ===================
  const origShowProfileOf = window.showProfileOf;
  window.showProfileOf = function (u) {
    origShowProfileOf(u);
    if (u.followers === undefined) return;
    const head = document.querySelector('#modal .profile-head'); if (!head) return;
    if (u.hasStory) { const avb = head.querySelector('.av-big'); if (avb) { avb.classList.add('story-on'); avb.onclick = () => { closeModal(); openStories(u.id); }; } }
    const block = document.createElement('div');
    block.className = 'prof-social';
    block.innerHTML = socialStats(u) + (u.id !== S.me.id ? followBtn(u) : '');
    head.after(block);
    bindSocial(document.getElementById('modal'));
  };
  function myFrames() {
    const me = S.me;
    const all = me.frames || [];
    if (!all.length) return '';
    return `<div class="section-title">Мои рамки · ${all.length}</div><div class="my-frames">${all.map((f) => `<button class="mf ${me.frame === f ? 'on' : ''}" data-mywear="${me.frame === f ? '' : esc(f)}"><span class="frame-demo frame-${esc(f)}">${av(me.avatar, 56)}</span><small>${esc(frameName(f))}</small><i>${me.frame === f ? 'Надета' : 'Надеть'}</i></button>`).join('')}</div>`;
  }
  const origViewProfile = window.viewProfile;
  window.viewProfile = function () {
    let h = origViewProfile();
    const me = S.me;
    const soc = `<div class="soc-stats mine"><button data-flist="followers" data-fid="${esc(me.id)}"><b>${me.followers ?? '·'}</b><span>подписчиков</span></button><button data-flist="following" data-fid="${esc(me.id)}"><b>${me.following || 0}</b><span>подписок</span></button><button data-uposts="${esc(me.id)}"><b>📰</b><span>мои посты</span></button></div>
      ${passBanner(true)}${myFrames()}`;
    const mark = '<label class="lbl">Имя</label>';
    return h.includes(mark) ? h.replace(mark, soc + mark) : h + soc;
  };

  // =================== БОЕВОЙ ПРОПУСК ===================
  function passBanner(compact) {
    const p = S.me && S.me.pass; if (!p) return '';
    const lvl = p.level, max = (S.passInfo && S.passInfo.levels) || 30, per = (S.passInfo && S.passInfo.xpPerLevel) || 100;
    const inLvl = lvl >= max ? per : p.xp - lvl * per;
    return `<button class="pass-banner ${compact ? 'compact' : ''}" id="passOpen"><div class="pb-left"><div class="ny-kicker">⚔️ Боевой пропуск · сезон ${p.season}</div>
      <div class="pb-title">Уровень ${lvl}<small>/${max}</small>${p.paid ? ' <span class="pb-paid">💎 Премиум</span>' : ''}</div>
      <div class="pb-bar"><i style="width:${Math.round((inLvl / per) * 100)}%"></i></div><div class="pb-sub">До конца сезона: ${countdown(p.end)}</div></div>
      <div class="pb-right">${p.claimable ? `<span class="pb-claim">Забрать<b>${p.claimable}</b></span>` : `<span class="pb-go">Открыть ›</span>`}</div></button>`;
  }
  const rewardIcon = (r) => !r ? '' : r.frame ? `<span class="frame-demo rw-frame frame-${esc(r.frame)}">${av(S.me.avatar, 40)}</span>` : r.coins ? `<span class="rw-big">${COIN(22)}</span>` : r.diamonds ? '<span class="rw-big">💎</span>' : r.energy ? '<span class="rw-big">⚡</span>' : r.spins ? '<span class="rw-big">🎡</span>' : r.vip ? `<span class="rw-big">${IC('crown', 22)}</span>` : '';
  const rewardLabel = (r) => !r ? '' : r.frame ? frameName(r.frame) : r.coins ? `${r.coins} коинов` : r.diamonds ? `${r.diamonds} алмазов` : r.energy ? `${r.energy} энергии` : r.spins ? `${plural(r.spins, 'спин', 'спина', 'спинов')}` : r.vip ? `Premium ${r.vip} дн.` : '';

  window.viewPass = function viewPass() {
    const P = S.passInfo;
    if (!P) return '<div class="muted center feed-empty">Загрузка…</div>';
    if (!P.active) return `<button class="link back-mini" data-tab="feed">‹ Назад</button><div class="feed-empty center"><div class="big-emoji">⚔️</div><div class="muted">Сезон сейчас не идёт. Следи за новостями!</div></div>`;
    const per = P.xpPerLevel, lvl = P.level, inLvl = lvl >= P.levels ? per : P.xp - lvl * per;
    const claimN = P.rewards.reduce((n, r, i) => n + (i + 1 <= lvl ? ((r.free && !P.free.includes(i + 1)) ? 1 : 0) + ((P.paid && r.paid && !P.prem.includes(i + 1)) ? 1 : 0) : 0), 0);
    const rows = P.rewards.map((r, i) => {
      const L = i + 1, open = L <= lvl;
      const cell = (rw, track, done, locked) => !rw ? '<div class="bp-cell empty"></div>'
        : `<div class="bp-cell ${track} ${done ? 'done' : open && !locked ? 'ready' : 'lock'}">${rewardIcon(rw)}<small>${esc(rewardLabel(rw))}</small>
          ${done ? '<i class="bp-st">✓</i>' : open && !locked ? `<button class="btn small ${track === 'paid' ? 'gold' : 'primary'}" data-claim="${L}" data-track="${track}">Забрать</button>` : locked ? '<i class="bp-st">🔒</i>' : ''}</div>`;
      return `<div class="bp-row ${open ? 'open' : ''} ${L === lvl + 1 ? 'next' : ''}"><div class="bp-lvl">${L}</div>${cell(r.free, 'free', P.free.includes(L), false)}${cell(r.paid, 'paid', P.prem.includes(L), !P.paid)}</div>`;
    }).join('');
    return `<button class="link back-mini" data-tab="feed">‹ Лента</button>
      <div class="bp-hero"><div class="ny-kicker">⚔️ Боевой пропуск</div><div class="ny-title">${esc(P.name)}</div>
        <div class="ny-sub">До конца сезона: ${countdown(P.end)}</div>
        <div class="bp-level"><b>${lvl}</b><span>уровень из ${P.levels}</span></div>
        <div class="pb-bar big"><i style="width:${Math.round((inLvl / per) * 100)}%"></i></div>
        <div class="ny-sub">${lvl >= P.levels ? 'Максимальный уровень!' : `${inLvl} / ${per} опыта до уровня ${lvl + 1}`}</div>
        ${P.paid ? '<div class="pb-paid big">💎 Премиум-пропуск открыт</div>' : `<button class="btn gold wide" id="passBuy">Открыть премиум-дорожку · 💎 ${P.price}</button>`}
        ${claimN ? `<button class="btn primary wide" id="passAll" style="margin-top:8px">Забрать все награды (${claimN})</button>` : ''}</div>
      <div class="bp-how">Опыт: партия в Мафию +${P.xpRules.game}, победа ещё +${P.xpRules.win} · Дурак +${P.xpRules.durak} (победа +${P.xpRules.durakWin}) · уровень «Пиратского клада» +${P.xpRules.m3} · задание дня +${P.xpRules.task}. Игры с тестовыми ботами опыт не дают.</div>
      <div class="bp-cols"><div></div><div>Бесплатно</div><div>💎 Премиум</div></div>
      <div class="bp-track">${rows}</div>
      <div class="hint">Премиум-дорожка открывается один раз на весь сезон и сразу даёт все награды уже пройденных уровней. Рамки сезона больше нигде не купить.</div>`;
  };
  function bindPass() {
    const root = app();
    root.querySelectorAll('#passOpen').forEach((b) => (b.onclick = () => goTab('pass')));
    const buy = $('#passBuy');
    if (buy) buy.onclick = () => modal(`<div class="m-title">Премиум-пропуск</div><p class="muted">Откроются все награды премиум-дорожки сезона: эксклюзивные рамки «Элита сезона», «Жнец», «Крёстный отец», «Легенда сезона», алмазы, Premium-дни и многое другое.</p>
      <div class="row"><button class="btn ghost" data-close>Отмена</button><button class="btn gold" id="passBuyOk">💎 ${S.passInfo.price}</button></div>`) || ($('#passBuyOk').onclick = () => { send({ type: 'passBuy' }); closeModal(); });
    const all = $('#passAll'); if (all) all.onclick = () => send({ type: 'passClaim', all: true });
    root.querySelectorAll('[data-claim]').forEach((b) => (b.onclick = () => send({ type: 'passClaim', level: Number(b.dataset.claim), track: b.dataset.track })));
  }

  // баннер пропуска на главном экране «Играть → Мафия»
  const origViewPlayMafia = window.viewPlayMafia;
  window.viewPlayMafia = function () { return passBanner(false) + origViewPlayMafia(); };

  // =================== навигация и привязка кнопок ===================
  const origGoTab = window.goTab;
  window.goTab = function (tab) {
    if (tab === 'feed') { if (S.feedScope !== 'user') { loadFeed(S.feedScope); } send({ type: 'stories' }); }
    if (tab === 'pass') send({ type: 'pass' });
    if (tab === 'profile') send({ type: 'profileOf', id: S.me.id, silent: true });
    origGoTab(tab);
  };
  const origRenderMain = window.renderMain;
  window.renderMain = function () {
    origRenderMain();
    if (S.tab === 'feed') bindFeed();
    if (S.tab === 'pass') bindPass();
    if (S.tab === 'profile') {
      bindSocial(app()); bindPass();
      app().querySelectorAll('[data-mywear]').forEach((b) => (b.onclick = () => { send({ type: 'profile', frame: b.dataset.mywear || null }); toast(b.dataset.mywear ? 'Рамка надета' : 'Рамка снята'); }));
    }
    if (S.tab === 'play') bindPass();
  };

  // =================== сообщения сервера ===================
  function onFeedMessage(m) {
    switch (m.type) {
      case 'feed':
        if (m.append && S.feed2 && S.feed2.scope === m.scope) { S.feed2.posts = S.feed2.posts.concat(m.posts); S.feed2.more = m.more; }
        else S.feed2 = m;
        if (m.user && m.user.id === S.me.id) S.me.followers = m.user.followers;
        reRender(['feed']); return true;
      case 'postDone':
        S.draft = null; toast('Пост опубликован');
        if (S.feedScope !== 'user') { S.feedScope = S.feedScope === 'following' ? 'following' : 'all'; loadFeed(S.feedScope); } else loadFeed('user', { uid: S.feedUser });
        return true;
      case 'post':
        if (S.feed2) { const i = S.feed2.posts.findIndex((p) => p.id === m.post.id); if (i >= 0) S.feed2.posts[i] = m.post; }
        reRender(['feed']); return true;
      case 'postGone':
        if (S.feed2) S.feed2.posts = S.feed2.posts.filter((p) => p.id !== m.id);
        toast('Пост удалён'); reRender(['feed']); return true;
      case 'postComments': fillComments(m); return true;
      case 'stories': S.stories = m.groups; if (!SV) reRender(['feed']); return true;
      case 'storyViewers': showViewers(m); return true;
      case 'social': {
        if (S.feed2 && S.feed2.user && S.feed2.user.id === m.id) Object.assign(S.feed2.user, m);
        const b = document.querySelector(`#modal [data-follow="${CSS.escape(m.id)}"].follow-btn`);
        if (b) { const wrap = b.closest('.prof-social'); if (wrap) { wrap.innerHTML = socialStats(m) + followBtn(m); bindSocial(wrap); } }
        toast(m.isFollowing ? 'Вы подписались' : 'Подписка отменена');
        reRender(['feed']); return true;
      }
      case 'followList': showFollowList(m); return true;
      case 'feedPing':
        toast(`${m.name} опубликовал(а) новость`);
        if (S.tab === 'feed' && !S.table) { loadFeed(S.feedScope === 'user' ? 'user' : S.feedScope, S.feedScope === 'user' ? { uid: S.feedUser } : {}); send({ type: 'stories' }); }
        return true;
      case 'socialNote': toast(m.text); return true;
      case 'pass': S.passInfo = m; reRender(['pass', 'profile', 'play', 'feed']); return true;
      case 'passLevel': vibrate && vibrate(60); toast(m.text); if (S.tab === 'pass') send({ type: 'pass' }); return true;
      default: return false;
    }
  }
  const origSocial = window.onSocialMessage;
  window.onSocialMessage = function (m) { if (!onFeedMessage(m) && typeof origSocial === 'function') origSocial(m); };

  // свой профиль: число подписчиков приходит в profileOf — не открываем окно, только сохраняем
  const origShow2 = window.showProfileOf;
  window.showProfileOf = function (u) {
    if (S.me && u.id === S.me.id && S.tab === 'profile' && !S.wantOwnProfile) { S.me.followers = u.followers; if (!S.table) render(); return; }
    origShow2(u);
  };
})();
