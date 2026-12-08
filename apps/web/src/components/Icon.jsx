// Набор иконок (inline SVG, без внешних файлов). Цвет — currentColor.
const P = {
  home: 'M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  play: 'M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z',
  shop: 'M4 7h16l-1.2 12.2a2 2 0 0 1-2 1.8H7.2a2 2 0 0 1-2-1.8zM8.5 7V6a3.5 3.5 0 0 1 7 0v1',
  user: 'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm-8 9c.6-4 3.9-6.5 8-6.5s7.4 2.5 8 6.5',
  plus: 'M12 5v14M5 12h14',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 9c.5-3.5 3.3-6 7-6s6.5 2.5 7 6M16 3.5a4 4 0 0 1 0 7.5M18.5 14c2 .8 3.3 3 3.5 6',
  chat: 'M4 5h16v11H9l-5 4z',
  send: 'M4 12 20 4l-6 16-2.5-6.5z',
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'M5 12.5 10 17l9-10',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  camera: 'M3 7h12v10H3zM15 10l6-3v10l-6-3',
  pause: 'M8 5v14M16 5v14',
  skip: 'M6 5v14l9-7zM18 5v14',
  timer: 'M12 8v5l3 2M9 2h6M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16z',
  micOff: 'M9 9v2a3 3 0 0 0 5 2.2M15 11V6a3 3 0 0 0-5.8-1M5 11a7 7 0 0 0 11.5 5.3M19 11a7 7 0 0 1-.6 2.8M12 18v3M3 3l18 18',
  kick: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  vote: 'M4 12l4 4 8-9M14 19h6',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  trophy: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1.5 4.5 3.5 5M17 6h3c0 3-1.5 4.5-3.5 5M12 14v4M8 21h8',
  refresh: 'M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16M20 20v-4h-4',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  menu: 'M4 7h16M4 12h16M4 17h16',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z',
};

const FILLED = { coin: true, diamond: true, crown: true };

export function Icon({ name, size = 20, className = '', title }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', className: 'icon ' + className, 'aria-hidden': title ? undefined : true, role: title ? 'img' : undefined };
  if (FILLED[name]) {
    return (
      <svg {...common}>
        {title && <title>{title}</title>}
        {name === 'coin' && (<><circle cx="12" cy="12" r="9" fill="#e8b94a" /><circle cx="12" cy="12" r="6.4" fill="none" stroke="#a87a1e" strokeWidth="1.4" /><path d="M10 9.5h3a1.5 1.5 0 0 1 0 3h-2a1.5 1.5 0 0 0 0 3h3M12 8v1.5M12 15.5V17" stroke="#7a560f" strokeWidth="1.4" fill="none" strokeLinecap="round" /></>)}
        {name === 'diamond' && (<><path d="M7 4h10l4 5-9 11L3 9z" fill="#6fd3ff" /><path d="M3 9h18M9 4l3 16 3-16M7 4l2 5h6l2-5" stroke="#1d6f94" strokeWidth="1" fill="none" /></>)}
        {name === 'crown' && (<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="#e8b94a" stroke="#a87a1e" strokeWidth="1" strokeLinejoin="round" />)}
      </svg>
    );
  }
  return (
    <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      {title && <title>{title}</title>}
      <path d={P[name] || P.star} />
    </svg>
  );
}
