/* Mafia QAV — бережём телефон: меньше перерисовок экрана, телефон не греется и не садится.
   • Анимированные рамки «живут» только у крупных аватарок, которые сейчас видно на экране
     (профиль, магазин, «Цари»). В списках, чате и топах рамки те же, но неподвижные.
   • Во время партии с камерами украшения на карточках замирают — вся мощность телефона идёт на видео.
   • Режим «Экономия заряда»: включается сам на слабых телефонах и при заряде ниже 20%, его можно включить в профиле. */
(function () {
  if (typeof FDECO !== 'object' || typeof S === 'undefined') return;
  const html = document.documentElement;

  // ---------- режим экономии ----------
  const pref = () => { try { return localStorage.getItem('mc_lite'); } catch (e) { return null; } };   // '1' — вкл, '0' — выкл, нет — авто
  const weak = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
  let lowBattery = false;
  const applyLite = () => { const p = pref(); html.classList.toggle('lite', p === '1' || (p !== '0' && (weak || lowBattery))); };
  applyLite();
  if (navigator.getBattery) navigator.getBattery().then((b) => {
    const upd = () => { lowBattery = !b.charging && b.level <= 0.2; applyLite(); };
    upd(); b.addEventListener('levelchange', upd); b.addEventListener('chargingchange', upd);
  }).catch(() => {});
  window.PERF = { lite: () => html.classList.contains('lite') };

  // ---------- неподвижные копии всех рамок ----------
  const strip = (svg) => String(svg)
    .replace(/<animate(?:Transform|Motion)?\b[^>]*\/>/g, '')
    .replace(/<animate(?:Transform|Motion)?\b[^>]*>[\s\S]*?<\/animate(?:Transform|Motion)?>/g, '');
  const rules = [];
  for (const [id, d] of Object.entries(FDECO)) {
    if (!d || !d.ring) continue;
    const url = `url("data:image/svg+xml;utf8,${encodeURIComponent(strip(d.ring))}")`;
    // анимация остаётся только у элементов с классом fa (крупные и видимые); в экономии и во время партии — у никого
    rules.push(`.frame-${id}:not(.tile):not(.fa)::after,html.lite .frame-${id}:not(.tile)::after,html.in-call .frame-${id}:not(.tile)::after{background-image:${url}}`);
  }
  rules.push(
    // CSS-анимации рамок (огонь, гирлянда, нуар, галактика) — тоже только у крупных видимых
    '[class*="frame-"]:not(.fa):not(.tile){animation-play-state:paused!important}',
    'html.lite [class*="frame-"],html.in-call [class*="frame-"]{animation-play-state:paused!important}',
    // эффекты ника мерцают только в шапке профиля; в чате и списках — неподвижные
    '[class*="nfx-"],[class*="nfx-"]::before,[class*="nfx-"]::after{animation-play-state:paused!important}',
    '.profile-head [class*="nfx-"],.profile-head [class*="nfx-"]::before,.profile-head [class*="nfx-"]::after{animation-play-state:running!important}',
    'html.lite .profile-head [class*="nfx-"],html.lite .profile-head [class*="nfx-"]::before,html.lite .profile-head [class*="nfx-"]::after{animation-play-state:paused!important}',
    // экономия: гирлянда в шапке, блики и пульсации — стоп
    'html.lite .garland i,html.lite .vip-shine,html.lite .kg-card,html.lite .ios-arrow{animation:none!important}',
  );
  const st = document.createElement('style'); st.id = 'perfCss'; st.textContent = rules.join('\n'); document.head.appendChild(st);

  // ---------- оживляем только крупные рамки, которые видно ----------
  const BIG = '.av-big[class*="frame-"],.frame-demo,.kg-av,.pod-av,.mini-frame.big';
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => {
    for (const e of es) e.target.classList.toggle('fa', e.isIntersecting);
  }, { rootMargin: '60px' }) : null;
  const scan = (root) => {
    if (!root || !root.querySelectorAll) return;
    const els = root.matches && root.matches(BIG) ? [root] : [];
    els.push(...root.querySelectorAll(BIG));
    for (const el of els) { if (el._faSeen) continue; el._faSeen = 1; if (io) io.observe(el); else el.classList.add('fa'); }
  };
  const mo = new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) scan(n); });
  const start = () => {
    for (const id of ['app', 'modal']) { const el = document.getElementById(id); if (el) { mo.observe(el, { childList: true, subtree: true }); scan(el); } }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  // ---------- во время партии с камерами украшения замирают ----------
  let inCall = false;
  setInterval(() => {
    const now = !!((S.table && S.table.status === 'game') || (S.dtable && S.dtable.status === 'game'));
    if (now !== inCall) { inCall = now; html.classList.toggle('in-call', now); }
    // SVG-уголки на карточках камер: в партии и в экономии — пауза, в лобби — живые
    const pause = inCall || html.classList.contains('lite');
    document.querySelectorAll('.t-deco svg').forEach((s) => {
      try { if (pause && !s.animationsPaused()) s.pauseAnimations(); else if (!pause && s.animationsPaused()) s.unpauseAnimations(); } catch (e) {}
    });
  }, 1500);

  // ---------- переключатель в профиле ----------
  const origViewProfile = window.viewProfile;
  window.viewProfile = function () {
    const h = origViewProfile.apply(this, arguments);
    const p = pref(), on = html.classList.contains('lite');
    const btn = `<button class="btn wide" id="liteBtn" style="margin-top:8px">🔋 Экономия заряда: ${on ? 'вкл' : 'выкл'}${p === null ? ' (авто)' : ''}</button>`;
    const i = h.indexOf('id="musicProf"');
    if (i < 0) return h + btn;
    const j = h.indexOf('</button>', i) + '</button>'.length;
    return h.slice(0, j) + btn + h.slice(j);
  };
  const origRenderMain = window.renderMain;
  window.renderMain = function () {
    origRenderMain();
    const b = document.getElementById('liteBtn');
    if (b) b.onclick = () => {
      const on = !html.classList.contains('lite');
      try { localStorage.setItem('mc_lite', on ? '1' : '0'); } catch (e) {}
      applyLite();
      toast(on ? '🔋 Экономия заряда включена: рамки и эффекты не двигаются' : 'Экономия заряда выключена');
      render();
    };
  };
})();
