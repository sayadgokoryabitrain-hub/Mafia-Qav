/* Mafia QAV — друзья, личные сообщения, звонки, приглашения и настройки камеры/микрофона */

// ======================= Камера и микрофон: выбор и проверка =======================
async function listDevices() {
  try {
    const d = await navigator.mediaDevices.enumerateDevices();
    return { mics: d.filter((x) => x.kind === 'audioinput'), cams: d.filter((x) => x.kind === 'videoinput'), outs: d.filter((x) => x.kind === 'audiooutput') };
  } catch (e) { return { mics: [], cams: [], outs: [] }; }
}
const devName = (d, i, kind) => (d.label || (kind === 'mic' ? 'Микрофон ' : 'Камера ') + (i + 1)).replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)/i, '');

const MT = { stream: null, ctx: null, raf: 0, rec: null };
function mtStop() {
  cancelAnimationFrame(MT.raf);
  if (MT.rec && MT.rec.state === 'recording') try { MT.rec.stop(); } catch (e) {}
  if (MT.stream) MT.stream.getTracks().forEach((t) => t.stop());
  if (MT.ctx) MT.ctx.close().catch(() => {});
  MT.stream = MT.ctx = MT.rec = null;
}

async function mediaSettings() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return toast('Камера работает только по https://mafiaqav.fun', true);
  modal(`<div class="m-title">Камера и микрофон</div><div class="ms-load muted center">Загрузка…</div>`);
  // разрешение нужно, чтобы браузер показал названия устройств
  let probe = null;
  try { probe = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) {}
  try { if (!probe) probe = await navigator.mediaDevices.getUserMedia({ video: true }); } catch (e) {}
  if (probe) probe.getTracks().forEach((t) => t.stop());
  const D = await listDevices();
  const micSel = localStorage.getItem('mc_mic') || '', camSel = localStorage.getItem('mc_cam') || '';
  const opt = (list, sel, kind) => `<option value="">По умолчанию</option>` + list.map((d, i) => `<option value="${esc(d.deviceId)}" ${d.deviceId === sel ? 'selected' : ''}>${esc(devName(d, i, kind))}</option>`).join('');
  modal(`<div class="m-title">Камера и микрофон</div>
    <label class="lbl">Микрофон</label>
    ${D.mics.length ? `<select id="msMic" class="nt">${opt(D.mics, micSel, 'mic')}</select>` : '<div class="ms-none">Микрофон не найден — подключи гарнитуру или микрофон</div>'}
    <div class="ms-meter"><i id="msLevel"></i></div>
    <div class="ms-hint muted" id="msHint">Скажи что-нибудь — полоска должна прыгать</div>
    <button class="btn wide" id="msRec">${IC('mic', 18)} Записать 3 секунды и прослушать</button>
    <label class="lbl">Камера</label>
    ${D.cams.length ? `<select id="msCam" class="nt">${opt(D.cams, camSel, 'cam')}</select>` : '<div class="ms-none">Камера не найдена — можно играть только с микрофоном</div>'}
    <div class="ms-video"><video id="msVideo" playsinline autoplay muted></video><span id="msNoCam" class="muted">Нет картинки</span></div>
    <button class="btn ghost wide" id="msDiag">🩺 Проверка связи — отправить отчёт</button>
    <div class="row"><button class="btn ghost" id="msClose">Закрыть</button><button class="btn primary" id="msSave">Сохранить</button></div>`);
  const start = async () => {
    mtStop();
    const mic = $('#msMic') ? $('#msMic').value : null, cam = $('#msCam') ? $('#msCam').value : null;
    const audio = D.mics.length ? (mic ? { deviceId: { exact: mic } } : true) : false;
    const video = D.cams.length ? (cam ? { deviceId: { exact: cam } } : true) : false;
    let s = new MediaStream();
    for (const c of [{ audio }, { video }]) {
      if (!Object.values(c)[0]) continue;
      try { (await navigator.mediaDevices.getUserMedia(c)).getTracks().forEach((t) => s.addTrack(t)); }
      catch (e) { if (c.audio) $('#msHint').textContent = e.name === 'NotReadableError' ? 'Микрофон занят другой программой' : 'Микрофон не включился: ' + e.name; else if ($('#msNoCam')) $('#msNoCam').textContent = e.name === 'NotReadableError' ? 'Камера занята другой программой' : 'Камера не включилась'; }
    }
    MT.stream = s;
    const v = $('#msVideo');
    if (v) { v.srcObject = s.getVideoTracks().length ? s : null; $('#msNoCam').style.display = s.getVideoTracks().length ? 'none' : ''; }
    if (s.getAudioTracks().length) {
      MT.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const an = MT.ctx.createAnalyser(); an.fftSize = 512;
      MT.ctx.createMediaStreamSource(s).connect(an);
      const buf = new Uint8Array(an.fftSize); let peak = 0;
      const loop = () => {
        an.getByteTimeDomainData(buf);
        let sum = 0; for (const x of buf) sum += (x - 128) * (x - 128);
        const lvl = Math.min(1, Math.sqrt(sum / buf.length) / 40);
        peak = Math.max(lvl, peak * 0.96);
        const el = $('#msLevel'); if (!el) return;
        el.style.width = Math.round(lvl * 100) + '%';
        if (peak > 0.25) $('#msHint').textContent = 'Микрофон работает ✓';
        MT.raf = requestAnimationFrame(loop);
      };
      loop();
    }
  };
  await start();
  $('#msMic') && ($('#msMic').onchange = start);
  $('#msCam') && ($('#msCam').onchange = start);
  $('#msRec').onclick = () => {
    if (!MT.stream || !MT.stream.getAudioTracks().length || !window.MediaRecorder) return toast('Микрофон не включился', true);
    const chunks = [], rec = new MediaRecorder(new MediaStream(MT.stream.getAudioTracks()));
    MT.rec = rec;
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      const a = new Audio(URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || 'audio/webm' })));
      a.play().catch(() => {});
      if ($('#msRec')) { $('#msRec').disabled = false; $('#msRec').textContent = 'Слушаешь запись… Ещё раз'; }
    };
    rec.start(); $('#msRec').disabled = true; $('#msRec').textContent = 'Говори… 3';
    let n = 3; const tm = setInterval(() => { n--; if ($('#msRec') && n > 0) $('#msRec').textContent = 'Говори… ' + n; if (n <= 0) { clearInterval(tm); if (rec.state === 'recording') rec.stop(); } }, 1000);
  };
  const close = () => { mtStop(); closeModal(); };
  $('#msDiag').onclick = () => { mtStop(); diagModal(); };
  $('#msClose').onclick = close;
  $('#modal').querySelector('.modal-bg').onclick = close;
  $('#msSave').onclick = async () => {
    const mic = $('#msMic') ? $('#msMic').value : '', cam = $('#msCam') ? $('#msCam').value : '';
    mic ? localStorage.setItem('mc_mic', mic) : localStorage.removeItem('mc_mic');
    cam ? localStorage.setItem('mc_cam', cam) : localStorage.removeItem('mc_cam');
    close();
    toast('Сохранено');
    await applyDevicesLive();
  };
}

