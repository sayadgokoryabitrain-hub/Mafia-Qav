/* Mafia QAV — «Пиратский клад»: три в ряд для одного игрока.
   Своя механика и своя графика: камни, песок, сундуки, ящики, цепи, бомбы, компас.
   Задачи уровней: собрать камни, убрать песок, спустить сундуки на дно, разбить ящики, сломать цепи. */

const M3N = 8;                    // поле 8×8
const M3_SIZE = () => Math.floor(Math.min(window.innerWidth - 20, 520, (window.innerHeight - 250) * 0.95) / M3N);
const m3sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- графика камней (своя, SVG) ----------
const GEM = [
  { name: 'Рубин',    c1: '#ff7a8a', c2: '#d0102e', c3: '#7a0518' },
  { name: 'Изумруд',  c1: '#8dffb5', c2: '#16b357', c3: '#06592a' },
  { name: 'Сапфир',   c1: '#8fd0ff', c2: '#1d6fe0', c3: '#0b2f72' },
  { name: 'Дублон',   c1: '#fff1a6', c2: '#f2b51b', c3: '#8a5a00' },
  { name: 'Аметист',  c1: '#e3a8ff', c2: '#9b33e0', c3: '#4b0e7a' },
  { name: 'Жемчуг',   c1: '#ffffff', c2: '#d9dfe8', c3: '#8a94a6' },
];
function gemSvg(t, sp) {
  if (sp === 'c') return `<svg viewBox="0 0 100 100"><defs><radialGradient id="gc" cx="40%" cy="35%"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#ffe066"/><stop offset=".6" stop-color="#ff5fa2"/><stop offset=".8" stop-color="#5b8cff"/><stop offset="1" stop-color="#2a1b5e"/></radialGradient></defs>
    <circle cx="50" cy="50" r="42" fill="url(#gc)" stroke="#fff8" stroke-width="3"/><path d="M50 14 L57 43 L86 50 L57 57 L50 86 L43 57 L14 50 L43 43 Z" fill="#fff" opacity=".9"/><circle cx="50" cy="50" r="7" fill="#2a1b5e"/></svg>`;
  const g = GEM[t], id = 'g' + t;
  const grad = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${g.c1}"/><stop offset=".55" stop-color="${g.c2}"/><stop offset="1" stop-color="${g.c3}"/></linearGradient></defs>`;
  let body = '';
  if (t === 0) body = `<path d="M50 8 L86 30 L86 70 L50 92 L14 70 L14 30 Z" fill="url(#${id})" stroke="${g.c3}" stroke-width="3"/><path d="M50 8 L50 50 L86 30 M50 50 L14 30 M50 50 L50 92" stroke="#fff5" stroke-width="2" fill="none"/><path d="M30 28 L50 18 L58 26 L38 38 Z" fill="#fff8"/>`;
  else if (t === 1) body = `<path d="M30 10 H70 L90 30 V70 L70 90 H30 L10 70 V30 Z" fill="url(#${id})" stroke="${g.c3}" stroke-width="3"/><rect x="30" y="30" width="40" height="40" fill="${g.c2}" stroke="#fff6" stroke-width="2"/><path d="M24 26 L36 16 L46 16 L30 34 Z" fill="#fff8"/>`;
  else if (t === 2) body = `<circle cx="50" cy="50" r="40" fill="url(#${id})" stroke="${g.c3}" stroke-width="3"/><path d="M50 10 L62 38 L90 50 L62 62 L50 90 L38 62 L10 50 L38 38 Z" fill="#fff2"/><circle cx="50" cy="50" r="14" fill="${g.c2}" stroke="#fff6" stroke-width="2"/><ellipse cx="36" cy="30" rx="10" ry="6" fill="#fff9" transform="rotate(-30 36 30)"/>`;
  else if (t === 3) body = `<circle cx="50" cy="50" r="40" fill="url(#${id})" stroke="${g.c3}" stroke-width="3"/><circle cx="50" cy="50" r="30" fill="none" stroke="${g.c3}" stroke-width="2" stroke-dasharray="4 4"/><path d="M50 30 V68 M38 40 Q50 30 62 40 M40 62 L50 70 L60 62 M42 50 H58" stroke="${g.c3}" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="34" cy="30" rx="10" ry="5" fill="#fff9" transform="rotate(-35 34 30)"/>`;
  else if (t === 4) body = `<path d="M50 8 L88 40 L50 92 L12 40 Z" fill="url(#${id})" stroke="${g.c3}" stroke-width="3"/><path d="M12 40 H88 M30 40 L50 8 L70 40 L50 92 L30 40" stroke="#fff5" stroke-width="2" fill="none"/><path d="M30 34 L46 16 L44 34 Z" fill="#fff8"/>`;
  else body = `<circle cx="50" cy="52" r="38" fill="url(#${id})" stroke="${g.c3}" stroke-width="3"/><circle cx="38" cy="38" r="12" fill="#fff"/><circle cx="62" cy="68" r="8" fill="#ffffff55"/>`;
  let over = '';
  if (sp === 'h') over = `<rect x="6" y="40" width="88" height="20" rx="10" fill="#fff" opacity=".85"/><path d="M14 50 H86" stroke="${g.c3}" stroke-width="4" stroke-dasharray="8 6"/>`;
  if (sp === 'v') over = `<rect x="40" y="6" width="20" height="88" rx="10" fill="#fff" opacity=".85"/><path d="M50 14 V86" stroke="${g.c3}" stroke-width="4" stroke-dasharray="8 6"/>`;
  if (sp === 'b') over = `<circle cx="50" cy="50" r="46" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="10 6"/><circle cx="50" cy="50" r="12" fill="#222" stroke="#ffcf3a" stroke-width="4"/><path d="M58 40 L70 26" stroke="#ffcf3a" stroke-width="4"/><circle cx="72" cy="24" r="5" fill="#ff7a00"/>`;
  return `<svg viewBox="0 0 100 100">${grad}${body}${over}</svg>`;
}
// сундук с кладом (его нужно спустить на дно), ящик (1–3 удара), цепь (поверх камня)
function chestSvg() {
  return `<svg viewBox="0 0 100 100"><defs><linearGradient id="chw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8743a"/><stop offset="1" stop-color="#6b3b16"/></linearGradient></defs>
    <path d="M12 44 Q12 16 50 16 Q88 16 88 44 Z" fill="url(#chw)" stroke="#3b1d07" stroke-width="3"/>
    <rect x="12" y="44" width="76" height="42" rx="4" fill="url(#chw)" stroke="#3b1d07" stroke-width="3"/>
    <path d="M22 18 V86 M78 18 V86" stroke="#f2c14e" stroke-width="6"/><path d="M12 44 H88" stroke="#f2c14e" stroke-width="5"/>
    <rect x="41" y="38" width="18" height="22" rx="3" fill="#ffd95a" stroke="#8a5a00" stroke-width="3"/><circle cx="50" cy="47" r="3" fill="#5a3200"/><path d="M50 49 V55" stroke="#5a3200" stroke-width="3"/>
    <circle cx="30" cy="10" r="4" fill="#fff3a0"/><circle cx="70" cy="8" r="3" fill="#fff3a0"/></svg>`;
}
function boxSvg(hp) {
  const wood = hp >= 3 ? ['#6d5a4a', '#3d2f24'] : hp === 2 ? ['#a8763f', '#5e3b17'] : ['#e0b071', '#a06a2c'];
  const bands = hp >= 2 ? `<rect x="8" y="26" width="84" height="9" fill="#5b6470" stroke="#2c3138" stroke-width="2"/><rect x="8" y="65" width="84" height="9" fill="#5b6470" stroke="#2c3138" stroke-width="2"/>${[18, 50, 82].map((x) => `<circle cx="${x}" cy="30.5" r="2.4" fill="#cfd6df"/><circle cx="${x}" cy="69.5" r="2.4" fill="#cfd6df"/>`).join('')}` : '';
  const skull = hp >= 3 ? `<circle cx="50" cy="48" r="11" fill="#e8e2d6"/><rect x="44" y="55" width="12" height="7" rx="2" fill="#e8e2d6"/><circle cx="46" cy="47" r="3" fill="#3d2f24"/><circle cx="54" cy="47" r="3" fill="#3d2f24"/>` : '';
  return `<svg viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="6" fill="${wood[0]}" stroke="${wood[1]}" stroke-width="4"/>
    <path d="M8 36 H92 M8 64 H92" stroke="${wood[1]}" stroke-width="2.5" opacity=".7"/><path d="M14 14 L86 86 M86 14 L14 86" stroke="${wood[1]}" stroke-width="6" opacity="${hp >= 2 ? 0.35 : 0.8}"/>${bands}${skull}</svg>`;
}
const CHAIN_SVG = `<svg viewBox="0 0 100 100"><g fill="none" stroke-linecap="round"><g stroke="#2d333b" stroke-width="12"><path d="M8 8 L92 92"/><path d="M92 8 L8 92"/></g><g stroke="#aeb7c2" stroke-width="7" stroke-dasharray="14 7"><path d="M8 8 L92 92"/><path d="M92 8 L8 92"/></g></g><rect x="36" y="38" width="28" height="30" rx="4" fill="#c9a23a" stroke="#5a4510" stroke-width="3"/><path d="M42 38 V30 Q50 20 58 30 V38" fill="none" stroke="#5a4510" stroke-width="4"/><circle cx="50" cy="51" r="4" fill="#3a2a05"/></svg>`;

