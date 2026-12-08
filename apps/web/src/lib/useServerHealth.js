import { useEffect, useState } from 'react';
import { STATUS } from './realtime.js';

// wss://host/ws → https://host/health
export function healthUrlFrom(wsUrl) {
  if (!wsUrl) return '';
  try {
    const u = new URL(wsUrl);
    u.protocol = u.protocol === 'wss:' ? 'https:' : u.protocol === 'ws:' ? 'http:' : u.protocol;
    u.pathname = u.pathname.replace(/\/ws\/?$/, '') + '/health';
    u.search = ''; u.hash = '';
    return u.toString().replace(/([^:]\/)\/+/g, '$1');
  } catch { return ''; }
}

// Индикатор доступности сервера для главной страницы: GET /health раз в intervalMs.
// Не открывает WebSocket и не требует входа.
export function useServerHealth(wsUrl, { intervalMs = 30000, fetchImpl = globalThis.fetch } = {}) {
  const url = healthUrlFrom(wsUrl);
  const [status, setStatus] = useState(url ? STATUS.CONNECTING : null);

  useEffect(() => {
    if (!url || !fetchImpl) { setStatus(null); return undefined; }
    let alive = true; let timer = null;
    const check = async () => {
      try {
        const res = await fetchImpl(url, { cache: 'no-store' });
        const body = res.ok ? await res.json() : null;
        if (!alive) return;
        setStatus(body && body.ok ? (body.status === 'ready' ? STATUS.READY : STATUS.CONNECTING) : STATUS.OFFLINE);
      } catch {
        if (alive) setStatus(STATUS.OFFLINE);
      }
      if (alive) timer = setTimeout(check, intervalMs);
    };
    check();
    return () => { alive = false; clearTimeout(timer); };
  }, [url, intervalMs, fetchImpl]);

  return status;
}