// подменить камеру/микрофон прямо во время игры или звонка, без переподключения
async function applyDevicesLive() {
  const mic = localStorage.getItem('mc_mic'), cam = localStorage.getItem('mc_cam');
  const targets = [];
  if (typeof RTC !== 'undefined' && RTC.local) targets.push({ stream: RTC.local, pcs: [...RTC.peers.values()], after: () => { RTC.applyLocal(); if (S.table) renderGrid(); } });
  if (CALL.local && CALL.pc) targets.push({ stream: CALL.local, pcs: [CALL.pc], after: () => callApplyLocal() });
  for (const tg of targets) {
    for (const kind of ['audio', 'video']) {
      if (kind === 'video' && tg.stream === CALL.local && !CALL.video) continue;
      const id = kind === 'audio' ? mic : cam;
      const c = kind === 'audio' ? { audio: id ? { deviceId: { exact: id }, echoCancellation: true, noiseSuppression: true, autoGainControl: true } : { echoCancellation: true, noiseSuppression: true } }
        : { video: id ? { deviceId: { exact: id }, width: { ideal: 480 }, height: { ideal: 360 } } : { width: { ideal: 480 }, height: { ideal: 360 } } };
      let nt;
      try { nt = (await navigator.mediaDevices.getUserMedia(c)).getTracks()[0]; } catch (e) { continue; }
      const old = kind === 'audio' ? tg.stream.getAudioTracks()[0] : tg.stream.getVideoTracks()[0];
      for (const pc of tg.pcs) {
        const tr = pc.getTransceivers().find((x) => (x.sender.track && x.sender.track.kind === kind) || (x.receiver.track && x.receiver.track.kind === kind));
        if (tr) await tr.sender.replaceTrack(nt).catch(() => {});
      }
      if (old) { tg.stream.removeTrack(old); old.stop(); }
      tg.stream.addTrack(nt);
    }
    tg.after();
  }
  if (typeof RTC !== 'undefined' && RTC.meter) { clearInterval(RTC.meter.t); RTC.meter.ctx.close().catch(() => {}); RTC.meter = null; }
  if (typeof RTC !== 'undefined' && RTC.local) { RTC.startMeter(); if (S.table) renderGrid(); }
  if (typeof RTC !== 'undefined' && RTC.mediaState) RTC.mediaState = { video: RTC.hasVideo(S.me.id), audio: !!(RTC.local && RTC.local.getAudioTracks().some((t) => !t._fake)) };
}

