import { useEffect, useMemo, useState } from 'react';
import { createRealtimeClient, STATUS } from './realtime.js';

// Подключение к realtime-серверу на время жизни компонента.
// Без адреса сервера возвращает status = null («не подключён») и ничего не открывает.
export function useRealtime(url, { hello, autoConnect = true, WebSocketImpl } = {}) {
  const client = useMemo(
    () => (url ? createRealtimeClient({ url, hello, WebSocketImpl }) : null),
    // hello намеренно не в зависимостях: он читается при каждом подключении
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [url, WebSocketImpl],
  );
  const [status, setStatus] = useState(client ? STATUS.IDLE : null);

  useEffect(() => {
    if (!client) { setStatus(null); return undefined; }
    const off = client.on('status', setStatus);
    if (autoConnect) client.connect();
    return () => { off(); client.disconnect(); };
  }, [client, autoConnect]);

  return { client, status };
}
