/* Mafia QAV — новогодний конкурс приглашений (добавлено 17.12.2026).
   • У каждого игрока своя реферальная ссылка (окно «Конкурс приглашений» — баннер на вкладке «Играть»).
   • Друг засчитывается после первой сыгранной партии. Призы: 🥇 1000 💎, 🥈 500 💎, 🥉 250 💎 — выдаются сами после 31 декабря.
   • Пока идёт конкурс, при каждом входе в игру (раз за визит) показывается рекламный ролик referral_promo.mp4.
   Отключить ролик раньше срока: поставить VIDEO = false ниже. */
(function () {
  if (typeof S === 'undefined') return;
  var END = Date.UTC(2026, 11, 31, 20, 0, 0);   // 31.12.2026 23:59:59 по Еревану
  var VIDEO = true;
  var SEEN = 'mc_ref_promo_seen';
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  var T = {
    ru: { title: 'Конкурс приглашений', banner: 'Приглашай друзей — 🥇 1000 💎 · 🥈 500 💎 · 🥉 250 💎', left: 'До конца', d: 'д', h: 'ч', m: 'мин',
      how: 'Отправь друзьям свою ссылку. Друг засчитывается, когда зарегистрируется по ней и сыграет первую партию. Кто пригласит больше всех до 31 декабря — забирает алмазы!',
      link: 'Твоя ссылка', copy: 'Копировать', share: 'Поделиться', copied: 'Ссылка скопирована', invited: 'Засчитано друзей', pending: 'ждут первой партии', place: 'Твоё место',
      top: 'Лидеры', empty: 'Пока никого нет — стань первым!', ended: 'Конкурс завершён. Победители получили алмазы!', invite: 'Пригласить друзей', skip: 'Пропустить', sound: '🔊 Включить звук', close: 'Закрыть',
      shareText: 'Играем в Mafia QAV — мафия с камерами! Заходи по моей ссылке 👇' },
    hy: { title: 'Հրավերների մրցույթ', banner: 'Հրավիրի՛ր ընկերներիդ — 🥇 1000 💎 · 🥈 500 💎 · 🥉 250 💎', left: 'Մինչև ավարտը', d: 'օր', h: 'ժ', m: 'ր',
      how: 'Ուղարկիր քո հղումը ընկերներիդ։ Ընկերը հաշվվում է, երբ գրանցվում է այդ հղումով և խաղում իր առաջին խաղը։ Ով մինչև դեկտեմբերի 31-ը ամենաշատ ընկերներին հրավիրի, կստանա ալմաստները։',
      link: 'Քո հղումը', copy: 'Պատճենել', share: 'Կիսվել', copied: 'Հղումը պատճենված է', invited: 'Հաշվված ընկերներ', pending: 'սպասում են առաջին խաղին', place: 'Քո տեղը',
      top: 'Առաջատարներ', empty: 'Դեռ ոչ ոք չկա․ եղի՛ր առաջինը', ended: 'Մրցույթն ավարտված է։ Հաղթողները ստացել են ալմաստները։', invite: 'Հրավիրել ընկերներին', skip: 'Բաց թողնել', sound: '🔊 Միացնել ձայնը', close: 'Փակել',
      shareText: 'Խաղում ենք Mafia QAV — մաֆիա տեսախցիկներով։ Միացի՛ր իմ հղումով 👇' },
    en: { title: 'Invite contest', banner: 'Invite friends — 🥇 1000 💎 · 🥈 500 💎 · 🥉 250 💎', left: 'Ends in', d: 'd', h: 'h', m: 'min',
      how: 'Send your link to friends. A friend counts once they sign up with it and play their first game. Whoever invites the most by December 31 wins the diamonds!',
      link: 'Your link', copy: 'Copy', share: 'Share', copied: 'Link copied', invited: 'Friends counted', pending: 'waiting for first game', place: 'Your place',
      top: 'Leaders', empty: 'Nobody yet — be the first!', ended: 'The contest is over. Winners have received their diamonds!', invite: 'Invite friends', skip: 'Skip', sound: '🔊 Sound on', close: 'Close',
      shareText: 'Play Mafia QAV — mafia with live cameras! Join with my link 👇' },
  };
  var tr = function () { try { var l = localStorage.getItem('mc_lang'); if (T[l]) return T[l]; } catch (e) {} return T.ru; };
  var live = function () { return Date.now() < END; };

  function left() {
    var t = tr(), ms = Math.max(0, END - Date.now());
    var d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24, m = Math.floor(ms / 60000) % 60;
    return (d ? d + ' ' + t.d + ' ' : '') + h + ' ' + t.h + ' ' + m + ' ' + t.m;
  }

  // ---------- баннер на вкладке «Играть» (ещё 5 дней после конца — посмотреть итоги) ----------
  var origPlay = window.viewPlay;
  if (typeof origPlay === 'function') window.viewPlay = function () {
    var h = origPlay.apply(this, arguments);
    if (Date.now() > END + 5 * 86400000) return h;
    var t = tr();
    return '<button class="rf-banner" data-rf-open><span class="rf-gift">🎁</span><span><b>' + E(t.title) + '</b><small>' + E(live() ? t.banner : t.ended) + '</small></span><i>›</i></button>' + h;
  };

  // ---------- окно конкурса ----------
  window.openReferral = function () { S.refOpen = true; send({ type: 'refInfo' }); };
  function shareLink(I) { var L = I.link || {}; return (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData) ? (L.tg || L.web) : (L.web || L.tg); }
  function show(I) {
    var t = tr(), link = shareLink(I) || '';
    var medal = ['🥇', '🥈', '🥉'];
    var top = (I.top || []).slice(0, 10).map(function (p, i) {
      var a = typeof av === 'function' && p.avatar ? av(p.avatar, 34) : '';
      return '<div class="rf-row ' + (S.me && p.id === S.me.id ? 'me' : '') + '"><span class="rf-pl">' + (medal[i] || (i + 1)) + '</span>' + a + '<span class="rf-nm">' + E(p.name) + '</span><b>' + p.n + '</b>' + (p.prize ? '<small>' + p.prize + ' 💎</small>' : '') + '</div>';
    }).join('') || '<div class="rf-empty">' + E(t.empty) + '</div>';
    var my = I.my || {};
    var html = '<div class="rf-box"><div class="m-title">🎁 ' + E(t.title) + '</div>' +
      '<div class="rf-prizes"><span>🥇<b>' + I.prizes[0] + '</b>💎</span><span>🥈<b>' + I.prizes[1] + '</b>💎</span><span>🥉<b>' + I.prizes[2] + '</b>💎</span></div>' +
      (live() ? '<div class="rf-timer">⏳ ' + E(t.left) + ': <b>' + E(left()) + '</b></div><p class="rf-how">' + E(t.how) + '</p>' +
        '<div class="rf-lbl">' + E(t.link) + '</div><div class="rf-link" id="rfLink">' + E(link) + '</div>' +
        '<div class="rf-btns"><button class="btn ghost" id="rfCopy">' + E(t.copy) + '</button><button class="btn gold" id="rfShare">' + E(t.share) + '</button></div>'
        : '<div class="rf-timer">' + E(t.ended) + '</div>') +
      '<div class="rf-stats"><div><b>' + (my.n || 0) + '</b><small>' + E(t.invited) + '</small></div><div><b>' + (my.place || '—') + '</b><small>' + E(t.place) + '</small></div></div>' +
      (my.pending ? '<div class="rf-pend">+' + my.pending + ' ' + E(t.pending) + '</div>' : '') +
      '<div class="rf-lbl">' + E(t.top) + '</div><div class="rf-top">' + top + '</div>' +
      '<button class="btn ghost wide" data-close style="margin-top:10px">' + E(t.close) + '</button></div>';
    modal(html);
    var c = document.getElementById('rfCopy'), s = document.getElementById('rfShare');
    if (c) c.onclick = function () { try { navigator.clipboard.writeText(link); } catch (e) {} toast(t.copied); };
    if (s) s.onclick = function () {
      var url = 'https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(t.shareText);
      if (!(window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData) && navigator.share) { navigator.share({ title: 'Mafia QAV', text: t.shareText, url: link }).catch(function () {}); return; }
      openTgLink(url);
    };
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-rf-open]');
    if (b) { e.preventDefault(); openReferral(); }
  });

  var origSocial = window.onSocialMessage;
  window.onSocialMessage = function (m) {
    if (m && m.type === 'refInfo') { S.refInfo = m; if (S.refOpen) { S.refOpen = false; show(m); } return; }
    if (typeof origSocial === 'function') origSocial(m);
  };

  // ---------- рекламный ролик при входе ----------
  function canShow() {
    if (!VIDEO || !live()) return false;
    try { if (sessionStorage.getItem(SEEN) === '1') return false; } catch (e) {}
    if (!S.me || S.table || S.dtable || window.TUT_ACTIVE) return false;
    if (document.querySelector('#app .splash')) return false;
    var ib = document.getElementById('introBox'); if (ib && ib.classList.contains('show')) return false;
    return true;
  }
  function play() {
    try { sessionStorage.setItem(SEEN, '1'); } catch (e) {}
    var t = tr();
    var box = document.createElement('div'); box.className = 'rf-promo';
    box.innerHTML = '<video src="referral_promo.mp4?v=1" playsinline webkit-playsinline preload="auto"></video>' +
      '<button class="rf-skip">' + E(t.skip) + '</button><button class="rf-sound hidden">' + E(t.sound) + '</button>' +
      '<div class="rf-end hidden"><button class="btn gold wide" data-act="inv">🎁 ' + E(t.invite) + '</button><button class="btn ghost wide" data-act="close">' + E(t.close) + '</button></div>';
    document.body.appendChild(box);
    var v = box.querySelector('video'), snd = box.querySelector('.rf-sound'), end = box.querySelector('.rf-end');
    var close = function () { try { v.pause(); } catch (e) {} box.remove(); };
    box.querySelector('.rf-skip').onclick = close;
    end.querySelector('[data-act="close"]').onclick = close;
    end.querySelector('[data-act="inv"]').onclick = function () { close(); openReferral(); };
    snd.onclick = function () { v.muted = false; v.play().catch(function () {}); snd.classList.add('hidden'); };
    v.onended = function () { end.classList.remove('hidden'); };
    v.onerror = close;
    v.muted = false;
    var p = v.play();
    if (p && p.catch) p.catch(function () { v.muted = true; snd.classList.remove('hidden'); v.play().catch(close); });   // без касания браузер может не дать звук
  }
  var tries = 0;
  var timer = setInterval(function () {
    if (++tries > 120 || !live()) return clearInterval(timer);   // ждём вход до 2 минут
    try { if (sessionStorage.getItem(SEEN) === '1') return clearInterval(timer); } catch (e) {}
    if (canShow()) { clearInterval(timer); setTimeout(function () { if (canShow()) play(); }, 600); }
  }, 1000);

  // ---------- стили ----------
  var css = '' +
    '.rf-banner{display:flex;align-items:center;gap:12px;width:100%;margin:8px 0;padding:12px 14px;border-radius:16px;text-align:left;color:#fff;border:1px solid rgba(245,197,66,.55);background:linear-gradient(110deg,rgba(200,30,60,.45),rgba(60,20,120,.45) 55%,rgba(245,197,66,.25));box-shadow:0 0 18px rgba(245,197,66,.18);animation:rfGlow 2.4s ease-in-out infinite}' +
    '.rf-banner b{display:block;font-size:15px}.rf-banner small{display:block;font-size:12px;opacity:.9;margin-top:2px}.rf-banner i{margin-left:auto;font-style:normal;font-size:22px;opacity:.7}' +
    '.rf-gift{font-size:28px}@keyframes rfGlow{50%{box-shadow:0 0 26px rgba(245,197,66,.4)}}' +
    '.rf-box{text-align:center}.rf-prizes{display:flex;justify-content:center;gap:16px;margin:6px 0 10px;font-size:15px}.rf-prizes b{margin:0 3px;color:var(--gold2,#ffd56b)}' +
    '.rf-timer{padding:8px;border-radius:12px;background:rgba(255,255,255,.06);font-size:13px}.rf-how{font-size:12.5px;opacity:.85;line-height:1.45;margin:10px 0}' +
    '.rf-lbl{font-size:11px;letter-spacing:.1em;text-transform:uppercase;opacity:.65;margin:12px 0 6px}' +
    '.rf-link{padding:10px;border-radius:12px;background:rgba(0,0,0,.3);border:1px dashed rgba(245,197,66,.5);font-size:12.5px;word-break:break-all;user-select:all}' +
    '.rf-btns{display:flex;gap:8px;margin-top:8px}.rf-btns .btn{flex:1}' +
    '.rf-stats{display:flex;gap:8px;margin-top:12px}.rf-stats>div{flex:1;padding:10px;border-radius:12px;background:rgba(255,255,255,.06)}.rf-stats b{display:block;font-size:22px}.rf-stats small{font-size:11px;opacity:.7}' +
    '.rf-pend{font-size:12px;opacity:.7;margin-top:6px}.rf-top{display:flex;flex-direction:column;gap:6px;text-align:left}' +
    '.rf-row{display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:12px;background:rgba(255,255,255,.05)}.rf-row.me{background:rgba(245,197,66,.15)}' +
    '.rf-pl{width:26px;text-align:center;font-weight:800}.rf-nm{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rf-row small{opacity:.75;font-size:11px}.rf-empty{opacity:.7;font-size:13px;text-align:center;padding:8px}' +
    '.rf-promo{position:fixed;inset:0;z-index:99998;background:#000;display:flex;align-items:center;justify-content:center;animation:fade .3s}' +
    '.rf-promo video{height:100%;width:auto;max-width:100%;aspect-ratio:9/16;object-fit:contain;background:#000}' +
    '@media (max-aspect-ratio:9/16){.rf-promo video{width:100%;height:auto}}' +
    '.rf-skip,.rf-sound{position:absolute;padding:8px 14px;border-radius:20px;background:#0009;border:1px solid #ffffff55;color:#fff;font-size:13px}' +
    '.rf-skip{right:14px;top:calc(14px + var(--safe-t,0px))}.rf-sound{left:14px;top:calc(14px + var(--safe-t,0px))}' +
    '.rf-end{position:absolute;left:50%;bottom:calc(40px + var(--safe-b,0px));transform:translateX(-50%);width:min(340px,86%);display:flex;flex-direction:column;gap:8px}' +
    '.rf-promo .hidden{display:none}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
})();
