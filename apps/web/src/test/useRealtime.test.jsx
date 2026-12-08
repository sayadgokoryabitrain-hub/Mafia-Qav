import { describe, it, expect } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useRealtime } from '../lib/useRealtime.js';
import { makeFakeWebSocket } from './fakeWebSocket.js';

describe('useRealtime', () => {
  it('без адреса — ничего не открывает', () => {
    const WS = makeFakeWebSocket();
    const { result } = renderHook(() => useRealtime('', { WebSocketImpl: WS }));
    expect(result.current.client).toBeNull();
    expect(result.current.status).toBeNull();
    expect(WS.sockets).toHaveLength(0);
  });
  it('подключается и закрывает соединение при размонтировании', async () => {
    const WS = makeFakeWebSocket();
    const { result, unmount } = renderHook(() => useRealtime('wss://srv/ws', { hello: () => ({ devId: 'dev_x' }), WebSocketImpl: WS }));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    unmount();
    expect(WS.sockets[0].readyState).toBe(3);
  });
});