// ---------- уровни (одинаковые для всех игроков) ----------
function m3rng(seed) { let x = seed * 9301 + 49297; return () => ((x = (x * 9301 + 49297) % 233280) / 233280); }
const M3_SHAPES = [
  ['........', '........', '........', '........', '........', '........', '........', '........'],
  ['##....##', '#......#', '........', '........', '........', '........', '#......#', '##....##'],
  ['...##...', '........', '........', '#......#', '#......#', '........', '........', '...##...'],
  ['........', '.##..##.', '........', '........', '........', '........', '.##..##.', '........'],
  ['#......#', '........', '..#..#..', '........', '........', '..#..#..', '........', '#......#'],
  ['........', '........', '...##...', '..#..#..', '..#..#..', '...##...', '........', '........'],
  ['#......#', '##....##', '........', '........', '........', '........', '........', '........'],
  ['........', '........', '........', '#..##..#', '........', '........', '........', '........'],
];
// первые уровни — по одной новой механике, дальше — смешанные задачи
const M3_PLAN = {
  1: ['collect'], 2: ['sand'], 3: ['drop'], 4: ['box'], 5: ['chain'],
  6: ['collect', 'sand'], 7: ['drop', 'box'], 8: ['chain', 'collect'], 9: ['sand', 'box'], 10: ['drop', 'chain', 'box'],
};
// ходы и пороги звёзд: подобраны симуляцией (бот играет каждый уровень сотни раз). [ходы, ★★, ★★★]
const M3_TABLE = { 1: [13,4100,6200,1], 2: [19,6650,9500,0.71], 3: [18,4100,6500,1], 4: [10,3300,3850,1], 5: [10,4450,6400,1], 6: [17,7800,11450,1], 7: [22,6800,12000,1], 8: [12,5650,10150,1], 9: [19,3850,5350,0.54], 10: [18,7600,11450,1], 11: [18,2800,4150,0.58], 12: [25,3950,4900,0.7], 13: [10,5050,7750,1], 14: [25,7450,10150,0.73], 15: [18,2900,3750,0.5], 16: [11,4200,6650,1.4], 17: [20,6400,10250,1], 18: [25,4050,5000,1], 19: [19,5750,7500,1], 20: [15,7000,10650,1], 21: [25,3200,4200,0.2], 22: [17,6400,8350,1], 23: [19,6200,8950,1], 24: [23,5250,6100,0.81], 25: [25,7800,9200,1], 26: [13,6900,8550,1], 27: [24,4800,6450,0.42], 28: [22,7900,10650,0.72], 29: [23,7950,10450,1], 30: [21,3950,5650,0.34], 31: [19,5550,7750,0.72], 32: [23,5400,6850,0.56], 33: [21,4100,5150,0.4], 34: [23,11100,15300,1], 35: [18,5600,8250,0.59], 36: [25,4850,6000,0.29], 37: [24,10150,13950,1], 38: [17,9250,11100,1], 39: [10,1700,2500,0.2], 40: [25,7200,8950,0.73], 41: [24,10000,12950,0.88], 42: [25,4150,5450,0.23], 43: [21,10500,12600,0.72], 44: [22,6250,8000,0.54], 45: [25,5400,7300,0.69], 46: [16,5200,7700,0.54], 47: [21,7250,8150,0.75], 48: [16,3150,4800,0.28], 49: [19,5950,8600,0.42], 50: [25,10200,15300,0.92], 51: [24,3800,5200,0.2], 52: [18,6000,7800,1], 53: [24,8800,10950,0.59], 54: [16,3700,4550,0.48], 55: [14,6400,10250,0.65], 56: [24,8250,11150,0.61], 57: [24,5250,7100,0.3], 58: [13,7350,10000,1.08], 59: [14,4200,5750,0.51], 60: [21,4400,5750,0.2], 61: [21,6700,8850,0.69], 62: [17,4650,5250,0.48], 63: [19,4400,5750,0.2], 64: [21,8000,9000,0.92], 65: [20,3500,4300,0.27], 66: [17,3200,4000,0.56], 67: [16,7300,11150,0.42], 68: [17,6750,10850,0.57], 69: [25,4450,5250,0.2], 70: [15,5800,8050,0.64], 71: [21,4350,4700,0.2], 72: [25,4000,4800,0.35], 73: [21,4300,5750,0.2], 74: [19,4300,5400,0.2], 75: [25,3150,3850,0.2], 76: [15,2800,3650,0.48], 77: [18,4700,5200,0.48], 78: [22,5250,6450,0.63], 79: [19,2950,3800,0.2], 80: [20,3550,4150,0.2], 81: [20,3550,4600,0.2], 82: [25,3000,3600,0.2], 83: [23,4850,5800,0.24], 84: [18,4150,5150,0.24], 85: [19,5100,6300,0.48], 86: [19,3850,5000,0.42], 87: [21,3950,5300,0.2], 88: [23,4450,5700,0.2], 89: [16,2900,3800,0.48], 90: [17,3900,4850,0.2], 91: [13,3050,3900,0.24], 92: [25,3100,3900,0.31], 93: [25,5050,6600,0.2], 94: [11,4350,5100,0.57], 95: [25,5350,7600,0.2], 96: [17,3100,5250,0.4], 97: [22,4900,6400,0.2], 98: [15,3250,4550,0.47], 99: [20,3350,5450,0.2], 100: [24,5400,7500,0.2] };
const m3Boss = (n) => n % 10 === 0;

function m3Level(n) {
  const R = m3rng(n * 7 + 3);
  const d = Math.min(1, (n - 1) / 90);            // сложность 0…1
  const colors = n <= 8 ? 5 : n % 3 === 0 || n > 70 ? 6 : 5;
  let kinds = M3_PLAN[n];
  if (!kinds) {
    const pool = ['collect', 'sand', 'drop', 'box', 'chain'];
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const k = m3Boss(n) ? 3 : n < 25 ? (R() < 0.45 ? 1 : 2) : n < 55 ? 2 : (R() < 0.4 ? 3 : 2);
    kinds = pool.slice(0, k);
  }
  // сундукам нужны сплошные нижние ряды — для них только формы без дыр внизу
  const shapes = kinds.includes('drop') ? [0, 6, 7] : M3_SHAPES.map((_, i) => i);
  const shape = n <= 10 ? M3_SHAPES[0] : M3_SHAPES[shapes[Math.floor(R() * shapes.length)]];
  const mask = shape.map((row) => [...row].map((ch) => ch !== '#'));
  // клетка, через которую нельзя собрать ни одного ряда, — убираем (иначе её не расчистить)
  const line = (r, c) => [[0, 1], [1, 0]].some(([dr, dc]) => [-2, -1, 0].some((o) => [0, 1, 2].every((i) => { const rr = r + dr * (o + i), cc = c + dc * (o + i); return rr >= 0 && cc >= 0 && rr < M3N && cc < M3N && mask[rr][cc]; })));
  for (let r = 0; r < M3N; r++) for (let c = 0; c < M3N; c++) if (mask[r][c] && !line(r, c)) mask[r][c] = false;
  const tab = M3_TABLE[n], vol = (tab && tab[3]) || 1;   // vol — объём задач, подобран симуляцией
  const R2 = m3rng(n * 31 + 11);
  const has = (k) => kinds.includes(k), multi = kinds.length;
  const grid = (v) => Array.from({ length: M3N }, () => Array(M3N).fill(v));
  const sand = grid(0), chain = grid(0), box = grid(0);
  const bottom = []; for (let c = 0; c < M3N; c++) { let b = -1; for (let r = 0; r < M3N; r++) if (mask[r][c]) b = r; bottom.push(b); }
  const free = (r, c) => mask[r][c] && !box[r][c] && !chain[r][c];
  // симметричная расстановка (левая половина зеркалится вправо)
  const sym = (count, ok) => {
    const out = []; let guard = 0;
    while (out.length < count && guard++ < 600) {
      const r = Math.floor(R() * M3N), c = Math.floor(R() * 4);
      if (!ok(r, c) || !ok(r, 7 - c) || out.some(([a, b]) => a === r && b === c)) continue;
      out.push([r, c]); if (out.length < count) out.push([r, 7 - c]);
    }
    return out;
  };
  const goal = { collect: [], sand: false, drop: 0, box: 0, chain: 0 };
  if (has('box')) {
    const cnt = n < 6 ? 6 : Math.max(2, Math.round((8 + d * 8) * vol / (multi > 2 ? 1.3 : 1) / 2) * 2);
    const pat = n < 12 ? 0 : Math.floor(R() * 3);
    let cells;
    if (pat === 0) { const r = n < 12 ? 4 : 3 + Math.floor(R() * 3); cells = [0, 1, 2, 5, 6, 7].map((c) => [r, c]).slice(0, Math.max(2, Math.min(6, cnt))); if (cnt > 6) cells.push(...[1, 2, 5, 6].map((c) => [r + 1, c]).slice(0, cnt - 6)); }
    else if (pat === 1) cells = [[2, 3], [2, 4], [3, 3], [3, 4], [4, 3], [4, 4], [5, 3], [5, 4], [3, 2], [3, 5], [4, 2], [4, 5], [5, 2], [5, 5]].slice(0, cnt);
    else cells = sym(cnt, (r, c) => r >= 2 && free(r, c) && r !== bottom[c]);
    for (const [r, c] of cells) {
      if (!mask[r][c] || (has('drop') && r === bottom[c])) continue;
      box[r][c] = vol < 0.6 ? 1 : n < 6 ? 1 : n < 25 ? (R() < 0.4 ? 2 : 1) : n < 60 ? (R() < 0.3 ? 3 : R() < 0.7 ? 2 : 1) : R() < 0.5 ? 3 : 2;
    }
    goal.box = box.flat().filter(Boolean).length;
  }
  if (has('chain')) {
    const cnt = n < 6 ? 6 : Math.max(2, Math.round((8 + d * 10) * vol / (multi > 2 ? 1.3 : 1) / 2) * 2);
    const inner = (r, c) => r >= 1 && r <= 6 && c >= 1 && c <= 6 && mask[r - 1][c] && mask[r + 1][c] && mask[r][c - 1] && mask[r][c + 1];
    for (const [r, c] of sym(cnt, (r, c) => inner(r, c) && free(r, c))) chain[r][c] = 1;
    goal.chain = chain.flat().filter(Boolean).length;
  }
  if (has('sand')) {
    goal.sand = true;
    const pat = n < 12 ? 0 : Math.floor(R() * 5);
    const rows = 2 + Math.round(d * 2);
    for (let r = 0; r < M3N; r++) for (let c = 0; c < M3N; c++) {
      if (!mask[r][c] || box[r][c]) continue;
      const on = pat === 0 ? r >= M3N - rows
        : pat === 1 ? (c <= 1 || c >= 6) && r >= 2
        : pat === 2 ? Math.abs(r - 3.5) + Math.abs(c - 3.5) <= 2 + d * 2
        : pat === 3 ? (r + c) % 2 === 0 && r >= 3
        : (r === 1 || r === 6 || c === 1 || c === 6) && r >= 1 && r <= 6 && c >= 1 && c <= 6;
      if (on) sand[r][c] = n > 65 ? (R() < 0.5 ? 2 : 1) : n > 30 && R() < 0.3 ? 2 : 1;
    }
    if (vol < 1) for (let r = 0; r < M3N; r++) for (let c = 0; c < M3N; c++) {
      if (sand[r][c] === 2 && R2() < (1 - vol) * 1.5) sand[r][c] = 1;
      if (sand[r][c] && R2() < (1 - vol) * 1.1) sand[r][c] = 0;
    }
    if (!sand.flat().some(Boolean)) sand[M3N - 1][3] = sand[M3N - 1][4] = 1;
  }
  if (has('drop')) goal.drop = Math.max(1, Math.round(Math.min(5, (n < 4 ? 1 : 2) + Math.floor(d * 3) + (m3Boss(n) && n > 10 ? 1 : 0) - (multi > 2 && n > 10 ? 1 : 0)) * Math.min(1, vol + 0.15)));
  if (has('collect')) {
    const k = Math.max(1, (n < 15 ? 1 : n < 45 ? 2 : 3) - (multi - 1));
    const used = new Set();
    for (let i = 0; i < k; i++) {
      let t; do t = Math.floor(R() * colors); while (used.has(t)); used.add(t);
      const per = n === 1 ? 18 : (k === 1 ? 24 + d * 18 : k === 2 ? 17 + d * 12 : 13 + d * 8) * (multi > 1 ? 0.8 : 1);
      goal.collect.push({ t, n: Math.max(8, Math.round(per * vol)) });
    }
  }
  const moves = tab ? tab[0] : 20;
  return { n, colors, mask, bottom, moves, goal, sand, chain, box, kinds, boss: m3Boss(n), s2: tab ? tab[1] : 2500, s3: tab ? tab[2] : 4000 };
}

