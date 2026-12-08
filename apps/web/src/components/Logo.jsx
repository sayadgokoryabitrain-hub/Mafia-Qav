// Векторная эмблема (кубок + красная точка), без внешних файлов.
export function Logo({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="logo">
      <defs>
        <linearGradient id="mq-gold" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f6d77a" />
          <stop offset="1" stopColor="#c9952c" />
        </linearGradient>
      </defs>
      <path d="M18 14h28v8c0 9-6 15-14 15s-14-6-14-15z" fill="url(#mq-gold)" />
      <path d="M18 18h-6c0 7 4 11 9 12M46 18h6c0 7-4 11-9 12" stroke="url(#mq-gold)" strokeWidth="3" fill="none" strokeLinecap="round" />
      <rect x="29" y="37" width="6" height="8" fill="url(#mq-gold)" />
      <rect x="21" y="45" width="22" height="5" rx="2" fill="url(#mq-gold)" />
      <circle cx="32" cy="24" r="4" fill="#c8102e" />
    </svg>
  );
}
