import { useCallback, useEffect, useRef, useState } from 'react';
import { act, botStep, createGame, remaining, tick } from './engine.js';
import { BOT_NAMES } from '../demo/data.js';

// Собирает демо-партию для комнаты: в своей комнате игрок — ведущий (не за столом),
// в чужой — игрок за столом, а ведёт бот-ведущий с автозапуском.
export function buildRoomGame(room, me, now = Date.now(), rng = Math.random) {
  const names = BOT_NAMES.slice().sort(() => rng() - 0.5);
  const bot = (i) => ({ id: 'bot_' + i, name: names[i % names.length], bot: true, vip: rng() < 0.2 });
  if (room.mine) {
    const count = Math.max(0, Math.min(room.max, 8) - 1);
    return createGame({ id: room.id, name: room.name, seats: room.max, players: Array.from({ length: count }, (_, i) => bot(i)), meId: me.id, hostId: me.id, now });
  }
  const count = Math.max(5, Math.min(room.max, room.players + 1)) - 1;
  const players = [{ id: me.id, name: me.name, vip: me.vip }, ...Array.from({ length: count }, (_, i) => bot(i))];
  return createGame({ id: room.id, name: room.name, seats: room.max, players, meId: me.id, hostId: 'bot_host', botHost: true, now });
}

const systemNow = () => Date.now();

export function useDemoGame(factory, { intervalMs = 500, rng = Math.random, now = systemNow } = {}) {
  const [state, setState] = useState(() => factory(now()));
  const [clock, setClock] = useState(() => now());
  const ref = useRef(state);
  ref.current = state;

  useEffect(() => {
    let last = 0;
    const id = setInterval(() => {
      const t = now();
      setClock(t);
      let s = tick(ref.current, t, rng);
      if (t - last >= 1000) { s = botStep(s, t, rng); last = t; }
      if (s !== ref.current) { ref.current = s; setState(s); }
    }, intervalMs);
    return () => clearInterval(id);
  }, [intervalMs, rng, now]);

  const dispatch = useCallback((action) => {
    const s = act(ref.current, action, now(), rng);
    if (s !== ref.current) { ref.current = s; setState(s); return true; }
    return false;
  }, [rng, now]);

  const reset = useCallback(() => { const s = factory(now()); ref.current = s; setState(s); }, [factory, now]);

  return { state, dispatch, reset, left: remaining(state, clock), now: clock };
}
