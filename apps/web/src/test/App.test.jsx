import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react';
import App from '../App.jsx';

const base = { realtimeUrl: '', enableLab: false, links: { currentGame: 'https://mafiaqav.fun', telegramBot: 'https://t.me/mafiaqavbot' } };
const go = async (hash) => act(async () => { window.location.hash = hash; window.dispatchEvent(new HashChangeEvent('hashchange')); });

describe('главная', () => {
  it('логотип, профиль, баланс, кнопки, комнаты и онлайн', () => {
    render(<App config={base} initialLang="ru" />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Mafia QAV');
    expect(screen.getAllByText('Гость').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('coins')[0]).toHaveTextContent(/12\s?500/);
    expect(screen.getByRole('link', { name: /Играть/ })).toHaveAttribute('href', '#/room/r-classic');
    expect(screen.getByRole('button', { name: /Создать комнату/ })).toBeInTheDocument();
    expect(screen.getAllByTestId('room-card').length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText('Онлайн')).toBeInTheDocument();
    expect(screen.getByTestId('server-status')).toHaveTextContent('не подключён');
  });

  it('навигация по всем экранам', async () => {
    render(<App config={base} initialLang="ru" />);
    const nav = screen.getAllByRole('navigation', { name: 'Навигация' })[0];
    for (const [name, title] of [['Комнаты', 'Комнаты'], ['Магазин', 'Магазин'], ['Профиль', 'Гость']]) {
      expect(within(nav).getByRole('link', { name })).toBeInTheDocument();
      await go(within(nav).getByRole('link', { name }).getAttribute('href'));
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(title);
    }
    await go('#/nope');
    expect(screen.getByText('Страница не найдена')).toBeInTheDocument();
  });

  it('создание комнаты открывает комнату, где игрок — ведущий', async () => {
    render(<App config={base} initialLang="ru" />);
    fireEvent.click(screen.getByRole('button', { name: /Создать комнату/ }));
    fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'Тест-стол' } });
    fireEvent.click(screen.getByRole('button', { name: 'Создать' }));
    await waitFor(() => expect(window.location.hash).toMatch(/^#\/room\/my-/));
    await act(async () => { window.dispatchEvent(new HashChangeEvent('hashchange')); });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Тест-стол');
    expect(screen.getByText('Вы ведущий')).toBeInTheDocument();
    expect(screen.getByTestId('host-panel')).toBeInTheDocument();
  });

  it('переключение языка, страница теста выключена без VITE_ENABLE_LAB', async () => {
    render(<App config={base} initialLang="ru" />);
    fireEvent.click(screen.getAllByRole('button', { name: 'EN' })[0]);
    expect(screen.getByRole('link', { name: /Play/ })).toBeInTheDocument();
    expect(localStorage.getItem('mqav.lang')).toBe('en');
    fireEvent.click(screen.getAllByRole('button', { name: 'HY' })[0]);
    expect(document.documentElement.lang).toBe('hy');
    expect(screen.getByRole('link', { name: /Խաղալ/ })).toBeInTheDocument();
    await go('#/lab');
    expect(screen.getByText('Страница отключена в этой среде.')).toBeInTheDocument();
  });

  it('статус сервера через /health', async () => {
    const ok = async () => ({ ok: true, json: async () => ({ ok: true, status: 'ready' }) });
    render(<App config={{ ...base, realtimeUrl: 'wss://srv/ws' }} initialLang="ru" fetchImpl={ok} />);
    await waitFor(() => expect(screen.getByTestId('server-status')).toHaveTextContent('онлайн'));
  });
});

describe('игровая комната', () => {
  it('12 мест, таймер, чат, ведущий-демо и старт игры', async () => {
    window.location.hash = '#/room/r-classic';
    render(<App config={base} initialLang="ru" />);
    expect(screen.getAllByTestId('seat')).toHaveLength(12);
    expect(screen.getByTestId('phase')).toHaveTextContent('Сбор игроков');
    expect(screen.getByTestId('timer')).toHaveTextContent(/0:1\d/);
    expect(screen.getAllByText(/Гость/).length).toBeGreaterThan(0);

    const input = screen.getByPlaceholderText('Сообщение…');
    fireEvent.change(input, { target: { value: 'Всем удачи' } });
    fireEvent.click(screen.getByRole('button', { name: 'Отправить' }));
    expect(within(screen.getByTestId('chat')).getByText('Всем удачи')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Панель ведущего (демо)'));
    fireEvent.click(within(screen.getByTestId('action-bar')).getByRole('button', { name: /Начать игру/ }));
    expect(screen.getByTestId('phase')).toHaveTextContent('Ночь');
    expect(screen.getByText(/Ваша роль/)).toBeInTheDocument();

    fireEvent.click(within(screen.getByTestId('host-panel')).getByRole('button', { name: /Пауза/ }));
    expect(within(screen.getByTestId('chat')).getByText('Ведущий поставил паузу')).toBeInTheDocument();
    fireEvent.click(within(screen.getByTestId('host-panel')).getByRole('button', { name: /Продолжить/ }));
    fireEvent.click(within(screen.getByTestId('host-panel')).getByRole('button', { name: /Следующий этап/ }));
    expect(screen.getByTestId('phase')).toHaveTextContent(/День|Игра окончена/);
  });

  it('неизвестная комната — сообщение и ссылка назад', () => {
    window.location.hash = '#/room/nope';
    render(<App config={base} initialLang="ru" />);
    expect(screen.getByText('Комната не найдена')).toBeInTheDocument();
  });
});

describe('профиль и магазин', () => {
  it('профиль: статистика, кошелёк, VIP, смена имени', () => {
    window.location.hash = '#/profile';
    render(<App config={base} initialLang="ru" />);
    expect(screen.getByText('Рейтинг')).toBeInTheDocument();
    expect(screen.getByText('Побед')).toBeInTheDocument();
    expect(screen.getByText('Поражений')).toBeInTheDocument();
    expect(screen.getByText('Не активен')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Изменить имя' }));
    fireEvent.change(screen.getByLabelText('Имя'), { target: { value: 'Саят' } });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Саят');
  });

  it('магазин: категории и демо-покупка VIP за алмазы', async () => {
    window.location.hash = '#/shop/vip';
    render(<App config={base} initialLang="ru" />);
    expect(screen.getByText(/Демо-режим/)).toBeInTheDocument();
    expect(screen.getAllByTestId('product')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'Купить: VIP на 7 дн.' }));
    expect(screen.getByRole('dialog', { name: 'Демо-покупка' })).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('confirm-buy'));
    expect(screen.getAllByTestId('diamonds')[0]).toHaveTextContent('25');
    expect(screen.getByText('У вас есть VIP')).toBeInTheDocument();
    await go('#/shop/coins');
    fireEvent.click(screen.getByRole('button', { name: /Купить: 65\s?000 монет/ }));
    fireEvent.click(screen.getByTestId('confirm-buy'));
    expect(screen.getByText(/Недостаточно алмазов/)).toBeInTheDocument();
  });
});