// ---------- игра ----------
let M3 = null;
const m3isGem = (g) => !!g && !g.k;
function m3Begin(level, noIntro) {
  const L = m3Level(level);
  M3 = { L, level, grid: [], sand: L.sand.map((r) => r.slice()), chain: L.chain.map((r) => r.slice()), moves: L.moves, score: 0, collected: {},
    dropped: 0, chestLeft: 0, busy: false, sel: null, uid: 1, combo: 0, done: false, extraBought: 0 };
  const R = m3rng(level * 13 + Date.now() % 1000);
  const chestStart = new Set();
  if (L.goal.drop) {
    const first = Math.min(2, L.goal.drop), cols = [];
    while (cols.length < first) { const c = 1 + Math.floor(R() * 6); if (!cols.includes(c) && L.mask[0][c] && !L.box[0][c]) cols.push(c); }
    cols.forEach((c) => chestStart.add(c));
    M3.chestLeft = L.goal.drop - first;
  }
  for (let r = 0; r < M3N; r++) { M3.grid.push([]); for (let c = 0; c < M3N; c++) {
    if (!L.mask[r][c]) { M3.grid[r].push(null); continue; }
    if (L.box[r][c]) { M3.grid[r].push({ k: 'box', hp: L.box[r][c], id: M3.uid++ }); continue; }
    if (r === 0 && chestStart.has(c)) { M3.grid[r].push({ k: 'chest', id: M3.uid++ }); continue; }
    let t; do t = Math.floor(R() * L.colors); while ((c >= 2 && m3t(r, c - 1) === t && m3t(r, c - 2) === t) || (r >= 2 && m3t(r - 1, c) === t && m3t(r - 2, c) === t));
    M3.grid[r].push({ t, s: null, id: M3.uid++ });
  } }
  if (!m3HasMove()) return m3Begin(level, noIntro);
  S.m3g = true; render();
  if (!noIntro) m3GoalModal();
}
const m3in = (r, c) => r >= 0 && c >= 0 && r < M3N && c < M3N && M3.L.mask[r][c];
const m3t = (r, c) => { const g = M3.grid[r] && M3.grid[r][c]; return m3isGem(g) && g.s !== 'c' ? g.t : -9; };
// можно ли двигать клетку: ящики и камни в цепях стоят на месте
const m3movable = (r, c) => { const g = M3.grid[r] && M3.grid[r][c]; return !!g && g.k !== 'box' && !M3.chain[r][c]; };

function m3Find() {
  // ряды по 3+ одного цвета; возвращает клетки и какие бонусы создать
  const runs = [];
  for (let r = 0; r < M3N; r++) for (let c = 0; c < M3N;) {
    const t = m3t(r, c); let e = c + 1;
    while (t >= 0 && e < M3N && m3t(r, e) === t) e++;
    if (t >= 0 && e - c >= 3) runs.push({ dir: 'h', cells: Array.from({ length: e - c }, (_, i) => [r, c + i]) });
    c = e;
  }
  for (let c = 0; c < M3N; c++) for (let r = 0; r < M3N;) {
    const t = m3t(r, c); let e = r + 1;
    while (t >= 0 && e < M3N && m3t(e, c) === t) e++;
    if (t >= 0 && e - r >= 3) runs.push({ dir: 'v', cells: Array.from({ length: e - r }, (_, i) => [r + i, c]) });
    r = e;
  }
  return runs;
}

// все ходы, которые что-то делают (для подсказки и проверки «ходов нет»)
function m3Moves() {
  const out = [];
  for (let r = 0; r < M3N; r++) for (let c = 0; c < M3N; c++) {
    if (!m3movable(r, c)) continue;
    for (const [dr, dc] of [[0, 1], [1, 0]]) {
      const r2 = r + dr, c2 = c + dc; if (!m3in(r2, c2) || !m3movable(r2, c2)) continue;
      const A = M3.grid[r][c], B = M3.grid[r2][c2];
      let ok = (A.s === 'c' && m3isGem(B)) || (B.s === 'c' && m3isGem(A)) || (A.s && B.s && m3isGem(A) && m3isGem(B));
      if (!ok) { m3swapRaw(r, c, r2, c2); ok = m3Find().length > 0; m3swapRaw(r, c, r2, c2); }
      if (ok) out.push([[r, c], [r2, c2]]);
    }
  }
  return out;
}
const m3HasMove = () => m3Moves().length > 0;
function m3swapRaw(r, c, r2, c2) { const x = M3.grid[r][c]; M3.grid[r][c] = M3.grid[r2][c2]; M3.grid[r2][c2] = x; }

async function m3TrySwap(a, b) {
  if (M3.busy || M3.done || M3.moves <= 0) return;
  const [r, c] = a, [r2, c2] = b;
  if (!m3in(r2, c2) || !m3movable(r, c) || !m3movable(r2, c2) || Math.abs(r - r2) + Math.abs(c - c2) !== 1) {
    if (m3in(r2, c2) && (M3.chain[r][c] || M3.chain[r2][c2])) { M3A.bad(); m3Popup('🔒', M3.chain[r][c] ? r : r2, M3.chain[r][c] ? c : c2); }
    return;
  }
  M3.busy = true; M3.sel = null; m3HintOff();
  const A = M3.grid[r][c], B = M3.grid[r2][c2];
  M3A.swap(); m3swapRaw(r, c, r2, c2); m3Draw(); await m3sleep(170);
  // особые сочетания бонусов
  const clear = new Set();
  const key = (rr, cc) => rr * M3N + cc;
  let special = false;
  if ((A.s === 'c' && m3isGem(B)) || (B.s === 'c' && m3isGem(A))) {
    special = true;
    const other = A.s === 'c' ? B : A;
    M3A.compass(); A.s === 'c' && (A.s = 'used'); B.s === 'c' && (B.s = 'used');
    if (other.s === 'used') { for (let i = 0; i < M3N; i++) for (let j = 0; j < M3N; j++) if (M3.grid[i][j]) clear.add(key(i, j)); m3Shake(true); m3Shock(r2, c2, 9); }
    else {
      for (let i = 0; i < M3N; i++) for (let j = 0; j < M3N; j++) { const g = M3.grid[i][j]; if (m3isGem(g) && g.t === other.t && g.s !== 'c') { if (other.s && !g.s) g.s = other.s === 'b' ? 'b' : Math.random() < 0.5 ? 'h' : 'v'; clear.add(key(i, j)); } }
      clear.add(key(r, c)); clear.add(key(r2, c2));
      m3Rays(r2, c2, [...clear].map((k) => [Math.floor(k / M3N), k % M3N]));
    }
  } else if (A.s && B.s && m3isGem(A) && m3isGem(B)) {
    special = true;
    const lines = (A.s === 'b') + (B.s === 'b');
    if (lines) { M3A.bomb(); m3Shake(true); m3Shock(r2, c2, lines === 2 ? 6 : 5); } else { M3A.line(); m3Flash('h', r2, c2); m3Flash('v', r2, c2); }
    if (lines === 2) { for (let i = r2 - 2; i <= r2 + 2; i++) for (let j = c2 - 2; j <= c2 + 2; j++) if (m3in(i, j) && M3.grid[i][j]) clear.add(key(i, j)); }
    else if (lines === 1) { for (let d = -1; d <= 1; d++) for (let k = 0; k < M3N; k++) { if (m3in(r2 + d, k)) clear.add(key(r2 + d, k)); if (m3in(k, c2 + d)) clear.add(key(k, c2 + d)); } }
    else { for (let k = 0; k < M3N; k++) { if (m3in(r2, k)) clear.add(key(r2, k)); if (m3in(k, c2)) clear.add(key(k, c2)); } }
    A.s = null; B.s = null;
  }
  if (special) {
    M3.moves--; M3.combo = 0;
    await m3Clear(clear, []); await m3Cascade();
  } else if (!m3Find().length) {
    M3A.bad(); m3swapRaw(r, c, r2, c2); m3Draw(); await m3sleep(170);
    M3.busy = false; if (navigator.vibrate) navigator.vibrate(15); return;
  } else {
    M3.moves--; M3.combo = 0;
    await m3Cascade([[r2, c2], [r, c]]);
  }
  M3.busy = false; m3Check();
}

