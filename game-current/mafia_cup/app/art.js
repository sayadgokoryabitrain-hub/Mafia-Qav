/* Mafia QAV — вся графика в SVG (логотип, аватары, карты ролей, эмблемы кланов, иконки) */
'use strict';

const ART = (() => {
  let uid = 0;
  const nid = (p) => `${p}${++uid}`;

  // ---------------- ЛОГОТИП ----------------
  function logo(size = 220) {
    const g = nid('lg');
    return `<svg class="logo-svg" width="${size}" viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${g}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset=".5" stop-color="#f2c14e"/><stop offset="1" stop-color="#b8821c"/></linearGradient>
        <linearGradient id="${g}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5266"/><stop offset="1" stop-color="#b3122a"/></linearGradient>
      </defs>
      <!-- кубок -->
      <g transform="translate(160 78)">
        <path d="M-34 -40h68v18c0 26-15 44-34 44s-34-18-34-44z" fill="url(#${g}a)" stroke="#7a5410" stroke-width="2"/>
        <path d="M-34 -32c-18 0-22 22-4 30M34 -32c18 0 22 22 4 30" fill="none" stroke="url(#${g}a)" stroke-width="7" stroke-linecap="round"/>
        <rect x="-6" y="22" width="12" height="14" fill="url(#${g}a)"/>
        <rect x="-22" y="36" width="44" height="9" rx="3" fill="url(#${g}a)" stroke="#7a5410" stroke-width="1.5"/>
        <!-- шляпа-федора на кубке -->
        <path d="M-40 -42c8 4 72 4 80 0-4 7-76 7-80 0z" fill="#16161f"/>
        <path d="M-24 -44c0-16 6-22 24-22s24 6 24 22c-12 3-36 3-48 0z" fill="#1f1f2b"/>
        <path d="M-24 -48c14 3 34 3 48 0v5c-14 3-34 3-48 0z" fill="url(#${g}b)"/>
        <!-- снег на шляпе -->
        <path d="M-20 -62c6-6 34-6 40 0-4 4-8 2-12 4-6-3-10 1-16-1-4 2-8 0-12-3z" fill="#fff"/>
        <circle cx="0" cy="-6" r="7" fill="#7a5410" opacity=".35"/><text x="0" y="-2" font-size="12" text-anchor="middle" fill="#fff8" font-weight="900" font-family="Arial Black,Arial">1</text>
      </g>
      <text x="160" y="160" text-anchor="middle" font-family="Arial Black, Impact, Arial" font-weight="900" font-size="46" letter-spacing="4" fill="url(#${g}b)" stroke="#2a0008" stroke-width="1.5">MAFIA</text>
      <text x="160" y="192" text-anchor="middle" font-family="Arial Black, Impact, Arial" font-weight="900" font-size="28" letter-spacing="14" fill="url(#${g}a)">QAV</text>
      <!-- снег на буквах -->
      <path d="M58 122c10-5 20 2 30-2s18 3 28-1 20 2 30-1 22 3 32-1 18 2 28-1 22 3 30 0c-2 6-20 4-28 4s-180 2-150 2z" fill="#fff" opacity=".95"/>
      <g fill="#fff" opacity=".8"><circle cx="40" cy="40" r="2"/><circle cx="282" cy="30" r="2.5"/><circle cx="60" cy="100" r="1.5"/><circle cx="270" cy="96" r="1.8"/><circle cx="100" cy="20" r="1.4"/><circle cx="226" cy="14" r="1.6"/></g>
    </svg>`;
  }

  // ---------------- АВАТАРЫ ----------------
  // bg, кожа, головной убор, волосы, аксессуар, цвет галстука
  const AV = {
    a1:  { bg: ['#3a0a12', '#7d1626'], skin: '#f1c7a5', hat: 'fedora',  hair: 'short', acc: 'none',    tie: '#e0283e' },
    a2:  { bg: ['#0f2236', '#1f4f7a'], skin: '#e0ac86', hat: 'santa',   hair: 'short', acc: 'beard',   tie: '#f2c14e' },
    a3:  { bg: ['#2b2210', '#6b5418'], skin: '#f6d2b8', hat: 'top',     hair: 'short', acc: 'monocle', tie: '#16161f' },
    a4:  { bg: ['#1a1030', '#4b2a7a'], skin: '#c68b62', hat: 'none',    hair: 'long',  acc: 'none',    tie: '#e0283e', fem: 1 },
    a5:  { bg: ['#0e2a22', '#1d6b52'], skin: '#f1c7a5', hat: 'beanie',  hair: 'short', acc: 'glasses', tie: '#3ccf7a' },
    a6:  { bg: ['#30101a', '#8a1d3a'], skin: '#f6d2b8', hat: 'beret',   hair: 'bob',   acc: 'none',    tie: '#16161f', fem: 1 },
    a7:  { bg: ['#141420', '#34344a'], skin: '#8d5a3b', hat: 'fedora',  hair: 'short', acc: 'shades',  tie: '#f2c14e' },
    a8:  { bg: ['#36210c', '#8a5216'], skin: '#e0ac86', hat: 'none',    hair: 'slick', acc: 'mustache',tie: '#e0283e' },
    a9:  { bg: ['#0f2236', '#2a6ea8'], skin: '#f6d2b8', hat: 'santa',   hair: 'long',  acc: 'none',    tie: '#e0283e', fem: 1 },
    a10: { bg: ['#2a0a0a', '#6e1010'], skin: '#c68b62', hat: 'top',     hair: 'short', acc: 'mustache',tie: '#f2c14e' },
    a11: { bg: ['#10202a', '#24596b'], skin: '#f1c7a5', hat: 'beanie',  hair: 'long',  acc: 'scarf',   tie: '#4ea8ff', fem: 1 },
    a12: { bg: ['#1c1c12', '#55551a'], skin: '#e0ac86', hat: 'cap',     hair: 'short', acc: 'none',    tie: '#16161f' },
    a13: { bg: ['#250f2e', '#6a2a80'], skin: '#8d5a3b', hat: 'none',    hair: 'bob',   acc: 'shades',  tie: '#f2c14e', fem: 1 },
    a14: { bg: ['#0a1a10', '#1a5030'], skin: '#f6d2b8', hat: 'fedora',  hair: 'short', acc: 'scarf',   tie: '#e0283e' },
    a15: { bg: ['#2e1a08', '#7a4a10'], skin: '#f1c7a5', hat: 'crown',   hair: 'short', acc: 'beard',   tie: '#f2c14e' },
    a16: { bg: ['#101830', '#2a3a7a'], skin: '#c68b62', hat: 'santa',   hair: 'short', acc: 'shades',  tie: '#e0283e' },
  };
  const AV_IDS = Object.keys(AV);

  function avatar(id, size = 40) {
    const a = AV[id] || AV.a1;
    const g = nid('av');
    const hairC = a.fem ? '#3a2214' : '#22160e';
    let hair = '', hat = '', acc = '';
    if (a.hair === 'long') hair = `<path d="M30 46c0-20 10-28 20-28s20 8 20 28v26c-4 4-8 4-10 2V48H40v26c-2 2-6 2-10-2z" fill="${hairC}"/>`;
    if (a.hair === 'bob') hair = `<path d="M30 48c0-20 10-30 20-30s20 10 20 30v12c-3 3-6 3-8 0V46H38v14c-2 3-5 3-8 0z" fill="${hairC}"/>`;
    if (a.hair === 'short') hair = `<path d="M34 42c0-14 8-20 16-20s16 6 16 20c-4-6-10-8-16-8s-12 2-16 8z" fill="${hairC}"/>`;
    if (a.hair === 'slick') hair = `<path d="M33 44c-1-16 8-22 17-22s18 6 17 22c-2-8-8-12-17-12s-15 4-17 12z" fill="#111"/><path d="M38 30c6-4 18-4 24 0" stroke="#444" stroke-width="1.5" fill="none"/>`;
    switch (a.hat) {
      case 'fedora': hat = `<path d="M24 38c10 5 42 5 52 0-3 6-49 6-52 0z" fill="#111"/><path d="M34 37c0-12 4-18 16-18s16 6 16 18c-8 2-24 2-32 0z" fill="#1d1d26"/><path d="M34 33c8 2 24 2 32 0v4c-8 2-24 2-32 0z" fill="${a.tie}"/>`; break;
      case 'top': hat = `<path d="M26 34c10 4 38 4 48 0-2 5-46 5-48 0z" fill="#0c0c10"/><rect x="36" y="10" width="28" height="25" rx="2" fill="#15151c"/><rect x="36" y="27" width="28" height="4" fill="${a.tie}"/>`; break;
      case 'santa': hat = `<path d="M32 36c2-14 10-22 22-20 10 2 16 10 20 22-2 4-4 4-6 2-2-8-6-12-10-14z" fill="#d61f33"/><path d="M30 34c12-4 28-4 40 0v6c-12-4-28-4-40 0z" fill="#fff"/><circle cx="74" cy="40" r="5" fill="#fff"/>`; break;
      case 'beanie': hat = `<path d="M32 38c0-14 8-22 18-22s18 8 18 22z" fill="#2a6ea8"/><rect x="30" y="34" width="40" height="7" rx="3" fill="#bfe9ff"/><circle cx="50" cy="14" r="5" fill="#fff"/><path d="M38 24h24M36 30h28" stroke="#ffffff55" stroke-width="2"/>`; break;
      case 'beret': hat = `<ellipse cx="46" cy="28" rx="20" ry="9" fill="#b3122a" transform="rotate(-10 46 28)"/><circle cx="46" cy="18" r="2" fill="#b3122a"/>`; break;
      case 'cap': hat = `<path d="M33 36c0-12 8-18 17-18s17 6 17 18z" fill="#2a2a1a"/><path d="M50 34h26c0 4-6 5-26 5z" fill="#1a1a10"/>`; break;
      case 'crown': hat = `<path d="M34 30l4-14 7 9 5-12 5 12 7-9 4 14z" fill="#f2c14e" stroke="#9a6a10"/><circle cx="50" cy="22" r="2" fill="#e0283e"/>`; break;
    }
    switch (a.acc) {
      case 'glasses': acc = `<g fill="none" stroke="#111" stroke-width="1.8"><circle cx="43" cy="47" r="5"/><circle cx="57" cy="47" r="5"/><path d="M48 47h4"/></g>`; break;
      case 'shades': acc = `<path d="M36 44h28v4c0 4-3 6-6 6s-5-2-6-5h-4c-1 3-3 5-6 5s-6-2-6-6z" fill="#0a0a0a"/><path d="M39 46h6" stroke="#fff5" stroke-width="1.5"/>`; break;
      case 'monocle': acc = `<circle cx="57" cy="47" r="5" fill="none" stroke="#f2c14e" stroke-width="1.8"/><path d="M62 49q4 8 0 16" stroke="#f2c14e" fill="none"/>`; break;
      case 'mustache': acc = `<path d="M42 57c4-3 6-1 8 0 2-1 4-3 8 0-3 3-6 2-8 1-2 1-5 2-8-1z" fill="#1a110b"/>`; break;
      case 'beard': acc = `<path d="M36 52c2 16 8 20 14 20s12-4 14-20c-4 6-8 8-14 8s-10-2-14-8z" fill="${a.hat === 'santa' ? '#f4f4f4' : '#3a2214'}"/>`; break;
      case 'scarf': acc = `<path d="M30 70c8 6 32 6 40 0l2 8c-10 6-34 6-44 0z" fill="#e0283e"/><path d="M60 74l6 16h-8l-4-14z" fill="#b3122a"/>`; break;
    }
    const eyes = a.acc === 'shades' ? '' : `<circle cx="44" cy="47" r="1.9" fill="#1a1a1a"/><circle cx="56" cy="47" r="1.9" fill="#1a1a1a"/>`;
    const mouth = a.acc === 'beard' ? '' : `<path d="M45 57q5 3.5 10 0" stroke="#7a3a2a" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
    return `<svg class="avatar-svg" width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs><radialGradient id="${g}" cx="50%" cy="30%" r="80%"><stop offset="0" stop-color="${a.bg[1]}"/><stop offset="1" stop-color="${a.bg[0]}"/></radialGradient>
      <clipPath id="${g}c"><circle cx="50" cy="50" r="50"/></clipPath></defs>
      <g clip-path="url(#${g}c)">
        <rect width="100" height="100" fill="url(#${g})"/>
        <path d="M14 104c2-22 16-32 36-32s34 10 36 32z" fill="#15151d"/>
        <path d="M42 72l8 14 8-14z" fill="#f4f4f4"/><path d="M47 76l3 14 3-14-3-3z" fill="${a.tie}"/>
        <rect x="45" y="60" width="10" height="12" fill="${a.skin}"/>
        ${a.hair === 'long' || a.hair === 'bob' ? hair : ''}
        <ellipse cx="50" cy="46" rx="15" ry="17" fill="${a.skin}"/>
        ${a.hair === 'short' || a.hair === 'slick' ? hair : ''}
        ${eyes}${mouth}${acc}${hat}
      </g></svg>`;
  }

  // ---------------- КАРТЫ РОЛЕЙ ----------------
  const ROLE_ART = {
    mafia:    { c1: '#4a0a14', c2: '#120407', accent: '#ff4d61', title: 'МАФИЯ' },
    don:      { c1: '#3a2a08', c2: '#100a02', accent: '#f2c14e', title: 'ДОН' },
    doctor:   { c1: '#0a3a2e', c2: '#03110d', accent: '#3ccf7a', title: 'ДОКТОР' },
    sheriff:  { c1: '#0f2a4a', c2: '#040a14', accent: '#4ea8ff', title: 'ШЕРИФ' },
    civilian: { c1: '#2a2a3a', c2: '#0a0a12', accent: '#bfe9ff', title: 'МИРНЫЙ' },
  };

  function emblem(role, ac) {
    switch (role) {
      case 'mafia': return `
        <ellipse cx="100" cy="182" rx="46" ry="8" fill="#000" opacity=".4"/>
        <path d="M58 182c4-34 20-48 42-48s38 14 42 48z" fill="#0b0b10"/>
        <ellipse cx="100" cy="118" rx="26" ry="30" fill="#0b0b10"/>
        <path d="M74 112c8-6 44-6 52 0l-2 12c-8 4-14 0-24 0s-16 4-24 0z" fill="${ac}"/>
        <ellipse cx="88" cy="117" rx="5" ry="3.5" fill="#0b0b10"/><ellipse cx="112" cy="117" rx="5" ry="3.5" fill="#0b0b10"/>
        <path d="M52 96c14 8 82 8 96 0-6 10-90 10-96 0z" fill="#16161f"/>
        <path d="M70 95c0-22 10-30 30-30s30 8 30 30c-14 3-46 3-60 0z" fill="#1d1d26"/>
        <path d="M70 88c16 3 44 3 60 0v6c-16 3-44 3-60 0z" fill="${ac}"/>`;
      case 'don': return `
        <path d="M58 184c4-34 20-48 42-48s38 14 42 48z" fill="#0b0b10"/>
        <path d="M86 140l14 20 14-20" fill="#f4f4f4"/><path d="M93 146h14l-7 6z" fill="${ac}"/>
        <ellipse cx="100" cy="118" rx="26" ry="30" fill="#14100a"/>
        <path d="M82 132c6-4 12-2 18 0 6-2 12-4 18 0-6 5-12 3-18 2-6 1-12 3-18-2z" fill="#0b0b10"/>
        <rect x="114" y="132" width="26" height="5" rx="2" fill="#b07a3a" transform="rotate(-12 114 132)"/>
        <circle cx="140" cy="127" r="2.6" fill="#ff7a1a"/>
        <path d="M144 120c6-6-2-10 4-16M150 118c4-6-2-8 2-14" stroke="#fff6" stroke-width="2" fill="none" stroke-linecap="round"/>
        <path d="M50 96c14 8 86 8 100 0-6 10-94 10-100 0z" fill="#16161f"/>
        <path d="M68 95c0-24 10-32 32-32s32 8 32 32c-14 3-50 3-64 0z" fill="#1d1d26"/>
        <path d="M68 88c16 3 48 3 64 0v6c-16 3-48 3-64 0z" fill="${ac}"/>
        <path d="M88 52l6 8 6-10 6 10 6-8 2 10H86z" fill="${ac}"/>`;
      case 'doctor': return `
        <circle cx="100" cy="122" r="50" fill="${ac}22" stroke="${ac}" stroke-width="3"/>
        <path d="M88 86h24v24h24v24h-24v24H88v-24H64v-24h24z" fill="#f4f4f4" stroke="${ac}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M44 122h26l8-16 10 32 8-24 6 8h54" stroke="${ac}" stroke-width="4" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
      case 'sheriff': return `
        <circle cx="100" cy="122" r="52" fill="${ac}18"/>
        <path d="M100 66l14 30 32-4-20 26 20 26-32-4-14 30-14-30-32 4 20-26-20-26 32 4z" fill="url(#gold)" stroke="#7a5410" stroke-width="2.5" stroke-linejoin="round"/>
        <circle cx="100" cy="122" r="20" fill="none" stroke="#7a5410" stroke-width="2.5"/>
        <path d="M100 108l4 9 10 1-8 6 3 10-9-5-9 5 3-10-8-6 10-1z" fill="#7a5410"/>
        ${[[100, 66], [146, 92], [146, 144], [100, 178], [54, 144], [54, 92]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="url(#gold)" stroke="#7a5410" stroke-width="1.5"/>`).join('')}`;
      case 'civilian': return `
        <path d="M54 120l46-36 46 36" fill="#2a1d14"/>
        <rect x="62" y="118" width="76" height="58" fill="#3a2a1e"/>
        <path d="M50 122l50-40 50 40" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="74" y="132" width="20" height="18" fill="#ffd36b"/><path d="M84 132v18M74 141h20" stroke="#3a2a1e" stroke-width="2"/>
        <rect x="106" y="140" width="18" height="36" fill="#22160e"/><circle cx="120" cy="158" r="1.6" fill="#f2c14e"/>
        <rect x="118" y="92" width="10" height="18" fill="#22160e"/><path d="M116 92h14" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
        <path d="M34 178l12-30 12 30zM38 160l8-20 8 20zM42 146l4-12 4 12z" fill="#1d6b52"/><circle cx="46" cy="132" r="3" fill="#f2c14e"/>
        <g fill="#ff4d61"><circle cx="42" cy="168" r="2"/><circle cx="50" cy="156" r="2"/></g>`;
    }
    return '';
  }

  // ---------- карты ролей v3: реалистичные портреты (app/roles/*.webp) ----------
  function roleCard(role, w = 200) {
    const r = ROLE_ART[role] || ROLE_ART.civilian, id = ROLE_ART[role] ? role : 'civilian';
    const g = nid('rp');
    const fs = r.title.length > 6 ? 21 : 26;
    return `<svg class="role-svg role-photo" width="${w}" viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <clipPath id="${g}c"><rect x="7" y="7" width="186" height="286" rx="11"/></clipPath>
        <linearGradient id="${g}f" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset=".8" stop-color="#050407" stop-opacity=".85"/><stop offset="1" stop-color="#050407"/></linearGradient>
        <linearGradient id="${g}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1bf"/><stop offset=".45" stop-color="#d4a23a"/><stop offset="1" stop-color="#7a520f"/></linearGradient>
        <linearGradient id="${g}l" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${r.accent}" stop-opacity="0"/><stop offset=".5" stop-color="${r.accent}"/><stop offset="1" stop-color="${r.accent}" stop-opacity="0"/></linearGradient>
      </defs>
      <rect x="1" y="1" width="198" height="298" rx="15" fill="#050407"/>
      <g clip-path="url(#${g}c)">
        <image href="roles/${id}.webp" x="7" y="7" width="186" height="240" preserveAspectRatio="xMidYMid slice"/>
        <rect x="7" y="7" width="186" height="286" fill="url(#${g}f)"/>
      </g>
      <rect x="22" y="248" width="156" height="1.6" fill="url(#${g}l)"/>
      <text x="100" y="${fs > 22 ? 277 : 275}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="${fs}" letter-spacing="2.5" fill="#f2ece0" style="paint-order:stroke" stroke="#000" stroke-width="3" stroke-opacity=".6">${r.title}</text>
      <rect x="22" y="286" width="156" height="1.6" fill="url(#${g}l)"/>
      <rect x="2.5" y="2.5" width="195" height="295" rx="14" fill="none" stroke="url(#${g}g)" stroke-width="3"/>
      <rect x="7" y="7" width="186" height="286" rx="11" fill="none" stroke="#000" stroke-opacity=".5"/>
    </svg>`;
  }
  function roleCardOld(role, w = 200) {
    const r = ROLE_ART[role] || ROLE_ART.civilian;
    const g = nid('rc');
    return `<svg class="role-svg" width="${w}" viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${r.c1}"/><stop offset="1" stop-color="${r.c2}"/></linearGradient>
        <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset=".5" stop-color="#f2c14e"/><stop offset="1" stop-color="#b8821c"/></linearGradient>
        <radialGradient id="${g}g" cx="50%" cy="42%" r="50%"><stop offset="0" stop-color="${r.accent}" stop-opacity=".35"/><stop offset="1" stop-color="${r.accent}" stop-opacity="0"/></radialGradient>
      </defs>
      <rect x="3" y="3" width="194" height="294" rx="18" fill="url(#${g})" stroke="url(#gold)" stroke-width="4"/>
      <rect x="12" y="12" width="176" height="276" rx="12" fill="none" stroke="${r.accent}55" stroke-width="1.5"/>
      <circle cx="100" cy="125" r="90" fill="url(#${g}g)"/>
      <g fill="#fff" opacity=".7"><circle cx="30" cy="70" r="1.8"/><circle cx="170" cy="60" r="2.2"/><circle cx="160" cy="200" r="1.5"/><circle cx="40" cy="210" r="1.6"/><circle cx="120" cy="44" r="1.2"/><circle cx="56" cy="40" r="1.4"/></g>
      ${emblem(role, r.accent)}
      <!-- снег сверху -->
      <path d="M5 22c0-10 6-17 16-17h158c10 0 16 7 16 17-6 6-12 2-18 6-8-4-12 4-22 0-8 5-14-1-22 3-10-4-14 4-24 0-8 4-14-2-22 2-10-4-16 4-26 0-8 4-12-2-20 2-6-4-10 0-16-3z" fill="#fff"/>
      <!-- остролист -->
      <g transform="translate(166 262)"><path d="M0 0c-10-4-16 2-22-4 4 8-2 12 4 18 4-6 12-6 18-14z" fill="#1d6b52"/><path d="M0 0c4-10-2-16 4-22-8 4-12-2-18 4 6 4 6 12 14 18z" fill="#2a8a66"/><circle cx="0" cy="0" r="4" fill="#e0283e"/><circle cx="6" cy="4" r="3.5" fill="#e0283e"/></g>
      <text x="100" y="246" text-anchor="middle" font-family="Arial Black, Impact, Arial" font-weight="900" font-size="26" letter-spacing="3" fill="${r.accent}">${r.title}</text>
      <text x="100" y="272" text-anchor="middle" font-family="Arial" font-weight="700" font-size="10" letter-spacing="4" fill="#ffffff66">MAFIA QAV</text>
    </svg>`;
  }

  // ---------------- ЭМБЛЕМЫ КЛАНОВ ----------------
  const EMBLEMS = {
    crown: (c) => `<path d="M22 66l6-30 14 16 8-24 8 24 14-16 6 30z" fill="${c}"/><rect x="22" y="66" width="56" height="8" rx="2" fill="${c}"/>`,
    wolf: (c) => `<path d="M26 30l12 14h24l12-14-2 26-8 16-14 8-14-8-8-16z" fill="${c}"/><path d="M40 54l4 3M60 54l-4 3" stroke="#000" stroke-width="3" stroke-linecap="round"/><path d="M46 68l4 4 4-4z" fill="#000"/>`,
    rose: (c) => `<circle cx="50" cy="42" r="16" fill="${c}"/><path d="M42 40c4-8 12-8 16 0-4 6-12 6-16 0z" fill="#0006"/><path d="M50 58v26" stroke="#2a8a66" stroke-width="4"/><path d="M50 70c-10-6-16 0-16 0 6 6 12 4 16 0z" fill="#2a8a66"/>`,
    spade: (c) => `<path d="M50 20c18 18 30 26 30 40 0 10-12 16-24 8l4 16H40l4-16c-12 8-24 2-24-8 0-14 12-22 30-40z" fill="${c}"/>`,
    diamond: (c) => `<path d="M30 40l10-14h20l10 14-20 34z" fill="${c}"/><path d="M30 40h40M40 26l10 14 10-14M50 40v34" stroke="#0004" stroke-width="2" fill="none"/>`,
    flame: (c) => `<path d="M50 18c4 16 22 22 22 42 0 14-10 24-22 24s-22-10-22-24c0-10 6-16 10-22 2 8 6 10 8 10-2-12 0-22 4-30z" fill="${c}"/><path d="M50 50c2 8 10 10 10 20 0 6-4 10-10 10s-10-4-10-10c0-6 6-10 10-20z" fill="#fff5"/>`,
    snow: (c) => `<g stroke="${c}" stroke-width="5" stroke-linecap="round"><path d="M50 18v64M22 34l56 32M22 66l56-32"/><path d="M42 24l8 8 8-8M42 76l8-8 8 8M24 44l11-1-3-10M76 56l-11 1 3 10M24 56l11 1-3 10M76 44l-11-1 3-10" fill="none"/></g>`,
    star: (c) => `<path d="M50 18l9 20 22 2-17 15 5 22-19-11-19 11 5-22-17-15 22-2z" fill="${c}"/>`,
  };
  const EMBLEM_IDS = Object.keys(EMBLEMS);
  const EMBLEM_COLORS = ['#f2c14e', '#e0283e', '#4ea8ff', '#3ccf7a', '#bfe9ff', '#c084fc', '#ff7a1a', '#f4f4f4'];
  function emblemSvg(id, color, size = 48) {
    const g = nid('em');
    const f = EMBLEMS[id] || EMBLEMS.star;
    return `<svg class="emblem-svg" width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#262634"/><stop offset="1" stop-color="#0e0e16"/></linearGradient></defs>
      <path d="M50 4l40 14v30c0 24-18 40-40 48C28 88 10 72 10 48V18z" fill="url(#${g})" stroke="${color}" stroke-width="4"/>
      <g transform="translate(10 8) scale(.8)">${f(color)}</g></svg>`;
  }

  // ---------------- ИКОНКИ (стиль «Золото»: объём, золото с бордовыми деталями) ----------------
  // слои: b — задний (тёмное золото), m — основной (золотой градиент), a — детали (бордо)
  const SLASH = 'M3.6 2.2l18.2 18.2-1.4 1.4L2.2 3.6z';
  const GI = {
    cards: { b: '<rect x="3.2" y="5.2" width="10" height="14" rx="2" transform="rotate(-12 8.2 12.2)"/>', m: '<rect x="9.4" y="3.8" width="11" height="15.6" rx="2.2" transform="rotate(8 14.9 11.6)"/>', a: '<path d="M15 7.9c1.9 1.9 3.1 2.7 3.1 4.1 0 1.1-1.2 1.7-2.5.9l.4 1.7h-2l.4-1.7c-1.3.8-2.5.2-2.5-.9 0-1.4 1.2-2.2 3.1-4.1z"/>' },
    tree: { b: '<rect x="10.4" y="16.2" width="3.2" height="5" rx=".7"/>', m: '<path d="M12 2.2l5.6 7.2h-2.9l4.8 6.9H4.5l4.8-6.9H6.4z"/>', a: '<circle cx="9.6" cy="13.4" r="1.1"/><circle cx="14.6" cy="11.6" r="1.1"/><circle cx="12.2" cy="7.6" r="1"/><circle cx="15.6" cy="14.6" r=".9"/>' },
    trophy: { b: '<path d="M7 4.6H4.2a.8.8 0 0 0-.8.9c.3 2.9 2 4.8 4.4 5.2l-.4-1.7C6 8.6 5.3 7.7 5.1 6.4H7zM17 4.6h2.8a.8.8 0 0 1 .8.9c-.3 2.9-2 4.8-4.4 5.2l.4-1.7c1.4-.4 2.1-1.3 2.3-2.6H17z"/>', m: '<path d="M7 3h10v6a5 5 0 0 1-10 0z"/><path d="M10.7 13.6h2.6v3.6h-2.6zM7.6 17.2h8.8a1.1 1.1 0 0 1 1.1 1.1v2.9h-11v-2.9a1.1 1.1 0 0 1 1.1-1.1z"/>', a: '<path d="M12 4.9l.95 1.95 2.15.25-1.6 1.5.42 2.1L12 9.65l-1.92 1.05.42-2.1-1.6-1.5 2.15-.25z"/>' },
    shop: { b: '<path d="M8.4 9.2V7.4a3.6 3.6 0 0 1 7.2 0v1.8h-1.8V7.4a1.8 1.8 0 0 0-3.6 0v1.8z"/>', m: '<path d="M5 8.2h14l-1.1 11.5a2 2 0 0 1-2 1.8H8.1a2 2 0 0 1-2-1.8z"/>', a: '<circle cx="12" cy="14.6" r="2.7"/>' },
    clan: { m: '<path d="M12 2.2l8.2 3.1v6.3c0 5.1-3.5 8.8-8.2 10.1-4.7-1.3-8.2-5-8.2-10.1V5.3z"/>', b: '<path d="M12 2.2v19.5c4.7-1.3 8.2-5 8.2-10.1V5.3z"/>', a: '<path d="M7.8 15l.8-4.8 2.1 2.1L12 9.1l1.3 3.2 2.1-2.1.8 4.8z"/>' },
    user: { m: '<circle cx="12" cy="9.4" r="3.9"/><path d="M3.8 21.2c.6-4.6 3.8-7.1 8.2-7.1s7.6 2.5 8.2 7.1z"/>', a: '<path d="M7.6 6.3h8.8l-.9-3.3c-.2-.7-.9-1-1.6-.8L12 2.9l-1.9-.7c-.7-.2-1.4.1-1.6.8zM5.6 6.1h12.8v1.5H5.6z"/>' },
    users: { b: '<circle cx="17.2" cy="8.8" r="2.9"/><path d="M15.4 14.2c3.7-.4 6.1 1.7 6.6 5.8h-4.7c-.3-2.4-.9-4.2-1.9-5.8z"/>', m: '<circle cx="9" cy="8.3" r="3.7"/><path d="M1.8 20.4c.5-4.1 3.3-6.3 7.2-6.3s6.7 2.2 7.2 6.3z"/>' },
    crown: { m: '<path d="M3.1 17.8L2.3 7.2l5.3 4.4L12 3.6l4.4 8 5.3-4.4-.8 10.6z"/>', b: '<rect x="3.1" y="18.6" width="17.8" height="2.4" rx=".8"/>', a: '<circle cx="12" cy="14.2" r="1.5"/><circle cx="7.4" cy="14.8" r="1"/><circle cx="16.6" cy="14.8" r="1"/>' },
    plus: { m: '<path d="M10.4 4.2h3.2v6.2h6.2v3.2h-6.2v6.2h-3.2v-6.2H4.2v-3.2h6.2z" rx="1"/>' },
    back: { m: '<path d="M15.4 3.6l2.3 2.3-6.1 6.1 6.1 6.1-2.3 2.3L7 12z"/>' },
    mic: { m: '<rect x="8.4" y="2.3" width="7.2" height="12.2" rx="3.6"/>', b: '<path d="M5 10.6h1.9a5.1 5.1 0 0 0 10.2 0H19a7 7 0 0 1-6 6.9v2.5h3v1.9H8V20h3v-2.5a7 7 0 0 1-6-6.9z"/>', a: '<rect x="10.2" y="6" width="3.6" height="1.1" rx=".5"/><rect x="10.2" y="8.6" width="3.6" height="1.1" rx=".5"/>' },
    micOff: { m: '<rect x="8.4" y="2.3" width="7.2" height="12.2" rx="3.6"/>', b: '<path d="M5 10.6h1.9a5.1 5.1 0 0 0 10.2 0H19a7 7 0 0 1-6 6.9v2.5h3v1.9H8V20h3v-2.5a7 7 0 0 1-6-6.9z"/>', a: `<path d="${SLASH}"/>` },
    cam: { m: '<rect x="2.3" y="6.3" width="13.4" height="11.4" rx="2.6"/>', b: '<path d="M16.6 10.4l5.1-3.1v9.4l-5.1-3.1z"/>', a: '<circle cx="9" cy="12" r="2.7"/>' },
    camOff: { m: '<rect x="2.3" y="6.3" width="13.4" height="11.4" rx="2.6"/>', b: '<path d="M16.6 10.4l5.1-3.1v9.4l-5.1-3.1z"/>', a: `<path d="${SLASH}"/>` },
    flip: { m: '<path d="M12 3.8a8.2 8.2 0 0 1 7.6 5.1h-2.3a6.1 6.1 0 0 0-10.6-1.3l1.9 1.9H3V3.9l2.2 2.2A8.2 8.2 0 0 1 12 3.8z"/>', b: '<path d="M12 20.2a8.2 8.2 0 0 1-7.6-5.1h2.3a6.1 6.1 0 0 0 10.6 1.3l-1.9-1.9H21v5.6l-2.2-2.2a8.2 8.2 0 0 1-6.8 2.3z"/>', a: '<circle cx="12" cy="12" r="2.1"/>' },
    chat: { m: '<path d="M4 3.6h16a2.2 2.2 0 0 1 2.2 2.2v9.7a2.2 2.2 0 0 1-2.2 2.2H10.3l-5.2 4v-4H4a2.2 2.2 0 0 1-2.2-2.2V5.8A2.2 2.2 0 0 1 4 3.6z"/>', a: '<circle cx="7.8" cy="10.7" r="1.35"/><circle cx="12" cy="10.7" r="1.35"/><circle cx="16.2" cy="10.7" r="1.35"/>' },
    lock: { b: '<path d="M7.4 10.2V7.6a4.6 4.6 0 0 1 9.2 0v2.6h-2.3V7.6a2.3 2.3 0 0 0-4.6 0v2.6z"/>', m: '<rect x="4.4" y="10" width="15.2" height="11.6" rx="2.6"/>', a: '<path d="M12 13.2a1.8 1.8 0 0 1 1 3.3l.5 2.7h-3l.5-2.7a1.8 1.8 0 0 1 1-3.3z"/>' },
    gift: { m: '<path d="M3.6 11.4h16.8v8.2a2 2 0 0 1-2 2H5.6a2 2 0 0 1-2-2z"/>', b: '<rect x="2.4" y="7.4" width="19.2" height="4.2" rx="1.2"/>', a: '<path d="M10.7 7.4h2.6v14.2h-2.6zM12 7.4C10 3.8 6.4 3.3 6.4 5.5c0 1.4 2.2 1.9 5.6 1.9zM12 7.4c2-3.6 5.6-4.1 5.6-1.9 0 1.4-2.2 1.9-5.6 1.9z"/>' },
    snow: { m: '<rect x="10.9" y="1.8" width="2.2" height="20.4" rx="1.1"/><rect x="10.9" y="1.8" width="2.2" height="20.4" rx="1.1" transform="rotate(60 12 12)"/><rect x="10.9" y="1.8" width="2.2" height="20.4" rx="1.1" transform="rotate(120 12 12)"/>', a: '<circle cx="12" cy="12" r="2.4"/>' },
    clock: { m: '<circle cx="12" cy="12" r="9.6"/>', a: '<path d="M11 6.2h2v5.3l3.4 2-1 1.8L11 12.7z"/>' },
    exit: { b: '<path d="M4 2.8h9.2a1 1 0 0 1 1 1V7h-2.1V4.9H6.1v14.2h6V17h2.1v3.2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V3.8a1 1 0 0 1 1-1z"/>', m: '<path d="M15.6 7.2l5.4 4.8-5.4 4.8v-3.1H9v-3.4h6.6z"/>' },
    music: { m: '<path d="M9 5.1l11-2.4v13.5a3.1 3.1 0 1 1-2-2.9V7.1L11 8.7v9.5a3.1 3.1 0 1 1-2-2.9z"/>' },
    musicOff: { m: '<path d="M9 5.1l11-2.4v13.5a3.1 3.1 0 1 1-2-2.9V7.1L11 8.7v9.5a3.1 3.1 0 1 1-2-2.9z"/>', a: `<path d="${SLASH}"/>` },
    smile: { m: '<circle cx="12" cy="12" r="9.6"/>', a: '<circle cx="8.9" cy="9.8" r="1.4"/><circle cx="15.1" cy="9.8" r="1.4"/><path d="M7.6 13.4h8.8a4.4 4.4 0 0 1-8.8 0z"/>' },
  };
  GI.play = GI.cards;
  const OFF = { micOff: 1, camOff: 1, musicOff: 1 };
  function icon(name, size = 22, cls = '') {
    const g = GI[name] || GI.chat, id = nid('ig');
    const live = /\blive\b/.test(cls);
    const c = live ? ['#d9ffe6', '#3ccf7a', '#178a4a', '#0d5c30', '#06331a'] : ['#fff1bf', '#f2c14e', '#b9831f', '#8a5a12', '#6b4508'];
    const acc = OFF[name] ? '#ff3b4e' : live ? '#063d1f' : '#6e1222';
    const L = (k, attrs) => (g[k] ? `<g ${attrs}>${g[k]}</g>` : '');
    return `<svg class="ic ic-gold ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24"><defs>
      <linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset=".45" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>
      <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[2]}"/><stop offset="1" stop-color="${c[3]}"/></linearGradient></defs>
      ${L('b', `fill="url(#${id}b)"`)}${L('m', `fill="url(#${id})" stroke="${c[4]}" stroke-width=".5"`)}${L('a', `fill="${acc}"`)}</svg>`;
  }
  function coin(size = 18) {
    const g = nid('cn');
    return `<svg class="coin-svg" width="${size}" height="${size}" viewBox="0 0 24 24"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset="1" stop-color="#d49a1e"/></linearGradient></defs><circle cx="12" cy="12" r="10" fill="url(#${g})" stroke="#9a6a10" stroke-width="1.2"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="#9a6a1088" stroke-width="1.2"/><text x="12" y="16" text-anchor="middle" font-size="10" font-weight="900" font-family="Arial Black,Arial" fill="#7a5410">M</text></svg>`;
  }

  // ---------------- ПОДАРКИ И РЕАКЦИИ (64×64) ----------------
  const ST = {
    ball: () => `<path d="M32 6v8" stroke="#c9a24a" stroke-width="3"/><rect x="27" y="11" width="10" height="7" rx="2" fill="url(#gold)"/>
      <circle cx="32" cy="38" r="20" fill="#d61f33"/><path d="M14 34c12 6 24 6 36 0M15 44c11 5 23 5 34 0" stroke="#f2c14e" stroke-width="3" fill="none"/>
      <circle cx="25" cy="31" r="5" fill="#fff6"/>`,
    candy: () => `<path d="M24 58V24a10 10 0 0 1 20 0" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/>
      <path d="M24 58V24a10 10 0 0 1 20 0" fill="none" stroke="#e0283e" stroke-width="9" stroke-linecap="round" stroke-dasharray="5 6"/>`,
    tree: () => `<path d="M32 6l10 14h-5l9 13h-6l10 14H14l10-14h-6l9-13h-5z" fill="#1d6b52"/><rect x="28" y="47" width="8" height="9" fill="#7a4a1a"/>
      <path d="M32 2l2.5 5 5.5.5-4 4 1 5.5-5-2.6-5 2.6 1-5.5-4-4 5.5-.5z" fill="#f2c14e"/>
      <circle cx="27" cy="27" r="2.5" fill="#ff4d61"/><circle cx="38" cy="34" r="2.5" fill="#4ea8ff"/><circle cx="24" cy="41" r="2.5" fill="#f2c14e"/><circle cx="40" cy="43" r="2.5" fill="#ff4d61"/>`,
    snowman: () => `<circle cx="32" cy="44" r="15" fill="#f4f6fb"/><circle cx="32" cy="22" r="11" fill="#fff"/>
      <rect x="22" y="6" width="20" height="5" rx="1" fill="#16161f"/><rect x="25" y="-2" width="14" height="10" fill="#16161f"/>
      <circle cx="28" cy="20" r="1.6"/><circle cx="36" cy="20" r="1.6"/><path d="M32 23l8 2-8 1z" fill="#ff7a1a"/>
      <path d="M21 31c6 4 16 4 22 0v5c-6 3-16 3-22 0z" fill="#e0283e"/><circle cx="32" cy="42" r="1.8"/><circle cx="32" cy="49" r="1.8"/>`,
    gift: () => `<rect x="10" y="26" width="44" height="30" rx="3" fill="#d61f33"/><rect x="7" y="18" width="50" height="11" rx="3" fill="#ff4d61"/>
      <rect x="28" y="18" width="8" height="38" fill="#f2c14e"/><path d="M32 18c-8-12-20-6-12 0zM32 18c8-12 20-6 12 0z" fill="none" stroke="#f2c14e" stroke-width="4"/>`,
    champagne: () => `<path d="M26 4h12v12c6 4 8 9 8 16v26H18V32c0-7 2-12 8-16z" fill="#1d6b52"/><rect x="26" y="2" width="12" height="9" fill="url(#gold)"/>
      <rect x="18" y="34" width="28" height="14" fill="#f4f6fb"/><text x="32" y="45" text-anchor="middle" font-size="8" font-weight="900" font-family="Arial" fill="#1d6b52">2027</text>
      <circle cx="46" cy="8" r="2" fill="#f2c14e"/><circle cx="52" cy="14" r="1.5" fill="#f2c14e"/><circle cx="50" cy="4" r="1.2" fill="#f2c14e"/>`,
    deer: () => `<path d="M20 18c-6-4-6-12-2-14M20 18c-8 0-12-6-12-10M44 18c6-4 6-12 2-14M44 18c8 0 12-6 12-10" stroke="#8a5a2a" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <ellipse cx="32" cy="34" rx="15" ry="18" fill="#a0683a"/><ellipse cx="32" cy="44" rx="9" ry="7" fill="#d9a77a"/>
      <circle cx="25" cy="30" r="2.4"/><circle cx="39" cy="30" r="2.4"/><circle cx="32" cy="41" r="5" fill="#e0283e"/><circle cx="30" cy="39" r="1.5" fill="#fff8"/>`,
    star: () => `<path d="M32 4l8 17 18 2-13 13 4 19-17-9-17 9 4-19L6 23l18-2z" fill="url(#gold)" stroke="#9a6a10" stroke-width="2" stroke-linejoin="round"/>
      <path d="M32 14l4 9 9 1" stroke="#fff8" stroke-width="2" fill="none"/>`,
    snow: () => `<g stroke="#bfe9ff" stroke-width="4" stroke-linecap="round" fill="none"><path d="M32 6v52M9 19l46 26M9 45l46-26"/><path d="M25 11l7 7 7-7M25 53l7-7 7 7M10 28l10-2-3-9M54 36l-10 2 3 9M10 36l10 2-3 9M54 28l-10-2 3-9"/></g>`,
    hat: () => `<path d="M10 48c4-22 16-36 34-34 8 1 12 8 12 18-4 2-7 1-9-3-1-6-5-8-9-7 2 8 2 18 0 26z" fill="#d61f33"/>
      <rect x="6" y="44" width="44" height="10" rx="5" fill="#fff"/><circle cx="54" cy="34" r="6" fill="#fff"/>`,
    laugh: () => `<circle cx="32" cy="32" r="26" fill="#f2c14e"/><path d="M18 26q5-6 10 0M36 26q5-6 10 0" stroke="#3a2a08" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <path d="M16 34q16 22 32 0z" fill="#3a2a08"/><path d="M22 41q10 6 20 0" fill="#ff6b7d"/><path d="M8 24q-4 6 2 10M56 24q4 6-2 10" stroke="#4ea8ff" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    angry: () => `<circle cx="32" cy="32" r="26" fill="#ff6b3d"/><path d="M16 22l12 5M48 22l-12 5" stroke="#3a1006" stroke-width="4" stroke-linecap="round"/>
      <circle cx="23" cy="31" r="3.5" fill="#3a1006"/><circle cx="41" cy="31" r="3.5" fill="#3a1006"/><path d="M22 47q10-8 20 0" stroke="#3a1006" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    sus: () => `<circle cx="32" cy="32" r="26" fill="#f2c14e"/><path d="M17 27h12M37 25l11-3" stroke="#3a2a08" stroke-width="4" stroke-linecap="round"/>
      <circle cx="24" cy="32" r="3" fill="#3a2a08"/><circle cx="42" cy="31" r="3" fill="#3a2a08"/><path d="M24 45h16" stroke="#3a2a08" stroke-width="4" stroke-linecap="round"/>
      <circle cx="50" cy="48" r="8" fill="none" stroke="#16161f" stroke-width="3"/><path d="M56 54l6 6" stroke="#16161f" stroke-width="4" stroke-linecap="round"/>`,
    heart: () => `<path d="M32 56C10 40 4 30 4 20 4 11 11 5 19 5c6 0 10 3 13 8 3-5 7-8 13-8 8 0 15 6 15 15 0 10-6 20-28 36z" fill="#ff4d61"/><path d="M14 16c2-4 6-5 9-4" stroke="#fff8" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    fire: () => `<path d="M32 4c4 14 20 20 20 36 0 12-9 20-20 20S12 52 12 40c0-9 5-14 9-19 1 7 5 9 7 9-2-10 0-18 4-26z" fill="#ff7a1a"/>
      <path d="M32 30c2 7 10 9 10 18 0 6-4 10-10 10s-10-4-10-10c0-5 5-9 10-18z" fill="#f2c14e"/>`,
  };
  const REACTIONS = ['laugh', 'sus', 'angry', 'heart', 'fire', 'snow', 'tree', 'gift', 'hat', 'star'];
  function sticker(id, size = 48) {
    const f = ST[id];
    if (!f) return '';
    return `<svg class="sticker" width="${size}" height="${size}" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset="1" stop-color="#d49a1e"/></linearGradient></defs>${f()}</svg>`;
  }

  // Колесо рулетки: сектора с подписями
  function wheel(prizes, size = 280) {
    const n = prizes.length, r = 140, cols = ['#d61f33', '#1d6b52', '#1f5ea0', '#b8821c', '#6a2a80'];
    let paths = '';
    prizes.forEach((p, i) => {
      const a0 = (i / n) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
      const x0 = 150 + r * Math.cos(a0), y0 = 150 + r * Math.sin(a0), x1 = 150 + r * Math.cos(a1), y1 = 150 + r * Math.sin(a1);
      const mid = (a0 + a1) / 2, tx = 150 + r * 0.66 * Math.cos(mid), ty = 150 + r * 0.66 * Math.sin(mid);
      paths += `<path d="M150 150L${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}z" fill="${cols[i % cols.length]}" stroke="#ffe9a8" stroke-width="2"/>`;
      paths += `<text x="${tx}" y="${ty}" transform="rotate(${(mid * 180) / Math.PI + 90} ${tx} ${ty})" text-anchor="middle" dominant-baseline="middle" font-family="Arial" font-weight="900" font-size="15" fill="#fff">${p.label}</text>`;
    });
    let lights = '';
    for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; lights += `<circle cx="${150 + 146 * Math.cos(a)}" cy="${150 + 146 * Math.sin(a)}" r="3.5" fill="${i % 2 ? '#fff' : '#f2c14e'}" class="wl wl${i % 2}"/>`; }
    return `<svg class="wheel-svg" width="${size}" height="${size}" viewBox="0 0 300 300"><circle cx="150" cy="150" r="149" fill="#2b2210"/><g class="wheel-rot">${paths}</g>${lights}
      <circle cx="150" cy="150" r="22" fill="url(#wg)" stroke="#7a5410" stroke-width="3"/><defs><radialGradient id="wg"><stop offset="0" stop-color="#ffe9a8"/><stop offset="1" stop-color="#b8821c"/></radialGradient></defs></svg>`;
  }

  // ---------------- ИВЕНТ «НАРЯДИ ЁЛКУ» ----------------
  const BALL = (c1, c2) => `<path d="M32 8v6" stroke="#c9a24a" stroke-width="3"/><rect x="27" y="12" width="10" height="7" rx="2" fill="url(#gold)"/>
    <circle cx="32" cy="38" r="20" fill="${c1}"/><path d="M14 34c12 6 24 6 36 0M15 44c11 5 23 5 34 0" stroke="${c2}" stroke-width="3" fill="none"/><circle cx="25" cy="31" r="5" fill="#fff6"/>`;
  const DECOR = {
    ball_red: () => BALL('#d61f33', '#f2c14e'),
    ball_blue: () => BALL('#1f5ea0', '#bfe9ff'),
    ball_gold: () => BALL('#d4a020', '#fff3c4'),
    bell: () => `<path d="M32 8a4 4 0 0 1 4 4c10 3 14 12 14 24l6 10H8l6-10c0-12 4-21 14-24a4 4 0 0 1 4-4z" fill="url(#gold)" stroke="#9a6a10" stroke-width="2"/><circle cx="32" cy="52" r="5" fill="#9a6a10"/><path d="M22 22c4-4 10-5 14-4" stroke="#fff8" stroke-width="3" fill="none"/>`,
    candy: () => ST.candy(),
    snowflake: () => ST.snow(),
    lights: () => `<path d="M4 20q28 30 56 0" stroke="#2b3a2a" stroke-width="2.5" fill="none"/>${[[10, 27, '#ff4d61'], [20, 34, '#f2c14e'], [32, 37, '#3ccf7a'], [44, 34, '#4ea8ff'], [54, 27, '#ff4d61']].map(([x, y, c]) => `<ellipse cx="${x}" cy="${y + 5}" rx="4" ry="6" fill="${c}"/><circle cx="${x}" cy="${y + 5}" r="8" fill="${c}" opacity=".25"/>`).join('')}`,
    heart_gold: () => `<path d="M32 56C10 40 4 30 4 20 4 11 11 5 19 5c6 0 10 3 13 8 3-5 7-8 13-8 8 0 15 6 15 15 0 10-6 20-28 36z" fill="url(#gold)" stroke="#9a6a10" stroke-width="2"/><path d="M14 16c2-4 6-5 9-4" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    star_top: () => ST.star(),
    gift_box: () => ST.gift(),
    gift_big: () => `<rect x="8" y="24" width="48" height="34" rx="3" fill="#6a2a80"/><rect x="5" y="16" width="54" height="11" rx="3" fill="#8a3aa8"/><rect x="28" y="16" width="8" height="42" fill="#bfe9ff"/><path d="M32 16c-8-12-20-6-12 0zM32 16c8-12 20-6 12 0z" fill="none" stroke="#bfe9ff" stroke-width="4"/>`,
  };
  function decorInner(id) { const f = DECOR[id] || ST[id]; return f ? f() : ''; }
  function decor(id, size = 40) {
    return `<svg class="sticker" width="${size}" height="${size}" viewBox="0 0 64 64"><defs><linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset="1" stop-color="#d49a1e"/></linearGradient></defs>${decorInner(id)}</svg>`;
  }
  const PAINT = {
    green: ['#2a8a66', '#1d6b52', '#145040'], snow: ['#eef7ff', '#cfe6f5', '#9ec4dc'], blue: ['#3d7cc4', '#1f5ea0', '#163f6e'],
    pink: ['#e06a9c', '#c2457a', '#8e2c57'], gold: ['#f2d36b', '#d4a020', '#9a6a10'],
  };
  // позиции мест на ёлке (viewBox 300×380)
  const SLOTS = {
    top: [150, 30],
    o: [[150, 92], [124, 120], [178, 126], [100, 162], [150, 168], [202, 160], [84, 210], [130, 216], [176, 212], [220, 206], [108, 258], [196, 256]],
    u: [[92, 336], [150, 340], [208, 336]],
  };
  function tree(t, size = 260, interactive = false) {
    const P = PAINT[t.paint] || PAINT.green;
    const slot = (id, x, y, w, item) => {
      const inner = item ? `<svg x="${x - w / 2}" y="${y - w / 2}" width="${w}" height="${w}" viewBox="0 0 64 64">${decorInner(item)}</svg>` : (interactive ? `<circle cx="${x}" cy="${y}" r="${w / 3}" fill="#ffffff22" stroke="#ffffff88" stroke-dasharray="4 3"/><text x="${x}" y="${y + 5}" text-anchor="middle" fill="#fffa" font-size="16" font-family="Arial">+</text>` : '');
      return `<g ${interactive ? `data-slot="${id}" class="tslot"` : ''}>${interactive ? `<rect x="${x - w / 2}" y="${y - w / 2}" width="${w}" height="${w}" fill="transparent"/>` : ''}${inner}</g>`;
    };
    const snowTips = t.paint === 'snow' ? '' : `<path d="M150 46l-30 52h60zM150 96l-50 72h100zM150 160l-72 92h144z" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="2 14" opacity=".7"/>`;
    return `<svg class="tree-svg" width="${size}" height="${size * 380 / 300}" viewBox="0 0 300 380" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset="1" stop-color="#d49a1e"/></linearGradient>
        <radialGradient id="tg${t.paint}" cx="50%" cy="30%" r="80%"><stop offset="0" stop-color="${P[0]}"/><stop offset="1" stop-color="${P[2]}"/></radialGradient></defs>
      <ellipse cx="150" cy="352" rx="130" ry="18" fill="#ffffff22"/>
      <rect x="134" y="282" width="32" height="44" rx="4" fill="#6a4020"/>
      <path d="M150 40L104 110h20L72 184h24L44 280h212l-52-96h24l-52-74h20z" fill="url(#tg${t.paint})" stroke="${P[2]}" stroke-width="3" stroke-linejoin="round"/>
      ${snowTips}
      ${slot('top', SLOTS.top[0], SLOTS.top[1], 52, t.top)}
      ${SLOTS.o.map(([x, y], i) => slot('o' + i, x, y, 36, t.slots[i])).join('')}
      ${SLOTS.u.map(([x, y], i) => slot('u' + i, x, y, 50, t.under[i])).join('')}
    </svg>`;
  }
  // Эмблемы-награды (в профиле)
  const BADGE = { gold: ['#ffe9a8', '#d4a020', '#7a5410'], silver: ['#ffffff', '#b9c1d4', '#5a6378'], bronze: ['#f0b98a', '#b06a32', '#5a3010'], blue: ['#bfe9ff', '#4ea8ff', '#163f6e'] };
  function badge(kind, size = 56) {
    const c = BADGE[kind] || BADGE.blue, g = nid('bd');
    return `<svg class="badge-svg" width="${size}" height="${size}" viewBox="0 0 64 64"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient></defs>
      <path d="M20 44l-8 18 10-4 6 6 4-16zM44 44l8 18-10-4-6 6-4-16z" fill="#d61f33"/>
      <circle cx="32" cy="28" r="24" fill="url(#${g})" stroke="${c[2]}" stroke-width="3"/><circle cx="32" cy="28" r="18" fill="none" stroke="${c[2]}" stroke-width="1.5" opacity=".6"/>
      <path d="M32 12l7 10h-3l6 9h-4l7 10H19l7-10h-4l6-9h-3z" fill="${c[2]}"/><rect x="29.5" y="41" width="5" height="4" fill="${c[2]}"/>
      <text x="32" y="58" text-anchor="middle" font-size="7" font-weight="900" font-family="Arial" fill="#fff">2027</text></svg>`;
  }


  // ================= РЕАЛИСТИЧНАЯ ГРАФИКА (v2) =================
  // общие градиенты (одинаковые id → одинаковое содержимое, безопасно повторять)
  const GDEF = `<defs>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4c9"/><stop offset=".45" stop-color="#e3b448"/><stop offset="1" stop-color="#8a5a10"/></linearGradient>
    <linearGradient id="metal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a5410"/><stop offset=".3" stop-color="#fff0b8"/><stop offset=".6" stop-color="#c9922a"/><stop offset="1" stop-color="#5a3a08"/></linearGradient>
    <radialGradient id="spec" cx="35%" cy="30%" r="40%"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".4" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <radialGradient id="shadeBall" cx="50%" cy="50%" r="50%"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>
    <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="2" stdDeviation="1.6" flood-color="#000" flood-opacity=".45"/></filter>
    <filter id="glow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="3"/></filter>
  </defs>`;

  // стеклянный шар: базовый цвет, тёмный, узор
  function glassBall(id, c1, c2, c3, pattern) {
    return `<defs><radialGradient id="gb${id}" cx="38%" cy="32%" r="70%"><stop offset="0" stop-color="${c1}"/><stop offset=".55" stop-color="${c2}"/><stop offset="1" stop-color="${c3}"/></radialGradient></defs>
      <path d="M32 2v10" stroke="#c9c9c9" stroke-width="1.2"/>
      <g filter="url(#soft)">
        <circle cx="32" cy="39" r="20" fill="url(#gb${id})"/>
        ${pattern || ''}
        <circle cx="32" cy="39" r="20" fill="url(#shadeBall)"/>
        <ellipse cx="25" cy="31" rx="7" ry="5" fill="url(#spec)" transform="rotate(-30 25 31)"/>
        <path d="M18 47q5 7 14 8" stroke="#fff" stroke-opacity=".25" stroke-width="2" fill="none" stroke-linecap="round"/>
        <rect x="26.5" y="13" width="11" height="8" rx="1.5" fill="url(#metal)"/>
        <path d="M28 14v6M30.5 14v6M33 14v6M35.5 14v6" stroke="#5a3a08" stroke-opacity=".5" stroke-width=".8"/>
        <path d="M29 13q3-5 6 0" stroke="#c9922a" stroke-width="1.6" fill="none"/>
      </g>`;
  }
  const R2 = {
    ball_red: () => glassBall('r', '#ff7a8a', '#c8102e', '#5a0010', `<path d="M13 37q19 9 38 0M14 44q18 8 36 0" stroke="#f2c14e" stroke-width="2.2" fill="none" opacity=".9"/><circle cx="32" cy="40.5" r="2.4" fill="#f2c14e"/>`),
    ball_blue: () => glassBall('b', '#9fd3ff', '#1f5ea0', '#0a2448', `<g fill="#fff" opacity=".85">${[[24, 42], [32, 36], [40, 44], [30, 49], [38, 31]].map(([x, y]) => `<path d="M${x} ${y - 3}v6M${x - 3} ${y}h6M${x - 2} ${y - 2}l4 4M${x + 2} ${y - 2}l-4 4" stroke="#fff" stroke-width=".9"/>`).join('')}</g>`),
    ball_gold: () => glassBall('g', '#fff6cf', '#d9a52c', '#6a420a', `<path d="M12 39h40" stroke="#fff3c4" stroke-width="1.5" opacity=".6"/><g fill="#fff8d8" opacity=".7">${[18, 25, 32, 39, 46].map((x) => `<circle cx="${x}" cy="39" r="1.4"/>`).join('')}</g>`),
    bell: () => `<defs><linearGradient id="bl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a10"/><stop offset=".35" stop-color="#fff0b8"/><stop offset=".65" stop-color="#d4a020"/><stop offset="1" stop-color="#6a420a"/></linearGradient></defs>
      <g filter="url(#soft)"><path d="M32 9c-2 0-3 1-3 3v1c-9 2-13 10-13 21 0 7-3 10-7 13h46c-4-3-7-6-7-13 0-11-4-19-13-21v-1c0-2-1-3-3-3z" fill="url(#bl)"/>
      <path d="M9 47h46q0 4-4 4H13q-4 0-4-4z" fill="#8a5a10"/><circle cx="32" cy="54" r="4.5" fill="url(#gold)"/>
      <path d="M22 22q4-6 10-6" stroke="#fff" stroke-opacity=".6" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <path d="M20 8q12-6 24 0l-6 4q-6-3-12 0z" fill="#c8102e"/><path d="M26 12l-4 8M38 12l4 8" stroke="#c8102e" stroke-width="3"/></g>`,
    candy: () => `<defs><linearGradient id="cnd" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c9c9d6"/><stop offset=".4" stop-color="#fff"/><stop offset="1" stop-color="#b9b9c9"/></linearGradient></defs>
      <g filter="url(#soft)"><path d="M26 60V24a9 9 0 0 1 18 0v3" fill="none" stroke="url(#cnd)" stroke-width="9" stroke-linecap="round"/>
      <path d="M26 60V24a9 9 0 0 1 18 0v3" fill="none" stroke="#d0102e" stroke-width="9" stroke-linecap="butt" stroke-dasharray="4 5"/>
      <path d="M23.5 58V24a11 11 0 0 1 5-9" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/></g>`,
    snowflake: () => `<defs><linearGradient id="sf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#9fd3ff"/></linearGradient></defs>
      <g stroke="#bfe9ff" stroke-width="5" opacity=".5" filter="url(#glow)" stroke-linecap="round"><path d="M32 6v52M9.5 19l45 26M9.5 45l45-26"/></g>
      <g stroke="url(#sf)" stroke-width="3" stroke-linecap="round" fill="none"><path d="M32 6v52M9.5 19l45 26M9.5 45l45-26"/>
      ${[0, 60, 120, 180, 240, 300].map((a) => `<g transform="rotate(${a} 32 32)"><path d="M32 14l-5-5M32 14l5-5M32 22l-6-4M32 22l6-4"/></g>`).join('')}</g>
      <polygon points="32,26 37,29 37,35 32,38 27,35 27,29" fill="#fff"/>`,
    lights: () => `<path d="M2 18q30 34 60 0" stroke="#1d2a1a" stroke-width="2" fill="none"/>
      ${[[8, 25, '#ff3b4f'], [19, 33, '#ffcc33'], [32, 36, '#3dff8a'], [45, 33, '#47a8ff'], [56, 25, '#ff3b4f']].map(([x, y, c]) => `<circle cx="${x}" cy="${y + 7}" r="9" fill="${c}" opacity=".55" filter="url(#glow)"/><rect x="${x - 2}" y="${y - 1}" width="4" height="4" fill="#3a3a3a"/><ellipse cx="${x}" cy="${y + 7}" rx="3.6" ry="5.4" fill="${c}"/><ellipse cx="${x - 1}" cy="${y + 5}" rx="1.2" ry="2" fill="#fff" opacity=".8"/>`).join('')}`,
    heart_gold: () => `<g filter="url(#soft)"><path d="M32 57C10 41 4 31 4 21 4 12 11 6 19 6c6 0 10 3 13 8 3-5 7-8 13-8 8 0 15 6 15 15 0 10-6 20-28 36z" fill="url(#gold)" stroke="#6a420a" stroke-width="1.5"/>
      <path d="M32 50C16 38 10 30 10 22c0-6 4-10 9-10 5 0 9 3 13 9" fill="none" stroke="#fff4c9" stroke-opacity=".6" stroke-width="2"/>
      <ellipse cx="18" cy="17" rx="5" ry="3" fill="url(#spec)" transform="rotate(-30 18 17)"/></g>`,
    star_top: () => `<defs><linearGradient id="st1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6cf"/><stop offset="1" stop-color="#d4a020"/></linearGradient><linearGradient id="st2" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9922a"/><stop offset="1" stop-color="#6a420a"/></linearGradient></defs>
      <circle cx="32" cy="32" r="26" fill="#ffe9a8" opacity=".35" filter="url(#glow)"/>
      <g filter="url(#soft)">${[0, 72, 144, 216, 288].map((a) => `<g transform="rotate(${a} 32 33)"><path d="M32 4L32 33L24.5 23z" fill="url(#st1)"/><path d="M32 4L39.5 23L32 33z" fill="url(#st2)"/></g>`).join('')}</g>
      <circle cx="32" cy="33" r="3" fill="#fff8e0"/>`,
    gift_box: () => giftBox('#d0102e', '#7a0010', '#f2c14e', '#a87410'),
    gift_big: () => giftBox('#6a2a90', '#2e0f44', '#bfe9ff', '#5a8ab0'),
  };
  function giftBox(c1, c2, r1, r2) {
    const k = c1.slice(1);
    return `<defs><linearGradient id="gf${k}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>
      <linearGradient id="gr${k}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${r1}"/><stop offset="1" stop-color="${r2}"/></linearGradient></defs>
      <g filter="url(#soft)">
      <path d="M8 26h48v32H8z" fill="url(#gf${k})"/><path d="M8 26h48v5H8z" fill="#000" opacity=".25"/>
      <path d="M5 18h54v10H5z" fill="${c1}"/><path d="M5 18h54v3H5z" fill="#fff" opacity=".2"/>
      <rect x="28" y="18" width="8" height="40" fill="url(#gr${k})"/>
      <path d="M32 18c-4-10-16-12-15-5 1 4 8 5 15 5zM32 18c4-10 16-12 15-5-1 4-8 5-15 5z" fill="url(#gr${k})" stroke="${r2}" stroke-width="1"/>
      <path d="M30 18l-7 10M34 18l7 10" stroke="${r2}" stroke-width="3"/><circle cx="32" cy="18" r="3" fill="${r1}"/></g>`;
  }
  Object.assign(DECOR, R2);
  Object.assign(ST, {
    ball: R2.ball_red, candy: R2.candy, star: R2.star_top, gift: R2.gift_box, snow: R2.snowflake,
    tree: () => `<g filter="url(#soft)">${tree2({ paint: 'green', top: 'star_top', slots: ['ball_red', null, 'ball_gold', null, 'ball_blue', null, 'ball_gold', null, 'ball_red', null, null, null], under: [null, null, null] }, 64, false, true)}</g>`,
  });
  // все стикеры получают общие градиенты
  const _sticker = sticker;
  sticker = (id, size = 48) => _sticker(id, size).replace('<defs>', GDEF.replace('</defs>', ''));
  decor = (id, size = 40) => `<svg class="sticker" width="${size}" height="${size}" viewBox="0 0 64 64">${GDEF}${decorInner(id)}</svg>`;

  // псевдослучайность с зерном — одинаковая хвоя у одинаковой ёлки
  function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const PAINT2 = {
    green: { hi: '#5fae6e', mid: '#2e7d4a', lo: '#0f3d26', deep: '#072415', needle: '#7cc98a' },
    snow:  { hi: '#ffffff', mid: '#d9ecf7', lo: '#8fb3c8', deep: '#3e5a6a', needle: '#ffffff' },
    blue:  { hi: '#8fc3ff', mid: '#2f6fb5', lo: '#12325e', deep: '#081a33', needle: '#b5dcff' },
    pink:  { hi: '#ffadd0', mid: '#cf4f88', lo: '#7a1f4a', deep: '#40102a', needle: '#ffd0e4' },
    gold:  { hi: '#fff0a8', mid: '#d4a020', lo: '#7a5410', deep: '#3a2808', needle: '#fff6cf' },
  };
  // мини-ёлка (внутри стикера) или полноразмерная
  function tree2(t, size = 260, interactive = false, inner = false) {
    const P = PAINT2[t.paint] || PAINT2.green, R = rng(20270101), k = t.paint || 'green';
    const tiers = [[48, 108, 34], [86, 152, 56], [124, 200, 80], [168, 248, 102], [214, 290, 120]];
    let body = '', needles = '', snow = '';
    tiers.forEach(([y0, y1, w], ti) => {
      // ярус: верх узкий, низ — свисающие лапы
      const n = 4 + ti * 2, step = (2 * w) / n;
      let d = `M150 ${y0 - 10} Q${150 - w * 0.35} ${y0 + (y1 - y0) * 0.35} ${150 - w} ${y1}`;
      for (let i = 0; i < n; i++) {
        const x0 = 150 - w + i * step, x1 = x0 + step;
        d += ` Q${x0 + step * 0.5} ${y1 + 9 + R() * 6} ${x1} ${y1 - 2 + R() * 4}`;
      }
      d += ` Q${150 + w * 0.35} ${y0 + (y1 - y0) * 0.35} 150 ${y0 - 10}z`;
      body += `<path d="${d}" fill="url(#tb${k})" stroke="${P.deep}" stroke-width="1.5" stroke-linejoin="round"/>`;
      body += `<path d="M150 ${y0 - 6} Q${150 - w * 0.25} ${y1 - 18} ${150 - w * 0.55} ${y1 - 4} L${150 + w * 0.55} ${y1 - 4} Q${150 + w * 0.25} ${y1 - 18} 150 ${y0 - 6}z" fill="${P.deep}" opacity=".35"/>`;
      // хвоя: короткие штрихи по краю лап и внутри
      const cnt = inner ? 10 : Math.round((34 + ti * 10) * (size >= 200 ? 1 : 0.45));   // в галерее хвои меньше — быстрее на телефоне
      for (let i = 0; i < cnt; i++) {
        const fx = R() * 2 - 1, x = 150 + fx * w * 0.95, yy = y1 - R() * (y1 - y0) * 0.75 + 4;
        if (Math.abs(x - 150) > ((yy - y0 + 10) / (y1 - y0 + 10)) * w) continue;
        const len = 5 + R() * 7, ang = (fx < 0 ? 110 : 70) + (R() * 30 - 15), rad = (ang * Math.PI) / 180;
        needles += `<path d="M${x.toFixed(1)} ${yy.toFixed(1)}l${(Math.cos(rad) * len).toFixed(1)} ${(Math.sin(rad) * len).toFixed(1)}" stroke="${R() < 0.6 ? P.needle : P.hi}" stroke-opacity="${(0.35 + R() * 0.5).toFixed(2)}" stroke-width="${(1 + R()).toFixed(1)}" stroke-linecap="round"/>`;
      }
      // снег на лапах
      if (k === 'snow' || ti % 2 === 0 || true) {
        const sn = k === 'snow' ? n : Math.ceil(n / 2);
        for (let i = 0; i < sn; i++) {
          const x = 150 - w + (i + 0.5) * ((2 * w) / sn) + (R() * 6 - 3), yy = y1 - 3 + R() * 3;
          snow += `<path d="M${(x - 7).toFixed(1)} ${yy.toFixed(1)} q7 -${(4 + R() * 3).toFixed(1)} 14 0 q-7 3 -14 0z" fill="#fff" opacity="${k === 'snow' ? 1 : 0.85}"/>`;
        }
      }
    });
    const slot = (id, x, y, w, item) => {
      const inner2 = item ? `<svg x="${x - w / 2}" y="${y - w / 2}" width="${w}" height="${w}" viewBox="0 0 64 64">${decorInner(item)}</svg>` :
        (interactive ? `<circle cx="${x}" cy="${y}" r="${w / 3}" fill="#ffffff1a" stroke="#ffffffaa" stroke-dasharray="4 3"/><text x="${x}" y="${y + 5}" text-anchor="middle" fill="#fffc" font-size="16" font-family="Arial">+</text>` : '');
      return `<g ${interactive ? `data-slot="${id}" class="tslot"` : ''}>${interactive ? `<rect x="${x - w / 2}" y="${y - w / 2}" width="${w}" height="${w}" fill="transparent"/>` : ''}${inner2}</g>`;
    };
    const content = `
      <defs>
        <linearGradient id="tb${k}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${P.lo}"/><stop offset=".35" stop-color="${P.mid}"/><stop offset=".6" stop-color="${P.hi}"/><stop offset="1" stop-color="${P.lo}"/></linearGradient>
        <linearGradient id="bark" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a2210"/><stop offset=".45" stop-color="#7a4a24"/><stop offset="1" stop-color="#2a1608"/></linearGradient>
        <radialGradient id="warm"><stop offset="0" stop-color="#ffcf6b" stop-opacity=".35"/><stop offset="1" stop-color="#ffcf6b" stop-opacity="0"/></radialGradient>
        <radialGradient id="skirt" cx="50%" cy="30%" r="70%"><stop offset="0" stop-color="#e0283e"/><stop offset="1" stop-color="#6e0a18"/></radialGradient>
      </defs>
      ${inner ? '' : '<ellipse cx="150" cy="180" rx="150" ry="170" fill="url(#warm)"/>'}
      <ellipse cx="150" cy="${inner ? 300 : 352}" rx="${inner ? 90 : 128}" ry="${inner ? 10 : 16}" fill="#000" opacity=".35"/>
      <rect x="138" y="276" width="24" height="${inner ? 26 : 50}" rx="3" fill="url(#bark)"/>
      <path d="M143 282v18M150 280v22M156 284v16" stroke="#2a1608" stroke-width="1.2" opacity=".6"/>
      ${inner ? '' : '<ellipse cx="150" cy="318" rx="76" ry="15" fill="url(#skirt)"/><path d="M76 318q74 22 148 0" stroke="#fff" stroke-width="4" fill="none" opacity=".9"/>'}
      ${body}${needles}${snow}
      ${slot('top', SLOTS.top[0], SLOTS.top[1], 54, t.top)}
      ${SLOTS.o.map(([x, y], i) => slot('o' + i, x, y, 36, t.slots[i])).join('')}
      ${inner ? '' : SLOTS.u.map(([x, y], i) => slot('u' + i, x, y, 50, t.under[i])).join('')}`;
    if (inner) return `<svg x="2" y="0" width="60" height="64" viewBox="30 10 240 300">${content}</svg>`;
    return `<svg class="tree-svg" width="${size}" height="${Math.round(size * 380 / 300)}" viewBox="0 0 300 380" xmlns="http://www.w3.org/2000/svg">${GDEF}${content}</svg>`;
  }

  // ---------- аватары v2: объём, тени, глаза с бликом ----------
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16); let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
    r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  // ---------- аватары v3: реалистичные портреты (картинки app/av/*.webp) ----------
  const PHOTO_AV = ['a1', 'a2', 'a3', 'a4'];
  function avatarPhoto(id, size = 40) {
    const custom = String(id || '').startsWith('u:') && /^[a-z0-9_]+\.(jpg|webp)$/.test(String(id).slice(2));
    if (custom) {
      const c = nid('ap');
      return `<svg class="avatar-svg avatar-photo" width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <defs><clipPath id="${c}"><circle cx="50" cy="50" r="50"/></clipPath></defs><circle cx="50" cy="50" r="50" fill="#14101a"/>
        <image href="ua/${String(id).slice(2)}" x="0" y="0" width="100" height="100" preserveAspectRatio="xMidYMid slice" clip-path="url(#${c})"/></svg>`;
    }
    if (!PHOTO_AV.includes(id)) { const n = parseInt(String(id || '').slice(1), 10); id = n > 0 ? PHOTO_AV[(n - 1) % PHOTO_AV.length] : 'a1'; }
    const c = nid('ap');
    return `<svg class="avatar-svg avatar-photo" width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs><clipPath id="${c}"><circle cx="50" cy="50" r="50"/></clipPath></defs>
      <circle cx="50" cy="50" r="50" fill="#14101a"/>
      <image href="av/${id}.webp" x="0" y="0" width="100" height="100" preserveAspectRatio="xMidYMid slice" clip-path="url(#${c})"/></svg>`;
  }
  function avatar2(id, size = 40) {
    const a = AV[id] || AV.a1, g = nid('av');
    const sk = a.skin, skD = shade(sk, -40), skL = shade(sk, 22);
    const hairC = a.fem ? '#3a2214' : '#24170e', hairL = shade(hairC, 40);
    let hairBack = '', hairFront = '', hat = '', acc = '';
    if (a.hair === 'long') { hairBack = `<path d="M29 44c0-20 10-29 21-29s21 9 21 29v30c-4 5-9 4-11 1V48H40v27c-2 3-7 4-11-1z" fill="url(#${g}h)"/>`; hairFront = `<path d="M34 38c3-9 9-13 16-13s13 4 16 13c-6-5-11-6-16-6s-10 1-16 6z" fill="url(#${g}h)"/><path d="M40 28q8-4 18 2" stroke="${hairL}" stroke-width="1.2" fill="none" opacity=".7"/>`; }
    if (a.hair === 'bob') { hairBack = `<path d="M29 46c0-21 10-31 21-31s21 10 21 31v14c-3 3-7 3-9 0V44H38v16c-2 3-6 3-9 0z" fill="url(#${g}h)"/>`; hairFront = `<path d="M33 40c2-10 9-14 17-14s15 4 17 14c-5-4-10-6-17-6s-12 2-17 6z" fill="url(#${g}h)"/>`; }
    if (a.hair === 'short') hairFront = `<path d="M34 42c-1-14 7-21 16-21s17 7 16 21c-2-6-6-9-9-10-4 2-10 2-15 0-3 1-6 4-8 10z" fill="url(#${g}h)"/><path d="M40 26q9-4 18 1" stroke="${hairL}" stroke-width="1" fill="none" opacity=".7"/>`;
    if (a.hair === 'slick') hairFront = `<path d="M33 43c-2-16 8-23 17-23s19 7 17 23c-2-9-8-13-17-13s-15 4-17 13z" fill="#121212"/><path d="M37 30q10-6 24 0M39 26q9-4 18 0" stroke="#555" stroke-width="1.2" fill="none"/>`;
    switch (a.hat) {
      case 'fedora': hat = `<ellipse cx="50" cy="37" rx="27" ry="5" fill="#0d0d12"/><path d="M33 37c0-13 5-19 17-19s17 6 17 19c-9 2-25 2-34 0z" fill="url(#${g}hat)"/><path d="M33 32c9 2 25 2 34 0v5c-9 2-25 2-34 0z" fill="${a.tie}"/><path d="M44 21q6-3 12 0" stroke="#fff" stroke-opacity=".15" stroke-width="2" fill="none"/>`; break;
      case 'top': hat = `<ellipse cx="50" cy="34" rx="25" ry="4.5" fill="#0a0a0e"/><rect x="36" y="8" width="28" height="27" rx="2" fill="url(#${g}hat)"/><rect x="36" y="27" width="28" height="4" fill="${a.tie}"/><path d="M40 10v22" stroke="#fff" stroke-opacity=".1" stroke-width="3"/>`; break;
      case 'santa': hat = `<path d="M32 37c2-15 11-23 23-21 10 2 16 10 20 22-2 4-5 4-7 2-2-8-6-12-10-14z" fill="url(#${g}santa)"/><path d="M29 34c13-5 29-5 42 0v7c-13-5-29-5-42 0z" fill="#f4f4f8"/><path d="M29 36c13-4 29-4 42 0" stroke="#d8dce6" stroke-width="1.5" fill="none"/><circle cx="74" cy="40" r="5.5" fill="#f4f4f8"/><circle cx="72.5" cy="38.5" r="2" fill="#fff"/>`; break;
      case 'beanie': hat = `<path d="M31 39c0-15 8-23 19-23s19 8 19 23z" fill="url(#${g}bean)"/><path d="M36 22v15M42 18v19M50 17v20M58 18v19M64 22v15" stroke="#000" stroke-opacity=".15" stroke-width="2"/><rect x="29" y="35" width="42" height="8" rx="4" fill="#d9eefc"/><circle cx="50" cy="14" r="5.5" fill="#fff"/>`; break;
      case 'beret': hat = `<ellipse cx="46" cy="27" rx="21" ry="9" fill="url(#${g}santa)" transform="rotate(-10 46 27)"/><circle cx="46" cy="17" r="2" fill="#8a0c22"/>`; break;
      case 'cap': hat = `<path d="M33 37c0-13 8-19 17-19s17 6 17 19z" fill="#2e2e1e"/><path d="M50 35h28c0 5-7 6-28 6z" fill="#1a1a10"/><circle cx="50" cy="19" r="1.5" fill="#1a1a10"/>`; break;
      case 'crown': hat = `<path d="M33 31l4-15 7 9 6-13 6 13 7-9 4 15z" fill="url(#gold)" stroke="#6a420a"/><circle cx="50" cy="23" r="2.2" fill="#e0283e"/><circle cx="40" cy="26" r="1.5" fill="#4ea8ff"/><circle cx="60" cy="26" r="1.5" fill="#3ccf7a"/>`; break;
    }
    switch (a.acc) {
      case 'glasses': acc = `<g fill="#bfe9ff" fill-opacity=".15" stroke="#1a1a1a" stroke-width="1.8"><circle cx="43" cy="48" r="5.5"/><circle cx="57" cy="48" r="5.5"/></g><path d="M48.5 48h3" stroke="#1a1a1a" stroke-width="1.8"/>`; break;
      case 'shades': acc = `<path d="M35 45h30v4c0 4-3 7-7 7s-5-2-6-5h-4c-1 3-2 5-6 5s-7-3-7-7z" fill="#050505"/><path d="M38 47l5 0M54 47l5 0" stroke="#fff" stroke-opacity=".45" stroke-width="1.5"/>`; break;
      case 'monocle': acc = `<circle cx="57" cy="48" r="5.5" fill="#bfe9ff" fill-opacity=".15" stroke="url(#gold)" stroke-width="1.8"/><path d="M62 50q4 8 0 16" stroke="#c9922a" fill="none"/>`; break;
      case 'mustache': acc = `<path d="M41 58c4-3 7-1 9 0 2-1 5-3 9 0-2 4-6 3-9 1-3 2-7 3-9-1z" fill="#1a110b"/>`; break;
      case 'beard': acc = `<path d="M35 52c2 17 9 22 15 22s13-5 15-22c-4 6-9 9-15 9s-11-3-15-9z" fill="${a.hat === 'santa' ? '#f2f2f6' : '#3a2214'}"/><path d="M42 62q8 4 16 0" stroke="${a.hat === 'santa' ? '#cfd3dd' : '#24170e'}" stroke-width="1" fill="none"/>`; break;
      case 'scarf': acc = `<path d="M30 70c8 6 32 6 40 0l2 8c-10 6-34 6-44 0z" fill="#c8102e"/><path d="M34 72l2 6M42 74l1 6M50 74v6M58 74l-1 6M66 72l-2 6" stroke="#fff" stroke-opacity=".35" stroke-width="2"/><path d="M60 74l6 16h-8l-4-14z" fill="#9a0a22"/>`; break;
    }
    const eyes = a.acc === 'shades' ? '' : `
      <path d="M38 43q5-3 10 0M52 43q5-3 10 0" stroke="${hairC}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <ellipse cx="43.5" cy="48" rx="3.2" ry="2.4" fill="#fff"/><ellipse cx="56.5" cy="48" rx="3.2" ry="2.4" fill="#fff"/>
      <circle cx="43.8" cy="48.2" r="1.9" fill="#3a2a1a"/><circle cx="56.8" cy="48.2" r="1.9" fill="#3a2a1a"/>
      <circle cx="44.5" cy="47.4" r=".7" fill="#fff"/><circle cx="57.5" cy="47.4" r=".7" fill="#fff"/>
      ${a.fem ? '<path d="M40 46l-2-1.5M60 46l2-1.5" stroke="#1a1a1a" stroke-width="1"/>' : ''}`;
    const mouth = a.acc === 'beard' ? '' : `<path d="M45 59q5 3.5 10 0" stroke="${a.fem ? '#b23a48' : shade(sk, -80)}" stroke-width="${a.fem ? 2.2 : 1.6}" fill="none" stroke-linecap="round"/>`;
    return `<svg class="avatar-svg" width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="${g}" cx="50%" cy="25%" r="85%"><stop offset="0" stop-color="${shade(a.bg[1], 30)}"/><stop offset=".6" stop-color="${a.bg[1]}"/><stop offset="1" stop-color="${a.bg[0]}"/></radialGradient>
        <radialGradient id="${g}f" cx="42%" cy="38%" r="65%"><stop offset="0" stop-color="${skL}"/><stop offset=".7" stop-color="${sk}"/><stop offset="1" stop-color="${skD}"/></radialGradient>
        <linearGradient id="${g}h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hairL}"/><stop offset="1" stop-color="${hairC}"/></linearGradient>
        <linearGradient id="${g}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0c0c12"/><stop offset=".5" stop-color="#2a2a38"/><stop offset="1" stop-color="#0c0c12"/></linearGradient>
        <linearGradient id="${g}hat" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#101016"/><stop offset=".5" stop-color="#34343e"/><stop offset="1" stop-color="#0c0c10"/></linearGradient>
        <linearGradient id="${g}santa" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4d61"/><stop offset="1" stop-color="#8a0c22"/></linearGradient>
        <linearGradient id="${g}bean" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1a4a80"/><stop offset=".5" stop-color="#3d82c8"/><stop offset="1" stop-color="#1a4a80"/></linearGradient>
        <clipPath id="${g}c"><circle cx="50" cy="50" r="50"/></clipPath>
      </defs>
      <g clip-path="url(#${g}c)">
        <rect width="100" height="100" fill="url(#${g})"/>
        <circle cx="50" cy="44" r="34" fill="#fff" opacity=".06"/>
        ${hairBack}
        <path d="M12 104c2-22 17-33 38-33s36 11 38 33z" fill="url(#${g}s)"/>
        <path d="M37 72l13 26 13-26-6-2-7 8-7-8z" fill="#f4f4f6"/>
        <path d="M37 72l8 12-4 4-9-13zM63 72l-8 12 4 4 9-13z" fill="#1e1e28"/>
        <path d="M47 77l3 15 3-15-3-3z" fill="${a.tie}"/><path d="M47 77l3-3 3 3-3 2z" fill="${shade(a.tie, -30)}"/>
        <path d="M44 62h12v11q-6 4-12 0z" fill="${skD}"/>
        <ellipse cx="34.5" cy="50" rx="3.5" ry="5" fill="${sk}"/><ellipse cx="65.5" cy="50" rx="3.5" ry="5" fill="${sk}"/>
        <ellipse cx="50" cy="47" rx="15.5" ry="18" fill="url(#${g}f)"/>
        <ellipse cx="41" cy="55" rx="3.5" ry="2" fill="#ff6b6b" opacity=".18"/><ellipse cx="59" cy="55" rx="3.5" ry="2" fill="#ff6b6b" opacity=".18"/>
        <path d="M50 49q-2 5-1 7q2 1 3 0" stroke="${skD}" stroke-width="1.3" fill="none" stroke-linecap="round"/>
        ${hairFront}${eyes}${mouth}${acc}${hat}
      </g></svg>`;
  }

  return { logo, avatar: avatarPhoto, avatarOld: avatar2, AV_IDS, roleCard, emblemSvg, EMBLEM_IDS, EMBLEM_COLORS, icon, coin, sticker, REACTIONS, wheel, decor, tree: tree2, badge, PAINT };
})();
