// Объявление о завершении бета-тестирования (добавлено 09.12.2026).
// Показывается каждому игроку один раз за визит, на главном экране — не во время игры за столом.
// Отключить: убрать строку <script src="beta-notice.js…"> из index.html (или удалить этот файл).
(function () {
  var KEY = 'mc_beta_notice_2026_12';
  var TEXT = {
    ru: { title: 'Внимание!', body: ['Скоро у нас заканчивается бета-тестирование.', 'Все игроки, которые играли у нас, получат в основной аккаунт всё, что заработали: аккаунты, очки, коины и всё остальное.', 'Спасибо, что вы были с нами!'], sign: 'С уважением, администрация Mafia QAV', ok: 'Понятно' },
    hy: { title: 'Ուշադրություն։', body: ['Շուտով ավարտվում է բետա-թեստավորումը։', 'Բոլոր խաղացողները հիմնական հաշվում կստանան այն ամենը, ինչ վաստակել են՝ հաշիվները, միավորները, քոինները և մնացած ամեն ինչ։', 'Շնորհակալություն, որ մեզ հետ էիք։'], sign: 'Հարգանքով՝ Mafia QAV-ի ադմինիստրացիա', ok: 'Հասկանալի է' },
    en: { title: 'Attention!', body: ['Beta testing is ending soon.', 'All players will receive everything they earned in their main account: accounts, points, coins and everything else.', 'Thank you for being with us!'], sign: 'Sincerely, Mafia QAV administration', ok: 'Got it' },
  };
  function seen() { try { return sessionStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
  function mark() { try { sessionStorage.setItem(KEY, '1'); } catch (e) {} }
  function lang() { try { var l = localStorage.getItem('mc_lang'); if (TEXT[l]) return l; } catch (e) {} return 'ru'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ready() {
    var m = document.getElementById('modal');
    if (!m || !m.classList.contains('hidden')) return false;          // уже открыто другое окно
    if (window.TUT_ACTIVE) return false;                              // новичок проходит обучение
    if (document.querySelector('#app .splash')) return false;         // ещё идёт подключение
    try { if (typeof S !== 'undefined' && S && S.table) return false; } catch (e) {}   // игрок за столом
    return typeof modal === 'function';
  }
  function show() {
    var t = TEXT[lang()];
    var icon = '';
    try { if (typeof IC === 'function') icon = IC('crown', 54, 'gift-ic'); } catch (e) {}
    modal('<div class="notice">' + icon + '<div class="m-title">' + esc(t.title) + '</div>' +
      t.body.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') +
      '<p class="muted"><i>' + esc(t.sign) + '</i></p>' +
      '<button class="btn gold wide" data-close>' + esc(t.ok) + '</button></div>');
    mark();
  }
  if (seen()) return;
  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    if (seen() || tries > 600) return clearInterval(timer);           // не дольше 10 минут ожидания
    if (ready()) { clearInterval(timer); show(); }
  }, 1000);
})();
