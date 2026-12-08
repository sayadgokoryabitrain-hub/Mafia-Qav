import { useEffect } from 'react';
import { I18nProvider, useI18n } from './i18n/I18nProvider.jsx';
import { DemoProvider, useDemo } from './demo/DemoStore.jsx';
import { Header, BottomNav } from './components/Header.jsx';
import { Toast } from './components/ui.jsx';
import { Home } from './pages/Home.jsx';
import { Rooms } from './pages/Rooms.jsx';
import { Room } from './pages/Room.jsx';
import { Profile } from './pages/Profile.jsx';
import { Shop } from './pages/Shop.jsx';
import { Lab } from './pages/Lab.jsx';
import { useHashRoute, matchRoute } from './lib/useHashRoute.js';
import { useServerHealth } from './lib/useServerHealth.js';
import { initTelegram } from './lib/telegram.js';
import { config as defaultConfig } from './config.js';

function Shell({ config, WebSocketImpl, fetchImpl }) {
  const path = useHashRoute();
  const { name, params } = matchRoute(path);
  const { t } = useI18n();
  const { toast } = useDemo();
  // Главная показывает только доступность сервера (GET /health, без входа и без комнат).
  const status = useServerHealth(name === 'home' ? config.realtimeUrl : '', { fetchImpl });

  useEffect(() => { window.scrollTo?.(0, 0); }, [name, params.id]);

  let page;
  if (name === 'home') page = <Home serverStatus={status} />;
  else if (name === 'rooms') page = <Rooms />;
  else if (name === 'room') page = <Room roomId={params.id} />;
  else if (name === 'profile') page = <Profile />;
  else if (name === 'shop') page = <Shop category={params.category} />;
  else if (name === 'lab') page = config.enableLab ? <Lab realtimeUrl={config.realtimeUrl} WebSocketImpl={WebSocketImpl} /> : <main className="page"><p className="muted">{t('lab.disabled')}</p></main>;
  else page = <main className="page center"><p className="empty">{t('common.notFound')}</p><a className="btn btn--primary" href="#/">{t('nav.home')}</a></main>;

  const active = name === 'room' ? 'rooms' : name;
  const inRoom = name === 'room';
  return (
    <div className={'app' + (inRoom ? ' app--room' : '')}>
      <Header active={active} showLab={config.enableLab} />
      {page}
      {!inRoom && <footer className="footer">{t('footer.demo')}</footer>}
      {!inRoom && <BottomNav active={active} />}
      <Toast toast={toast} />
    </div>
  );
}

export default function App({ config = defaultConfig, initialLang, WebSocketImpl, fetchImpl, demoState }) {
  useEffect(() => { initTelegram(); }, []);
  return (
    <I18nProvider initialLang={initialLang}>
      <DemoProvider initial={demoState}>
        <Shell config={config} WebSocketImpl={WebSocketImpl} fetchImpl={fetchImpl} />
      </DemoProvider>
    </I18nProvider>
  );
}
