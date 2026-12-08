// Telegram Mini App. Вне Telegram все функции безопасно ничего не делают.
// Авторизация через initData будет подключена позже (проверка подписи — только на сервере).
export function getTelegram() {
  if (typeof window === 'undefined') return null;
  const wa = window.Telegram?.WebApp;
  return wa && wa.initData !== undefined ? wa : null;
}

export function isInTelegram() {
  const wa = getTelegram();
  return !!(wa && wa.initData);
}

export function initTelegram() {
  const wa = getTelegram();
  if (!wa || !wa.initData) return false;
  try {
    wa.ready();
    wa.expand();
    wa.setHeaderColor?.('#0d0d0f');
    wa.setBackgroundColor?.('#0d0d0f');
  } catch { /* старые клиенты Telegram */ }
  document.documentElement.classList.add('in-telegram');
  return true;
}
