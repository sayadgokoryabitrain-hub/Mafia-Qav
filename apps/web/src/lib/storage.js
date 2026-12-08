// localStorage может быть недоступен (приватный режим, некоторые WebView) — не падаем.
export const storage = {
  get(key) { try { return window.localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { window.localStorage.setItem(key, value); } catch { /* игнорируем */ } },
};
