import { useEffect } from 'react';
import { I18nProvider, useI18n } from './i18n/I18nProvider.jsx';
import { Header } from './components/Header.jsx';
import { Home } from './pages/Home.jsx';
import { Lab } from './pages/Lab.jsx';
import { useHashRoute } from './lib/useHashRoute.js';
import { useServerHealth } from './lib/useServerHealth.js';
import { initTelegram } from './lib/telegram.js';
import { config as defaultConfig } from './config.js';

function Shell({ config, WebSocketImpl, fetchImpl }) {
  const route = useHashRoute();
  const { t } = useI18n();
  // Главная страница только показывает, доступен ли сервер (GET /health, без входа и без комнат).
  const status = useServerHealth(route === '/' ? config.realtimeUrl : '', { fetchImpl });

  let page;
  if (route === '/lab') page = config.enableLab ? <Lab realtimeUrl={config.realtimeUrl} WebSocketImpl={WebSocketImpl} /> : <main className="page"><p className="muted">{t('lab.disabled')}</p></main>;
  else page = <Home serverStatus={status} />;

  return (
    <div className="app">
      <Header route={route} showLab={config.enableLab} />
      {page}
      <footer className="footer">© {new Date().getFullYear()} {t('footer.rights')}</footer>
    </div>
  );
}

export default function App({ config = defaultConfig, initialLang, WebSocketImpl, fetchImpl }) {
  useEffect(() => { initTelegram(); }, []);
  return (
    <I18nProvider initialLang={initialLang}>
      <Shell config={config} WebSocketImpl={WebSocketImpl} fetchImpl={fetchImpl} />
    </I18nProvider>
  );
}
