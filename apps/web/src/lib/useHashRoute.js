import { useEffect, useState } from 'react';

// Простой маршрутизатор на hash (#/lab): работает на любом хостинге и внутри Telegram WebView
// без настройки сервера. При росте приложения его можно заменить на react-router.
export function parseHash(hash) {
  const path = String(hash || '').replace(/^#/, '') || '/';
  return path.startsWith('/') ? path : '/' + path;
}

export function useHashRoute() {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const on = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

// '/room/r-1' → { name: 'room', params: { id: 'r-1' } }
export function matchRoute(path) {
  const parts = String(path || '/').split('?')[0].split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
  if (!parts.length) return { name: 'home', params: {} };
  const [head, arg] = parts;
  if (head === 'room' && arg) return { name: 'room', params: { id: arg } };
  if (head === 'shop') return { name: 'shop', params: { category: arg || 'coins' } };
  if (['rooms', 'profile', 'lab'].includes(head)) return { name: head, params: {} };
  return { name: 'notFound', params: {} };
}