// ======================= Друзья =======================
function friendStatus(f) {
  if (f.inCall) return '<span class="fs busy">в звонке</span>';
  if (f.table) return `<span class="fs game">${f.table.status === 'lobby' ? 'за столом' : 'играет'} · ${esc(f.table.name)}</span>`;
  return f.online ? '<span class="fs on">в сети</span>' : '<span class="fs off">не в сети</span>';
}
function viewFriends() {
  const F = S.friends;
  const found = S.userFound;
  const card = (f, btns) => `<div class="fr-row">
      <div class="av-sm">${av(f.avatar, 44)}${f.online ? '<i class="online-dot"></i>' : ''}</div>
      <div class="tr-name">${vipName(f)}<div class="ri-sub">${friendStatus(f)}</div></div>
      <div class="fr-btns">${btns}</div></div>`;
  return `
    <div class="section-title">Найти игрока</div>
    <div class="row"><input id="frFind" placeholder="Ник, логин или @telegram" value="${esc(S.userQ || '')}"><button class="btn primary" id="frFindGo">Найти</button></div>
    ${found ? `<div class="top-list" style="margin-top:10px">${found.length ? found.map((f) => card(f,
      f.rel === 'friend' ? `<button class="btn small" data-dm="${f.id}">${IC('chat', 16)}</button>`
      : f.rel === 'out' ? '<span class="muted small-note">запрос отправлен</span>'
      : f.rel === 'in' ? `<button class="btn small gold" data-facc="${f.id}">Принять</button>`
      : `<button class="btn small gold" data-freq="${f.id}">${IC('plus', 14)} В друзья</button>`)).join('') : '<div class="empty small-empty">Никого не найдено</div>'}</div>` : ''}
    ${!F ? '<div class="empty">Загрузка…</div>' : `
    ${F.incoming.length ? `<div class="section-title">Запросы в друзья (${F.incoming.length})</div><div class="top-list">${F.incoming.map((f) => card(f,
      `<button class="btn small gold" data-facc="${f.id}">Принять</button><button class="btn small ghost" data-fdec="${f.id}">✕</button>`)).join('')}</div>` : ''}
    <div class="section-title">Мои друзья (${F.friends.length})</div>
    ${F.friends.length ? `<div class="top-list">${F.friends.map((f) => card(f,
      `<button class="btn small ${f.unread ? 'primary' : ''}" data-dm="${f.id}" title="Написать">${IC('chat', 16)}${f.unread ? `<i class="fr-unread">${f.unread}</i>` : ''}</button>
       <button class="btn small" data-call="${f.id}" title="Позвонить" ${f.online && !f.table ? '' : 'disabled'}>📞</button>
       <button class="btn small" data-vcall="${f.id}" title="Видеозвонок" ${f.online && !f.table ? '' : 'disabled'}>${IC('cam', 16)}</button>
       <button class="btn small ghost" data-fmore="${f.id}">⋯</button>`)).join('')}</div>`
      : '<div class="empty small-empty">Пока нет друзей. Найди игрока выше или нажми на игрока за столом → «В друзья»</div>'}
    ${F.outgoing.length ? `<div class="section-title">Отправленные запросы</div><div class="top-list">${F.outgoing.map((f) => card(f,
      `<button class="btn small ghost" data-fcan="${f.id}">Отменить</button>`)).join('')}</div>` : ''}`}`;
}

// ======================= Личные сообщения =======================
function openDM(id) { S.dm = { with: id, list: null, peer: (S.friends?.friends || []).find((f) => f.id === id) || null }; S.dmDraft = ''; send({ type: 'dmHistory', with: id }); goTab('dm'); }
function viewDM() {
  const D = S.dm; if (!D) return viewFriends();
  const p = D.peer;
  const fmt = (t) => new Date(t).toLocaleTimeString(window.LOCALE || 'ru', { hour: '2-digit', minute: '2-digit' });
  const day = (t) => new Date(t).toLocaleDateString(window.LOCALE || 'ru', { day: 'numeric', month: 'long' });
  let lastDay = '';
  return `<div class="dm-wrap">
    <div class="dm-head"><button class="btn small ghost" data-tab="friends">${IC('back', 18)}</button>
      ${p ? `<div class="av-sm">${av(p.avatar, 38)}</div><div class="tr-name">${vipName(p)}<div class="ri-sub">${friendStatus(p)}</div></div>` : '<div class="tr-name">…</div>'}
      ${p && D.friend !== false ? `<button class="btn small" data-call="${p.id}" ${p.online && !p.table ? '' : 'disabled'}>📞</button><button class="btn small" data-vcall="${p.id}" ${p.online && !p.table ? '' : 'disabled'}>${IC('cam', 16)}</button>` : ''}
      <button class="btn small ghost" id="dmMore">⋯</button></div>
    <div class="dm-list" id="dmList">${!D.list ? '<div class="empty">Загрузка…</div>' : D.list.length ? D.list.map((m) => {
      const d = day(m.t), sep = d !== lastDay ? `<div class="dm-day">${d}</div>` : ''; lastDay = d;
      return `${sep}<div class="dm-msg ${m.f === S.me.id ? 'mine' : ''}"><span class="nt">${esc(m.x)}</span><small>${fmt(m.t)}</small></div>`;
    }).join('') : '<div class="empty small-empty">Напиши первое сообщение</div>'}</div>
    ${D.friend === false ? '<div class="muted center">Вы больше не друзья — писать нельзя</div>' : `<form class="dm-form" id="dmForm"><input id="dmIn" maxlength="500" placeholder="Сообщение…" autocomplete="off"><button class="btn primary">${IC('chat', 18)}</button></form>`}
  </div>`;
}
function scrollDM() { const l = $('#dmList'); if (l) l.scrollTop = l.scrollHeight; }

