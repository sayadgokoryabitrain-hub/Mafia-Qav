/* Mafia QAV — ёлка v2 (рост, игрушки до 50 уровня, цвета), рынок за алмазы, конструктор рамок, оформление стола */
(function () {
  const TS = () => (S.shop && S.shop.tree) || { decor: [], colors: [], paints: [] };
  const decOf = (id) => TS().decor.find((d) => d.id === id);
  const colOf = (id) => TS().colors.find((c) => c.id === id);
  const RAR = { common: 'обычная', rare: 'редкая', legendary: 'легендарная' };

  // ======================= Рамки игроков: CSS из описания =======================
  function cframeCss(f, cls) {
    const a = f.c1, b = f.c2, id = cls || 'frame-' + f.id;
    const base = { ring: `0 0 0 3px ${a}, 0 0 0 6px ${b}`, double: `0 0 0 3px ${a}, 0 0 0 5px #000a, 0 0 0 8px ${b}`,
      triple: `0 0 0 2px ${a}, 0 0 0 4px ${b}, 0 0 0 6px ${a}, 0 0 0 8px ${b}`, dashed: `0 0 0 7px ${b}` }[f.style] || `0 0 0 3px ${a}, 0 0 0 6px ${b}`;
    const kf = 'kf_' + id.replace(/[^a-z0-9_]/gi, '');
    let css = `.${id}{box-shadow:${base}${f.fx === 'glow' ? `,0 0 18px ${a}` : ''} !important;${f.style === 'dashed' ? `outline:3px dashed ${a} !important;outline-offset:1px;` : ''}`;
    let frames = '';
    if (f.fx === 'pulse') frames = `0%,100%{box-shadow:${base},0 0 4px ${a}}50%{box-shadow:${base},0 0 22px ${a},0 0 34px ${b}}`;
    if (f.fx === 'fire') frames = `0%,100%{box-shadow:${base},0 0 10px #ff6a00,0 -4px 16px ${a}}33%{box-shadow:${base},0 0 18px #ffb300,0 -8px 22px #ff3d00}66%{box-shadow:${base},0 0 12px ${a},0 -6px 18px #ff7a00}`;
    if (f.fx === 'ice') frames = `0%,100%{box-shadow:${base},0 0 8px #9fe8ff}50%{box-shadow:${base},0 0 22px #d9f6ff,0 0 32px ${b}}`;
    if (f.fx === 'rainbow') frames = `0%,100%{box-shadow:0 0 0 3px #ff3b3b,0 0 0 6px #ffd23b,0 0 16px #ff3b3b}25%{box-shadow:0 0 0 3px #ffd23b,0 0 0 6px #3bff7a,0 0 16px #ffd23b}50%{box-shadow:0 0 0 3px #3bff7a,0 0 0 6px #3b8cff,0 0 16px #3bff7a}75%{box-shadow:0 0 0 3px #3b8cff,0 0 0 6px #c03bff,0 0 16px #3b8cff}`;
    if (frames) css += `animation:${kf} ${f.fx === 'fire' ? 0.9 : f.fx === 'rainbow' ? 3 : 2}s ease-in-out infinite;`;
    css += '}';
    if (frames) css += `@keyframes ${kf}{${frames}}`;
    if (f.emoji) css += `.${id}{position:relative}.${id}::after{content:'${f.emoji}';position:absolute;top:-14%;right:-12%;font-size:clamp(11px,34%,30px);line-height:1;filter:drop-shadow(0 1px 2px #000a);pointer-events:none;transform:none}`;
    return css;
  }
  function injectCframes() {
    const all = (S.shop && S.shop.cframes) || {};
    let el = document.getElementById('cfStyles');
    if (!el) { el = document.createElement('style'); el.id = 'cfStyles'; document.head.appendChild(el); }
    el.textContent = Object.values(all).map((f) => cframeCss(f)).join('\n');
  }
  function previewCss(f) {
    let el = document.getElementById('cfPreview');
    if (!el) { el = document.createElement('style'); el.id = 'cfPreview'; document.head.appendChild(el); }
    el.textContent = cframeCss(f, 'frame-cf_preview');
  }

  // ======================= Ёлка v2: рисунок =======================
  const BASE_O = [[150, 92], [124, 120], [178, 126], [100, 162], [150, 168], [202, 160], [84, 210], [130, 216], [176, 212], [220, 206], [108, 258], [196, 256]];
  const hw = (y) => Math.max(14, Math.min(118, 12 + (y - 62) * 0.56));   // полуширина ёлки на высоте y (viewBox 300×380)
  function oPositions(n) {
    if (n <= 12) return BASE_O.slice(0, n);
    const rows = Math.max(5, Math.round(Math.sqrt(n * 1.6)));
    const ys = Array.from({ length: rows }, (_, i) => 86 + (i * (266 - 86)) / (rows - 1));
    const wsum = ys.reduce((a, y) => a + hw(y), 0);
    const cnt = ys.map((y) => Math.max(1, Math.round((n * hw(y)) / wsum)));
    let diff = n - cnt.reduce((a, b) => a + b, 0);
    for (let i = rows - 1; diff !== 0; i = (i - 1 + rows) % rows) { if (diff > 0) { cnt[i]++; diff--; } else if (cnt[i] > 1) { cnt[i]--; diff++; } }
    const out = [];
    ys.forEach((y, r) => { const k = cnt[r], w = hw(y) * 0.82; for (let i = 0; i < k; i++) out.push([150 - w + ((i + 0.5) * 2 * w) / k + (r % 2 ? 4 : -4), y]); });
    return out.slice(0, n);
  }
  function uPositions(n) {
    if (n <= 3) return [[92, 336], [150, 340], [208, 336]].slice(0, n);
    return Array.from({ length: n }, (_, i) => [40 + ((i + 0.5) * 220) / n, 334 + (i % 2) * 8]);
  }
  function tintFilters() {
    return TS().colors.map((c) => {
      const [r, g, b] = c.rgb, k = 1.45;
      const row = (v) => `${(0.3 * v * k).toFixed(3)} ${(0.59 * v * k).toFixed(3)} ${(0.11 * v * k).toFixed(3)} 0 0`;
      return `<filter id="tc_${c.id}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${row(r)} ${row(g)} ${row(b)} 0 0 0 1 0"/>${c.anim ? '<feColorMatrix type="hueRotate" values="0"><animate attributeName="values" from="0" to="360" dur="4s" repeatCount="indefinite"/></feColorMatrix>' : ''}</filter>`;
    }).join('');
  }
  // игрушка внутри SVG ёлки: картинка (или эмодзи), цвет, свечение по уровню, номер уровня
  function ornament(o, x, y, w) {
    const dec = decOf(o.d);
    let art;
    if (dec && dec.emoji) art = `<text x="${x}" y="${y + w * 0.32}" font-size="${w * 0.86}" text-anchor="middle">${dec.emoji}</text>`;
    else art = _decor(o.d, 64).replace(/^<svg class="sticker" width="\d+" height="\d+"/, `<svg x="${x - w / 2}" y="${y - w / 2}" width="${w}" height="${w}"`);
    const aura = o.l >= 50 ? `<circle cx="${x}" cy="${y}" r="${w * 0.62}" fill="none" stroke="url(#rbw)" stroke-width="3"><animateTransform attributeName="transform" type="rotate" from="0 ${x} ${y}" to="360 ${x} ${y}" dur="3s" repeatCount="indefinite"/></circle>`
      : o.l >= 25 ? `<circle cx="${x}" cy="${y}" r="${w * 0.6}" fill="#b45cff" opacity=".35"><animate attributeName="opacity" values=".2;.5;.2" dur="2s" repeatCount="indefinite"/></circle>`
      : o.l >= 10 ? `<circle cx="${x}" cy="${y}" r="${w * 0.58}" fill="#ffd35a" opacity=".3"/>` : '';
    const lvl = o.l > 1 ? `<g><circle cx="${x + w * 0.36}" cy="${y + w * 0.36}" r="${Math.max(6, w * 0.2)}" fill="#120c22" stroke="#ffd35a" stroke-width="1"/><text x="${x + w * 0.36}" y="${y + w * 0.36 + Math.max(6, w * 0.2) * 0.42}" font-size="${Math.max(7, w * 0.24)}" font-weight="800" text-anchor="middle" fill="#ffe9a8" font-family="Arial">${o.l}</text></g>` : '';
    return `${aura}<g ${o.c && colOf(o.c) ? `filter="url(#tc_${o.c})"` : ''}>${art}</g>${lvl}`;
  }
  let _tree, _decor;
  function treeV2(t, size = 260, interactive = false, inner = false) {
    if (!t || t.v !== 2 || inner) return _tree(t, size, interactive, inner);
    const base = _tree({ paint: t.paint, top: null, slots: Array(12).fill(null), under: [null, null, null] }, size, false);
    const n = t.slots.length, oW = n <= 12 ? 36 : Math.max(19, 36 - (n - 12) * 0.36);
    const slot = (id, x, y, w, o) => {
      const inside = o ? ornament(o, x, y, w) : interactive ? `<circle cx="${x}" cy="${y}" r="${w / 3}" fill="#ffffff1a" stroke="#ffffffaa" stroke-dasharray="4 3"/><text x="${x}" y="${y + 5}" text-anchor="middle" fill="#fffc" font-size="${Math.max(10, w * 0.42)}" font-family="Arial">+</text>` : '';
      return `<g ${interactive ? `data-slot="${id}" class="tslot"` : ''}>${interactive ? `<rect x="${x - w / 2}" y="${y - w / 2}" width="${w}" height="${w}" fill="transparent"/>` : ''}${inside}</g>`;
    };
    const layer = `<defs>${tintFilters()}<linearGradient id="rbw" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff3b3b"/><stop offset=".33" stop-color="#ffd23b"/><stop offset=".66" stop-color="#3bff7a"/><stop offset="1" stop-color="#3b8cff"/></linearGradient></defs>
      ${slot('top', 150, 30, 54, t.top)}
      ${oPositions(n).map(([x, y], i) => slot('o' + i, x, y, oW, t.slots[i])).join('')}
      ${uPositions(t.under.length).map(([x, y], i) => slot('u' + i, x, y, t.under.length > 3 ? 40 : 50, t.under[i])).join('')}`;
    return base.replace(/<\/svg>\s*$/, layer + '</svg>');
  }
  function ornamentIcon(o, size = 44) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><defs>${tintFilters()}<linearGradient id="rbw" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff3b3b"/><stop offset=".5" stop-color="#ffd23b"/><stop offset="1" stop-color="#3b8cff"/></linearGradient></defs>${ornament(o, 32, 32, 46)}</svg>`;
  }

  // ======================= Ёлка v2: экран =======================
  function groups(t) {
    const placed = new Set([t.keys.top, ...t.keys.slots, ...t.keys.under].filter(Boolean));
    const G = new Map();
    for (const it of t.items) {
      const key = `${it.d}|${it.l}|${it.c || ''}`;
      if (!G.has(key)) G.set(key, { d: it.d, l: it.l, c: it.c, pts: it.pts, keys: [], placed: 0 });
      const g = G.get(key); g.keys.push(it.k); if (placed.has(it.k)) g.placed++;
    }
    return [...G.values()].sort((a, b) => b.l - a.l || b.pts - a.pts);
  }
  const itemName = (o) => `${decOf(o.d)?.name || 'Игрушка'}${o.c ? ' · ' + (colOf(o.c)?.name || '') : ''}`;

  function viewMyTreeV2() {
    const T = S.tree;
    if (!T) { send({ type: 'tree' }); return '<div class="empty">Загрузка…</div>'; }
    const t = T.tree, cat = T.catalog;
    if (t.v !== 2) return '<div class="empty">Обновляем ёлку… Перезайди на вкладку</div>';
    const G = groups(t);
    const size = Math.min(Math.round(window.innerWidth * 0.94), 250 + t.lvl * 8);
    const pct = t.lvl >= t.maxLvl ? 100 : Math.round((t.xp / t.need) * 100);
    const height = (0.8 + t.lvl * 0.15).toFixed(1);
    return `
    <div class="tree-head">
      <div><div class="ny-kicker">Моя ёлка · рост ${t.lvl}${t.lvl >= t.maxLvl ? ' (максимум)' : ''}</div><div class="cup-title">Высота ${height} м</div>
        <div class="tg-bar"><i style="width:${pct}%"></i></div><div class="ri-sub">${t.lvl >= t.maxLvl ? 'Ёлка выросла до максимума' : `До роста ${t.lvl + 1}: ${t.xp} / ${t.need}`}</div></div>
      <div class="tree-score"><b>${t.score}</b><span>очков${T.place ? ' · ' + T.place + ' место' : ''}</span></div>
    </div>
    <div class="row tg-actions"><button class="btn ${t.watered ? 'ghost' : 'primary'}" data-xt="water" ${t.watered ? 'disabled' : ''}>💧 ${t.watered ? 'Полита сегодня' : 'Полить (+' + (S.shop.tree.waterXp || 30) + ')'}</button><button class="btn gold" data-xt="feed">🌱 Подкормить 💎</button></div>
    <div class="tree-stage tg-stage">${ART.tree(t, size, true)}<div class="tree-likes">♥ ${t.likes}</div></div>
    <div class="ri-sub center">Нажми на место на ёлке, чтобы повесить игрушку. Ёлка растёт — мест становится больше: сейчас ${t.slots.length} на ветках и ${t.under.length} под ёлкой</div>
    <div class="section-title">Мои игрушки <small class="muted">${t.items.length} шт.</small> <button class="link" data-xopen="market">🏪 Рынок</button></div>
    ${G.length ? `<div class="gift-grid tg-inv">${G.map((g) => `<button class="gift-cell r-${decOf(g.d)?.rarity || 'common'} ${g.keys.length >= 2 && g.l < 50 ? 'can-up' : ''}" data-xitem="${g.keys[0]}">
        ${ornamentIcon(g, 44)}<b>${esc(itemName(g))}</b><small>ур. ${g.l} · ×${g.keys.length}${g.placed ? ` (на ёлке ${g.placed})` : ''}<br>${g.pts} очк.</small>${g.keys.length >= 2 && g.l < 50 ? '<span class="up-badge">⬆</span>' : ''}</button>`).join('')}</div>`
      : '<div class="empty small-empty">Игрушки выпадают за игры, задания и поиск подарков в снегу</div>'}
    <div class="section-title">Покраска ёлки</div>
    <div class="paints">${cat.paints.map((p) => { const has = t.paints.includes(p.id); const c = ART.PAINT[p.id] || ['#2a8a66', '#1d6b52', '#145040']; return `<button class="paint ${t.paint === p.id ? 'on' : ''} ${has ? '' : 'locked'}" ${has ? `data-paint="${p.id}"` : ''} title="${esc(p.name)}"><i style="background:linear-gradient(160deg,${c[0]},${c[2]})"></i><span>${esc(p.name)}</span></button>`; }).join('')}</div>
    <div class="section-title">Поиск подарков <small class="muted">${T.dig.left} из 3 сегодня</small></div>
    <div class="dig-field">${Array.from({ length: 9 }, (_, i) => { const o = T.dig.opened[i]; return o === undefined ? `<button class="snow-pile" data-dig="${i}" ${T.dig.left ? '' : 'disabled'}></button>` : `<div class="snow-pile open">${o ? (o.startsWith('paint:') ? '🎨' : decOf(o)?.emoji ? `<span style="font-size:28px">${decOf(o).emoji}</span>` : ART.decor(o, 34)) : '—'}</div>`; }).join('')}</div>
    <div class="section-title">Призы финала ивента</div>
    <div class="prizes-tree">${cat.prizes.map((p) => `<div class="pt">${ART.badge(p.kind, 48)}<div><b>${p.places[0] === p.places[1] ? p.places[0] + ' место' : p.places[0] + '–' + p.places[1] + ' места'}</b><br><span>${esc(p.name)} · ${COIN(12)} ${p.coins.toLocaleString(window.LOCALE || 'ru')}</span></div></div>`).join('')}</div>
    <div class="hint">Две одинаковые игрушки (вид, уровень и цвет) можно улучшить в одну — уровнем выше, до 50-го. Чем выше уровень, тем больше очков и ярче свечение (10, 25 и 50 уровень). Перекрасить: обычные цвета — за коины, золото, серебро, чёрный и радуга — за алмазы и дают больше очков. Улучшения и полив растят ёлку — она становится выше, и на ней больше мест.</div>`;
  }

  function itemModal(k) {
    const t = S.tree.tree, it = t.items.find((x) => x.k === k); if (!it) return;
    const same = t.items.filter((x) => x.d === it.d && x.l === it.l && (x.c || null) === (it.c || null));
    const canUp = same.length >= 2 && it.l < 50;
    const next = { ...it, l: it.l + 1 };
    S.xColor = it.c || '';
    const pal = (sel) => `<div class="tg-pal">${[{ id: '', name: 'Родной' }, ...TS().colors].map((c) => `<button class="tg-col ${String(S.xColor) === c.id ? 'on' : ''}" data-xcol="${c.id}" title="${esc(c.name)}" style="${c.rgb ? `background:rgb(${c.rgb.map((v) => Math.min(255, Math.round(v * 220))).join(',')})` : 'background:conic-gradient(#e0283e,#3d7cc4,#2a8a66,#f2c14e,#e0283e)'}">${c.anim ? '🌈' : ''}${c.diamonds ? `<small>💎${c.diamonds}</small>` : ''}</button>`).join('')}</div>`;
    modal(`<div class="sheet-head"><div>${ornamentIcon(it, 64)}</div><div><div class="m-title">${esc(itemName(it))}</div><div class="ri-sub">Уровень ${it.l} из 50 · ${it.pts} очк. · у тебя таких ${same.length}</div></div></div>
      <div class="section-title">⬆ Улучшить</div>
      ${canUp ? `<div class="ri-sub">Две «${esc(itemName(it))}» ${it.l} ур. → одна ${it.l + 1} ур. Можно сразу выбрать новый цвет:</div>${pal()}<button class="btn primary wide" id="xMerge">⬆ Улучшить до ${it.l + 1} уровня</button>`
        : `<div class="ri-sub">${it.l >= 50 ? 'Это максимальный уровень.' : 'Нужна вторая такая же игрушка (вид, уровень и цвет). Найди её в игре или купи на рынке.'}</div>`}
      <div class="section-title">🎨 Перекрасить</div>
      ${canUp ? '<div class="ri-sub">Выбери цвет выше и нажми «Перекрасить» — перекрасится одна игрушка.</div>' : pal()}
      <button class="btn wide" id="xColor">🎨 Перекрасить (обычный цвет — ${COIN(12)} ${TS().recolorCoins || 30})</button>
      <div class="section-title">🏪 Продать на рынке</div>
      <div class="row"><input id="xPrice" type="number" min="1" max="100000" placeholder="Цена в 💎" style="flex:1"><button class="btn gold" id="xSell">Выставить</button></div>
      <div class="ri-sub">Комиссия рынка ${Math.round((S.shop.market?.fee || 0.1) * 100)}%. Пока лот на рынке, игрушки у тебя нет — можно снять в любой момент.</div>
      <button class="btn ghost wide" data-close style="margin-top:10px">Закрыть</button>`);
    const box = $('#modal');
    box.querySelectorAll('[data-xcol]').forEach((b) => (b.onclick = () => { S.xColor = b.dataset.xcol; box.querySelectorAll('[data-xcol]').forEach((x) => x.classList.toggle('on', x === b)); }));
    $('#xMerge') && ($('#xMerge').onclick = () => {
      const other = same.find((x) => x.k !== it.k);
      const c = colOf(S.xColor);
      if (c && c.diamonds && S.xColor !== (it.c || '') && !confirm(`Цвет «${c.name}» стоит 💎 ${c.diamonds}. Улучшить?`)) return;
      send({ type: 'treeMerge', a: it.k, b: other.k, color: S.xColor || null }); closeModal();
    });
    $('#xColor').onclick = () => {
      if ((S.xColor || '') === (it.c || '')) return toast('Выбери другой цвет');
      const c = colOf(S.xColor);
      if (!confirm(c && c.diamonds ? `Перекрасить за 💎 ${c.diamonds}?` : `Перекрасить за ${TS().recolorCoins || 30} коинов?`)) return;
      send({ type: 'treeColor', k: it.k, color: S.xColor || null }); closeModal();
    };
    $('#xSell').onclick = () => {
      const price = Number($('#xPrice').value);
      if (!(price >= 1)) return toast('Укажи цену в алмазах');
      if (!confirm(`Выставить «${itemName(it)}» ${it.l} ур. на рынок за 💎 ${price}?`)) return;
      send({ type: 'marketSell', kind: 'decor', k: it.k, price }); closeModal();
    };
  }

  function slotPickerV2(slot) {
    const T = S.tree, t = T.tree, kind = slot === 'top' ? 'top' : slot[0];
    const curK = slot === 'top' ? t.keys.top : kind === 'o' ? t.keys.slots[+slot.slice(1)] : t.keys.under[+slot.slice(1)];
    const placed = new Set([t.keys.top, ...t.keys.slots, ...t.keys.under].filter(Boolean));
    const fit = t.items.filter((it) => decOf(it.d)?.slot === kind).sort((a, b) => placed.has(a.k) - placed.has(b.k) || b.pts - a.pts);
    const where = { top: 'верхушку', o: 'ветку', u: 'место под ёлкой' }[kind];
    modal(`<div class="m-title">Что повесить на ${where}?</div>
      ${fit.length ? `<div class="gift-grid">${fit.map((it) => `<button class="gift-cell r-${decOf(it.d)?.rarity}" data-put="${it.k}">${ornamentIcon(it, 44)}<b>${esc(itemName(it))}</b><small>ур. ${it.l} · ${it.pts} очк.${placed.has(it.k) ? '<br>уже на ёлке' : ''}</small></button>`).join('')}</div>`
        : `<div class="empty small-empty">Нет подходящих игрушек. ${kind === 'top' ? 'Нужна верхушка (звезда или корона).' : kind === 'u' ? 'Нужны подарки.' : ''}</div>`}
      <div class="row">${curK ? '<button class="btn ghost" id="takeOff">Снять</button>' : ''}<button class="btn ghost" data-close>Закрыть</button></div>`);
    $('#modal').querySelectorAll('[data-put]').forEach((b) => (b.onclick = () => { send({ type: 'treePlace', slot, item: b.dataset.put }); closeModal(); }));
    $('#takeOff') && ($('#takeOff').onclick = () => { send({ type: 'treePlace', slot, item: null }); closeModal(); });
  }

  function feedModal() {
    const F = (S.tree && S.tree.catalog.feed) || [];
    modal(`<div class="m-title">🌱 Подкормить ёлку</div><div class="ri-sub">Ёлка вырастет быстрее — станет выше, и на ней появится больше мест. У тебя 💎 ${S.me.diamonds || 0}</div>
      <div class="tg-feed">${F.map((f) => `<button class="gift-cell" data-feed="${f.id}"><span style="font-size:30px">${f.id === 'f1' ? '🌱' : f.id === 'f2' ? '💧' : '✨'}</span><b>${esc(f.name)}</b><small>+${f.xp} роста · 💎 ${f.diamonds}</small></button>`).join('')}</div>
      <button class="btn ghost wide" data-close>Закрыть</button>`);
    $('#modal').querySelectorAll('[data-feed]').forEach((b) => (b.onclick = () => { send({ type: 'treeFeed', id: b.dataset.feed }); closeModal(); }));
  }

  // ======================= Рынок =======================
  function marketHtml() {
    const M = S.market;
    if (!M) return '<div class="empty">Загрузка…</div>';
    const tab = S.mTab || 'buy';
    const lots = M.lots.filter((l) => (tab === 'mine' ? l.seller === S.me.id : l.seller !== S.me.id));
    const pic = (l) => (l.kind === 'decor' ? ornamentIcon(l.item, 48) : `<div class="frame-demo frame-${l.frame} mk-frame">${av(S.me.avatar, 44)}</div>`);
    return `<div class="seg"><button class="${tab === 'buy' ? 'on' : ''}" data-mtab="buy">Купить</button><button class="${tab === 'mine' ? 'on' : ''}" data-mtab="mine">Мои лоты (${M.mine})</button></div>
      <div class="ri-sub">У тебя 💎 ${S.me.diamonds || 0}. Продавец получает цену минус ${Math.round(M.fee * 100)}% комиссии.</div>
      <div class="mk-list">${lots.length ? lots.map((l) => `<div class="mk-lot">${pic(l)}<div class="mk-main"><b class="nt">${esc(l.name)}</b><small>${l.kind === 'decor' ? `игрушка для ёлки · ${l.pts} очк.` : 'рамка'} · ${esc(l.sellerName)}</small></div>
        ${tab === 'mine' ? `<button class="btn small ghost" data-mcancel="${l.id}">Снять</button>` : `<button class="btn small gold" data-mbuy="${l.id}">💎 ${l.price}</button>`}</div>`).join('')
        : `<div class="empty small-empty">${tab === 'mine' ? 'Ты пока ничего не выставил(а). Игрушку можно продать с ёлки, рамку — из конструктора рамок.' : 'Пока никто ничего не продаёт'}</div>`}</div>`;
  }
  function marketModal() {
    S.marketOpen = true;
    send({ type: 'market' });
    modal(`<div class="m-title">🏪 Рынок за алмазы</div><div id="mkBody">${marketHtml()}</div><button class="btn ghost wide" data-close style="margin-top:10px">Закрыть</button>`);
    bindMarket();
  }
  function bindMarket() {
    const b = document.getElementById('mkBody'); if (!b) return;
    b.querySelectorAll('[data-mtab]').forEach((x) => (x.onclick = () => { S.mTab = x.dataset.mtab; b.innerHTML = marketHtml(); bindMarket(); }));
    b.querySelectorAll('[data-mbuy]').forEach((x) => (x.onclick = () => { const l = S.market.lots.find((y) => y.id === x.dataset.mbuy); if (l && confirm(`Купить «${l.name}» за 💎 ${l.price}?`)) send({ type: 'marketBuy', id: l.id }); }));
    b.querySelectorAll('[data-mcancel]').forEach((x) => (x.onclick = () => send({ type: 'marketCancel', id: x.dataset.mcancel })));
  }

  // ======================= Конструктор рамок =======================
  function cframeModal() {
    const CF = S.shop.cframe; if (!CF) return;
    const st = S.cfDraft = S.cfDraft || { name: '', c1: '#f2c14e', c2: '#c0262d', style: 'double', fx: 'glow', emoji: '👑' };
    const mine = (S.me.frames || []).filter((id) => (S.shop.cframes || {})[id]);
    modal(`<div class="m-title">🖌 Конструктор рамок</div>
      <div class="cf-prev"><div class="frame-demo frame-cf_preview">${av(S.me.avatar, 84)}</div></div>
      <label class="lbl">Название</label><input id="cfName" maxlength="24" value="${esc(st.name)}" placeholder="Например: Огонь Еревана">
      <label class="lbl">Форма</label><div class="seg" id="cfStyle">${CF.styles.map((x) => `<button class="${st.style === x.id ? 'on' : ''}" data-v="${x.id}">${esc(x.name)}</button>`).join('')}</div>
      <label class="lbl">Цвета</label><div class="row cf-cols"><label>Внутри <input type="color" id="cfC1" value="${st.c1}"></label><label>Снаружи <input type="color" id="cfC2" value="${st.c2}"></label></div>
      <label class="lbl">Эффект</label><div class="seg wrap" id="cfFx">${CF.fx.map((x) => `<button class="${st.fx === x.id ? 'on' : ''}" data-v="${x.id}">${esc(x.name)}</button>`).join('')}</div>
      <label class="lbl">Значок</label><div class="cf-emo" id="cfEmo">${CF.emojis.map((e) => `<button class="${st.emoji === e ? 'on' : ''}" data-v="${e}">${e || '✕'}</button>`).join('')}</div>
      <button class="btn primary wide" id="cfGo">Создать за 💎 ${CF.diamonds}</button>
      <div class="ri-sub">У тебя 💎 ${S.me.diamonds || 0}. Рамка будет твоей: её можно надеть или продать другим игрокам на рынке.</div>
      ${mine.length ? `<div class="section-title">Мои рамки</div><div class="cf-mine">${mine.map((id) => { const f = S.shop.cframes[id]; return `<div class="cf-item"><div class="frame-demo frame-${id}">${av(S.me.avatar, 44)}</div><b class="nt">${esc(f.name)}</b>
        <div class="row"><button class="btn small ${S.me.frame === id ? '' : 'ghost'}" data-cfwear="${S.me.frame === id ? '' : id}">${S.me.frame === id ? 'Снять' : 'Надеть'}</button><button class="btn small gold" data-cfsell="${id}">Продать</button></div></div>`; }).join('')}</div>` : ''}
      <button class="btn ghost wide" data-close style="margin-top:10px">Закрыть</button>`);
    const upd = () => previewCss(st);
    const seg = (sel, key) => document.querySelectorAll(`${sel} [data-v]`).forEach((b) => (b.onclick = () => { st[key] = b.dataset.v; document.querySelectorAll(`${sel} [data-v]`).forEach((x) => x.classList.toggle('on', x === b)); upd(); }));
    seg('#cfStyle', 'style'); seg('#cfFx', 'fx'); seg('#cfEmo', 'emoji');
    $('#cfC1').oninput = (e) => { st.c1 = e.target.value; upd(); };
    $('#cfC2').oninput = (e) => { st.c2 = e.target.value; upd(); };
    $('#cfName').oninput = (e) => { st.name = e.target.value; };
    $('#cfGo').onclick = () => {
      if (!st.name.trim()) return toast('Придумай название рамке');
      if (!confirm(`Создать рамку «${st.name}» за 💎 ${CF.diamonds}?`)) return;
      send({ type: 'cframeCreate', ...st }); closeModal(); S.cfDraft = null;
    };
    document.querySelectorAll('[data-cfwear]').forEach((b) => (b.onclick = () => { send({ type: 'profile', frame: b.dataset.cfwear || null }); closeModal(); }));
    document.querySelectorAll('[data-cfsell]').forEach((b) => (b.onclick = () => {
      const p = Number(prompt('Цена в алмазах 💎', '100')); if (!(p >= 1)) return;
      send({ type: 'marketSell', kind: 'frame', frame: b.dataset.cfsell, price: p }); closeModal();
    }));
    upd();
  }

  // ======================= Оформление стола =======================
  function skinsModal() {
    const L = S.shop.tableSkins || [], own = S.me.tSkins || ['classic'], cur = S.me.tSkin || 'classic';
    modal(`<div class="m-title">🎨 Мой стол</div><div class="ri-sub">Оформление видят все, кто садится за столы, которые создаёшь ты (мафия, дурак, блот). У тебя 💎 ${S.me.diamonds || 0}</div>
      <div class="skin-grid">${L.map((s) => `<button class="skin-cell ${cur === s.id ? 'on' : ''}" data-skin="${s.id}"><div class="skin-sw felt-sw" data-skin="${s.id}"></div><b>${esc(s.name)}</b><small>${cur === s.id ? 'выбран' : own.includes(s.id) ? 'выбрать' : `💎 ${s.diamonds}`}</small></button>`).join('')}</div>
      <button class="btn ghost wide" data-close style="margin-top:10px">Закрыть</button>`);
    $('#modal').querySelectorAll('button[data-skin]').forEach((b) => (b.onclick = () => {
      const s = L.find((x) => x.id === b.dataset.skin);
      if (!own.includes(s.id) && !confirm(`Купить оформление «${s.name}» за 💎 ${s.diamonds}?`)) return;
      send({ type: 'skinBuy', id: s.id }); closeModal();
    }));
  }

  // ======================= Подключение к приложению =======================
  function install() {
    if (typeof ART !== 'object' || typeof viewShop !== 'function') return setTimeout(install, 50);
    _tree = ART.tree; _decor = ART.decor;
    ART.tree = treeV2;
    ART.decor = (id, size = 40) => { const d = decOf(id); return d && d.emoji ? `<span class="dg-sticker" style="font-size:${Math.round(size * 0.8)}px;width:${size}px;height:${size}px">${d.emoji}</span>` : _decor(id, size); };
    window.viewMyTree = viewMyTreeV2;
    window.treeSlotPicker = slotPickerV2;
    const _shop = viewShop;
    window.viewShop = function () {
      return `<div class="ex-shop"><button class="ex-btn" data-xopen="cframe"><span>🖌</span><b>Конструктор рамок</b><small>собери свою</small></button>
        <button class="ex-btn" data-xopen="skins"><span>🎨</span><b>Мой стол</b><small>оформление</small></button>
        <button class="ex-btn" data-xopen="market"><span>🏪</span><b>Рынок</b><small>за алмазы</small></button></div>` + _shop();
    };
    const _om = onMessage;
    window.onMessage = function (m) {
      if (m.type === 'cframe' && S.shop) { S.shop.cframes = S.shop.cframes || {}; S.shop.cframes[m.frame.id] = m.frame; injectCframes(); return; }
      if (m.type === 'market') { S.market = m; const b = document.getElementById('mkBody'); if (b) { b.innerHTML = marketHtml(); bindMarket(); } return; }
      if (m.type === 'treeMerged') { toast(`⬆ Игрушка улучшена до ${m.l} уровня!`); try { Music.ding(); } catch (e) {} return; }
      const r = _om(m);
      if (m.type === 'hello') injectCframes();
      if (m.type === 'table' && m.table) { const f = document.getElementById('felt'); if (f) f.dataset.skin = m.table.skin || 'classic'; }
      if ((m.type === 'dtable' || m.type === 'btable') && m.table) { const d = document.getElementById('durak'); if (d) d.dataset.skin = m.table.skin || 'classic'; }
      return r;
    };
    document.addEventListener('click', (e) => {
      const x = e.target.closest && e.target.closest('[data-xopen],[data-xt],[data-xitem]');
      if (!x) return;
      if (x.dataset.xopen === 'market') marketModal();
      else if (x.dataset.xopen === 'cframe') cframeModal();
      else if (x.dataset.xopen === 'skins') skinsModal();
      else if (x.dataset.xt === 'water') send({ type: 'treeWater' });
      else if (x.dataset.xt === 'feed') feedModal();
      else if (x.dataset.xitem) itemModal(x.dataset.xitem);
    });
    if (S.shop) injectCframes();
  }
  install();
})();
