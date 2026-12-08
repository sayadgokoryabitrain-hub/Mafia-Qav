import { describe, it, expect } from 'vitest';
import { applyPurchase, initialDemoState, isVip } from '../demo/DemoStore.jsx';
import { SHOP, DEMO_ROOMS } from '../demo/data.js';
import { matchRoute } from '../lib/useHashRoute.js';
import { filterRooms } from '../pages/Rooms.jsx';
import { quickRoom } from '../pages/Home.jsx';
import { initials, hueFor } from '../components/Avatar.jsx';

describe('демо-магазин', () => {
  it('монеты за алмазы: списание и начисление с бонусом', () => {
    const s = initialDemoState();
    const r = applyPurchase(s, SHOP.coins[1]);
    expect(r.ok).toBe(true);
    expect(r.state.profile.diamonds).toBe(s.profile.diamonds - 50);
    expect(r.state.profile.coins).toBe(s.profile.coins + 6050);
    expect(s.profile.coins).toBe(12500); // исходное состояние не изменено
  });
  it('не хватает алмазов — отказ без изменений', () => {
    const s = initialDemoState();
    const r = applyPurchase(s, SHOP.coins[3]);
    expect(r).toMatchObject({ ok: false, error: 'notEnoughDiamonds' });
    expect(r.state).toBe(s);
  });
  it('алмазы «за деньги» — только демо, VIP продлевается', () => {
    const s = initialDemoState();
    const d = applyPurchase(s, SHOP.diamonds[0]);
    expect(d.state.profile.diamonds).toBe(135);
    expect(d.state.purchases[0].demo).toBe(true);
    const now = Date.UTC(2026, 11, 8);
    const v = applyPurchase(d.state, SHOP.vip[0], now);
    expect(isVip(v.state.profile, now)).toBe(true);
    const v2 = applyPurchase(v.state, SHOP.vip[0], now);
    expect(v2.state.profile.vipUntil - now).toBe(14 * 86400000);
  });
  it('в данных нет реальных платёжных ссылок', () => {
    expect(JSON.stringify(SHOP)).not.toMatch(/https?:|pay|invoice/i);
  });
});

describe('маршруты и списки', () => {
  it('разбор адресов', () => {
    expect(matchRoute('/')).toEqual({ name: 'home', params: {} });
    expect(matchRoute('/room/r-1')).toEqual({ name: 'room', params: { id: 'r-1' } });
    expect(matchRoute('/shop/vip')).toEqual({ name: 'shop', params: { category: 'vip' } });
    expect(matchRoute('/shop')).toEqual({ name: 'shop', params: { category: 'coins' } });
    expect(matchRoute('/profile').name).toBe('profile');
    expect(matchRoute('/zzz').name).toBe('notFound');
  });
  it('фильтр комнат и быстрая игра', () => {
    expect(filterRooms(DEMO_ROOMS, 'vip', '').every((r) => r.vip)).toBe(true);
    expect(filterRooms(DEMO_ROOMS, 'playing', '').every((r) => r.status === 'playing')).toBe(true);
    expect(filterRooms(DEMO_ROOMS, 'all', 'спорт')).toHaveLength(1);
    const q = quickRoom(DEMO_ROOMS);
    expect(q.status).toBe('waiting'); expect(q.vip).toBe(false);
  });
  it('аватар: инициалы и стабильный цвет', () => {
    expect(initials('Арам')).toBe('АР');
    expect(initials('Lilit Hakobyan')).toBe('LH');
    expect(hueFor('Ани')).toBe(hueFor('Ани'));
  });
});