// ======================= Приглашение друга за стол =======================
function inviteFriendsBlock() {
  const list = (S.friends?.friends || []).filter((f) => f.online && (!f.table || f.table.id !== S.table?.id));
  if (!S.friends) send({ type: 'friendsList' });
  return `<div class="inv-friends">${list.length ? list.map((f) => `<div class="fr-row"><div class="av-sm">${av(f.avatar, 36)}</div>
    <div class="tr-name">${vipName(f)}<div class="ri-sub">${friendStatus(f)}</div></div><button class="btn small gold" data-invf="${f.id}">Позвать</button></div>`).join('')
    : '<div class="muted small-note">Друзей в сети сейчас нет — отправь ссылку</div>'}</div>`;
}
function bindInviteFriends() {
  $('#modal').querySelectorAll('[data-invf]').forEach((b) => (b.onclick = () => { send({ type: 'inviteFriend', id: b.dataset.invf }); b.disabled = true; b.textContent = '✓'; }));
}

function bindSocial(a) {
  const val = (id) => ($(id) ? $(id).value.trim() : '');
  $('#frFindGo') && ($('#frFindGo').onclick = () => { S.userQ = val('#frFind'); send({ type: 'userSearch', q: S.userQ }); });
  $('#frFind') && ($('#frFind').onkeydown = (e) => { if (e.key === 'Enter') $('#frFindGo').click(); });
  a.querySelectorAll('[data-freq]').forEach((b) => (b.onclick = () => { send({ type: 'friendRequest', id: b.dataset.freq }); b.disabled = true; }));
  a.querySelectorAll('[data-facc]').forEach((b) => (b.onclick = () => { send({ type: 'friendAccept', id: b.dataset.facc }); if (S.userFound) send({ type: 'userSearch', q: S.userQ }); }));
  a.querySelectorAll('[data-fdec]').forEach((b) => (b.onclick = () => send({ type: 'friendDecline', id: b.dataset.fdec })));
  a.querySelectorAll('[data-fcan]').forEach((b) => (b.onclick = () => send({ type: 'friendCancel', id: b.dataset.fcan })));
  a.querySelectorAll('[data-dm]').forEach((b) => (b.onclick = () => openDM(b.dataset.dm)));
  a.querySelectorAll('[data-call]').forEach((b) => (b.onclick = () => startCall(b.dataset.call, false)));
  a.querySelectorAll('[data-vcall]').forEach((b) => (b.onclick = () => startCall(b.dataset.vcall, true)));
  a.querySelectorAll('[data-fmore]').forEach((b) => (b.onclick = () => friendMenu(b.dataset.fmore)));
  if ($('#dmForm')) {
    const inp = $('#dmIn');
    inp.value = S.dmDraft || '';
    inp.oninput = () => (S.dmDraft = inp.value);
    if (S.dmFocus) { inp.focus(); S.dmFocus = false; }
    $('#dmForm').onsubmit = (e) => { e.preventDefault(); const t = inp.value.trim(); if (!t) return; send({ type: 'dmSend', to: S.dm.with, text: t }); inp.value = ''; S.dmDraft = ''; S.dmFocus = true; };
    scrollDM();
  }
  $('#dmMore') && ($('#dmMore').onclick = () => friendMenu(S.dm.with));
}
function friendMenu(id) {
  const f = (S.friends?.friends || []).find((x) => x.id === id) || S.dm?.peer; if (!f) return;
  modal(`<div class="sheet-head"><div class="av-sm">${av(f.avatar, 44)}</div><div><div class="m-title">${esc(f.name)}</div><div class="ri-sub">${friendStatus(f)}</div></div></div>
    <div class="sheet">
      ${f.table && f.table.status === 'lobby' ? `<button class="btn gold wide" id="fmJoin">Сесть к нему за стол</button>` : ''}
      <button class="btn wide" id="fmReport">Пожаловаться на сообщения</button>
      <button class="btn wide ghost" id="fmBlock">Заблокировать</button>
      <button class="btn danger wide" id="fmRemove">Удалить из друзей</button>
      <button class="btn ghost wide" data-close>Закрыть</button></div>`);
  $('#fmJoin') && ($('#fmJoin').onclick = () => { closeModal(); send({ type: 'join', id: f.table.id }); });
  $('#fmReport').onclick = () => { if (confirm('Отправить модерации последние сообщения этого игрока?')) { send({ type: 'dmReport', with: f.id }); closeModal(); } };
  $('#fmBlock').onclick = () => { if (confirm(`Заблокировать ${f.name}? Он также будет удалён из друзей.`)) { send({ type: 'block', id: f.id }); send({ type: 'friendRemove', id: f.id }); closeModal(); } };
  $('#fmRemove').onclick = () => { if (confirm(`Удалить ${f.name} из друзей?`)) { send({ type: 'friendRemove', id: f.id }); closeModal(); if (S.tab === 'dm') goTab('friends'); } };
}

