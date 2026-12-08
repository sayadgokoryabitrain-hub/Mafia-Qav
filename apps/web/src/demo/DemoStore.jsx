import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEMO_PLAYER, DEMO_ROOMS } from './data.js';
import { storage } from '../lib/storage.js';

// Демо-состояние игрока: профиль, баланс, VIP, созданные комнаты.
// Хранится только в localStorage этого браузера. Никаких запросов к серверу и платежей.
const KEY = 'mqav.demo.v1';
const DAY = 86400000;
const Ctx = createContext(null);

function load() {
  try {
    const raw = storage.get(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    return v && v.profile ? v : null;
  } catch { return null; }
}

export function initialDemoState() {
  return { profile: { ...DEMO_PLAYER, stats: { ...DEMO_PLAYER.stats } }, myRooms: [], purchases: [] };
}

// Чистая функция покупки — проверяется тестами.
export function applyPurchase(state, item, now = Date.now()) {
  const p = { ...state.profile };
  const cost = item.price || {};
  if (cost.diamonds && p.diamonds < cost.diamonds) return { ok: false, error: 'notEnoughDiamonds', state };
  if (cost.coins && p.coins < cost.coins) return { ok: false, error: 'notEnoughCoins', state };
  if (cost.diamonds) p.diamonds -= cost.diamonds;
  if (cost.coins) p.coins -= cost.coins;
  const gain = item.amount ? Math.round(item.amount * (1 + (item.bonus || 0) / 100)) : 0;
  if (item.kind === 'coins') p.coins += gain;
  if (item.kind === 'diamonds') p.diamonds += gain;
  if (item.kind === 'vip') p.vipUntil = Math.max(p.vipUntil || 0, now) + item.days * DAY;
  const purchases = [{ id: item.id, at: now, demo: true }, ...state.purchases].slice(0, 20);
  return { ok: true, gain, state: { ...state, profile: p, purchases } };
}

export function isVip(profile, now = Date.now()) {
  return !!profile.vipUntil && profile.vipUntil > now;
}

export function DemoProvider({ children, initial }) {
  const [state, setState] = useState(() => initial || load() || initialDemoState());
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  useEffect(() => { storage.set(KEY, JSON.stringify(state)); }, [state]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const notify = useCallback((text, kind = 'info') => {
    clearTimeout(timer.current);
    setToast({ text, kind, id: Date.now() });
    timer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const stateRef = useRef(state);
  stateRef.current = state;
  const purchase = useCallback((item) => {
    const result = applyPurchase(stateRef.current, item);
    if (result.ok) { stateRef.current = result.state; setState(result.state); }
    return result;
  }, []);

  const createRoom = useCallback(({ name, seats, mode, camera, isPrivate }) => {
    const id = 'my-' + Date.now().toString(36);
    const room = { id, name, mode, players: 1, max: seats, status: 'waiting', host: null, camera, vip: false, fee: 0, mine: true, isPrivate };
    setState((s) => ({ ...s, myRooms: [room, ...s.myRooms].slice(0, 5) }));
    return room;
  }, []);

  const setName = useCallback((name) => {
    const clean = String(name || '').trim().slice(0, 24);
    if (clean) setState((s) => ({ ...s, profile: { ...s.profile, name: clean } }));
  }, []);

  const reset = useCallback(() => setState(initialDemoState()), []);

  const value = useMemo(() => ({
    profile: state.profile,
    rooms: [...state.myRooms, ...DEMO_ROOMS],
    purchases: state.purchases,
    vip: isVip(state.profile),
    purchase, createRoom, setName, reset, notify, toast,
  }), [state, purchase, createRoom, setName, reset, notify, toast]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDemo() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useDemo вне DemoProvider');
  return v;
}
