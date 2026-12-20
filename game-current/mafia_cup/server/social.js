// Mafia QAV — «Соцсеть»: новости (посты), сторис на 24 часа, подписки.
// Подключается из server.js: require('./social').install(ctx). Все данные — в той же базе db.json.
'use strict';
const fs = require('fs');
const path = require('path');

const LIMITS = {
  postsPerDay: 3, storiesPerDay: 3, commentsPerDay: 40,
  text: 500, comment: 300, storyText: 140,
  imgBytes: 400 * 1024, maxPosts: 3000, maxPinned: 3, hideAfterReports: 3, maxFollowing: 2000,
  storyMs: 24 * 3600000,
};
const STORY_BGS = ['red', 'night', 'gold', 'green', 'purple', 'blue'];

function install(ctx) {
  const { db, save, send, sendTo, sendMe, handlers, publicCard, isAdmin, can, roleOf, isStaff, clean, rid, now, dayKey, DATA_DIR, staffLog, clients } = ctx;
  const MEDIA_DIR = path.join(DATA_DIR, 'posts');
  fs.mkdirSync(MEDIA_DIR, { recursive: true });
  db.posts = db.posts || [];
  db.stories = db.stories || [];
  db.verifyReq = db.verifyReq || [];   // заявки на «официальную галочку»: {uid, text, t}
  const F = (u) => (Array.isArray(u.following) ? u.following : (u.following = []));   // подписки игрока (у новых аккаунтов поля ещё нет)
  for (const u of Object.values(db.users)) F(u);

  // подписчики: id → Set(id тех, кто подписан)
  const followers = new Map();
  const fset = (id) => followers.get(id) || (followers.set(id, new Set()), followers.get(id));
  for (const u of Object.values(db.users)) for (const t of F(u)) if (db.users[t]) fset(t).add(u.id);

  const isBannedUser = (u) => !u || u.bannedUntil === -1 || u.bannedUntil > now();
  const moderator = (u) => can(u, 'warn');
  const pinner = (u) => isAdmin(u) || roleOf(u) === 'head';
  const verifier = (u) => isAdmin(u) || roleOf(u) === 'head';   // кто выдаёт официальную галочку
  const SL = (s) => (Array.isArray(s.likes) ? s.likes : (s.likes = []));   // лайки сторис
  const unlimited = (u) => isStaff(u);
  const mediaUrl = (f) => (f ? '/pm/' + f : null);

  function dropMedia(f) { if (f && /^[a-z0-9_]+\.(jpg|webp)$/.test(f)) fs.unlink(path.join(MEDIA_DIR, f), () => {}); }

  // картинка из браузера: уже сжата там; здесь проверяем формат и размер
  function saveImage(dataUrl, owner) {
    const mm = /^data:image\/(jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
    if (!mm) return { error: 'Нужна картинка JPG или WEBP' };
    const buf = Buffer.from(mm[2], 'base64');
    const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isWebp = buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP';
    if (!(isJpg || isWebp) || buf.length < 500) return { error: 'Нужна картинка JPG или WEBP' };
    if (buf.length > LIMITS.imgBytes) return { error: 'Картинка слишком большая' };
    const file = `${owner}_${rid(5)}.${isJpg ? 'jpg' : 'webp'}`;
    fs.writeFileSync(path.join(MEDIA_DIR, file), buf);
    return { file };
  }

  function dayCount(u, key) {
    const d = dayKey();
    if (!u.soc || u.soc.day !== d) u.soc = { day: d, posts: 0, stories: 0, comments: 0 };
    return u.soc;
  }

  function postView(p, viewer) {
    return {
      id: p.id, author: publicCard(p.uid), text: p.text, img: mediaUrl(p.img), t: p.t,
      likes: p.likes.length, liked: p.likes.includes(viewer.id), comments: p.comments.length,
      pinned: !!p.pinned, hidden: !!p.hidden, mine: p.uid === viewer.id,
      canDel: p.uid === viewer.id || moderator(viewer), canPin: pinner(viewer), canHide: moderator(viewer),
      reported: (p.reports || []).includes(viewer.id), reports: moderator(viewer) ? (p.reports || []).length : 0,
    };
  }
  const visibleTo = (p, viewer) => {
    const a = db.users[p.uid];
    if (!a || isBannedUser(a)) return false;
    if ((viewer.blocked || []).includes(p.uid)) return false;
    return !p.hidden || moderator(viewer) || p.uid === viewer.id;
  };
  const findPost = (id) => db.posts.find((p) => p.id === id);

  function socialOf(viewerId, x) {
    const viewer = db.users[viewerId];
    return {
      followers: fset(x.id).size, following: (F(x) || []).length,
      isFollowing: !!(viewer && (F(viewer) || []).includes(x.id)), followsYou: (F(x) || []).includes(viewerId),
      posts: db.posts.filter((p) => p.uid === x.id && !p.hidden).length,
      hasStory: db.stories.some((s) => s.uid === x.id && now() - s.t < LIMITS.storyMs),
      canVerify: !!(viewer && verifier(viewer) && viewer.id !== x.id),
      verifyPending: !!(viewer && verifier(viewer)) && db.verifyReq.some((r) => r.uid === x.id),
    };
  }

  function storiesFor(viewer) {
    const live = db.stories.filter((s) => now() - s.t < LIMITS.storyMs && db.users[s.uid] && !isBannedUser(db.users[s.uid]) && !(viewer.blocked || []).includes(s.uid));
    const by = new Map();
    for (const s of live) { if (!by.has(s.uid)) by.set(s.uid, []); by.get(s.uid).push(s); }
    const fol = new Set(F(viewer) || []);
    const groups = [...by.entries()].map(([uid, list]) => {
      list.sort((a, b) => a.t - b.t);
      const items = list.map((s) => ({ id: s.id, img: mediaUrl(s.img), text: s.text, bg: s.bg, t: s.t, seen: s.views.includes(viewer.id), views: uid === viewer.id ? s.views.length : undefined,
        liked: SL(s).includes(viewer.id), likes: uid === viewer.id ? SL(s).length : undefined }));
      return { author: publicCard(uid), items, unseen: items.some((i) => !i.seen), mine: uid === viewer.id, fol: fol.has(uid), followers: fset(uid).size, followsYou: F(db.users[uid]).includes(viewer.id), last: list[list.length - 1].t };
    });
    groups.sort((a, b) => (b.mine - a.mine) || (b.unseen - a.unseen) || (b.fol - a.fol) || (b.last - a.last));
    return groups.slice(0, 60);
  }

  function pushFeedPing(author) {
    // онлайн-подписчикам — уведомление о новой публикации
    for (const fid of fset(author.id)) if (clients.has(fid)) sendTo(fid, { type: 'feedPing', name: author.name, id: author.id });
  }

  // уборка: истёкшие сторис и лишние старые посты
  function cleanup() {
    let changed = false;
    const keep = [];
    for (const s of db.stories) { if (now() - s.t < LIMITS.storyMs) keep.push(s); else { dropMedia(s.img); changed = true; } }
    db.stories = keep;
    if (db.posts.length > LIMITS.maxPosts) {
      const extra = db.posts.filter((p) => !p.pinned).slice(LIMITS.maxPosts - 50);
      const ids = new Set(extra.map((p) => p.id));
      extra.forEach((p) => dropMedia(p.img));
      db.posts = db.posts.filter((p) => !ids.has(p.id));
      changed = true;
    }
    if (changed) save();
  }
  cleanup();
  setInterval(cleanup, 10 * 60000);

  Object.assign(handlers, {
    // лента: scope = 'all' | 'following' | 'user'
    feed(sock, m, u) {
      const scope = ['all', 'following', 'user'].includes(m.scope) ? m.scope : 'all';
      const before = Number(m.before) || Infinity;
      let list = db.posts.filter((p) => visibleTo(p, u));
      if (scope === 'following') { const f = new Set(F(u)); f.add(u.id); list = list.filter((p) => f.has(p.uid)); }
      if (scope === 'user') list = list.filter((p) => p.uid === m.uid);
      const pinned = scope === 'all' && before === Infinity ? list.filter((p) => p.pinned) : [];
      const rest = list.filter((p) => !(scope === 'all' && p.pinned) && p.t < before).slice(0, 20);
      const out = [...pinned, ...rest].map((p) => postView(p, u));
      send(sock, { type: 'feed', scope, uid: m.uid || null, posts: out, more: rest.length === 20, append: before !== Infinity, user: scope === 'user' && db.users[m.uid] ? { ...publicCard(m.uid), ...socialOf(u.id, db.users[m.uid]) } : null });
    },

    postCreate(sock, m, u) {
      if (u.mutedUntil && u.mutedUntil > now()) return send(sock, { type: 'error', text: 'У тебя временный запрет на публикации' });
      const c = dayCount(u);
      if (!unlimited(u) && c.posts >= LIMITS.postsPerDay) return send(sock, { type: 'error', text: `Не больше ${LIMITS.postsPerDay} постов в день` });
      const text = String(m.text || '').replace(/[\u0000-\u0008\u000b-\u001f<>]/g, '').trim().slice(0, LIMITS.text);
      let img = null;
      if (m.img) { const r = saveImage(m.img, u.id); if (r.error) return send(sock, { type: 'error', text: r.error }); img = r.file; }
      if (!text && !img) return send(sock, { type: 'error', text: 'Напиши текст или добавь фото' });
      const p = { id: rid(6), uid: u.id, text, img, t: now(), likes: [], comments: [], reports: [], pinned: false, hidden: false };
      db.posts.unshift(p); c.posts += 1; save();
      send(sock, { type: 'postDone', post: postView(p, u) });
      pushFeedPing(u);
    },

    postDelete(sock, m, u) {
      const p = findPost(m.id); if (!p) return;
      if (p.uid !== u.id && !moderator(u)) return;
      dropMedia(p.img);
      db.posts = db.posts.filter((x) => x.id !== p.id);
      if (p.uid !== u.id) { staffLog(u, `удалил пост игрока ${(db.users[p.uid] || {}).name}`); sendTo(p.uid, { type: 'notice', text: 'Модерация удалила твой пост: он нарушал правила.' }); }
      save();
      send(sock, { type: 'postGone', id: p.id });
    },

    postLike(sock, m, u) {
      const p = findPost(m.id); if (!p || !visibleTo(p, u)) return;
      const i = p.likes.indexOf(u.id);
      if (i >= 0) p.likes.splice(i, 1);
      else { p.likes.push(u.id); if (p.uid !== u.id && clients.has(p.uid)) sendTo(p.uid, { type: 'socialNote', text: `${u.name} оценил(а) твой пост ❤️` }); }
      save();
      send(sock, { type: 'post', post: postView(p, u) });
    },

    postComments(sock, m, u) {
      const p = findPost(m.id); if (!p || !visibleTo(p, u)) return;
      send(sock, { type: 'postComments', id: p.id, list: p.comments.filter((c) => db.users[c.uid] && !(u.blocked || []).includes(c.uid)).map((c) => ({ id: c.id, author: publicCard(c.uid), text: c.text, t: c.t, canDel: c.uid === u.id || p.uid === u.id || moderator(u) })) });
    },

    postComment(sock, m, u) {
      const p = findPost(m.id); if (!p || !visibleTo(p, u)) return;
      if (u.mutedUntil && u.mutedUntil > now()) return send(sock, { type: 'error', text: 'У тебя временный запрет на сообщения' });
      if ((db.users[p.uid].blocked || []).includes(u.id)) return send(sock, { type: 'error', text: 'Автор ограничил комментарии для тебя' });
      const c = dayCount(u);
      if (!unlimited(u) && c.comments >= LIMITS.commentsPerDay) return send(sock, { type: 'error', text: 'На сегодня хватит комментариев' });
      const text = clean(m.text, LIMITS.comment);
      if (!text) return;
      p.comments.push({ id: rid(5), uid: u.id, text, t: now() });
      if (p.comments.length > 300) p.comments.shift();
      c.comments += 1; save();
      if (p.uid !== u.id) sendTo(p.uid, { type: 'socialNote', text: `${u.name} прокомментировал(а) твой пост` });
      handlers.postComments(sock, { id: p.id }, u);
      send(sock, { type: 'post', post: postView(p, u) });
    },

    postCommentDelete(sock, m, u) {
      const p = findPost(m.id); if (!p) return;
      const c = p.comments.find((x) => x.id === m.cid); if (!c) return;
      if (!(c.uid === u.id || p.uid === u.id || moderator(u))) return;
      p.comments = p.comments.filter((x) => x.id !== c.id); save();
      handlers.postComments(sock, { id: p.id }, u);
      send(sock, { type: 'post', post: postView(p, u) });
    },

    postReport(sock, m, u) {
      const p = findPost(m.id); if (!p || p.uid === u.id) return;
      p.reports = p.reports || [];
      if (p.reports.includes(u.id)) return send(sock, { type: 'toast', text: 'Жалоба уже отправлена' });
      p.reports.push(u.id);
      if (p.reports.length >= LIMITS.hideAfterReports && !isStaff(db.users[p.uid])) p.hidden = true;
      save();
      for (const [sid] of clients) if (moderator(db.users[sid])) sendTo(sid, { type: 'socialNote', text: `Жалоба на пост игрока ${(db.users[p.uid] || {}).name} — Лента` });
      send(sock, { type: 'toast', text: 'Жалоба отправлена модераторам' });
      send(sock, { type: 'post', post: postView(p, u) });
    },

    postPin(sock, m, u) {
      if (!pinner(u)) return;
      const p = findPost(m.id); if (!p) return;
      if (!p.pinned && db.posts.filter((x) => x.pinned).length >= LIMITS.maxPinned) return send(sock, { type: 'error', text: `Закрепить можно не больше ${LIMITS.maxPinned} постов` });
      p.pinned = !p.pinned; save();
      send(sock, { type: 'post', post: postView(p, u) });
      send(sock, { type: 'toast', text: p.pinned ? 'Пост закреплён вверху ленты' : 'Пост откреплён' });
    },

    postHide(sock, m, u) {
      if (!moderator(u)) return;
      const p = findPost(m.id); if (!p) return;
      p.hidden = !p.hidden; if (!p.hidden) p.reports = [];
      staffLog(u, `${p.hidden ? 'скрыл' : 'вернул'} пост игрока ${(db.users[p.uid] || {}).name}`);
      save();
      send(sock, { type: 'post', post: postView(p, u) });
    },

    // ---------- Сторис ----------
    stories(sock, m, u) { send(sock, { type: 'stories', groups: storiesFor(u) }); },

    storyCreate(sock, m, u) {
      if (u.mutedUntil && u.mutedUntil > now()) return send(sock, { type: 'error', text: 'У тебя временный запрет на публикации' });
      const c = dayCount(u);
      if (!unlimited(u) && c.stories >= LIMITS.storiesPerDay) return send(sock, { type: 'error', text: `Не больше ${LIMITS.storiesPerDay} сторис в день` });
      const text = clean(m.text, LIMITS.storyText);
      let img = null;
      if (m.img) { const r = saveImage(m.img, u.id); if (r.error) return send(sock, { type: 'error', text: r.error }); img = r.file; }
      if (!text && !img) return send(sock, { type: 'error', text: 'Добавь фото или текст' });
      const bg = STORY_BGS.includes(m.bg) ? m.bg : 'red';
      db.stories.push({ id: rid(6), uid: u.id, img, text, bg, t: now(), views: [] });
      c.stories += 1; save();
      send(sock, { type: 'toast', text: 'Сторис опубликована на 24 часа' });
      handlers.stories(sock, {}, u);
      pushFeedPing(u);
    },

    storyView(sock, m, u) {
      const s = db.stories.find((x) => x.id === m.id); if (!s || s.uid === u.id) return;
      if (!s.views.includes(u.id)) { s.views.push(u.id); save(); }
    },

    storyViewers(sock, m, u) {
      const s = db.stories.find((x) => x.id === m.id); if (!s || (s.uid !== u.id && !moderator(u))) return;
      const likes = SL(s);
      const ids = [...new Set([...s.views, ...likes])].filter((id) => db.users[id]);
      const list = ids.slice(-200).reverse().map((id) => ({ ...publicCard(id), liked: likes.includes(id) }));
      list.sort((a, b) => b.liked - a.liked);
      send(sock, { type: 'storyViewers', id: s.id, likes: likes.length, list });
    },

    // лайк сторис (повторное нажатие — снять)
    storyLike(sock, m, u) {
      const s = db.stories.find((x) => x.id === m.id);
      if (!s || s.uid === u.id || now() - s.t >= LIMITS.storyMs) return;
      const likes = SL(s), i = likes.indexOf(u.id);
      if (i >= 0) likes.splice(i, 1);
      else {
        likes.push(u.id);
        if (!s.views.includes(u.id)) s.views.push(u.id);
        if (!s.notified) s.notified = [];
        if (!s.notified.includes(u.id)) { s.notified.push(u.id); sendTo(s.uid, { type: 'socialNote', text: `❤️ ${u.name} оценил(а) твою сторис` }); }
      }
      save();
      send(sock, { type: 'storyLiked', id: s.id, liked: i < 0 });
    },

    // ---------- Официальная галочка ----------
    verifyRequest(sock, m, u) {
      if (u.verified) return send(sock, { type: 'error', text: 'У тебя уже есть официальная галочка' });
      if (db.verifyReq.some((r) => r.uid === u.id)) return send(sock, { type: 'error', text: 'Заявка уже на рассмотрении' });
      if (u.verifyRejT && now() - u.verifyRejT < 7 * 86400000) return send(sock, { type: 'error', text: 'Новую заявку можно подать через 7 дней после отказа' });
      const text = clean(m.text, 300);
      if (!text || text.length < 10) return send(sock, { type: 'error', text: 'Напиши, почему твой аккаунт официальный (хотя бы 10 символов)' });
      db.verifyReq.push({ uid: u.id, text, t: now() });
      save();
      send(sock, { type: 'toast', text: 'Заявка отправлена администрации' });
      sendMe(u.id);
      for (const x of Object.values(db.users)) if (verifier(x) && clients.has(x.id)) sendTo(x.id, { type: 'socialNote', text: `☑️ Новая заявка на галочку: ${u.name}` });
    },
    verifyList(sock, m, u) {
      if (!verifier(u)) return;
      const reqs = db.verifyReq.filter((r) => db.users[r.uid]).map((r) => ({ ...publicCard(r.uid), text: r.text, t: r.t, followers: fset(r.uid).size }));
      const verified = Object.values(db.users).filter((x) => x.verified).map((x) => ({ ...publicCard(x.id), followers: fset(x.id).size, vt: x.verifiedT || 0 }));
      send(sock, { type: 'verifyList', reqs, verified });
    },
    verifySet(sock, m, u) {
      if (!verifier(u)) return send(sock, { type: 'error', text: 'Нет прав' });
      const x = db.users[m.id]; if (!x) return;
      const on = !!m.on, had = db.verifyReq.some((r) => r.uid === x.id);
      db.verifyReq = db.verifyReq.filter((r) => r.uid !== x.id);
      if (on) {
        x.verified = true; x.verifiedT = now(); x.verifiedBy = u.id; delete x.verifyRejT;
        staffLog(u, `выдал официальную галочку игроку ${x.name}`);
        sendTo(x.id, { type: 'socialNote', text: '☑️ Администрация подтвердила: твой аккаунт теперь официальный!' });
      } else if (x.verified) {
        delete x.verified; delete x.verifiedT; delete x.verifiedBy;
        staffLog(u, `снял официальную галочку с игрока ${x.name}`);
        sendTo(x.id, { type: 'socialNote', text: 'Официальная галочка снята администрацией' });
      } else if (had) {
        x.verifyRejT = now();
        staffLog(u, `отклонил заявку на галочку игрока ${x.name}`);
        sendTo(x.id, { type: 'socialNote', text: 'Заявка на официальную галочку отклонена' });
      }
      save();
      sendMe(x.id);
      send(sock, { type: 'toast', text: on ? 'Галочка выдана' : had ? 'Заявка отклонена' : 'Галочка снята' });
      send(sock, { type: 'social', id: x.id, ...publicCard(x.id), ...socialOf(u.id, x), quiet: true });
      handlers.verifyList(sock, {}, u);
    },

    storyDelete(sock, m, u) {
      const s = db.stories.find((x) => x.id === m.id); if (!s) return;
      if (s.uid !== u.id && !moderator(u)) return;
      dropMedia(s.img);
      db.stories = db.stories.filter((x) => x.id !== s.id);
      if (s.uid !== u.id) staffLog(u, `удалил сторис игрока ${(db.users[s.uid] || {}).name}`);
      save();
      send(sock, { type: 'toast', text: 'Сторис удалена' });
      handlers.stories(sock, {}, u);
    },

    // ---------- Подписки ----------
    follow(sock, m, u) {
      const x = db.users[m.id]; if (!x || x.id === u.id) return;
      if ((x.blocked || []).includes(u.id)) return send(sock, { type: 'error', text: 'Игрок ограничил подписку' });
      if (!F(u).includes(x.id)) {
        if (F(u).length >= LIMITS.maxFollowing) return send(sock, { type: 'error', text: 'Слишком много подписок' });
        F(u).push(x.id); fset(x.id).add(u.id); save();
        sendTo(x.id, { type: 'socialNote', text: `${u.name} подписался(-ась) на тебя` });
      }
      send(sock, { type: 'social', id: x.id, ...socialOf(u.id, x) });
      sendMe(u.id);
    },
    unfollow(sock, m, u) {
      const x = db.users[m.id]; if (!x) return;
      u.following = F(u).filter((f) => f !== x.id); fset(x.id).delete(u.id); save();
      send(sock, { type: 'social', id: x.id, ...socialOf(u.id, x) });
      sendMe(u.id);
    },
    followList(sock, m, u) {
      const x = db.users[m.id]; if (!x) return;
      const ids = m.kind === 'following' ? F(x) : [...fset(x.id)];
      send(sock, { type: 'followList', id: x.id, kind: m.kind === 'following' ? 'following' : 'followers', list: ids.filter((id) => db.users[id]).slice(0, 300).map((id) => ({ ...publicCard(id), isFollowing: F(u).includes(id) })) });
    },
  });

  // при удалении аккаунта — убрать его посты, сторис, лайки, подписки
  function onDelete(id) {
    for (const p of db.posts) if (p.uid === id) dropMedia(p.img);
    db.posts = db.posts.filter((p) => p.uid !== id);
    db.verifyReq = db.verifyReq.filter((r) => r.uid !== id);
    for (const s of db.stories) if (Array.isArray(s.likes)) s.likes = s.likes.filter((x) => x !== id);
    for (const p of db.posts) { p.likes = p.likes.filter((x) => x !== id); p.comments = p.comments.filter((c) => c.uid !== id); }
    for (const s of db.stories) if (s.uid === id) dropMedia(s.img);
    db.stories = db.stories.filter((s) => s.uid !== id);
    for (const x of Object.values(db.users)) x.following = F(x).filter((f) => f !== id);
    followers.delete(id); for (const set of followers.values()) set.delete(id);
  }

  // раздача картинок постов и сторис: /pm/<файл>
  function media(p, res) {
    const f = p.slice(4);
    if (!/^[a-z0-9_]+\.(jpg|webp)$/.test(f)) { res.writeHead(404); return res.end(); }
    fs.readFile(path.join(MEDIA_DIR, f), (err, data) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': f.endsWith('.jpg') ? 'image/jpeg' : 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable' });
      res.end(data);
    });
  }

  const verifyPendingOf = (id) => db.verifyReq.some((r) => r.uid === id);
  return { socialOf, onDelete, media, verifyPendingOf };
}

module.exports = { install, LIMITS };