// ======================= Звонки =======================
const CALL = { id: null, peer: null, video: false, state: null, pc: null, local: null, remote: null, micOff: false, camOff: false, started: 0, timer: 0, ring: null, pendingIce: [] };
function callLayer() {
  let el = document.getElementById('callLayer');
  if (!el) { el = document.createElement('div'); el.id = 'callLayer'; document.body.appendChild(el); }
  return el;
}
function ringtone(on, incoming) {
  if (CALL.ring) { clearInterval(CALL.ring.t); CALL.ring.ctx.close().catch(() => {}); CALL.ring = null; }
  if (!on) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const beep = () => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = incoming ? 660 : 440; g.gain.value = 0.0001;
      o.connect(g); g.connect(ctx.destination); o.start();
      g.gain.exponentialRampToValueAtTime(incoming ? 0.12 : 0.05, ctx.currentTime + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (incoming ? 0.9 : 1.2));
      o.stop(ctx.currentTime + 1.3);
    };
    beep(); CALL.ring = { ctx, t: setInterval(beep, incoming ? 1500 : 3000) };
  } catch (e) {}
}
function renderCall() {
  const L = callLayer(), p = CALL.peer;
  if (!CALL.state) { L.innerHTML = ''; L.className = ''; return; }
  const dur = CALL.started ? Math.floor((Date.now() - CALL.started) / 1000) : 0;
  const tm = `${Math.floor(dur / 60)}:${String(dur % 60).padStart(2, '0')}`;
  const status = CALL.state === 'in' ? (CALL.video ? 'Входящий видеозвонок' : 'Входящий звонок') : CALL.state === 'out' ? 'Вызываем…' : CALL.state === 'connecting' ? 'Соединение…' : tm;
  if (!L.querySelector('.call-box') || L.dataset.st !== CALL.state) {
    L.dataset.st = CALL.state;
    L.className = 'show' + (CALL.video && CALL.state === 'active' ? ' video' : '');
    L.innerHTML = `<div class="call-box">
      <video id="callRemote" playsinline autoplay></video>
      <div class="call-peer"><div class="call-av">${av(p.avatar, 110)}</div><div class="call-name">${esc(p.name)}</div><div class="call-status" id="callStatus">${status}</div></div>
      <video id="callLocal" playsinline autoplay muted></video>
      <div class="call-ctl">${CALL.state === 'in'
        ? `<button class="cbtn decline" id="callDecline">✕</button><button class="cbtn accept" id="callAccept">${CALL.video ? IC('cam', 26) : '📞'}</button>`
        : `<button class="cbtn ${CALL.micOff ? 'off' : ''}" id="callMic">${IC(CALL.micOff ? 'micOff' : 'mic', 24)}</button>
           ${CALL.video ? `<button class="cbtn ${CALL.camOff ? 'off' : ''}" id="callCam">${IC(CALL.camOff ? 'camOff' : 'cam', 24)}</button>` : ''}
           <button class="cbtn" id="callSet">⚙</button>
           <button class="cbtn decline" id="callHang">✕</button>`}</div></div>`;
    $('#callAccept') && ($('#callAccept').onclick = acceptCall);
    $('#callDecline') && ($('#callDecline').onclick = () => { send({ type: 'callAnswer', callId: CALL.id, accept: false }); callCleanup(); });
    $('#callHang') && ($('#callHang').onclick = () => { send({ type: 'callEnd', callId: CALL.id }); callCleanup(); });
    $('#callMic') && ($('#callMic').onclick = () => { CALL.micOff = !CALL.micOff; callApplyLocal(); L.dataset.st = ''; renderCall(); });
    $('#callCam') && ($('#callCam').onclick = () => { CALL.camOff = !CALL.camOff; callApplyLocal(); L.dataset.st = ''; renderCall(); });
    $('#callSet') && ($('#callSet').onclick = () => mediaSettings());
  } else $('#callStatus').textContent = status;
  const rv = $('#callRemote'), lv = $('#callLocal');
  if (rv && CALL.remote && rv.srcObject !== CALL.remote) { rv.srcObject = CALL.remote; rv.play().catch(() => {}); }
  if (lv && CALL.local && CALL.video && lv.srcObject !== CALL.local) lv.srcObject = CALL.local;
  if (lv) lv.style.display = CALL.video && CALL.local && !CALL.camOff ? '' : 'none';
}
function callApplyLocal() {
  if (!CALL.local) return;
  CALL.local.getAudioTracks().forEach((t) => (t.enabled = !CALL.micOff));
  CALL.local.getVideoTracks().forEach((t) => (t.enabled = !CALL.camOff));
}
async function callGetMedia() {
  const micId = localStorage.getItem('mc_mic'), camId = localStorage.getItem('mc_cam');
  const A = { echoCancellation: true, noiseSuppression: true, autoGainControl: true }; if (micId) A.deviceId = { ideal: micId };
  const V = { width: { ideal: 640 }, height: { ideal: 480 } }; if (camId) V.deviceId = { ideal: camId };
  const s = new MediaStream();
  for (const c of CALL.video ? [{ audio: A }, { video: V }] : [{ audio: A }]) {
    try { (await navigator.mediaDevices.getUserMedia(c)).getTracks().forEach((t) => s.addTrack(t)); }
    catch (e) { toast(c.audio ? 'Микрофон не включился — открой «Камера и микрофон» в Профиле' : 'Камера не включилась — звонок будет только голосом', true); }
  }
  if (!CALL.id) { s.getTracks().forEach((t) => t.stop()); return s; }   // звонок уже закончился
  CALL.local = s;
  return s;
}
function startCall(id, video) {
  if (CALL.state) return toast('Ты уже в звонке', true);
  if (S.table) return toast('Во время игры за столом звонить нельзя', true);
  send({ type: 'callStart', to: id, video });
}
async function acceptCall() {
  ringtone(false);
  CALL.state = 'connecting'; renderCall();
  CALL.mediaP = callGetMedia(); await CALL.mediaP;
  if (!CALL.id) return;
  send({ type: 'callAnswer', callId: CALL.id, accept: true });
}
async function callMakePC(initiator) {
  const pc = new RTCPeerConnection({ iceServers: S.ice || [{ urls: 'stun:stun.l.google.com:19302' }] });
  CALL.pc = pc;
  CALL.remote = new MediaStream();
  pc.ontrack = (e) => { if (!CALL.remote.getTracks().includes(e.track)) CALL.remote.addTrack(e.track); renderCall(); };
  pc.onicecandidate = (e) => { if (e.candidate) send({ type: 'callSignal', callId: CALL.id, data: { ice: e.candidate } }); };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'connected' && CALL.state !== 'active') { CALL.state = 'active'; CALL.started = Date.now(); callLayer().dataset.st = ''; renderCall(); }
    if (pc.connectionState === 'failed') { toast('Связь прервалась', true); send({ type: 'callEnd', callId: CALL.id }); callCleanup(); }
  };
  if (CALL.mediaP) await CALL.mediaP; else if (!CALL.local) await callGetMedia();
  if (!CALL.id) return pc;
  CALL.local.getTracks().forEach((t) => pc.addTrack(t, CALL.local));
  if (!CALL.local.getAudioTracks().length) pc.addTransceiver('audio', { direction: 'recvonly' });
  if (CALL.video && !CALL.local.getVideoTracks().length) pc.addTransceiver('video', { direction: 'recvonly' });
  if (initiator) {
    const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
    send({ type: 'callSignal', callId: CALL.id, data: { sdp: pc.localDescription } });
  }
  return pc;
}
async function onCallSignal(data) {
  if (!CALL.id) return;
  if (!CALL.pc) { CALL.pcP = CALL.pcP || callMakePC(false); await CALL.pcP; }
  const pc = CALL.pc; if (!pc) return;
  try {
    if (data.sdp) {
      await pc.setRemoteDescription(data.sdp);
      for (const c of CALL.pendingIce.splice(0)) await pc.addIceCandidate(c).catch(() => {});
      if (data.sdp.type === 'offer') { const ans = await pc.createAnswer(); await pc.setLocalDescription(ans); send({ type: 'callSignal', callId: CALL.id, data: { sdp: pc.localDescription } }); }
    } else if (data.ice) {
      if (pc.remoteDescription) await pc.addIceCandidate(data.ice).catch(() => {}); else CALL.pendingIce.push(data.ice);
    }
  } catch (e) { console.warn('call signal', e); }
}
function callCleanup(reasonText) {
  ringtone(false);
  clearInterval(CALL.timer);
  if (CALL.pc) try { CALL.pc.close(); } catch (e) {}
  if (CALL.local) CALL.local.getTracks().forEach((t) => t.stop());
  Object.assign(CALL, { id: null, peer: null, state: null, pc: null, local: null, remote: null, micOff: false, camOff: false, started: 0, pendingIce: [], wasOut: false, mediaP: null, pcP: null });
  renderCall();
  if (reasonText) toast(reasonText);
}

