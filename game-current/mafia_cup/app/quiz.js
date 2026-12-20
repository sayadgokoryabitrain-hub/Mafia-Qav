/* Mafia QAV — турнир-викторина «Знаток мафии».
   Вкладка «Турнир» → «🧠 Викторина»: запись на 16 мест, сетка 1/8 → 1/4 → 1/2 → финал (+ матч за 3-е место),
   дуэли 1 на 1 по 5 вопросов о правилах мафии и инцидентах за столом. Призы: 100 / 50 / 25 💎. */
(function () {
  if (typeof S === 'undefined') return;
  const E = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const AV = (p, s) => (p && p.avatar != null && typeof av === 'function' ? av(p.avatar, s) : `<span class="qz-bot" style="width:${s}px;height:${s}px">🤖</span>`);
  const onQuiz = () => S.tab === 'tour' && S.tourTab === 'quiz' && !S.table;
  const SEG = (on) => `<div class="seg big">${[['week', 'Кубок'], ['clan', 'Клановый'], ['rating', 'Рейтинг'], ['quiz', '🧠 Викторина']].map(([id, l]) => `<button class="${on === id ? 'on' : ''}" data-tt="${id}">${l}</button>`).join('')}</div>`;

  // ---------- вкладка «Турнир»: добавляем «Викторину» ----------
  const origTour = window.viewTour;
  window.viewTour = function () {
    if (S.tourTab === 'quiz') return SEG('quiz') + viewQuiz();
    const h = origTour.apply(this, arguments);
    return h.replace(/(data-tt="rating">[^<]*<\/button>)/, '$1<button data-tt="quiz">🧠 Викторина</button>');
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-tt="quiz"]');
    if (b) send({ type: 'quiz' });
  }, true);
  const origGoTab = window.goTab;
  window.goTab = function (tab) { if (tab === 'tour' && S.tourTab === 'quiz') send({ type: 'quiz' }); origGoTab(tab); };
  window.openQuiz = function () { S.tourTab = 'quiz'; goTab('tour'); };

  // ---------- главный экран викторины ----------
  function viewQuiz() {
    const Q = S.quiz;
    if (!Q) return '<div class="empty">Загрузка…</div>';
    const M = S.quizM && S.quizM.id === Q.myMatch ? S.quizM : null;
    const prizes = `<div class="qz-prizes"><span>🥇 <b>${Q.prizes[0]} 💎</b></span><span>🥈 <b>${Q.prizes[1]} 💎</b></span><span>🥉 <b>${Q.prizes[2]} 💎</b></span></div>`;
    const hero = `<div class="qz-hero"><div class="qz-kick">Турнир-викторина</div><div class="qz-title">🧠 Знаток мафии</div>
      <div class="qz-sub">${Q.size} игроков, сетка как в футболе. Дуэль 1 на 1: ${Q.qn} вопросов о правилах и инцидентах за столом, на каждый ${Q.qsec} секунд. Верно и быстро — больше очков. Победитель проходит дальше.</div>${prizes}</div>`;
    let body = '';
    if (Q.status === 'reg') body = viewReg(Q);
    else if (Q.status === 'run') body = (M ? viewDuel(M) : Q.out ? `<div class="qz-note">Ты выбыл из турнира. Смотри, кто победит, и запишись в следующий!</div>` : Q.joined ? '' : `<div class="qz-note">Турнир идёт. Запись на следующий откроется после финала.</div>`) +
      (Q.breakAt ? `<div class="qz-note">⏳ Перерыв — следующий этап скоро начнётся</div>` : '') + bracket(Q);
    else body = podium(Q) + (M ? viewDuel(M) : '') + bracket(Q) + `<button class="btn gold wide" id="qzJoin">Записаться в следующий турнир</button>`;
    const admin = Q.admin && Q.status === 'reg' ? `<div class="qz-admin"><button class="btn ghost small" id="qzBots">🤖 Добить ботами (тест)</button></div>` : Q.admin ? `<div class="qz-admin"><button class="btn ghost small" id="qzCancel">Сбросить турнир</button></div>` : '';
    const hist = Q.hist && Q.hist.length ? `<div class="section-title">Прошлые чемпионы</div><div class="qz-hist">${Q.hist.map((h) => `<div>🏆 <b>${E(h.top[0] && h.top[0].name)}</b> <small>${new Date(h.at).toLocaleDateString(window.LOCALE || 'ru')}</small></div>`).join('')}</div>` : '';
    return hero + body + admin + hist;
  }

  function viewReg(Q) {
    const n = Q.players.length;
    const slots = Array.from({ length: Q.size }, (_, i) => Q.players[i]
      ? `<div class="qz-slot on">${AV(Q.players[i], 34)}<small>${E(Q.players[i].name)}</small></div>`
      : `<div class="qz-slot"><span class="qz-empty">?</span><small>свободно</small></div>`).join('');
    return `<div class="qz-reg"><div class="qz-count"><b>${n}</b> / ${Q.size} записались<div class="qz-bar"><i style="width:${(n / Q.size) * 100}%"></i></div></div>
      <div class="qz-note">Турнир стартует сам, как только наберутся все ${Q.size} игроков. Когда начнётся твой матч — придёт уведомление.</div>
      ${Q.joined ? '<button class="btn ghost wide" id="qzLeave">Выйти из записи</button>' : '<button class="btn gold wide" id="qzJoin">Записаться бесплатно</button>'}
      <div class="qz-slots">${slots}</div></div>`;
  }

  function podium(Q) {
    if (!Q.top) return '';
    const p = (i, cls) => { const t = Q.top[i]; return `<div class="qz-pod ${cls}"><div class="qz-medal">${['🥇', '🥈', '🥉'][i]}</div><b>${E(t ? t.name : '—')}</b><small>${t && t.prize ? '+' + t.prize + ' 💎' : ''}</small></div>`; };
    return `<div class="qz-podium">${p(1, 's')}${p(0, 'g')}${p(2, 'b')}</div>`;
  }

  // ---------- турнирная таблица (сетка) ----------
  function bracket(Q) {
    if (!Q.rounds.length) return '';
    const row = (p, sc, m) => `<div class="qz-br-p ${m.win && p && m.win === p.id ? 'win' : m.win ? 'lose' : ''} ${p && S.me && p.id === S.me.id ? 'me' : ''}">${AV(p, 20)}<span>${E(p ? p.name : '—')}</span><b>${m.st === 'ready' ? '' : sc}</b></div>`;
    const box = (m) => `<div class="qz-br-m ${m.st !== 'done' && m.st !== 'ready' ? 'live' : ''}">${m.third ? '<div class="qz-br-l">За 3-е место</div>' : ''}${row(m.a, m.sa, m)}${row(m.b, m.sb, m)}${m.st !== 'done' && m.st !== 'ready' ? `<i class="qz-live">● вопрос ${m.k + 1}</i>` : ''}</div>`;
    const cols = Q.names.map((nm, r) => {
      const ms = Q.rounds[r] || [];
      const count = [8, 4, 2, 2][r];
      const items = ms.length ? ms.map(box).join('') : Array.from({ length: r === 3 ? 1 : count }, () => '<div class="qz-br-m wait"><div class="qz-br-p">…</div><div class="qz-br-p">…</div></div>').join('');
      return `<div class="qz-br-c ${Q.round === r && Q.status === 'run' ? 'now' : ''}"><div class="qz-br-h">${nm}</div><div class="qz-br-list">${items}</div></div>`;
    }).join('');
    return `<div class="section-title">Турнирная таблица</div><div class="qz-br">${cols}</div>`;
  }

  // ---------- дуэль ----------
  const left = (M, key) => Math.max(0, (M[key] || 0) - (Date.now() - (S.quizMAt || Date.now())));
  function viewDuel(M) {
    const head = `<div class="qz-duel-h"><div class="qz-pl">${AV(M.me, 40)}<b>Ты</b><span>${M.my}</span></div>
      <div class="qz-vs"><small>${E(M.label)}</small><b>VS</b>${M.k >= 0 && M.st !== 'done' ? `<small>Вопрос ${Math.min(M.k + 1, M.n)} / ${M.n}</small>` : ''}</div>
      <div class="qz-pl">${AV(M.opp, 40)}<b>${E(M.opp && M.opp.name)}</b><span>${M.their}</span></div></div>`;
    let body = '';
    if (M.st === 'ready') {
      body = `<div class="qz-ready"><div>Матч начнётся, когда оба нажмут «Готов», или сам через <b data-qleft="readyLeft">${Math.ceil(left(M, 'readyLeft') / 1000)}</b> с.</div>
        <div class="qz-rd-st"><span>Ты: ${M.iReady ? '✅ готов' : '⏳'}</span><span>Соперник: ${M.oppReady ? '✅ готов' : '⏳'}</span></div>
        ${M.iReady ? '' : '<button class="btn gold wide" id="qzReady">Готов!</button>'}</div>`;
    } else if ((M.st === 'q' || M.st === 'reveal') && M.q) {
      const opts = M.q.a.map((t, i) => {
        let cls = '';
        if (M.st === 'reveal') cls = i === M.right ? 'right' : i === M.myPick ? 'wrong' : '';
        else if (i === M.myPick) cls = 'picked';
        const opp = M.st === 'reveal' && i === M.oppPick ? '<i class="qz-oppm">соперник</i>' : '';
        return `<button class="qz-opt ${cls}" data-qa="${i}" ${M.st !== 'q' || M.myPick != null ? 'disabled' : ''}><span class="qz-l">${'ABCD'[i]}</span>${E(t)}${opp}</button>`;
      }).join('');
      const pct = M.st === 'q' ? (left(M, 'left') / (M.qsec * 1000)) * 100 : 0;
      body = `<div class="qz-q"><div class="qz-tag ${M.q.t}">${M.q.t === 'case' ? '🚨 Инцидент за столом' : '📜 Правила'}</div>
        <div class="qz-qt">${E(M.q.q)}</div>
        ${M.st === 'q' ? `<div class="qz-timer"><i data-qbar style="width:${pct}%"></i><b data-qleft="left">${Math.ceil(left(M, 'left') / 1000)}</b></div>` : ''}
        <div class="qz-opts">${opts}</div>
        ${M.st === 'q' ? (M.myPick != null ? `<div class="qz-wait">Ответ принят. ${M.oppDone ? 'Соперник тоже ответил' : 'Ждём соперника…'}</div>` : M.oppDone ? '<div class="qz-wait hot">Соперник уже ответил — торопись!</div>' : '')
          : `<div class="qz-res">${M.myPick === M.right ? `✅ Верно! +${M.myPts}` : M.myPick == null || M.myPick < 0 ? '⌛ Время вышло' : '❌ Неверно'} · Соперник: ${M.oppPick === M.right ? `✅ +${M.oppPts}` : '❌'}</div>`}
      </div>`;
    } else if (M.st === 'done') {
      const won = M.win === (M.me && M.me.id);
      body = `<div class="qz-done ${won ? 'won' : 'lost'}"><div class="qz-big">${won ? '🎉 Победа!' : 'Поражение'}</div><div>${M.my} : ${M.their}</div>
        ${(M.hist || []).map((h, i) => `<div class="qz-h"><span>${i + 1}. ${E(h.q)}</span><b>${h.me ? '✅' : '❌'} / ${h.opp ? '✅' : '❌'}</b></div>`).join('')}
        <small>${won ? 'Ты проходишь дальше. Жди следующий этап!' : 'В следующий раз повезёт — правила есть в вики игры.'}</small></div>`;
    }
    return `<div class="qz-duel">${head}${body}</div>`;
  }

  // ---------- кнопки ----------
  const origRenderMain = window.renderMain;
  window.renderMain = function () {
    origRenderMain.apply(this, arguments);
    if (!onQuiz()) return;
    const $1 = (id) => document.getElementById(id);
    if ($1('qzJoin')) $1('qzJoin').onclick = () => send({ type: 'quizJoin' });
    if ($1('qzLeave')) $1('qzLeave').onclick = () => send({ type: 'quizLeave' });
    if ($1('qzReady')) $1('qzReady').onclick = (e) => { e.target.disabled = true; send({ type: 'quizReady' }); };
    if ($1('qzBots')) $1('qzBots').onclick = () => send({ type: 'quizBots' });
    if ($1('qzCancel')) $1('qzCancel').onclick = () => { if (confirm('Сбросить текущий турнир? Призы не выдаются.')) send({ type: 'quizCancel' }); };
    document.querySelectorAll('[data-qa]').forEach((b) => (b.onclick = () => {
      const M = S.quizM; if (!M || M.st !== 'q' || M.myPick != null) return;
      M.myPick = Number(b.dataset.qa); send({ type: 'quizAns', k: M.k, pick: M.myPick });
      if (typeof vibrate === 'function') vibrate(20);
      render();
    }));
  };

  // таймеры тикают без полной перерисовки
  setInterval(() => {
    if (!onQuiz() || !S.quizM) return;
    document.querySelectorAll('[data-qleft]').forEach((el) => { el.textContent = Math.ceil(left(S.quizM, el.dataset.qleft) / 1000); });
    const bar = document.querySelector('[data-qbar]');
    if (bar) bar.style.width = (left(S.quizM, 'left') / (S.quizM.qsec * 1000)) * 100 + '%';
  }, 250);

  // ---------- сообщения сервера ----------
  function onMsg(m) {
    switch (m.type) {
      case 'quiz':
        S.quiz = m;
        if (onQuiz()) render();
        return true;
      case 'quizM': {
        const prev = S.quizM;
        S.quizM = m; S.quizMAt = Date.now();
        if (onQuiz()) render();
        else if (m.st === 'q' && (!prev || prev.k !== m.k) && m.k === 0 && !S.table) toast('🧠 Викторина: матч начался! Открой «Турнир» → «Викторина»');
        return true;
      }
      case 'quizPing':
        toast(m.text);
        if (typeof vibrate === 'function') vibrate([30, 50, 30]);
        if ((m.kind === 'match' || m.kind === 'start') && !S.table && !onQuiz()) openQuiz();
        else if (onQuiz()) send({ type: 'quiz' });
        return true;
    }
    return false;
  }
  const origSocial = window.onSocialMessage;
  window.onSocialMessage = function (m) { if (!onMsg(m) && typeof origSocial === 'function') origSocial(m); };

  // ---------- баннер на вкладке «Играть» ----------
  const origPlay = window.viewPlay;
  if (typeof origPlay === 'function') window.viewPlay = function () {
    const h = origPlay.apply(this, arguments);
    if (S.game === 'mini') return h;
    return `<button class="qz-banner" onclick="openQuiz()"><span>🧠</span><span><b>Турнир-викторина «Знаток мафии»</b><small>Дуэли 1 на 1 · 🥇 100 💎 · 🥈 50 💎 · 🥉 25 💎</small></span><i>›</i></button>` + h;
  };

  // ---------- стили ----------
  const css = `
  .qz-hero{margin:10px 0;padding:16px;border-radius:18px;background:radial-gradient(120% 120% at 0 0,rgba(245,197,66,.22),rgba(120,40,160,.18) 60%,rgba(255,255,255,.04));border:1px solid rgba(245,197,66,.35);text-align:center}
  .qz-kick{font-size:11px;letter-spacing:.12em;text-transform:uppercase;opacity:.7}
  .qz-title{font-size:22px;font-weight:900;margin:4px 0}
  .qz-sub{font-size:12.5px;opacity:.85;line-height:1.45}
  .qz-prizes{display:flex;justify-content:center;gap:14px;margin-top:10px;font-size:13px}
  .qz-note{margin:10px 0;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.06);font-size:13px;text-align:center}
  .qz-reg{display:flex;flex-direction:column;gap:10px}
  .qz-count{text-align:center;font-size:14px}.qz-count b{font-size:22px;color:#f5c542}
  .qz-bar{height:8px;border-radius:6px;background:rgba(255,255,255,.1);margin-top:6px;overflow:hidden}.qz-bar i{display:block;height:100%;background:linear-gradient(90deg,#f5c542,#ff8a3d)}
  .qz-slots{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
  .qz-slot{display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px 4px;border-radius:12px;background:rgba(255,255,255,.04);border:1px dashed rgba(255,255,255,.15);min-width:0}
  .qz-slot.on{border-style:solid;border-color:rgba(245,197,66,.4)}
  .qz-slot small{font-size:10px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.85}
  .qz-empty{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.06);opacity:.5}
  .qz-bot{display:inline-grid;place-items:center;border-radius:50%;background:#26304f;font-size:60%}
  .qz-br{display:flex;gap:10px;overflow-x:auto;padding:4px 2px 12px;scroll-snap-type:x proximity}
  .qz-br-c{flex:0 0 150px;display:flex;flex-direction:column;scroll-snap-align:start}
  .qz-br-c.now .qz-br-h{color:#f5c542}
  .qz-br-h{font-size:12px;font-weight:800;text-align:center;margin-bottom:6px;opacity:.9}
  .qz-br-list{display:flex;flex-direction:column;justify-content:space-around;gap:8px;flex:1}
  .qz-br-m{position:relative;border-radius:10px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);overflow:hidden}
  .qz-br-m.live{border-color:#f5c542;box-shadow:0 0 10px rgba(245,197,66,.3)}
  .qz-br-m.wait{opacity:.45}
  .qz-br-l{font-size:9px;text-align:center;padding:2px;background:rgba(205,127,50,.3)}
  .qz-br-p{display:flex;align-items:center;gap:5px;padding:4px 6px;font-size:11px;min-height:28px}
  .qz-br-p+.qz-br-p{border-top:1px solid rgba(255,255,255,.07)}
  .qz-br-p span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .qz-br-p b{font-size:11px;opacity:.9}
  .qz-br-p.win{background:rgba(245,197,66,.14)}.qz-br-p.win span{font-weight:800}
  .qz-br-p.lose{opacity:.45}
  .qz-br-p.me span{color:#8fd3ff}
  .qz-live{display:block;font-size:9px;font-style:normal;text-align:center;color:#ff6b6b;padding-bottom:2px}
  .qz-duel{margin:10px 0;padding:12px;border-radius:18px;background:linear-gradient(160deg,#18214a,#0d1230);border:1px solid rgba(143,211,255,.25)}
  .qz-duel-h{display:flex;align-items:center;justify-content:space-between;gap:6px}
  .qz-pl{display:flex;flex-direction:column;align-items:center;gap:3px;flex:1;min-width:0}
  .qz-pl b{font-size:12px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .qz-pl span{font-size:20px;font-weight:900;color:#f5c542}
  .qz-vs{display:flex;flex-direction:column;align-items:center;gap:2px}.qz-vs b{font-size:20px;color:#ff5d73}.qz-vs small{font-size:10px;opacity:.7}
  .qz-ready{margin-top:12px;display:flex;flex-direction:column;gap:10px;text-align:center;font-size:13px}
  .qz-rd-st{display:flex;justify-content:space-around;font-size:12px;opacity:.9}
  .qz-q{margin-top:12px}
  .qz-tag{display:inline-block;font-size:11px;padding:3px 8px;border-radius:8px;background:rgba(143,211,255,.15)}.qz-tag.case{background:rgba(255,93,115,.18)}
  .qz-qt{font-size:15.5px;font-weight:700;line-height:1.4;margin:8px 0 10px}
  .qz-timer{position:relative;height:22px;border-radius:11px;background:rgba(255,255,255,.08);overflow:hidden;margin-bottom:10px}
  .qz-timer i{position:absolute;inset:0 auto 0 0;background:linear-gradient(90deg,#ff5d73,#f5c542);transition:width .25s linear}
  .qz-timer b{position:relative;display:block;text-align:center;line-height:22px;font-size:12px}
  .qz-opts{display:flex;flex-direction:column;gap:8px}
  .qz-opt{position:relative;display:flex;align-items:center;gap:10px;text-align:left;padding:11px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);color:inherit;font:inherit;font-size:13.5px;cursor:pointer}
  .qz-opt:not([disabled]):active{transform:scale(.98)}
  .qz-opt .qz-l{flex:0 0 24px;height:24px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.1);font-weight:800;font-size:12px}
  .qz-opt.picked{border-color:#8fd3ff;background:rgba(143,211,255,.15)}
  .qz-opt.right{border-color:#3ddc84;background:rgba(61,220,132,.18)}
  .qz-opt.wrong{border-color:#ff5d73;background:rgba(255,93,115,.18)}
  .qz-opt[disabled]{cursor:default}
  .qz-oppm{position:absolute;right:8px;top:-7px;font-size:9px;font-style:normal;padding:1px 5px;border-radius:6px;background:#ff5d73}
  .qz-wait,.qz-res{margin-top:10px;text-align:center;font-size:13px;opacity:.9}.qz-wait.hot{color:#ff9b6b}
  .qz-done{margin-top:12px;text-align:center;display:flex;flex-direction:column;gap:6px}
  .qz-big{font-size:22px;font-weight:900}.qz-done.won .qz-big{color:#f5c542}
  .qz-h{display:flex;justify-content:space-between;gap:8px;font-size:11.5px;text-align:left;padding:4px 0;border-top:1px solid rgba(255,255,255,.06)}
  .qz-h b{white-space:nowrap}
  .qz-podium{display:flex;align-items:flex-end;justify-content:center;gap:8px;margin:12px 0}
  .qz-pod{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;padding:10px 4px;border-radius:14px;background:rgba(255,255,255,.06)}
  .qz-pod.g{padding-top:18px;background:rgba(245,197,66,.16)}.qz-medal{font-size:28px}.qz-pod b{font-size:12px;text-align:center}.qz-pod small{color:#8fd3ff}
  .qz-admin{margin:10px 0;text-align:center}
  .qz-hist{display:flex;flex-direction:column;gap:4px;font-size:13px}.qz-hist small{opacity:.6}
  .qz-banner{display:flex;align-items:center;gap:10px;width:100%;margin:0 0 12px;padding:10px 12px;border-radius:14px;border:1px solid rgba(245,197,66,.35);background:linear-gradient(90deg,rgba(245,197,66,.16),rgba(120,40,160,.14));color:inherit;font:inherit;text-align:left;cursor:pointer}
  .qz-banner>span:first-child{font-size:26px}.qz-banner span:nth-child(2){flex:1;display:flex;flex-direction:column}.qz-banner small{font-size:11px;opacity:.8}.qz-banner i{font-style:normal;font-size:20px;opacity:.7}`;
  const st = document.createElement('style'); st.id = 'qzStyles'; st.textContent = css; document.head.appendChild(st);
})();
