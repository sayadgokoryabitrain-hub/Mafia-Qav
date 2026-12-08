// Аватар без картинок: инициалы на градиенте, цвет стабилен для имени.
// Фото профиля из Telegram подключим вместе с авторизацией (этап 5).
const HUES = [350, 12, 28, 40, 200, 220, 260, 285, 160, 0];

export function hueFor(name = '') {
  let h = 0;
  for (const ch of String(name)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return HUES[h % HUES.length];
}

export function initials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : [...parts[0]].slice(0, 2).join('')).toUpperCase();
}

export function Avatar({ name, size = 44, vip = false, status, dim = false }) {
  const hue = hueFor(name);
  return (
    <span
      className={'avatar' + (vip ? ' avatar--vip' : '') + (dim ? ' avatar--dim' : '')}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38), '--hue': hue }}
      aria-hidden="true"
    >
      <span className="avatar__inner">{initials(name)}</span>
      {status && <span className={'avatar__dot avatar__dot--' + status} />}
    </span>
  );
}