// ======================= Сообщения от сервера =======================
function onSocialMessage(m) {
  switch (m.type) {
    case 'friends':
      S.friends = m; S.friendIds = m.friends.map((f) => f.id);
      if (S.dm && S.dm.peer) S.dm.peer = m.friends.find((f) => f.id === S.dm.with) || S.dm.peer;
      if ((S.tab === 'friends' || S.tab === 'dm') && !S.table) render();
      break;
    case 'userFound': S.userFound = m.list; if (S.tab === 'friends' && !S.table) render(); break;
    case 'friendReq':
      toast(`${m.from.name} хочет добавить тебя в друзья`);
      if (S.tab === 'friends' && !S.table) send({ type: 'friendsList' });
      break;
    case 'dmHistory':
      if (S.dm && S.dm.with === m.with) { S.dm.list = m.list; S.dm.peer = m.peer || S.dm.peer; S.dm.friend = m.friend; if (S.tab === 'dm' && !S.table) render(); }
      break;
    case 'dm':
      if (S.dm && S.dm.with === m.with && S.dm.list) {
        S.dm.list.push(m.msg);
        if (S.tab === 'dm' && !S.table) {
          if (m.msg.f !== S.me.id) send({ type: 'dmRead', with: m.with });
          const l = $('#dmList');
          if (l) { const stick = l.scrollHeight - l.scrollTop - l.clientHeight < 80; render(); if (stick) scrollDM(); } else render();
          break;
        }
      }
      if (m.msg.f !== S.me.id) { toast(`💬 ${m.from ? m.from.name : ''}: ${m.msg.x.slice(0, 60)}`); if (navigator.vibrate) navigator.vibrate(40); }
      break;
    case 'gameInvite':
      if (S.table && S.table.status !== 'lobby') { toast(`${m.from.name} зовёт тебя за стол «${m.tableName}»`); break; }
      modal(`<div class="notice"><div class="call-av" style="margin:0 auto 10px">${av(m.from.avatar, 80)}</div>
        <div class="m-title"><span class="nt">${esc(m.from.name)}</span> зовёт тебя за стол</div>
        <p class="muted">«<span class="nt">${esc(m.tableName)}</span>»${m.status !== 'lobby' ? ' — игра уже идёт, дождись следующей' : ''}</p>
        <button class="btn primary wide" id="ginJoin" ${m.status !== 'lobby' ? 'disabled' : ''}>Сесть за стол</button>
        <button class="btn ghost wide" data-close style="margin-top:8px">Позже</button></div>`);
      $('#ginJoin').onclick = () => { closeModal(); send({ type: 'join', id: m.tableId }); };
      if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
      break;
    case 'callOut':
      Object.assign(CALL, { id: m.callId, peer: m.peer, video: m.video, state: 'out', wasOut: true });
      ringtone(true, false); renderCall();
      CALL.mediaP = callGetMedia(); CALL.mediaP.then(() => renderCall());
      break;
    case 'callIn':
      if (CALL.state) { send({ type: 'callAnswer', callId: m.callId, accept: false }); break; }
      Object.assign(CALL, { id: m.callId, peer: m.peer, video: m.video, state: 'in', wasOut: false });
      ringtone(true, true); renderCall();
      if (navigator.vibrate) navigator.vibrate([300, 200, 300]);
      break;
    case 'callAccepted':
      if (m.callId !== CALL.id) break;
      ringtone(false);
      CALL.state = 'connecting'; renderCall();
      CALL.timer = setInterval(renderCall, 1000);
      if (CALL.wasOut && !CALL.pc) callMakePC(true).catch((e) => console.warn(e));   // звонящий начинает соединение, принимающий ждёт предложение
      break;
    case 'callSignal': if (m.callId === CALL.id) onCallSignal(m.data); break;
    case 'callEnded':
      if (m.callId !== CALL.id) break;
      callCleanup({ declined: 'Звонок отклонён', missed: 'Не ответили', cancelled: 'Звонок отменён', busy: 'Друг занят', offline: 'Друг отключился', ended: 'Звонок завершён' }[m.reason] || 'Звонок завершён');
      break;
  }
}

