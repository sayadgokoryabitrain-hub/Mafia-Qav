'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const net = require('net');
const crypto = require('crypto');
const transport = require('../src/transport');

async function server(opts) {
  const srv = http.createServer();
  const got = [];
  const t = transport.attach(srv, opts, (sock) => sock.on('message', (m) => { got.push(m); sock.send('echo:' + m); }));
  await new Promise((ok) => srv.listen(0, ok));
  return { port: srv.address().port, got, t, close: async () => { await t.close(); await new Promise((ok) => srv.close(ok)); } };
}

test('эхо через ws и закрытие при превышении maxPayload', async () => {
  const s = await server({ path: '/ws', maxPayload: 100 });
  const c = new WebSocket(`ws://127.0.0.1:${s.port}/ws`);
  await new Promise((ok) => (c.onopen = ok));
  const echo = new Promise((ok) => (c.onmessage = (e) => ok(e.data)));
  c.send('hi');
  assert.equal(await echo, 'echo:hi');
  const closed = new Promise((ok) => (c.onclose = (e) => ok(e.code)));
  c.send('x'.repeat(500));
  assert.equal(await closed, 1009);   // Message Too Big
  await s.close();
});

test('неверный путь отклоняется', async () => {
  const s = await server({ path: '/ws' });
  const c = new WebSocket(`ws://127.0.0.1:${s.port}/other`);
  const res = await new Promise((ok) => { c.onopen = () => ok('open'); c.onerror = () => ok('error'); });
  assert.equal(res, 'error');
  await s.close();
});

test('heartbeat закрывает соединение, которое не отвечает на ping', async () => {
  const s = await server({ path: '/ws', heartbeatMs: 100 });
  // «Немой» клиент: делает рукопожатие и больше ничего не отвечает (как зависший телефон).
  const sock = net.connect(s.port, '127.0.0.1');
  const key = crypto.randomBytes(16).toString('base64');
  sock.write(`GET /ws HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`);
  await new Promise((ok) => sock.once('data', ok));
  assert.equal(s.t.clients(), 1);
  try {
    await new Promise((ok, no) => { sock.on('close', ok); setTimeout(() => no(new Error('не закрыто')), 2000); });   // сервер сам закрыл через 2 цикла
    for (let i = 0; i < 20 && s.t.clients() > 0; i++) await new Promise((ok) => setTimeout(ok, 10));
    assert.equal(s.t.clients(), 0);
  } finally {
    sock.destroy();
    await s.close();
  }
});
