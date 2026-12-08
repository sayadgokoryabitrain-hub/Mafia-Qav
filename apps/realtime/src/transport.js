'use strict';
// WebSocket-транспорт на библиотеке `ws` (заменила временную самописную реализацию).
// - принимает соединения только на заданном пути (/ws);
// - ограничивает размер сообщения (maxPayload) — защита от мусора;
// - heartbeat: каждые HEARTBEAT_MS шлём ping; если pong не пришёл к следующему циклу,
//   соединение считается мёртвым и закрывается (terminate). Это освобождает «зависшие»
//   сокеты мобильных клиентов и не даёт прокси Railway рвать простаивающие соединения.
const { WebSocketServer } = require('ws');

function attach(server, { path = '/ws', maxPayload = 8 * 1024, heartbeatMs = 25000 } = {}, onConnection) {
  const wss = new WebSocketServer({ noServer: true, maxPayload });

  server.on('upgrade', (req, socket, head) => {
    const url = (req.url || '').split('?')[0];
    if (url !== path) { socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  });

  wss.on('connection', (ws, req) => {
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    ws.on('error', () => {});   // ошибка сокета не должна ронять процесс
    onConnection(wrap(ws), req);
  });

  const timer = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) { ws.terminate(); continue; }
      ws.isAlive = false;
      try { ws.ping(); } catch (e) {}
    }
  }, heartbeatMs);
  timer.unref();

  return {
    clients: () => wss.clients.size,
    close: () => new Promise((ok) => {
      clearInterval(timer);
      for (const ws of wss.clients) ws.terminate();
      wss.close(() => ok());
    }),
  };
}

// Единый интерфейс сокета для сервера: on('message'|'close'), send(str), close().
function wrap(ws) {
  return {
    on(ev, fn) {
      if (ev === 'message') ws.on('message', (data, isBinary) => { if (!isBinary) fn(data.toString('utf8')); });
      else if (ev === 'close') ws.on('close', fn);
    },
    send(str) { if (ws.readyState === ws.OPEN) ws.send(str); },
    close(code = 1000) { try { ws.close(code); } catch (e) {} },
  };
}

module.exports = { attach };