// ======================= Диагностика звука и связи =======================
// собирает технический отчёт (без личных данных) и отправляет на сервер — администратор видит причину
async function runDiag(auto) {
  const R = { t: new Date().toISOString(), ua: navigator.userAgent, url: location.origin + location.pathname, secure: window.isSecureContext, inTg: IN_TG, lang: window.LANG };
  R.hasMedia = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  try { const d = await navigator.mediaDevices.enumerateDevices(); R.devices = d.map((x) => ({ kind: x.kind, label: x.label.slice(0, 60), def: x.deviceId === 'default' })); } catch (e) { R.devices = 'ERR ' + e.name; }
  R.perm = {};
  for (const n of ['camera', 'microphone']) { try { R.perm[n] = (await navigator.permissions.query({ name: n })).state; } catch (e) { R.perm[n] = '?'; } }
  R.saved = { mic: !!localStorage.getItem('mc_mic'), cam: !!localStorage.getItem('mc_cam') };
  R.gum = {}; R.auto = auto || null;
  if (!auto) for (const [k, c] of [['audio', { audio: true }], ['video', { video: true }]]) {
    try { const s = await navigator.mediaDevices.getUserMedia(c); const tr = s.getTracks()[0]; R.gum[k] = 'OK ' + (tr.label || '').slice(0, 50); s.getTracks().forEach((x) => x.stop()); }
    catch (e) { R.gum[k] = 'ERR ' + e.name + ' ' + (e.message || '').slice(0, 80); }
  }
  try { const ctx = new (window.AudioContext || window.webkitAudioContext)(); R.audioCtx = ctx.state; await ctx.resume().catch(() => {}); R.audioCtxAfter = ctx.state; ctx.close(); } catch (e) { R.audioCtx = 'ERR ' + e.name; }
  if (typeof RTC !== 'undefined') {
    R.mediaState = RTC.mediaState || null;
    R.local = RTC.local ? RTC.local.getTracks().map((t) => ({ kind: t.kind, enabled: t.enabled, state: t.readyState, muted: t.muted, fake: !!t._fake, label: (t.label || '').slice(0, 40) })) : null;
    R.table = S.table ? { status: S.table.status, phase: S.table.phase, speakers: S.table.speakers.length, iSpeak: S.table.speakers.includes(S.me.id), players: S.table.players.length, myMicOff: !!S.myMicOff } : null;
    R.peers = [];
    for (const [id, pc] of RTC.peers) {
      const p = { speaker: !!(S.table && S.table.speakers.includes(id)), conn: pc.connectionState, ice: pc.iceConnectionState, sig: pc.signalingState, inA: 0, outA: 0, inV: 0, pair: null };
      try {
        const st = await pc.getStats(); const byId = {}; st.forEach((r) => (byId[r.id] = r));
        st.forEach((r) => {
          if (r.type === 'inbound-rtp' && r.kind === 'audio') p.inA += r.bytesReceived || 0;
          if (r.type === 'outbound-rtp' && r.kind === 'audio') p.outA += r.bytesSent || 0;
          if (r.type === 'inbound-rtp' && r.kind === 'video') p.inV += r.bytesReceived || 0;
          if (r.type === 'candidate-pair' && r.state === 'succeeded' && (r.nominated || r.selected)) {
            const l = byId[r.localCandidateId], rm = byId[r.remoteCandidateId];
            p.pair = (l ? l.candidateType + '/' + l.protocol : '?') + ' → ' + (rm ? rm.candidateType : '?');
          }
        });
      } catch (e) {}
      R.peers.push(p);
    }
    R.audioEls = [...document.querySelectorAll('.tile audio')].map((a) => ({ muted: a.muted, paused: a.paused, ready: a.readyState, src: !!a.srcObject, vol: a.volume }));
  }
  R.ice = (S.ice || []).map((s) => [].concat(s.urls).join(' ').replace(/\?.*$/, '')).join(' | ').slice(0, 300);
  send({ type: 'diag', report: R });
  return R;
}
async function diagModal() {
  modal(`<div class="m-title">Проверка связи</div><p class="muted center">Проверяем микрофон, камеру и соединение…</p>`);
  const R = await runDiag();
  const ok = (b) => (b ? '✅' : '❌');
  const p = R.peers || [];
  const lines = [
    [R.secure && R.hasMedia, 'Защищённый сайт и доступ к устройствам'],
    [String(R.gum.audio).startsWith('OK'), 'Микрофон: ' + R.gum.audio],
    [String(R.gum.video).startsWith('OK'), 'Камера: ' + R.gum.video],
    [R.perm.microphone !== 'denied', 'Разрешение на микрофон: ' + R.perm.microphone],
    [R.audioCtxAfter === 'running', 'Звук в браузере: ' + R.audioCtxAfter],
  ];
  if (p.length) lines.push([p.every((x) => x.conn === 'connected'), `Соединение с игроками: ${p.filter((x) => x.conn === 'connected').length} из ${p.length}`],
    [p.some((x) => x.inA > 0), 'Звук от других приходит'], [p.some((x) => x.outA > 0), 'Твой звук уходит другим']);
  modal(`<div class="m-title">Проверка связи</div>
    <div class="diag-list">${lines.map(([g, t]) => `<div>${ok(g)} <span class="nt">${esc(t)}</span></div>`).join('')}</div>
    <p class="muted small-note">Отчёт отправлен администрации — так мы увидим причину и исправим.</p>
    <button class="btn wide" id="dgSet">Выбрать микрофон и камеру</button>
    <button class="btn ghost wide" data-close style="margin-top:8px">Закрыть</button>`);
  $('#dgSet').onclick = () => mediaSettings();
}
