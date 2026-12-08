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
