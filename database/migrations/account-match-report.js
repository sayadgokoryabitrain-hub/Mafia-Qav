#!/usr/bin/env node
'use strict';
// Отчёт о совпадениях аккаунтов бота и сайта по Telegram ID. ТОЛЬКО ЧТЕНИЕ:
// исходные файлы не изменяются, ничего не объединяется.
//
// Запуск:
//   node account-match-report.js <mafia_qav_data.json> <mafia_cup/data/db.json> [папка-для-отчёта]
//
// В консоль выводится только сводка без личных данных. Полный отчёт (имена, id) пишется
// в указанную папку — храните его на своём компьютере, НЕ добавляйте в GitHub.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function sha256(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const ts = (v) => { const x = n(v); return x > 1e12 ? x : x * 1000; };   // мс или секунды
const norm = (s) => String(s || '').trim().toLowerCase();

function buildReport(bot, site, now = Date.now()) {
  const botUsers = bot.users || {};
  const siteUsers = Object.values(site.users || {});
  const siteByTg = new Map();
  const dupSiteTg = [];
  for (const u of siteUsers) {
    if (u.tgId == null) continue;
    const k = String(u.tgId);
    if (siteByTg.has(k)) dupSiteTg.push({ tgId: k, siteIds: [siteByTg.get(k).id, u.id] });
    else siteByTg.set(k, u);
  }

  const matches = []; const botOnly = [];
  for (const [tgId, b] of Object.entries(botUsers)) {
    const s = siteByTg.get(String(tgId));
    if (!s) { botOnly.push(tgId); continue; }
    const conflicts = [];
    if (norm(b.name) !== norm(s.name)) conflicts.push('разные имена');
    const botBal = { coins: n(b.coins), gems: n(b.gems) };
    const siteBal = { coins: n(s.coins), diamonds: n(s.diamonds), kozyri: n(s.kozyri) };
    if ((botBal.coins || botBal.gems) && (siteBal.coins || siteBal.diamonds)) conflicts.push('балансы в обеих базах (валюты разные — суммировать нельзя без решения)');
    const botVip = ts(b.vip_until) > now; const siteVip = ts(s.vipUntil) > now;
    if (botVip !== siteVip) conflicts.push('VIP активен только в одной базе');
    if (ts(s.bannedUntil) > now) conflicts.push('бан на сайте');
    if (n(b.paid_usd) > 0 || n(s.donatedUsd) > 0) conflicts.push('есть платежи — проверить вручную');
    if (b.clan && s.clan) conflicts.push('клан в обеих базах');
    matches.push({
      tgId, siteId: s.id, botName: b.name, siteName: s.name,
      bot: { ...botBal, games: n(b.games), wins: n(b.wins), points: n(b.points), paidUsd: n(b.paid_usd) },
      site: { ...siteBal, games: n(s.games), wins: n(s.wins), rating: n(s.rating), donatedUsd: n(s.donatedUsd) },
      conflicts,
    });
  }
  const siteOnlyTg = siteUsers.filter((u) => u.tgId != null && !botUsers[String(u.tgId)]).map((u) => u.id);
  const siteNoTg = siteUsers.filter((u) => u.tgId == null).map((u) => u.id);

  return {
    summary: {
      botUsers: Object.keys(botUsers).length,
      siteUsers: siteUsers.length,
      siteWithTelegram: siteByTg.size + dupSiteTg.length,
      siteWithoutTelegram: siteNoTg.length,
      matchedByTelegramId: matches.length,
      matchedWithConflicts: matches.filter((m) => m.conflicts.length).length,
      botOnly: botOnly.length,
      siteOnlyWithTelegram: siteOnlyTg.length,
      duplicateTelegramIdOnSite: dupSiteTg.length,
      conflictTypes: matches.flatMap((m) => m.conflicts).reduce((a, c) => ((a[c] = (a[c] || 0) + 1), a), {}),
    },
    matches, botOnly, siteOnlyTg, siteNoTg, dupSiteTg,
  };
}

function toMarkdown(r, meta) {
  const L = [];
  L.push('# Отчёт о совпадениях аккаунтов бота и сайта', '');
  L.push(`Создан: ${meta.at}. Только чтение — базы не изменялись, ничего не объединено.`, '');
  L.push(`- База бота: \`${meta.botFile}\` (SHA-256 ${meta.botSha.slice(0, 16)}…)`);
  L.push(`- База сайта: \`${meta.siteFile}\` (SHA-256 ${meta.siteSha.slice(0, 16)}…)`, '');
  L.push('## Сводка', '');
  for (const [k, v] of Object.entries(r.summary)) if (typeof v !== 'object') L.push(`- ${k}: **${v}**`);
  L.push('', '### Типы конфликтов', '');
  for (const [k, v] of Object.entries(r.summary.conflictTypes)) L.push(`- ${k}: ${v}`);
  L.push('', '## Совпадения по Telegram ID', '', '| Telegram ID | Сайт id | Имя в боте | Имя на сайте | Бот: монеты / самоцветы | Сайт: коины / алмазы | Конфликты |', '|---|---|---|---|---|---|---|');
  for (const m of r.matches) L.push(`| ${m.tgId} | ${m.siteId} | ${m.botName || ''} | ${m.siteName || ''} | ${m.bot.coins} / ${m.bot.gems} | ${m.site.coins} / ${m.site.diamonds} | ${m.conflicts.join('; ') || '—'} |`);
  if (r.dupSiteTg.length) { L.push('', '## ⚠️ Один Telegram ID у нескольких аккаунтов сайта', ''); for (const d of r.dupSiteTg) L.push(`- ${d.tgId}: ${d.siteIds.join(', ')}`); }
  L.push('', '## Решения, нужные от владельца', '',
    '1. Объединять ли совпавшие аккаунты, и в какой аккаунт (сайт или бот) переносить данные.',
    '2. Как поступать с балансами: валюты бота (монеты, самоцветы) и сайта (коины, алмазы) разные — нужен курс или раздельное хранение.',
    '3. Аккаунты с платежами — проверка вручную до любого объединения.');
  return L.join('\n') + '\n';
}

if (require.main === module) {
  const [botFile, siteFile, outDir] = process.argv.slice(2);
  if (!botFile || !siteFile) { console.error('Использование: node account-match-report.js <bot.json> <site db.json> [папка]'); process.exit(2); }
  const r = buildReport(JSON.parse(fs.readFileSync(botFile, 'utf8')), JSON.parse(fs.readFileSync(siteFile, 'utf8')));
  console.log(JSON.stringify(r.summary, null, 2));
  if (outDir) {
    const meta = { at: new Date().toISOString(), botFile: path.basename(botFile), siteFile: path.basename(siteFile), botSha: sha256(botFile), siteSha: sha256(siteFile) };
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'account-match-report.md'), toMarkdown(r, meta));
    fs.writeFileSync(path.join(outDir, 'account-match-report.json'), JSON.stringify({ meta, ...r }, null, 2));
    console.error('Полный отчёт: ' + outDir + ' (содержит личные данные — не публиковать)');
  }
}

module.exports = { buildReport, toMarkdown };