async function m3Cascade(swapCells = []) {
  for (let guard = 0; guard < 60; guard++) {
    if (m3GoalDone()) break;                     // задание выполнено — не тянем каскад дальше
    const runs = m3Find();
    if (!runs.length) break;
    M3.combo++;
    const clear = new Set(), create = [];
    const key = (r, c) => r * M3N + c;
    const count = new Map();
    for (const run of runs) for (const [r, c] of run.cells) count.set(key(r, c), (count.get(key(r, c)) || 0) + 1);
    for (const run of runs) {
      run.cells.forEach(([r, c]) => clear.add(key(r, c)));
      const t = m3t(run.cells[0][0], run.cells[0][1]);
      // бонус появляется на клетке без цепи
      const okAt = ([r, c]) => !M3.chain[r][c];
      const at = (swapCells.find(([r, c]) => run.cells.some(([a, b]) => a === r && b === c)) || run.cells.filter(okAt)[Math.floor(run.cells.filter(okAt).length / 2)] || run.cells[Math.floor(run.cells.length / 2)]);
      const cross = run.cells.find(([r, c]) => count.get(key(r, c)) > 1);
      if (run.cells.length >= 5) create.push({ at, t, s: 'c' });
      else if (cross) { if (!create.some((x) => x.at[0] === cross[0] && x.at[1] === cross[1])) create.push({ at: cross, t, s: 'b' }); }
      else if (run.cells.length === 4) create.push({ at, t, s: run.dir === 'h' ? 'h' : 'v' });
      const pts = (run.cells.length * 20 + (run.cells.length - 3) * 40) * M3.combo;
      M3.score += pts;
      const mid = run.cells[Math.floor(run.cells.length / 2)]; m3Popup('+' + pts, mid[0], mid[1]);
    }
    M3A.pop(M3.combo);
    if (M3.combo >= 3) m3Popup(M3.combo >= 5 ? 'Невероятно!' : M3.combo === 4 ? 'Супер!' : 'Отлично!', 3.5, 3.5, true);
    await m3Clear(clear, create);
    if (create.length) M3A.special();
    swapCells = [];
  }
  if (!M3.done && !m3GoalDone() && !m3HasMove()) await m3Shuffle();
}

async function m3Clear(clear, create) {
  const key = (r, c) => r * M3N + c;
  // цепочка бонусов
  const queue = [...clear], seen = new Set(queue);
  while (queue.length) {
    const k = queue.shift(), r = Math.floor(k / M3N), c = k % M3N, g = M3.grid[r] && M3.grid[r][c];
    if (!m3isGem(g) || !g.s || g.s === 'used') continue;
    if (create.some((x) => x.at[0] === r && x.at[1] === c)) continue;
    if (M3.chain[r][c]) continue;                // бонус в цепи не взрывается — сначала ломается цепь
    const add = [];
    if (g.s === 'h') for (let j = 0; j < M3N; j++) add.push([r, j]);
    if (g.s === 'v') for (let i = 0; i < M3N; i++) add.push([i, c]);
    if (g.s === 'b') for (let i = r - 1; i <= r + 1; i++) for (let j = c - 1; j <= c + 1; j++) add.push([i, j]);
    if (g.s === 'c') { const tt = Math.floor(Math.random() * M3.L.colors); for (let i = 0; i < M3N; i++) for (let j = 0; j < M3N; j++) if (m3t(i, j) === tt) add.push([i, j]); }
    if (g.s === 'h' || g.s === 'v') { M3A.line(); m3Flash(g.s, r, c); }
    else if (g.s === 'b') { M3A.bomb(); m3Shake(false); m3Shock(r, c, 3.5); m3Flash('b', r, c); }
    else if (g.s === 'c') { M3A.compass(); m3Rays(r, c, add); }
    M3.score += 60;
    for (const [i, j] of add) if (m3in(i, j) && M3.grid[i][j] && !seen.has(key(i, j))) { seen.add(key(i, j)); queue.push(key(i, j)); }
  }
  const burst = [], hitBox = new Set();
  for (const k of seen) {
    const r = Math.floor(k / M3N), c = k % M3N, g = M3.grid[r][c]; if (!g) continue;
    if (g.k === 'box') { hitBox.add(k); continue; }
    if (g.k === 'chest') continue;               // сундук не разбивается — его надо спустить вниз
    if (M3.sand[r][c] > 0) { M3.sand[r][c]--; M3.score += 30; }
    const mk = create.find((x) => x.at[0] === r && x.at[1] === c);
    if (M3.chain[r][c]) {                        // цепь ломается, камень остаётся
      M3.chain[r][c] = 0; M3.score += 40; burst.push({ r, c, t: 5 }); M3A.chain();
      if (mk) { g.s = mk.s; g.t = mk.t; g.pop = 'new'; }
      continue;
    }
    if (mk) { g.s = mk.s; g.t = mk.t; g.pop = 'new'; continue; }
    if (g.s !== 'c' && g.s !== 'used') M3.collected[g.t] = (M3.collected[g.t] || 0) + 1;
    g.dead = true; burst.push({ r, c, t: g.s === 'c' || g.s === 'used' ? 3 : g.t });
    // ящик рядом с разбитым камнем получает удар
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const rr = r + dr, cc = c + dc; if (m3in(rr, cc) && M3.grid[rr][cc] && M3.grid[rr][cc].k === 'box') hitBox.add(key(rr, cc)); }
  }
  for (const k of hitBox) {
    const r = Math.floor(k / M3N), c = k % M3N, g = M3.grid[r][c]; if (!g || g.k !== 'box') continue;
    g.hp--; M3.score += 50; g.pop = 'hit';
    if (g.hp <= 0) { g.dead = true; burst.push({ r, c, t: 3 }); }
  }
  if (hitBox.size) M3A.wood();
  m3Burst(burst);
  m3Draw(); await m3sleep(230);
  for (let r = 0; r < M3N; r++) for (let c = 0; c < M3N; c++) if (M3.grid[r][c] && M3.grid[r][c].dead) M3.grid[r][c] = null;
  await m3Settle();
}

// падение: камни падают вниз, огибают ящики и цепи по диагонали; сундук на дне — забран
async function m3Settle() {
  for (let guard = 0; guard < 12; guard++) {
    m3Gravity(); m3Draw(); await m3sleep(260);
    const got = [];
    for (let c = 0; c < M3N; c++) { const r = M3.L.bottom[c]; const g = r >= 0 && M3.grid[r][c]; if (g && g.k === 'chest') got.push([r, c]); }
    if (!got.length) break;
    for (const [r, c] of got) { M3.grid[r][c].dead = true; M3.dropped++; M3.score += 300; m3Popup('💰 +300', r, c); }
    M3A.treasure(); m3Draw(); m3Hud(); await m3sleep(280);
    for (const [r, c] of got) M3.grid[r][c] = null;
  }
}
function m3Gravity() {
  const G = M3.grid, mask = M3.L.mask;
  const fixed = (r, c) => { const g = G[r][c]; return (g && g.k === 'box') || M3.chain[r][c] > 0; };
  const chestsOn = () => G.flat().filter((g) => g && g.k === 'chest').length;
  let chestSpawned = false;
  const fresh = (c) => {
    if (!chestSpawned && c >= 1 && c <= 6 && M3.chestLeft > 0 && (chestsOn() === 0 || (chestsOn() < 2 && Math.random() < 0.3))) { chestSpawned = true; M3.chestLeft--; return { k: 'chest', id: M3.uid++ }; }
    return { t: Math.floor(Math.random() * M3.L.colors), s: null, id: M3.uid++ };
  };
  for (let pass = 0; pass < 40; pass++) {
    // 1) прямое падение по столбцам; столбец делится на участки ящиками/цепями
    for (let c = 0; c < M3N; c++) {
      const cells = []; for (let r = 0; r < M3N; r++) if (mask[r][c]) cells.push(r);
      let start = 0;
      for (let i = 0; i <= cells.length; i++) {
        if (i < cells.length && !fixed(cells[i], c)) continue;
        const seg = cells.slice(start, i);
        const items = seg.map((r) => G[r][c]).filter(Boolean);
        let k = seg.length - 1;
        for (let j = items.length - 1; j >= 0; j--, k--) G[seg[k]][c] = items[j];
        if (start === 0) { const e = k + 1; for (let j = 0; j < e; j++) { const g = fresh(c); g.from = j - e; G[seg[j]][c] = g; } }
        else for (; k >= 0; k--) G[seg[k]][c] = null;
        start = i + 1;
      }
    }
    // 2) пустоты под ящиками заполняются камнями соседей по диагонали
    let moved = false;
    for (let r = M3N - 1; r >= 1 && !moved; r--) for (let c = 0; c < M3N && !moved; c++) {
      if (!mask[r][c] || G[r][c]) continue;
      for (const dc of [-1, 1]) {
        const sc = c + dc; if (sc < 0 || sc >= M3N || !mask[r - 1][sc]) continue;
        const g = G[r - 1][sc]; if (!g || fixed(r - 1, sc)) continue;
        if (mask[r][sc] && !G[r][sc]) continue;  // он и так упадёт вниз
        G[r][c] = g; G[r - 1][sc] = null; moved = true; break;
      }
    }
    if (!moved) break;
  }
}

