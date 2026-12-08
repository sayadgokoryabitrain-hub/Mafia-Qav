import { useI18n } from '../i18n/I18nProvider.jsx';
import { STATUS } from '../lib/realtime.js';

const KEY = {
  [STATUS.IDLE]: 'server.connecting',
  [STATUS.CONNECTING]: 'server.connecting',
  [STATUS.READY]: 'server.online',
  [STATUS.OFFLINE]: 'server.offline',
  [STATUS.CLOSED]: 'server.offline',
};

export function ServerStatus({ status }) {
  const { t } = useI18n();
  const state = status ? (status === STATUS.READY ? 'online' : status === STATUS.OFFLINE || status === STATUS.CLOSED ? 'offline' : 'pending') : 'none';
  const label = status ? t(KEY[status]) : t('server.notConfigured');
  return (
    <div className={'status status--' + state} role="status" data-testid="server-status">
      <span className="status__dot" aria-hidden="true" />
      <span>{t('server.title')}: <b>{label}</b></span>
    </div>
  );
}
