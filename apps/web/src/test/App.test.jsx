import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import App from '../App.jsx';

const base = { realtimeUrl: '', enableLab: false, links: { currentGame: 'https://mafiaqav.fun', telegramBot: 'https://t.me/mafiaqavbot' } };

describe('главная страница', () => {
  it('показывает заголовок, режимы и ссылки', () => {
    render(<App config={base} initialLang="ru" />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Mafia QAV');
    expect(screen.getByText('Мафия')).toBeInTheDocument();
    expect(screen.getByText('Дурак')).toBeInTheDocument();
    expect(screen.getByText('Три в ряд')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Играть сейчас' })).toHaveAttribute('href', 'https://mafiaqav.fun');
    expect(screen.getByRole('link', { name: 'Открыть в Telegram' })).toHaveAttribute('href', 'https://t.me/mafiaqavbot');
  });

  it('переключение языка RU → HY → EN и сохранение выбора', () => {
    render(<App config={base} initialLang="ru" />);
    fireEvent.click(screen.getByRole('button', { name: 'HY' }));
    expect(screen.getByText('Դուռակ')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('hy');
    fireEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByRole('link', { name: 'Play now' })).toBeInTheDocument();
    expect(localStorage.getItem('mqav.lang')).toBe('en');
  });

  it('без адреса сервера — «не подключён»', () => {
    render(<App config={base} initialLang="ru" />);
    expect(screen.getByTestId('server-status')).toHaveTextContent('не подключён');
  });

  it('сервер отвечает /health ready — «онлайн»; ошибка — «нет связи»', async () => {
    const ok = async () => ({ ok: true, json: async () => ({ ok: true, status: 'ready' }) });
    const { unmount } = render(<App config={{ ...base, realtimeUrl: 'wss://srv/ws' }} initialLang="ru" fetchImpl={ok} />);
    await waitFor(() => expect(screen.getByTestId('server-status')).toHaveTextContent('онлайн'));
    unmount();
    const fail = async () => { throw new Error('net'); };
    render(<App config={{ ...base, realtimeUrl: 'wss://srv/ws' }} initialLang="ru" fetchImpl={fail} />);
    await waitFor(() => expect(screen.getByTestId('server-status')).toHaveTextContent('нет связи'));
  });

  it('страница теста отключена, если VITE_ENABLE_LAB не включён', async () => {
    window.location.hash = '#/lab';
    render(<App config={base} initialLang="ru" />);
    expect(screen.getByText('Страница отключена в этой среде.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Тест соединения' })).toBeNull();
    await act(async () => { window.location.hash = '#/'; window.dispatchEvent(new HashChangeEvent('hashchange')); });
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });
});
