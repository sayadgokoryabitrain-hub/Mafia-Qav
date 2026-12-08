// Настройки frontend из переменных окружения сборки (Vercel → Environment Variables).
// В браузер попадает всё, что начинается с VITE_, поэтому секретов здесь быть не может.
const env = import.meta.env || {};

export const config = {
  realtimeUrl: (env.VITE_REALTIME_URL || '').trim(),
  enableLab: String(env.VITE_ENABLE_LAB || '').toLowerCase() === 'true',
  links: {
    currentGame: 'https://mafiaqav.fun',
    telegramBot: 'https://t.me/mafiaqavbot',
  },
};
