/* Mafia QAV — новые анимированные рамки (обновление «Соцсеть»).
   Добавляются в общий набор FDECO из app.js: кольцо на аватарке (ring), уголки и герб на карточке камеры (corner, crest),
   цвет кромки карточки (edge). Анимация — внутри SVG (SMIL), поэтому работает и в списках, и на камере. */
(function () {
  if (typeof FDECO !== 'object' || !FDECO) return;
  const P = (cx, cy, r, a) => [+(cx + r * Math.cos(a)).toFixed(2), +(cy + r * Math.sin(a)).toFixed(2)];
  const rad = (d) => (d * Math.PI) / 180;
  const around = (n, fn, off = 0) => Array.from({ length: n }, (_, i) => fn((2 * Math.PI * i) / n + off - Math.PI / 2, i)).join('');
  const deg = (a) => +((a * 180) / Math.PI).toFixed(1);
  const anim = (attr, vals, dur, extra = '') => `<animate attributeName="${attr}" values="${vals}" dur="${dur}s" repeatCount="indefinite" ${extra}/>`;
  const spin = (dur, rev, cx = 50, cy = 50) => `<animateTransform attributeName="transform" type="rotate" from="${rev ? 360 : 0} ${cx} ${cy}" to="${rev ? 0 : 360} ${cx} ${cy}" dur="${dur}s" repeatCount="indefinite"/>`;
  const svg = (vb, body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"><defs>${defs}</defs>${body}</svg>`;
  const grad = (id, stops, x2 = 1, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const glow = (id, sd = 1.6) => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${sd}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  // уголок карточки камеры: L-образная кромка + значок в углу
  const corner = (stroke, accent, defs = '', dash = '') => svg('0 0 48 48', `<path d="M4 44V12Q4 4 12 4h32" fill="none" stroke="${stroke}" stroke-width="4" stroke-linecap="round" ${dash}/>${accent}`, defs);
  // небольшие рисунки, которые повторяются
  const knifeShape = (x, y, s = 1, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
      <path d="M-14 -1.6 L6 -2.4 Q12 -1 14 0 Q12 1 6 1.4 L-14 1.6Z" fill="url(#steel)" stroke="#2a2f36" stroke-width=".5"/>
      <path d="M-13 -.2 L10 -.6" stroke="#fff" stroke-width=".5" opacity=".8"/>
      <rect x="-15.5" y="-3.2" width="2" height="6.4" rx=".6" fill="#3a3f46"/>
      <rect x="-24" y="-2" width="8.6" height="4" rx="1.6" fill="#5a2a12" stroke="#2a1206" stroke-width=".5"/>
      <circle cx="-21" cy="0" r=".7" fill="#d9b25a"/><circle cx="-18" cy="0" r=".7" fill="#d9b25a"/></g>`;
  const steel = grad('steel', ['#f4f7fa', '#9aa6b2', '#e8edf2', '#6b7682'], 0, 1);
  const flake = (x, y, s, c = '#fff') => `<g transform="translate(${x} ${y}) scale(${s})" stroke="${c}" stroke-width="1.1" stroke-linecap="round"><path d="M0 -4V4M-3.5 -2L3.5 2M-3.5 2L3.5 -2"/></g>`;
  const giftBox = (c1, c2) => `<rect x="-4" y="-3" width="8" height="7" rx="1" fill="${c1}"/><rect x="-4.6" y="-4.6" width="9.2" height="2.4" rx=".8" fill="${c1}" stroke="#0003" stroke-width=".4"/><rect x="-.8" y="-4.6" width="1.6" height="8.6" fill="${c2}"/><path d="M0 -4.6q-3 -3.4 -4 -.6M0 -4.6q3 -3.4 4 -.6" fill="none" stroke="${c2}" stroke-width="1"/>`;
  const card = (suit, red) => `<rect x="-5" y="-7" width="10" height="14" rx="1.6" fill="#fdfbf5" stroke="#b9a77a" stroke-width=".6"/><text x="0" y="2.6" font-size="8" text-anchor="middle" font-family="Georgia,serif" fill="${red ? '#c8102e' : '#111'}">${suit}</text>`;

  const N = {
    // 🩸 Кровь течёт: тёмное кольцо, брызги и капли стекают вниз по аватарке
    blood_drip: {
      ring: svg('0 0 100 100', `
        <circle cx="50" cy="50" r="46" fill="none" stroke="url(#bl)" stroke-width="7"/>
        <circle cx="50" cy="50" r="42.6" fill="none" stroke="#3a0008" stroke-width="1"/>
        ${around(9, (a, i) => { const [x, y] = P(50, 50, 46 + (i % 2 ? 1.6 : -.4), a); return `<circle cx="${x}" cy="${y}" r="${(i % 3) + 2.2}" fill="#9a0018"/>`; }, .2)}
        ${[[-150, 3.4, 0, 16], [-122, 2.8, 1.3, 22], [-96, 4, 2.2, 28], [-70, 3, .6, 20], [-42, 3.6, 1.8, 24], [-18, 2.6, 2.8, 14], [160, 3, 1, 10], [20, 2.8, 2.4, 10]].map(([d, w, b, L]) => {
          const [x, y] = P(50, 50, 43, rad(d));
          const sh = (h) => `M${x - w / 2} ${y} Q${x - w / 2} ${y + h} ${x} ${y + h} Q${x + w / 2} ${y + h} ${x + w / 2} ${y}Z`;
          return `<path d="${sh(.6)}" fill="#a8001c">
              <animate attributeName="d" values="${sh(.6)};${sh(L)};${sh(L)};${sh(.6)}" keyTimes="0;.5;.9;1" dur="3.4s" begin="${b}s" repeatCount="indefinite"/></path>
            <ellipse cx="${x}" cy="${y + L}" rx="${w * .55}" ry="${w * .75}" fill="#c4001f" opacity="0">
              <animate attributeName="cy" values="${y + L};${y + L};${y + L + 26}" keyTimes="0;.55;1" dur="3.4s" begin="${b}s" repeatCount="indefinite"/>
              <animate attributeName="opacity" values="0;1;0" keyTimes="0;.55;1" dur="3.4s" begin="${b}s" repeatCount="indefinite"/></ellipse>`;
        }).join('')}
        <circle cx="50" cy="50" r="46" fill="none" stroke="#ff3b52" stroke-width=".8" opacity=".5" stroke-dasharray="6 30">${anim('stroke-dashoffset', '0;-72', 5)}</circle>`,
        grad('bl', ['#5a0010', '#c4001f', '#6b0012', '#e01030'])),
      corner: corner('url(#bl)', `<path d="M12 8q-4 6 0 10q4-4 0-10z" fill="#c4001f"><animateTransform attributeName="transform" type="translate" values="0 0;0 4;0 0" dur="2.4s" repeatCount="indefinite"/></path><path d="M30 4v7q0 3 2 3t2-3V4" fill="#a8001c"/>`, grad('bl', ['#5a0010', '#c4001f', '#6b0012'])),
      crest: svg('0 0 64 22', `<path d="M32 2q-7 9 0 18q7-9 0-18z" fill="#c4001f" stroke="#5a0010"/><path d="M14 10h12M38 10h12" stroke="#a8001c" stroke-width="2" stroke-linecap="round"/>`),
      edge: ['#c4001f', '#4a0008'],
    },
    // 🔪 Нож мафии: стальное кольцо, по нему кружит нож и оставляет царапины
    knife: {
      ring: svg('0 0 100 100', `
        <circle cx="50" cy="50" r="46" fill="none" stroke="#14171c" stroke-width="7"/>
        <circle cx="50" cy="50" r="46" fill="none" stroke="url(#steel)" stroke-width="2.2"/>
        ${around(12, (a, i) => { const [x1, y1] = P(50, 50, 43.4, a), [x2, y2] = P(50, 50, 48.6, a + .05); return `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#c9d2db" stroke-width=".6" opacity="${i % 2 ? .35 : .7}"/>`; })}
        <circle cx="50" cy="50" r="46" fill="none" stroke="#ff2b45" stroke-width="1.2" stroke-dasharray="0 290 10 0" opacity=".9">${anim('stroke-dashoffset', '0;-289', 2.6)}</circle>
        <g>${knifeShape(50, 6, 1.05)}${spin(2.6)}</g>`, steel + glow('f', 1)),
      corner: corner('#9aa6b2', `<g transform="translate(18 18) rotate(-45)">${knifeShape(0, 0, .55)}</g>`, steel),
      crest: svg('0 0 64 22', `${knifeShape(22, 11, .7, 0)}${knifeShape(42, 11, .7, 180)}<circle cx="32" cy="11" r="2.4" fill="#c4001f">${anim('r', '2;2.8;2', 1.4)}</circle>`, steel),
      edge: ['#c9d2db', '#2a2f36'],
    },
    // 💥 Выстрел: следы от пуль на кольце и вспышка выстрела
    gunshot: {
      ring: svg('0 0 100 100', `
        <circle cx="50" cy="50" r="46" fill="none" stroke="#1b1b1f" stroke-width="7"/>
        <circle cx="50" cy="50" r="46" fill="none" stroke="#5a5f66" stroke-width="1" stroke-dasharray="2 3"/>
        ${[30, 140, 215, 300].map((d) => { const [x, y] = P(50, 50, 46, rad(d)); return `<g transform="translate(${x} ${y})"><circle r="3.4" fill="#000" stroke="#7a7f86" stroke-width=".8"/><path d="M0 -3.4l-1 -4M3 1l4 1.6M-3 1l-4 2M1 3l1 4" stroke="#9aa0a8" stroke-width=".5"/><circle r="1.2" fill="#3a2a10"/></g>`; }).join('')}
        <g transform="translate(${P(50, 50, 46, rad(80)).join(' ')})">
          <path d="M0 -9l2 6 7 -2 -5 5 6 4 -7 0 -1 7 -2 -6 -6 4 3 -6 -7 -2 7 -1z" fill="#ffd23f" opacity="0">
            ${anim('opacity', '0;0;1;0;0', 2.4, 'keyTimes="0;.62;.66;.74;1"')}
            <animateTransform attributeName="transform" type="scale" values=".4;.4;1.2;.6;.4" keyTimes="0;.62;.66;.74;1" dur="2.4s" repeatCount="indefinite"/></path>
          <circle r="5" fill="#ff7a1a" opacity="0">${anim('opacity', '0;0;.9;0;0', 2.4, 'keyTimes="0;.62;.66;.8;1"')}</circle>
          <circle r="4" fill="#9aa0a8" opacity="0">${anim('opacity', '0;0;.5;0', 2.4, 'keyTimes="0;.66;.72;1"')}${anim('r', '4;4;9;14', 2.4, 'keyTimes="0;.66;.8;1"')}</circle></g>`),
      corner: corner('#3a3f46', `<g transform="translate(13 13)"><circle r="4" fill="#000" stroke="#7a7f86"/><path d="M0 -4l-1 -4M4 1l4 1M-4 1l-4 2" stroke="#9aa0a8" stroke-width=".7"/></g><circle cx="30" cy="5" r="2" fill="#ffd23f" opacity="0">${anim('opacity', '0;0;1;0', 2.4, 'keyTimes="0;.62;.66;.8"')}</circle>`),
      crest: svg('0 0 64 22', `<path d="M8 13h30l3 -4h10v8H41l-3 -2H22l-2 4h-6z" fill="#2a2d33" stroke="#7a7f86" stroke-width=".8"/><circle cx="56" cy="11" r="2.5" fill="#ffd23f" opacity="0">${anim('opacity', '0;0;1;0', 2.4, 'keyTimes="0;.62;.66;.8"')}</circle>`),
      edge: ['#7a7f86', '#ff7a1a'],
    },
    // ⚡ Шторм: электрическое кольцо и вспышки молний
    lightning: {
      ring: svg('0 0 100 100', `
        <circle cx="50" cy="50" r="46" fill="none" stroke="#06142e" stroke-width="7"/>
        <circle cx="50" cy="50" r="46" fill="none" stroke="#38c8ff" stroke-width="2" filter="url(#f)" stroke-dasharray="14 5 3 5">${anim('stroke-dashoffset', '0;-108', 1.6)}</circle>
        ${[[0, .0], [100, .9], [210, 1.7], [290, .4]].map(([d, b]) => { const a = rad(d); const pts = [0, 1, 2, 3].map((k) => P(50, 50, 46 + (k % 2 ? 3 : -3), a + k * .09)); return `<path d="M${pts.map((p) => p.join(' ')).join('L')}" fill="none" stroke="#e8fbff" stroke-width="1.4" filter="url(#f)" opacity="0">${anim('opacity', '0;1;0;1;0;0', 2.2, `keyTimes="0;.05;.1;.15;.22;1" begin="${b}s"`)}</path>`; }).join('')}`,
        glow('f', 1.3)),
      corner: corner('#38c8ff', `<path d="M14 6l-6 9h5l-4 9 9 -12h-5l4 -6z" fill="#e8fbff" filter="url(#f)">${anim('opacity', '.3;1;.3', 1)}</path>`, glow('f', 1)),
      crest: svg('0 0 64 22', `<path d="M34 1l-9 11h6l-5 9 12 -13h-6l5 -7z" fill="#e8fbff" stroke="#38c8ff" filter="url(#f)">${anim('opacity', '.4;1;.4', .8)}</path>`, glow('f', 1)),
      edge: ['#38c8ff', '#06142e'],
    },
    // 🎲 Русская рулетка: барабан револьвера щёлкает по кругу
    roulette: {
      ring: svg('0 0 100 100', `
        <circle cx="50" cy="50" r="46" fill="none" stroke="url(#gm)" stroke-width="7"/>
        <g><animateTransform attributeName="transform" type="rotate" values="0 50 50;60 50 50;120 50 50;180 50 50;240 50 50;300 50 50;360 50 50" dur="4.2s" calcMode="discrete" repeatCount="indefinite"/>
          ${around(6, (a, i) => { const [x, y] = P(50, 50, 46, a); return `<circle cx="${x}" cy="${y}" r="4.3" fill="#121418" stroke="#c9d2db" stroke-width="1"/>${i === 0 ? `<circle cx="${x}" cy="${y}" r="2.4" fill="#d9a43a"/><circle cx="${x}" cy="${y}" r="1" fill="#7a5410"/>` : ''}`; })}
        </g>
        <path d="M50 1.5l3 4h-6z" fill="#ff2b45">${anim('opacity', '.4;1;.4', .7)}</path>`,
        grad('gm', ['#4a4f57', '#1b1d22', '#6b717a', '#22252b'])),
      corner: corner('url(#gm)', `<circle cx="13" cy="13" r="6" fill="#121418" stroke="#c9d2db"/><circle cx="13" cy="13" r="2.4" fill="#d9a43a"/>`, grad('gm', ['#6b717a', '#22252b'])),
      crest: svg('0 0 64 22', `<circle cx="32" cy="11" r="9" fill="#1b1d22" stroke="#c9d2db"/>${around(6, (a) => { const [x, y] = P(32, 11, 5.4, a); return `<circle cx="${x}" cy="${y}" r="1.7" fill="#000" stroke="#7a7f86" stroke-width=".4"/>`; })}`),
      edge: ['#c9d2db', '#121418'],
    },
    // 🃏 Колода: карты кружат вокруг аватарки
    cards: {
      ring: svg('0 0 100 100', `
        <circle cx="50" cy="50" r="46" fill="none" stroke="#0f3d2a" stroke-width="6"/>
        <circle cx="50" cy="50" r="46" fill="none" stroke="#d9b25a" stroke-width="1" stroke-dasharray="1 3"/>
        <g>${spin(9)}${around(4, (a, i) => { const [x, y] = P(50, 50, 45, a); return `<g transform="translate(${x} ${y}) rotate(${deg(a) + 90}) scale(.62)">${card(['♠', '♥', '♣', '♦'][i], i % 2)}</g>`; })}</g>`),
      corner: corner('#d9b25a', `<g transform="translate(14 14) rotate(-15) scale(.8)">${card('♠')}</g>`),
      crest: svg('0 0 64 22', `<g transform="translate(26 11) rotate(-12) scale(.75)">${card('♥', 1)}</g><g transform="translate(38 11) rotate(12) scale(.75)">${card('♠')}</g>`),
      edge: ['#d9b25a', '#0f3d2a'],
    },
    // 🚬 Сигарный дым: клубы дыма медленно вьются, тлеет огонёк
    smoke: {
      ring: svg('0 0 100 100', `
        <circle cx="50" cy="50" r="46" fill="none" stroke="#2a2a2e" stroke-width="6"/>
        <g opacity=".75">${spin(14)}${around(5, (a, i) => { const [x, y] = P(50, 50, 45, a); return `<ellipse cx="${x}" cy="${y}" rx="${7 + (i % 2) * 3}" ry="3.4" fill="#c8c8cc" opacity=".22" transform="rotate(${deg(a) + 90} ${x} ${y})">${anim('opacity', '.1;.32;.1', 3 + i * .4)}</ellipse>`; })}</g>
        <g opacity=".6">${spin(20, true)}${around(4, (a) => { const [x, y] = P(50, 50, 47, a); return `<ellipse cx="${x}" cy="${y}" rx="9" ry="2.6" fill="#e8e8ec" opacity=".2" transform="rotate(${deg(a) + 80} ${x} ${y})"/>`; }, .4)}</g>
        <circle cx="${P(50, 50, 46, rad(135))[0]}" cy="${P(50, 50, 46, rad(135))[1]}" r="2.4" fill="#ff6a1a" filter="url(#f)">${anim('opacity', '.5;1;.6;1;.5', 1.8)}</circle>`, glow('f', 1.4)),
      corner: corner('#5a5a60', `<rect x="6" y="12" width="16" height="4" rx="1.4" fill="#8a5a2b"/><circle cx="22" cy="14" r="2" fill="#ff6a1a">${anim('opacity', '.5;1;.5', 1.6)}</circle><path d="M24 10q3 -4 0 -7" stroke="#c8c8cc" fill="none" opacity=".6">${anim('opacity', '.2;.7;.2', 2.4)}</path>`),
      crest: svg('0 0 64 22', `<rect x="16" y="9" width="28" height="5" rx="2" fill="#8a5a2b"/><rect x="38" y="9" width="5" height="5" fill="#d9b25a"/><circle cx="45" cy="11.5" r="2.4" fill="#ff6a1a">${anim('opacity', '.5;1;.5', 1.6)}</circle>`),
      edge: ['#8a8a90', '#1b1b1f'],
    },
    // ☠ Яд: кислотное кольцо, пузырьки поднимаются и лопаются
    toxic: {
      ring: svg('0 0 100 100', `
        <circle cx="50" cy="50" r="46" fill="none" stroke="url(#tx)" stroke-width="6"/>
        <circle cx="50" cy="50" r="46" fill="none" stroke="#b6ff3a" stroke-width="1" filter="url(#f)" opacity=".8">${anim('opacity', '.4;.9;.4', 2)}</circle>
        ${[[200, 0], [230, .8], [260, 1.6], [290, .4], [320, 1.2], [160, 2]].map(([d, b], i) => { const [x, y] = P(50, 50, 44, rad(d - 180)); return `<circle cx="${x}" cy="${y}" r="1.6" fill="none" stroke="#c8ff5a" stroke-width=".8">${anim('cy', `${y};${y - 14}`, 2.4, `begin="${b}s"`)}${anim('r', '1;2.6;0', 2.4, `begin="${b}s"`)}${anim('opacity', '0;1;0', 2.4, `begin="${b}s"`)}</circle>`; }).join('')}
        ${around(3, (a) => { const [x, y] = P(50, 50, 46, a); return `<circle cx="${x}" cy="${y}" r="3" fill="#1a2a06" stroke="#b6ff3a" stroke-width=".8"/><path d="M${x - 1.4} ${y - .6}h.01M${x + 1.4} ${y - .6}h.01" stroke="#b6ff3a" stroke-width="1.2" stroke-linecap="round"/>`; }, .5)}`,
        grad('tx', ['#1a3a06', '#6bd11a', '#2a5a0a', '#a8ff3a']) + glow('f', 1.2)),
      corner: corner('url(#tx)', `<circle cx="13" cy="13" r="5.4" fill="#1a2a06" stroke="#b6ff3a"/><path d="M11 12h.01M15 12h.01M11 15.4q2 1.4 4 0" stroke="#b6ff3a" stroke-width="1.3" stroke-linecap="round" fill="none"/>`, grad('tx', ['#6bd11a', '#2a5a0a'])),
      crest: svg('0 0 64 22', `<path d="M27 4h10v3l4 11q0 3 -4 3H27q-4 0 -4 -3l4 -11z" fill="#1a2a06" stroke="#b6ff3a"/><path d="M25 15h14" stroke="#6bd11a" stroke-width="3"/><circle cx="31" cy="11" r="1" fill="#c8ff5a">${anim('cy', '13;6', 1.6)}${anim('opacity', '1;0', 1.6)}</circle>`),
      edge: ['#a8ff3a', '#1a3a06'],
    },
    // 🎄 Гирлянда-2027: лампочки бегут по кругу разными цветами
    ny_lights: {
      ring: svg('0 0 100 100', `
        <circle cx="50" cy="50" r="46" fill="none" stroke="#14532d" stroke-width="5.4"/>
        <path d="${Array.from({ length: 25 }, (_, i) => { const [x, y] = P(50, 50, 46 + (i % 2 ? 1.6 : -1.6), (2 * Math.PI * i) / 24); return (i ? 'L' : 'M') + x + ' ' + y; }).join('')}" fill="none" stroke="#0a3a1e" stroke-width=".8"/>
        ${around(16, (a, i) => { const [x, y] = P(50, 50, 46, a); const cols = ['#ff3b52', '#ffd23f', '#3cd16b', '#4ea8ff']; const c = cols[i % 4]; return `<circle cx="${x}" cy="${y}" r="2.6" fill="${c}" filter="url(#f)">${anim('fill', `${c};${cols[(i + 1) % 4]};${cols[(i + 2) % 4]};${cols[(i + 3) % 4]};${c}`, 3.2)}${anim('opacity', '1;.35;1', 1.2, `begin="${(i % 4) * .3}s"`)}</circle>`; })}`,
        glow('f', 1)),
      corner: corner('#14532d', `${[0, 1, 2].map((i) => `<circle cx="${8 + i * 9}" cy="${8 + (i % 2) * 2}" r="2.6" fill="${['#ff3b52', '#ffd23f', '#3cd16b'][i]}">${anim('opacity', '1;.3;1', 1.2, `begin="${i * .4}s"`)}</circle>`).join('')}`),
      crest: svg('0 0 64 22', `<path d="M32 2l3 6 6 .8 -4.5 4 1.2 6.2 -5.7 -3 -5.7 3 1.2 -6.2 -4.5 -4 6 -.8z" fill="#ffd23f">${anim('opacity', '.6;1;.6', 1.4)}</path>`),
      edge: ['#ffd23f', '#14532d'],
      tag: 'ny',
    },
    // ❄️ Снегопад: ледяное кольцо, снежинки падают по аватарке
    ny_snowfall: {
      ring: svg('0 0 100 100', `
        <circle cx="50" cy="50" r="46" fill="none" stroke="url(#ic)" stroke-width="5.4"/>
        ${around(10, (a, i) => { const [x, y] = P(50, 50, 46, a); return flake(x, y, .5 + (i % 3) * .12, '#ffffff'); })}
        ${[[28, 0, 4], [42, 1.4, 5], [58, .6, 4.4], [72, 2.2, 5.4], [36, 3, 4.8], [64, 3.6, 5]].map(([x, b, d]) => `<g opacity="0">${flake(x, 10, .45)}<animateTransform attributeName="transform" type="translate" values="0 0;${x > 50 ? -4 : 4} 76" dur="${d}s" begin="${b}s" repeatCount="indefinite"/>${anim('opacity', '0;.9;.9;0', d, `begin="${b}s"`)}</g>`).join('')}`,
        grad('ic', ['#ffffff', '#9fdcff', '#e6f6ff', '#5ab4ea'])),
      corner: corner('url(#ic)', flake(13, 13, 1.1), grad('ic', ['#ffffff', '#5ab4ea'])),
      crest: svg('0 0 64 22', `${flake(32, 11, 1.8, '#e6f6ff')}<g>${flake(20, 11, .9, '#9fdcff')}</g><g>${flake(44, 11, .9, '#9fdcff')}</g>`),
      edge: ['#bfe9ff', '#2a6ea8'],
      tag: 'ny',
    },
    // 🎁 Подарки: коробочки с бантами кружат вокруг
    ny_gifts: {
      ring: svg('0 0 100 100', `
        <circle cx="50" cy="50" r="46" fill="none" stroke="#b3122a" stroke-width="5.4"/>
        <circle cx="50" cy="50" r="46" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="4 4"/>
        <g>${spin(10)}${around(5, (a, i) => { const [x, y] = P(50, 50, 45.5, a); const c = [['#1f8a4a', '#ffd23f'], ['#2a6ea8', '#fff'], ['#ffd23f', '#c8102e'], ['#8a2be2', '#ffd23f'], ['#c8102e', '#fff']][i]; return `<g transform="translate(${x} ${y}) rotate(${deg(a) + 90}) scale(.8)">${giftBox(c[0], c[1])}</g>`; })}</g>`),
      corner: corner('#b3122a', `<g transform="translate(14 15) scale(1.2)">${giftBox('#1f8a4a', '#ffd23f')}</g>`),
      crest: svg('0 0 64 22', `<g transform="translate(32 12) scale(1.4)">${giftBox('#c8102e', '#ffd23f')}</g>`),
      edge: ['#ffd23f', '#b3122a'],
      tag: 'ny',
    },
    // 🎆 Салют: вспышки фейерверка по кругу, цвета меняются
    ny_fireworks: {
      ring: svg('0 0 100 100', `
        <circle cx="50" cy="50" r="46" fill="none" stroke="#0b1030" stroke-width="6"/>
        <circle cx="50" cy="50" r="46" fill="none" stroke="url(#fw)" stroke-width="1.6" stroke-dasharray="3 4">${anim('stroke-dashoffset', '0;-56', 2)}</circle>
        ${[[20, 0, '#ffd23f'], [110, .7, '#ff3b8a'], [200, 1.4, '#3cd1ff'], [290, 2.1, '#7dff6a']].map(([d, b, c]) => { const [x, y] = P(50, 50, 46, rad(d)); return `<g transform="translate(${x} ${y})">${Array.from({ length: 8 }, (_, k) => { const [x2, y2] = P(0, 0, 7, (2 * Math.PI * k) / 8); return `<path d="M0 0L${x2} ${y2}" stroke="${c}" stroke-width="1.2" stroke-linecap="round" opacity="0">${anim('opacity', '0;1;0;0', 2.8, `keyTimes="0;.12;.4;1" begin="${b}s"`)}</path>`; }).join('')}
          <circle r="0" fill="${c}">${anim('r', '0;2.4;0;0', 2.8, `keyTimes="0;.1;.3;1" begin="${b}s"`)}</circle>
          <animateTransform attributeName="transform" type="scale" additive="sum" values=".3;1.15;1.3;1.3" keyTimes="0;.15;.4;1" dur="2.8s" begin="${b}s" repeatCount="indefinite"/></g>`; }).join('')}`,
        grad('fw', ['#ffd23f', '#ff3b8a', '#3cd1ff', '#7dff6a'])),
      corner: corner('url(#fw)', `<g transform="translate(14 14)">${Array.from({ length: 8 }, (_, k) => { const [x2, y2] = P(0, 0, 7, (2 * Math.PI * k) / 8); return `<path d="M0 0L${x2} ${y2}" stroke="#ffd23f" stroke-width="1.4" stroke-linecap="round">${anim('opacity', '0;1;0', 1.6, `begin="${k * .05}s"`)}</path>`; }).join('')}</g>`, grad('fw', ['#ffd23f', '#ff3b8a', '#3cd1ff'])),
      crest: svg('0 0 64 22', `<text x="32" y="16" text-anchor="middle" font-size="12" font-weight="800" font-family="Arial" fill="url(#fw)">2027</text>`, grad('fw', ['#ffd23f', '#ff3b8a', '#3cd1ff'], 1, 0)),
      edge: ['#ff3b8a', '#0b1030'],
      tag: 'ny',
    },

    // ===== Рамки боевого пропуска (не продаются) =====
    // Ветеран сезона (бесплатная дорожка, уровень 30): серебро с бегущим блеском
    bp_season: {
      ring: svg('0 0 100 100', `
        <circle cx="50" cy="50" r="46" fill="none" stroke="url(#sv)" stroke-width="6"/>
        <circle cx="50" cy="50" r="46" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="10 279" stroke-linecap="round" filter="url(#f)">${anim('stroke-dashoffset', '0;-289', 2.4)}</circle>
        ${around(4, (a) => { const [x, y] = P(50, 50, 46, a); return `<path d="M${x} ${y - 4}l2 4 -2 4 -2 -4z" fill="#eef3f8" stroke="#6b7682" stroke-width=".6"/>`; })}`,
        grad('sv', ['#f4f7fa', '#8a96a3', '#e2e8ee', '#5a6672']) + glow('f', 1)),
      corner: corner('url(#sv)', `<path d="M13 7l3 6 -3 6 -3 -6z" fill="#eef3f8" stroke="#6b7682">${anim('opacity', '.5;1;.5', 2)}</path>`, grad('sv', ['#f4f7fa', '#5a6672'])),
      crest: svg('0 0 64 22', `<text x="32" y="15" text-anchor="middle" font-size="10" font-weight="800" font-family="Arial" fill="#e2e8ee" stroke="#5a6672" stroke-width=".4">S1</text>`),
      edge: ['#e2e8ee', '#5a6672'],
    },
    // Элита сезона (платная дорожка, уровень 1): золото, рубины, искры
    bp_elite: {
      ring: svg('0 0 100 100', `
        <circle cx="50" cy="50" r="46.5" fill="none" stroke="url(#g)" stroke-width="5"/>
        <circle cx="50" cy="50" r="42.8" fill="none" stroke="#c8102e" stroke-width="1.2"/>
        ${around(6, (a) => { const [x, y] = P(50, 50, 46.5, a); return `<path d="M${x} ${y - 4.4}l3.6 4.4 -3.6 4.4 -3.6 -4.4z" fill="#c8102e" stroke="#fff3b0" stroke-width=".9"/>`; })}
        <g>${spin(6)}${around(3, (a) => { const [x, y] = P(50, 50, 46.5, a); return `<path d="M${x} ${y - 3}l.8 2.2 2.2 .8 -2.2 .8 -.8 2.2 -.8 -2.2 -2.2 -.8 2.2 -.8z" fill="#fff">${anim('opacity', '0;1;0', 1.2)}</path>`; })}</g>`,
        grad('g', ['#fff6c4', '#f2c14e', '#a8740f', '#ffe38a'])),
      corner: corner('url(#g)', `<path d="M13 7l4 6 -4 6 -4 -6z" fill="#c8102e" stroke="#fff3b0"/>`, grad('g', ['#fff6c4', '#f2c14e', '#a8740f'])),
      crest: svg('0 0 64 22', `<path d="M14 20l3 -12 8 6 7 -11 7 11 8 -6 3 12z" fill="url(#g)" stroke="#7a4a0c"/><circle cx="32" cy="13" r="2.6" fill="#c8102e"/>`, grad('g', ['#fff6c4', '#f2c14e', '#a8740f'], 0, 1)),
      edge: ['#f2c14e', '#c8102e'],
    },
    // Жнец (платная, уровень 10): чёрное кольцо, коса кружит, фиолетовое свечение
    bp_reaper: {
      ring: svg('0 0 100 100', `
        <circle cx="50" cy="50" r="46" fill="none" stroke="#0b0710" stroke-width="7"/>
        <circle cx="50" cy="50" r="46" fill="none" stroke="#9b4dff" stroke-width="1.6" filter="url(#f)">${anim('opacity', '.3;1;.3', 2.2)}</circle>
        <g>${spin(5, true)}<g transform="translate(50 5)"><path d="M-16 0H12" stroke="#5a3a1a" stroke-width="2" stroke-linecap="round"/><path d="M12 0q2 -9 -10 -12q8 6 6 12z" fill="url(#steel)" stroke="#2a2f36" stroke-width=".4"/></g></g>
        ${around(3, (a) => { const [x, y] = P(50, 50, 46, a); return `<g transform="translate(${x} ${y}) scale(.55)"><path d="M-5 0a5 5 0 1 1 10 0v3h-10z" fill="#e8e2d4"/><circle cx="-2" cy="0" r="1.4" fill="#0b0710"/><circle cx="2" cy="0" r="1.4" fill="#0b0710"/></g>`; }, .6)}`,
        steel + glow('f', 1.4)),
      corner: corner('#3a2a4a', `<g transform="translate(14 14) scale(.9)"><path d="M-5 0a5 5 0 1 1 10 0v3h-10z" fill="#e8e2d4"/><circle cx="-2" cy="0" r="1.4" fill="#0b0710"/><circle cx="2" cy="0" r="1.4" fill="#0b0710"/></g><path d="M4 44V12Q4 4 12 4h32" fill="none" stroke="#9b4dff" stroke-width="1" filter="url(#f)">${anim('opacity', '.3;1;.3', 2.2)}</path>`, glow('f', 1.2)),
      crest: svg('0 0 64 22', `<g transform="translate(32 11) scale(1.4)"><path d="M-5 0a5 5 0 1 1 10 0v3h-10z" fill="#e8e2d4"/><circle cx="-2" cy="0" r="1.4" fill="#0b0710"/><circle cx="2" cy="0" r="1.4" fill="#0b0710"/></g>`),
      edge: ['#9b4dff', '#0b0710'],
    },
    // Крёстный отец (платная, уровень 20): тёмное золото, розы, шляпа
    bp_godfather: {
      ring: svg('0 0 100 100', `
        <circle cx="50" cy="50" r="46" fill="none" stroke="#1a1206" stroke-width="7"/>
        <circle cx="50" cy="50" r="46" fill="none" stroke="url(#g)" stroke-width="2" stroke-dasharray="40 8">${anim('stroke-dashoffset', '0;-96', 6)}</circle>
        ${around(4, (a) => { const [x, y] = P(50, 50, 46, a); return `<g transform="translate(${x} ${y})"><circle r="4.4" fill="#a8001c"/><path d="M-2.4 -1a2.4 2.4 0 0 1 4.8 0M-3 1.2a3 3 0 0 0 6 0" stroke="#5a0010" stroke-width=".8" fill="none"/><path d="M3 2l4 2M-3 2l-4 2" stroke="#1f6b3a" stroke-width="1.4" stroke-linecap="round"/></g>`; }, Math.PI / 4)}`,
        grad('g', ['#ffe9a8', '#b8862a', '#6b4a10', '#e8c26a'])),
      corner: corner('url(#g)', `<g transform="translate(13 13)"><circle r="5" fill="#a8001c"/><path d="M-2.6 -1a2.6 2.6 0 0 1 5.2 0" stroke="#5a0010" fill="none"/></g>`, grad('g', ['#ffe9a8', '#6b4a10'])),
      crest: svg('0 0 64 22', `<ellipse cx="32" cy="17" rx="20" ry="3.6" fill="#141414"/><path d="M20 17q-1 -12 7 -14q5 3 10 0q8 2 7 14z" fill="#1f1f1f"/><path d="M20 14q12 3 24 0v3q-12 3 -24 0z" fill="#b8862a"/>`),
      edge: ['#e8c26a', '#1a1206'],
    },
    // Легенда сезона (платная, уровень 30): огонь, золото, корона
    bp_legend: {
      ring: svg('0 0 100 100', `
        ${around(18, (a, i) => { const [x, y] = P(50, 50, 45, a); return `<path d="M${x - 3} ${y}q3 -9 3 -10q0 1 3 10z" fill="${i % 2 ? '#ff7a1a' : '#ffd23f'}" transform="rotate(${deg(a) + 90} ${x} ${y})">${anim('opacity', '.4;1;.5;1;.4', 1 + (i % 4) * .2)}<animateTransform attributeName="transform" type="rotate" values="${deg(a) + 86} ${x} ${y};${deg(a) + 94} ${x} ${y};${deg(a) + 86} ${x} ${y}" dur="${.8 + (i % 3) * .3}s" repeatCount="indefinite"/></path>`; })}
        <circle cx="50" cy="50" r="45" fill="none" stroke="url(#g)" stroke-width="4.4"/>
        <circle cx="50" cy="50" r="42" fill="none" stroke="#c8102e" stroke-width="1.2"/>
        ${around(4, (a, i) => { const [x, y] = P(50, 50, 45, a); return `<circle cx="${x}" cy="${y}" r="3.6" fill="${['#c8102e', '#3b8cff', '#1fd18a', '#9b4dff'][i]}" stroke="#fff3b0" stroke-width="1"/><circle cx="${x - 1}" cy="${y - 1}" r="1" fill="#fff">${anim('opacity', '.2;1;.2', 1.4)}</circle>`; }, Math.PI / 4)}`,
        grad('g', ['#fff6c4', '#f2c14e', '#a8740f', '#ffe38a'])),
      corner: corner('url(#g)', `<path d="M8 18q4 -14 5 -15q1 1 5 15z" fill="#ff7a1a">${anim('opacity', '.5;1;.5', .9)}</path><circle cx="13" cy="18" r="3" fill="#c8102e" stroke="#fff3b0"/>`, grad('g', ['#fff6c4', '#f2c14e', '#a8740f'])),
      crest: svg('0 0 64 22', `<path d="M14 20l3 -13 8 7 7 -12 7 12 8 -7 3 13z" fill="url(#g)" stroke="#7a4a0c"/><circle cx="32" cy="14" r="2.6" fill="#c8102e"/><path d="M20 6q2 -5 4 0M40 6q2 -5 4 0" stroke="#ff7a1a" fill="none">${anim('opacity', '.3;1;.3', .8)}</path>`, grad('g', ['#fff6c4', '#f2c14e', '#a8740f'], 0, 1)),
      edge: ['#ffd23f', '#ff3d00'],
    },
  };

  Object.assign(FDECO, N);
  const css = Object.entries(N).map(([id, d]) => `.frame-${id}:not(.tile)::after{content:'';position:absolute;inset:-1px;border-radius:50%;pointer-events:none;z-index:2;background:url("data:image/svg+xml;utf8,${encodeURIComponent(d.ring)}") center/100% 100% no-repeat}`).join('\n')
    + '\n' + Object.entries(N).map(([id, d]) => `.fd-${id}{box-shadow:inset 0 0 0 3px ${d.edge[0]},inset 0 0 0 5px #0008,inset 0 0 24px ${d.edge[1]}}`).join('\n')
    + '\n' + Object.entries(N).map(([id, d]) => `.frame-${id}:not(.tile){box-shadow:0 0 12px ${d.edge[0]}55}`).join('\n');
  const st = document.createElement('style'); st.id = 'fdeco2-css'; st.textContent = css; document.head.appendChild(st);
  window.FRAMES2 = Object.keys(N);
})();
