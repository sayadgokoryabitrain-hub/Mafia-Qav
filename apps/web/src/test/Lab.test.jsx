import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from '../App.jsx';
import { makeFakeWebSocket } from './fakeWebSocket.js';

describe('страница «Тест соединения»', () => {
  it('подключение, создание комнаты, вход и состояние комнаты', async () => {
    window.location.hash = '#/lab';
    const WS = makeFakeWebSocket();
    const config = { realtimeUrl: 'wss://srv/ws', enableLab: true, links: { currentGame: '#', telegramBot: '#' } };
    render(<App config={config} initialLang="ru" WebSocketImpl={WS} fetchImpl={async () => ({ ok: false })} />);

    const id = screen.getByLabelText('Тестовый ID');
    fireEvent.change(id, { target: { value: 'dev_tester' } });
    fireEvent.click(screen.getByRole('button', { name: 'Подключиться' }));
    await waitFor(() => expect(screen.getByTestId('server-status')).toHaveTextContent('онлайн'));
    expect(WS.sockets[0].url).toBe('wss://srv/ws');

    fireEvent.click(screen.getByRole('button', { name: 'Создать комнату' }));
    await waitFor(() => expect(screen.getByLabelText('ID комнаты')).toHaveValue('r1'));
    fireEvent.click(screen.getByRole('button', { name: 'Войти' }));
    await waitFor(() => expect(screen.getByText('dev_tester')).toBeInTheDocument());
    expect(screen.getByTestId('lab-log')).toHaveTextContent('join: ok');

    fireEvent.click(screen.getByRole('button', { name: 'Отключиться' }));
    await waitFor(() => expect(screen.getByTestId('server-status')).toHaveTextContent('нет связи'));
  });
});
