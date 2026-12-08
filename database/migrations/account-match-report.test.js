'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildReport } = require('./account-match-report');

test('совпадения по Telegram ID, конфликты и отсутствие объединения', () => {
  const now = 2e12;
  const bot = { users: { '111': { name: 'Ani', coins: 50, gems: 2 }, '222': { name: 'Bob' } } };
  const site = { users: {
    a: { id: 'a', tgId: 111, name: 'Anna', coins: 10, diamonds: 5 },
    b: { id: 'b', tgId: 333, name: 'Cid' },
    c: { id: 'c', tgId: null, name: 'Dan', login: 'dan' },
    d: { id: 'd', tgId: 333, name: 'Cid2' },
  } };
  const before = JSON.stringify({ bot, site });
  const r = buildReport(bot, site, now);
  assert.equal(r.summary.matchedByTelegramId, 1);
  assert.deepEqual(r.matches[0].conflicts.slice(0, 2), ['разные имена', 'балансы в обеих базах (валюты разные — суммировать нельзя без решения)']);
  assert.equal(r.summary.botOnly, 1);
  assert.equal(r.summary.siteWithoutTelegram, 1);
  assert.equal(r.summary.duplicateTelegramIdOnSite, 1);
  assert.equal(JSON.stringify({ bot, site }), before);   // входные данные не изменены
});