async function m3Shuffle() {
  toast('Перемешиваем камни…'); M3A.shuffle();
  const spots = []; for (let r = 0; r < M3N; r++) for (let c = 0; c < M3N; c++) if (m3isGem(M3.grid[r][c]) && !M3.chain[r][c]) spots.push([r, c]);
  for (let tries = 0; tries < 80; tries++) {
    const all = spots.map(([r, c]) => M3.grid[r][c]);
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    spots.forEach(([r, c], i) => (M3.grid[r][c] = all[i]));
    if (!m3Find().length && m3HasMove()) break;
    if (tries > 60) for (const [r, c] of spots) if (!M3.grid[r][c].s) M3.grid[r][c].t = Math.floor(Math.random() * M3.L.colors);
  }
  m3Draw(); await m3sleep(300);
}

// сколько осталось по каждой задаче
function m3Left() {
  const G = M3.L.goal, out = [];
  for (const x of G.collect) out.push({ k: 'collect', t: x.t, left: Math.max(0, x.n - (M3.collected[x.t] || 0)), total: x.n });
  if (G.sand) out.push({ k: 'sand', left: M3.sand.flat().filter((v) => v > 0).length });
  if (G.drop) out.push({ k: 'drop', left: Math.max(0, G.drop - M3.dropped), total: G.drop });
  if (G.box) out.push({ k: 'box', left: M3.grid.flat().filter((g) => g && g.k === 'box').length, total: G.box });
  if (G.chain) out.push({ k: 'chain', left: M3.chain.flat().filter(Boolean).length, total: G.chain });
  return out;
}
const m3GoalDone = () => m3Left().every((x) => x.left === 0);
function m3Stars() { return M3.score >= M3.L.s3 ? 3 : M3.score >= M3.L.s2 ? 2 : 1; }

async function m3Check() {
  m3Hud();
  if (M3.done) return;
  if (m3GoalDone()) {
    M3.done = true; M3.busy = true;
    // оставшиеся ходы — бонус
    const left = M3.moves; M3.score += left * 120; M3.moves = 0; m3Hud();
    await m3sleep(500);
    send({ type: 'm3End', level: M3.level, won: true, stars: m3Stars(), score: M3.score });
    M3A.win(); m3EndModal(true, left);
    for (let i = 0; i < m3Stars(); i++) setTimeout(() => M3A.star(i), 700 + i * 250);
  } else if (M3.moves <= 0) {
    M3.busy = true;
    M3A.lose(); m3EndModal(false);
  } else m3HintArm();
}

// подсказка: если 6 секунд ничего не делать — два камня покачиваются
function m3HintOff() { clearTimeout(M3 && M3.hintT); document.querySelectorAll('.m3-gem.hint').forEach((e) => e.classList.remove('hint')); }
function m3HintArm() {
  m3HintOff(); if (!M3) return;
  M3.hintT = setTimeout(() => {
    if (!M3 || M3.busy || M3.done || !$('#m3Board')) return;
    const mv = m3Moves(); if (!mv.length) return;
    const [[r, c], [r2, c2]] = mv[Math.floor(Math.random() * mv.length)];
    [[r, c], [r2, c2]].forEach(([i, j]) => { const g = M3.grid[i][j]; const el = g && $(`[data-gem="${g.id}"]`); el && el.classList.add('hint'); });
  }, 6000);
}

// ---------- задания уровня: тексты и значки ----------
function m3GoalIcon(x) {
  if (x.k === 'collect') return gemSvg(x.t);
  if (x.k === 'drop') return chestSvg();
  if (x.k === 'box') return boxSvg(1);
  if (x.k === 'chain') return CHAIN_SVG;
  return '';
}
function m3GoalText(x) {
  if (x.k === 'collect') return `Собери ${x.total} × ${GEM[x.t].name}`;
  if (x.k === 'sand') return `Расчисти весь песок (${x.left} клеток)`;
  if (x.k === 'drop') return `Спусти ${x.total === 1 ? 'сундук' : x.total + ' сундука'} на дно`;
  if (x.k === 'box') return `Разбей все ящики (${x.total})`;
  if (x.k === 'chain') return `Сломай все цепи (${x.total})`;
  return '';
}
function m3GoalModal() {
  const goals = m3Left();
  modal(`<div class="notice m3-intro"><div class="m3-endttl">${M3.L.boss ? '☠️ ' : '🏴‍☠️ '}Уровень ${M3.level}</div>
    ${M3.L.boss ? '<div class="m3-boss">Сложный уровень</div>' : ''}
    <div class="m3-tasks">${goals.map((x) => `<div class="m3-task"><span class="m3-mini ${x.k === 'sand' ? 'sandico' : ''}">${m3GoalIcon(x)}</span><b>${m3GoalText(x)}</b></div>`).join('')}</div>
    <div class="m3-intro-moves">Всего <b>${M3.moves}</b> ходов</div>
    <div class="muted m3-tip">${m3Tip()}</div>
    <button class="btn primary wide" id="m3Go">Вперёд!</button></div>`);
  $('#m3Go').onclick = () => { M3A.unlock(); M3A.click(); closeModal(); m3HintArm(); };
}
function m3Tip() {
  const k = M3.L.kinds;
  if (k.includes('drop')) return 'Сундук падает вместе с камнями. Убирай камни под ним — когда он коснётся дна (стрелка ▼), он твой.';
  if (k.includes('chain')) return 'Камень в цепи нельзя двигать. Собери ряд с ним или взорви бонусом — цепь сломается.';
  if (k.includes('box')) return 'Ящик разбивается, когда рядом исчезают камни. Тёмные ящики с обручами нужно бить 2–3 раза.';
  if (k.includes('sand')) return 'Песок исчезает, когда на нём собирается ряд. Тёмный песок — в два слоя.';
  return 'Собери 4 в ряд — получишь ракету, 5 — компас, уголком — бомбу.';
}

// ---------- отрисовка ----------
function renderM3() {
  if ($('#m3') && $('#m3').dataset.level == M3.level) { m3Hud(); return; }
  const sz = M3_SIZE();
  app().innerHTML = `<div id="m3" class="m3" data-level="${M3.level}">
    <header class="m3-head"><button class="icon-btn" id="m3Back">${IC('back', 20)}</button>
      <div class="m3-title">${M3.L.boss ? '☠️' : '🏴‍☠️'} Уровень ${M3.level}</div>
      <button class="m3-tg ${M3A.musOn ? 'on' : ''}" id="m3Mus" title="Музыка">🎵</button><button class="m3-tg ${M3A.sfxOn ? 'on' : ''}" id="m3Sfx" title="Звуки">${M3A.sfxOn ? '🔊' : '🔇'}</button>
      <div class="m3-hearts" id="m3HeartsTop"></div></header>
    <div class="m3-hud"><div class="m3-moves"><b id="m3Moves"></b><small>ходов</small></div><div class="m3-goal" id="m3Goal"></div>
      <div class="m3-score"><b id="m3Score"></b><div class="m3-bar"><i id="m3Bar"></i><span style="left:${(M3.L.s2 / M3.L.s3) * 100}%">★</span><span style="left:99%">★</span></div></div></div>
    <div class="m3-board" id="m3Board" style="width:${sz * M3N}px;height:${sz * M3N}px;--sz:${sz}px">
      ${M3.L.mask.map((row, r) => row.map((on, c) => on ? `<div class="m3-cell" style="left:${c * sz}px;top:${r * sz}px" data-cell="${r},${c}"></div>` : '').join('')).join('')}
      ${M3.L.goal.drop ? M3.L.bottom.map((r, c) => r >= 0 ? `<div class="m3-exit" style="left:${c * sz}px;top:${(r + 1) * sz}px">▼</div>` : '').join('') : ''}
    </div>
  </div>`;
  $('#m3Back').onclick = () => {
    if (M3.done) { S.m3g = false; render(); return; }
    if (confirm('Выйти из уровня? Сердце будет потеряно.')) { m3HintOff(); send({ type: 'm3End', level: M3.level, won: false }); S.m3g = false; M3 = null; render(); }
  };
  $('#m3Mus').onclick = () => { M3A.toggleMus(); $('#m3Mus').classList.toggle('on', M3A.musOn); };
  $('#m3Sfx').onclick = () => { M3A.toggleSfx(); $('#m3Sfx').classList.toggle('on', M3A.sfxOn); $('#m3Sfx').textContent = M3A.sfxOn ? '🔊' : '🔇'; M3A.click(); };
  m3Input();
  m3Draw(); m3Hud();
}

function m3Draw() {
  const board = $('#m3Board'); if (!board) return;
  const sz = M3_SIZE();
  // песок и цепи
  board.querySelectorAll('.m3-cell').forEach((el) => {
    const [r, c] = el.dataset.cell.split(',').map(Number);
    el.dataset.sand = M3.sand[r][c] || 0;
    let lock = el._lock;
    if (M3.chain[r][c] && !lock) { lock = el._lock = document.createElement('div'); lock.className = 'm3-lock'; lock.innerHTML = CHAIN_SVG; Object.assign(lock.style, { left: c * sz + 'px', top: r * sz + 'px', width: sz + 'px', height: sz + 'px' }); board.appendChild(lock); }
    else if (!M3.chain[r][c] && lock) { lock.classList.add('gone'); setTimeout(() => lock.remove(), 350); el._lock = null; }
  });
  const alive = new Set();
  for (let r = 0; r < M3N; r++) for (let c = 0; c < M3N; c++) {
    const g = M3.grid[r][c]; if (!g) continue;
    alive.add(String(g.id));
    let el = board.querySelector(`[data-gem="${g.id}"]`);
    const look = g.k === 'box' ? 'box' + g.hp : g.k === 'chest' ? 'chest' : `${g.t}|${g.s || ''}`;
    if (!el) {
      el = document.createElement('div'); el.className = 'm3-gem' + (g.k ? ' m3-' + g.k : ''); el.dataset.gem = g.id;
      el.style.width = el.style.height = sz + 'px';
      el.style.transform = `translate(${c * sz}px, ${(g.from !== undefined ? g.from : r) * sz}px)`;
      board.appendChild(el); el.getBoundingClientRect(); delete g.from;
    }
    if (el.dataset.look !== look) { el.innerHTML = g.k === 'box' ? boxSvg(g.hp) : g.k === 'chest' ? chestSvg() : gemSvg(g.t, g.s); el.dataset.look = look; }
    el.style.transform = `translate(${c * sz}px, ${r * sz}px)`;
    el.classList.toggle('dead', !!g.dead);
    el.classList.toggle('sel', !!(M3.sel && M3.sel[0] === r && M3.sel[1] === c));
    if (g.pop === 'new') { el.classList.remove('born'); el.getBoundingClientRect(); el.classList.add('born'); delete g.pop; }
    if (g.pop === 'hit') { el.classList.remove('hit'); el.getBoundingClientRect(); el.classList.add('hit'); delete g.pop; }
  }
  board.querySelectorAll('.m3-gem').forEach((el) => { if (!alive.has(el.dataset.gem)) el.remove(); });
}
function m3Flash(kind, r, c) {
  const board = $('#m3Board'); if (!board) return;
  const sz = M3_SIZE(), f = document.createElement('div');
  f.className = 'm3-flash ' + kind;
  if (kind === 'h') Object.assign(f.style, { left: 0, top: r * sz + 'px', width: '100%', height: sz + 'px' });
  else if (kind === 'v') Object.assign(f.style, { top: 0, left: c * sz + 'px', height: '100%', width: sz + 'px' });
  else Object.assign(f.style, { left: (c - 1) * sz + 'px', top: (r - 1) * sz + 'px', width: sz * 3 + 'px', height: sz * 3 + 'px' });
  board.appendChild(f); setTimeout(() => f.remove(), 450);
}

function m3Hud() {
  if (!$('#m3') || !M3) return;
  $('#m3Moves').textContent = M3.moves;
  $('#m3Moves').classList.toggle('low', M3.moves <= 3);
  $('#m3Score').textContent = M3.score.toLocaleString();
  $('#m3Bar').style.width = Math.min(100, (M3.score / M3.L.s3) * 100) + '%';
  $('#m3Goal').innerHTML = m3Left().map((x) => `<div class="m3-g ${x.left ? '' : 'ok'}"><span class="m3-mini ${x.k === 'sand' ? 'sandico' : ''}">${m3GoalIcon(x)}</span><b>${x.left || '✓'}</b></div>`).join('');
  $('#m3HeartsTop').innerHTML = m3HeartsHtml(true);
}

function m3Input() {
  const board = $('#m3Board');
  let start = null;
  const cellAt = (e) => { const b = board.getBoundingClientRect(), sz = M3_SIZE(); return [Math.floor((e.clientY - b.top) / sz), Math.floor((e.clientX - b.left) / sz)]; };
  board.onpointerdown = (e) => {
    M3A.unlock();
    if (!M3 || M3.busy) return;
    const [r, c] = cellAt(e); if (!m3in(r, c)) return;
    start = { r, c, x: e.clientX, y: e.clientY };
    try { board.setPointerCapture(e.pointerId); } catch (_) {}
  };
  board.onpointermove = (e) => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y, th = M3_SIZE() * 0.35;
    if (Math.abs(dx) < th && Math.abs(dy) < th) return;
    const to = Math.abs(dx) > Math.abs(dy) ? [start.r, start.c + Math.sign(dx)] : [start.r + Math.sign(dy), start.c];
    const from = [start.r, start.c]; start = null;
    m3TrySwap(from, to);
  };
  board.onpointerup = () => {
    if (!start) return;
    const { r, c } = start; start = null;
    if (M3.sel && Math.abs(M3.sel[0] - r) + Math.abs(M3.sel[1] - c) === 1) { const a = M3.sel; M3.sel = null; m3TrySwap(a, [r, c]); }
    else { M3.sel = M3.sel && M3.sel[0] === r && M3.sel[1] === c ? null : [r, c]; m3Draw(); }
  };
}

function m3EndModal(won, left) {
  m3HintOff();
  if (won) {
    const st = m3Stars();
    modal(`<div class="notice m3-end"><div class="m3-stars">${[1, 2, 3].map((i) => `<span class="${i <= st ? 'on' : ''}" style="animation-delay:${i * 0.25}s">★</span>`).join('')}</div>
      <div class="m3-endttl">Уровень ${M3.level} пройден!</div><div class="muted">Очки: ${M3.score.toLocaleString()}${left ? ` · бонус за оставшиеся ходы: +${left * 120}` : ''}</div>
      <div class="row"><button class="btn ghost" id="m3Map">К уровням</button>${M3.level < (S.shop.match3 ? S.shop.match3.levels : 100) ? `<button class="btn primary" id="m3Next">Дальше ▶</button>` : ''}</div></div>`);
    $('#m3Map').onclick = () => { closeModal(); S.m3g = false; M3 = null; render(); };
    $('#m3Next') && ($('#m3Next').onclick = () => { M3A.unlock(); const n = M3.level + 1; closeModal(); S.m3g = false; M3 = null; send({ type: 'm3Start', level: n }); });
  } else {
    const X = (S.shop.match3 && S.shop.match3.extraMoves) || { moves: 5, price: 40 };
    const canExtra = M3.extraBought < 3;
    modal(`<div class="notice m3-end"><div class="m3-endico">💔</div><div class="m3-endttl">Ходы закончились</div>
      <div class="muted">${m3GoalLeftText()}</div>
      ${canExtra ? `<button class="btn gold wide" id="m3Extra">+${X.moves} ходов за ${COIN(14)} ${X.price}</button>` : ''}
      <button class="btn ghost wide" id="m3Give" style="margin-top:8px">Сдаться (−1 ❤️)</button></div>`);
    $('#m3Extra') && ($('#m3Extra').onclick = () => { if (S.me.coins < X.price) return toast('Не хватает коинов', true); send({ type: 'm3Extra' }); });
    $('#m3Give').onclick = () => { send({ type: 'm3End', level: M3.level, won: false }); closeModal(); S.m3g = false; M3 = null; render(); };
  }
}
function m3GoalLeftText() {
  const p = m3Left().filter((x) => x.left > 0).map((x) => x.k === 'collect' ? `${x.left} × ${GEM[x.t].name}` : x.k === 'sand' ? `песок: ${x.left}` : x.k === 'drop' ? `сундуки: ${x.left}` : x.k === 'box' ? `ящики: ${x.left}` : `цепи: ${x.left}`);
  return p.length ? 'Осталось: ' + p.join(', ') : '';
}


// ---------- сообщения сервера ----------
function onM3Go(m) { closeModal(); m3Begin(m.level); }
function onM3Extra(m) { if (!M3) return; M3.moves += m.moves; M3.extraBought++; M3.busy = false; closeModal(); m3Hud(); m3HintArm(); toast(`+${m.moves} ходов!`); }
function onM3NoHearts() { m3HeartsModal(); }
function onM3Top(m) {
  modal(`<div class="m-title">🏆 Лучшие кладоискатели</div><div class="m3-top">${m.list.length ? m.list.map((p, i) => `<div><span>${i + 1}</span>${av(p.avatar, 30)}<b class="nt">${esc(p.name)}</b><small>ур. ${p.level}</small><em>★ ${p.stars}</em></div>`).join('') : '<div class="muted">Пока никого нет — будь первым!</div>'}</div><button class="btn ghost wide" data-close>Закрыть</button>`);
}

// ---------- сердца ----------
function m3HeartsNow() {
  const me = S.me; if (!me) return { h: 0, next: 0 };
  if (me.heartsUnlimited) return { h: Infinity, next: 0 };
  let h = me.hearts, next = Math.max(0, (me.heartsNext || 0) - (Date.now() - (S.meAt || Date.now())));
  const step = ((S.shop.match3 && S.shop.match3.hearts.regenMin) || 30) * 60000;
  if (h < me.heartsMax && me.heartsNext) { const passed = Date.now() - (S.meAt || Date.now()); if (passed >= me.heartsNext) { const got = 1 + Math.floor((passed - me.heartsNext) / step); h = Math.min(me.heartsMax, h + got); next = h >= me.heartsMax ? 0 : step - ((passed - me.heartsNext) % step); } }
  return { h, next };
}
const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function m3HeartsHtml(compact) {
  const me = S.me; if (!me) return '';
  if (me.heartsUnlimited) return `<span class="m3-h">❤️ ∞</span>`;
  const { h, next } = m3HeartsNow();
  return `<span class="m3-h">${Array.from({ length: me.heartsMax }, (_, i) => `<i class="${i < h ? 'on' : ''}">❤</i>`).join('')}</span>${next && !compact ? `<small class="m3-ht">+1 через ${mmss(next)}</small>` : next ? `<small class="m3-ht">${mmss(next)}</small>` : ''}`;
}
function m3HeartsModal() {
  const H = (S.shop.match3 && S.shop.match3.hearts) || { price1: 30, priceFull: 100, regenMin: 30 };
  modal(`<div class="notice"><div class="m3-endico">💔</div><div class="m3-endttl">Сердца закончились</div>
    <div class="muted" id="m3hmTimer"></div>
    <div class="muted">Одно сердце восстанавливается за ${H.regenMin} минут. Или пополни за коины:</div>
    <button class="btn gold wide" id="m3h1">❤️ +1 сердце — ${COIN(14)} ${H.price1}</button>
    <button class="btn primary wide" id="m3hF" style="margin-top:8px">❤️ Все сердца — ${COIN(14)} ${H.priceFull}</button>
    <button class="btn ghost wide" data-close style="margin-top:8px">Подожду</button></div>`);
  const tick = () => { const el = $('#m3hmTimer'); if (!el) return; const { next } = m3HeartsNow(); el.textContent = next ? `Следующее сердце через ${mmss(next)}` : ''; setTimeout(tick, 1000); };
  tick();
  $('#m3h1').onclick = () => { send({ type: 'm3BuyHearts', full: false }); closeModal(); };
  $('#m3hF').onclick = () => { send({ type: 'm3BuyHearts', full: true }); closeModal(); };
}

// ---------- экран уровней (вкладка «Мини-игры») ----------
function viewM3Lobby() {
  const me = S.me, max = (S.shop.match3 && S.shop.match3.levels) || 100, cur = me.m3Level || 1, stars = me.m3Stars || {};
  const total = Object.values(stars).reduce((a, b) => a + b, 0);
  const lv = [];
  for (let i = 1; i <= max; i++) {
    const st = stars[i] || 0, locked = i > cur;
    lv.push(`<button class="m3-lv ${locked ? 'locked' : ''} ${i === cur ? 'cur' : ''} ${m3Boss(i) ? 'boss' : ''}" data-lv="${i}" ${locked ? 'disabled' : ''}><b>${locked ? '🔒' : m3Boss(i) ? '☠' + i : i}</b><span>${[1, 2, 3].map((k) => `<i class="${k <= st ? 'on' : ''}">★</i>`).join('')}</span></button>`);
  }
  return `<button class="link back-mini" id="miniBack">‹ Мини-игры</button>
    <div class="m3-banner"><div class="m3-ban-art">${gemSvg(3)}${gemSvg(0)}${gemSvg(2)}</div><div><div class="m3-ban-ttl">Пиратский клад</div><div class="muted">Спускай сундуки, ломай цепи и ящики. ★ ${total}</div></div></div>
    <div class="m3-heartsbar"><div id="m3HeartsLobby">${m3HeartsHtml(false)}</div><button class="btn small gold" id="m3BuyH">+ ❤️</button></div>
    <button class="btn primary wide big-btn" id="m3Play">▶ Играть: уровень ${cur}</button>
    <div class="section-title">Уровни <button class="link" id="m3TopBtn">🏆 топ</button></div>
    <div class="m3-levels">${lv.join('')}</div>
    <div class="hint">У каждого уровня своё задание и мало ходов — думай перед ходом. ☠ — сложные уровни. Проиграл уровень — минус одно сердце. Всего 4 сердца, каждое восстанавливается за 30 минут. Сердца и дополнительные ходы можно купить за коины.</div>`;
}
function bindM3Lobby(a) {
  const go = (n) => { M3A.unlock(); M3A.click(); if (!S.me.heartsUnlimited && m3HeartsNow().h < 1) return m3HeartsModal(); send({ type: 'm3Start', level: n }); };
  $('#m3Play') && ($('#m3Play').onclick = () => go(S.me.m3Level || 1));
  a.querySelectorAll('[data-lv]').forEach((b) => (b.onclick = () => go(Number(b.dataset.lv))));
  $('#m3BuyH') && ($('#m3BuyH').onclick = m3HeartsModal);
  $('#m3TopBtn') && ($('#m3TopBtn').onclick = () => send({ type: 'm3Top' }));
  const cur = a.querySelector('.m3-lv.cur'); if (cur && !S.m3Scrolled) { S.m3Scrolled = true; setTimeout(() => cur.scrollIntoView({ block: 'center' }), 50); }
  clearInterval(S.m3HTick);
  S.m3HTick = setInterval(() => { const el = $('#m3HeartsLobby'); if (!el) return clearInterval(S.m3HTick); el.innerHTML = m3HeartsHtml(false); }, 1000);
}

// ---------- меню мини-игр ----------
function viewMiniMenu() {
  return `<div class="mini-list">
    <button class="mini-card m3c" data-mini="m3"><div class="mini-art">${gemSvg(0)}${gemSvg(3)}${gemSvg(1)}</div><div><b>Пиратский клад</b><span>Три в ряд · играй один, когда нет столов</span></div></button>
    <button class="mini-card dc" data-mini="durak"><div class="mini-art cards">🃏</div><div><b>Дурак</b><span>Карты с друзьями · с камерами или тихо</span></div></button>
    <button class="mini-card bc" data-mini="blot"><div class="mini-art cards">♠<span>♥</span></div><div><b>Базар Блот</b><span>Армянский блот · 1 на 1, втроём или 2 на 2</span></div></button>
  </div>`;
}

// ======================= Звук и музыка «Пиратского клада» =======================
// Всё синтезируется через WebAudio — никаких чужих звуков. Мелодия — своя, в духе морской песни.
const M3A = (() => {
  let ctx = null, sfxBus = null, musBus = null, musTimer = null, musOn = false, step = 0, nextT = 0;
  const st = { sfx: localStorage.getItem('mc_m3sfx') !== '0', mus: localStorage.getItem('mc_m3mus') !== '0' };
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return false; }
      sfxBus = ctx.createGain(); sfxBus.gain.value = 0.55; sfxBus.connect(ctx.destination);
      const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
      musBus = ctx.createGain(); musBus.gain.value = 0.0; musBus.connect(comp);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx.state !== 'closed';
  }
  const T = () => ctx.currentTime;
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function tone(freq, t, dur, vol, type = 'sine', out = sfxBus, slideTo) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    env(g, t, 0.005, vol, dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  let noiseBuf = null;
  function noise(t, dur, vol, f1, f2, q = 1, type = 'bandpass', out = sfxBus) {
    if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f1, t); if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur);
    env(g, t, 0.01, vol, dur); s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + dur + 0.05);
  }
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  const sfx = (fn) => { if (!st.sfx || !ensure()) return; try { fn(T()); } catch (e) {} };

  // ---------- музыка: своя мелодия в ре миноре, размер 6/8 ----------
  const NF = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const M = { C4: 60, 'C#4': 61, D4: 62, E4: 64, F4: 65, G4: 67, A4: 69, Bb4: 70, C5: 72, D5: 74, A3: 57, Bb3: 58, G3: 55, F3: 53, C3: 48, D3: 50, A2: 45, G2: 43, F2: 41, Bb2: 46, C2: 36, D2: 38 };
  const MEL = [
    ['D4', 2], ['A4', 1], ['A4', 2], ['F4', 1], ['G4', 2], ['E4', 1], ['C4', 2], ['E4', 1], ['D4', 2], ['F4', 1], ['A4', 2], ['D5', 1], ['C5', 3], ['A4', 3],
    ['Bb4', 2], ['A4', 1], ['G4', 2], ['F4', 1], ['E4', 2], ['G4', 1], ['C5', 3], ['A4', 2], ['F4', 1], ['E4', 2], ['C4', 1], ['D4', 6],
    ['F4', 1], ['G4', 1], ['A4', 1], ['A4', 2], ['A4', 1], ['Bb4', 1], ['A4', 1], ['G4', 1], ['F4', 3], ['E4', 1], ['F4', 1], ['G4', 1], ['G4', 2], ['G4', 1], ['A4', 1], ['G4', 1], ['F4', 1], ['E4', 3],
    ['D4', 2], ['A4', 1], ['D5', 2], ['C5', 1], ['Bb4', 2], ['G4', 1], ['E4', 2], ['G4', 1], ['F4', 2], ['E4', 1], ['D4', 2], ['C#4', 1], ['D4', 6],
  ];
  const BASS = ['D2', 'C2', 'D2', 'F2', 'G2', 'C2', 'F2', 'D2', 'F2', 'Bb2', 'C2', 'A2', 'D2', 'G2', 'A2', 'D2'];   // корень аккорда на каждый такт
  const CHORD = { D2: ['D4', 'F4', 'A4'], C2: ['C4', 'E4', 'G4'], F2: ['C4', 'F4', 'A4'], G2: ['D4', 'G4', 'Bb4'], Bb2: ['D4', 'F4', 'Bb4'], A2: ['C#4', 'E4', 'A4'] };
  const EIGHTH = 0.19;
  const melTimes = []; { let t = 0; for (const [n, d] of MEL) { melTimes.push([t, n, d]); t += d; } }
  const LOOP = 16 * 6;
  function accordion(freq, t, dur, vol) {
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; o1.frequency.value = freq; o2.frequency.value = freq * 1.004;
    lfo.frequency.value = 5.5; lg.gain.value = freq * 0.006; lfo.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency);
    f.type = 'lowpass'; f.frequency.value = 1500; f.Q.value = 0.7;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03); g.gain.setValueAtTime(vol, t + Math.max(0.04, dur - 0.06)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(musBus);
    [o1, o2, lfo].forEach((o) => { o.start(t); o.stop(t + dur + 0.1); });
  }
  function pluck(freq, t, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = freq; f.type = 'lowpass'; f.frequency.value = 900;
    env(g, t, 0.005, vol, 0.28); o.connect(f); f.connect(g); g.connect(musBus); o.start(t); o.stop(t + 0.4);
  }
  function musTick() {
    if (!musOn) return;
    while (nextT < T() + 0.5) {
      const pos = step % LOOP, bar = Math.floor(pos / 6), inBar = pos % 6, root = BASS[bar];
      if (inBar === 0) pluck(NF(M[root]), nextT, 0.32);
      if (inBar === 3) pluck(NF(M[root] + 7), nextT, 0.24);
      if (inBar === 1 || inBar === 2 || inBar === 4 || inBar === 5) CHORD[root].forEach((n) => pluck(NF(M[n] - 12), nextT, 0.045));
      if (inBar === 0 || inBar === 3) noise(nextT, 0.05, inBar === 0 ? 0.05 : 0.03, 6000, 0, 0.8, 'highpass', musBus);
      const m = melTimes.find((x) => x[0] === pos); if (m) accordion(NF(M[m[1]]), nextT, m[2] * EIGHTH * 0.92, 0.07);
      nextT += EIGHTH; step++;
    }
  }
  function musStart() {
    if (musOn || !ensure() || ctx.state !== 'running') return;
    musOn = true; step = 0; nextT = T() + 0.1;
    musBus.gain.cancelScheduledValues(T()); musBus.gain.setTargetAtTime(0.9, T(), 0.3);
    musTimer = setInterval(musTick, 100); musTick();
  }
  function musStop() {
    if (!musOn) return; musOn = false; clearInterval(musTimer);
    try { musBus.gain.cancelScheduledValues(T()); musBus.gain.setTargetAtTime(0, T(), 0.08); } catch (e) {}
  }
  function sync() { (st.mus && S.m3g && !document.hidden) ? musStart() : musStop(); }
  setInterval(sync, 700); document.addEventListener('visibilitychange', sync);

  return {
    get sfxOn() { return st.sfx; }, get musOn() { return st.mus; },
    unlock() { ensure(); setTimeout(sync, 60); },
    toggleSfx() { st.sfx = !st.sfx; localStorage.setItem('mc_m3sfx', st.sfx ? '1' : '0'); },
    toggleMus() { st.mus = !st.mus; localStorage.setItem('mc_m3mus', st.mus ? '1' : '0'); ensure(); sync(); },
    swap: () => sfx((t) => { noise(t, 0.14, 0.25, 800, 3000, 2); tone(520, t, 0.08, 0.06, 'triangle', sfxBus, 780); }),
    bad: () => sfx((t) => { tone(220, t, 0.09, 0.18, 'square', sfxBus, 180); tone(170, t + 0.1, 0.12, 0.16, 'square', sfxBus, 130); }),
    pop: (combo) => sfx((t) => { const k = PENTA[Math.min(PENTA.length - 1, combo - 1)], f = 660 * Math.pow(2, k / 12); tone(f, t, 0.25, 0.22); tone(f * 2, t, 0.18, 0.08, 'triangle'); tone(f * 1.5, t + 0.04, 0.2, 0.07); noise(t, 0.08, 0.08, 5000, 0, 1, 'highpass'); }),
    special: () => sfx((t) => { [0, 4, 7, 12, 16].forEach((k, i) => tone(784 * Math.pow(2, k / 12), t + i * 0.05, 0.22, 0.12, 'triangle')); }),
    line: () => sfx((t) => { tone(1800, t, 0.32, 0.18, 'sawtooth', sfxBus, 160); noise(t, 0.3, 0.2, 4000, 400, 3); }),
    bomb: () => sfx((t) => { tone(150, t, 0.7, 0.6, 'sine', sfxBus, 35); noise(t, 0.6, 0.6, 1200, 60, 0.7, 'lowpass'); noise(t, 0.15, 0.3, 3000, 0, 1, 'highpass'); }),
    compass: () => sfx((t) => { for (let i = 0; i < 14; i++) tone(900 + Math.random() * 1800, t + i * 0.035, 0.3, 0.07, 'sine'); tone(300, t, 0.8, 0.15, 'triangle', sfxBus, 1600); noise(t, 0.7, 0.12, 2000, 9000, 4); }),
    shuffle: () => sfx((t) => { noise(t, 0.5, 0.25, 300, 4000, 1.5); }),
    star: (i) => sfx((t) => { const f = [880, 1108, 1318][i] || 880; tone(f, t, 0.5, 0.2); tone(f * 2, t, 0.4, 0.07, 'triangle'); }),
    win: () => sfx((t) => { [[523, 0], [659, 0.12], [784, 0.24], [1046, 0.36], [784, 0.52], [1046, 0.64]].forEach(([f, d]) => { tone(f, t + d, d >= 0.5 ? 0.6 : 0.16, 0.16, 'square'); tone(f / 2, t + d, 0.2, 0.08, 'triangle'); }); }),
    lose: () => sfx((t) => { [392, 370, 349, 294].forEach((f, i) => tone(f, t + i * 0.28, i === 3 ? 0.8 : 0.26, 0.14, 'sawtooth', sfxBus, i === 3 ? 220 : undefined)); }),
    click: () => sfx((t) => tone(900, t, 0.05, 0.08, 'triangle')),
    chain: () => sfx((t) => { [2400, 3100, 1900].forEach((f, i) => tone(f, t + i * 0.03, 0.18, 0.08, 'square', sfxBus, f * 0.7)); noise(t, 0.2, 0.15, 6000, 2500, 6); }),
    wood: () => sfx((t) => { noise(t, 0.12, 0.45, 700, 250, 2, 'bandpass'); tone(180, t, 0.12, 0.25, 'triangle', sfxBus, 90); }),
    treasure: () => sfx((t) => { [0, 4, 7, 12, 16, 19, 24].forEach((k, i) => { tone(660 * Math.pow(2, k / 12), t + i * 0.05, 0.3, 0.12, 'triangle'); }); noise(t + 0.1, 0.5, 0.1, 7000, 0, 1, 'highpass'); }),
  };
})();

// ======================= Анимации: осколки, взрывы, лучи компаса =======================
const GEM_COLORS = ['#ff4d6a', '#2ee07a', '#3d8bff', '#ffc933', '#c264ff', '#f4f6fa'];
function m3Burst(list) {
  const board = $('#m3Board'); if (!board || !list.length) return;
  const sz = M3_SIZE(), per = list.length > 30 ? 3 : list.length > 12 ? 5 : 7;
  const frag = document.createDocumentFragment(), parts = [];
  for (const { r, c, t } of list) {
    const x = c * sz + sz / 2, y = r * sz + sz / 2, col = GEM_COLORS[t] || '#fff';
    const ring = document.createElement('div'); ring.className = 'm3-ring';
    Object.assign(ring.style, { left: x + 'px', top: y + 'px', width: sz + 'px', height: sz + 'px', borderColor: col }); frag.appendChild(ring); parts.push([ring]);
    for (let i = 0; i < per; i++) {
      const p = document.createElement('i'); p.className = 'm3-shard';
      const a = Math.random() * Math.PI * 2, d = sz * (0.6 + Math.random() * 0.9), s = 4 + Math.random() * sz * 0.14;
      Object.assign(p.style, { left: x + 'px', top: y + 'px', width: s + 'px', height: s + 'px', background: col, boxShadow: `0 0 6px ${col}` });
      p.dataset.tx = Math.cos(a) * d; p.dataset.ty = Math.sin(a) * d + sz * 0.3; p.dataset.rot = (Math.random() * 720 - 360);
      frag.appendChild(p); parts.push([p, true]);
    }
  }
  board.appendChild(frag);
  requestAnimationFrame(() => parts.forEach(([el, shard]) => {
    if (shard) { el.style.transform = `translate(${el.dataset.tx}px, ${el.dataset.ty}px) rotate(${el.dataset.rot}deg) scale(.3)`; el.style.opacity = 0; }
    else el.classList.add('go');
  }));
  setTimeout(() => parts.forEach(([el]) => el.remove()), 700);
}
function m3Shake(strong) { const b = $('#m3Board'); if (!b) return; b.classList.remove('shake', 'shake2'); b.getBoundingClientRect(); b.classList.add(strong ? 'shake2' : 'shake'); setTimeout(() => b.classList.remove('shake', 'shake2'), 500); if (navigator.vibrate) navigator.vibrate(strong ? [30, 30, 60] : 25); }
function m3Shock(r, c, size) {
  const board = $('#m3Board'); if (!board) return; const sz = M3_SIZE();
  const w = document.createElement('div'); w.className = 'm3-shock';
  Object.assign(w.style, { left: c * sz + sz / 2 + 'px', top: r * sz + sz / 2 + 'px', width: sz * size + 'px', height: sz * size + 'px' });
  board.appendChild(w); setTimeout(() => w.remove(), 650);
}
function m3Rays(r, c, targets) {
  const board = $('#m3Board'); if (!board) return; const sz = M3_SIZE(), W = sz * M3N;
  const x0 = c * sz + sz / 2, y0 = r * sz + sz / 2;
  const svg = `<svg class="m3-rays" viewBox="0 0 ${W} ${W}" width="${W}" height="${W}">${targets.map(([i, j], k) => `<line x1="${x0}" y1="${y0}" x2="${j * sz + sz / 2}" y2="${i * sz + sz / 2}" style="animation-delay:${k * 0.02}s"/>`).join('')}<circle cx="${x0}" cy="${y0}" r="${sz * 0.6}"/></svg>`;
  board.insertAdjacentHTML('beforeend', svg);
  const el = board.lastElementChild; setTimeout(() => el.remove(), 800);
}
function m3Popup(text, r, c, big) {
  const board = $('#m3Board'); if (!board) return; const sz = M3_SIZE();
  const p = document.createElement('div'); p.className = 'm3-pop' + (big ? ' big' : ''); p.textContent = text;
  Object.assign(p.style, { left: c * sz + sz / 2 + 'px', top: r * sz + sz / 2 + 'px' });
  board.appendChild(p); setTimeout(() => p.remove(), big ? 1300 : 900);
}
