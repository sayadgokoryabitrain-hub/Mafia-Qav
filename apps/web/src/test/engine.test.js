import { describe, it, expect } from 'vitest';
import {
  act, advance, alive, availableAction, createGame, isMafia, mulberry32, playerById,
  remaining, rolesFor, start, tick, visibleRole, winnerOf, DURATION, MAX_SEATS,
} from '../game/engine.js';

const players = (n) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, bot: i > 0 }));
const game = (n = 10, extra = {}) => createGame({ id: 'r', name: 'Room', seats: 12, players: players(n), meId: 'p0', hostId: 'host', now: 0, ...extra });

describe('демо-движок партии', () => {
  it('роли: мафия ≈ четверть, дон с 8 игроков, шериф и доктор', () => {
    expect(rolesFor(4)).toEqual(['mafia', 'civilian', 'civilian', 'civilian']);
    const r10 = rolesFor(10);
    expect(r10.filter((x) => x === 'mafia' || x === 'don')).toHaveLength(2);
    expect(r10).toContain('don'); expect(r10).toContain('sheriff'); expect(r10).toContain('doctor');
    expect(rolesFor(12)).toHaveLength(12);
  });

  it('не больше 12 мест; старт раздаёт роли и включает ночь с таймером', () => {
    const big = createGame({ id: 'x', name: 'x', seats: 20, players: players(15), meId: 'p0', hostId: 'h', now: 0 });
    expect(big.seats).toBe(MAX_SEATS); expect(big.players).toHaveLength(12);
    const s = start(game(), 1000, mulberry32(1));
    expect(s.phase).toBe('night'); expect(s.round).toBe(1);
    expect(s.players.every((p) => p.role)).toBe(true);
    expect(remaining(s, 1000)).toBe(DURATION.night);
    expect(remaining(s, 1000 + 12500)).toBe(18);
  });

  it('таймер: по истечении фаза сменяется; пауза останавливает время', () => {
    const rng = mulberry32(2);
    let s = start(game(), 0, rng);
    s = act(s, { type: 'pause', by: 'host' }, 5000, rng);
    expect(s.pausedLeft).toBe(25);
    expect(tick(s, 999999, rng)).toBe(s);
    s = act(s, { type: 'resume', by: 'host' }, 100000, rng);
    expect(remaining(s, 100000)).toBe(25);
    s = tick(s, 100000 + 25000, rng);
    expect(s.phase).toBe('day');
  });

  it('ночью мафия убивает, доктор может спасти', () => {
    const rng = mulberry32(3);
    let s = start(game(), 0, rng);
    const mafia = s.players.find(isMafia);
    const doctor = s.players.find((p) => p.role === 'doctor');
    const victim = s.players.find((p) => !isMafia(p) && p.role !== 'doctor');
    s = act(s, { type: 'night', by: mafia.id, target: victim.id }, 1, rng);
    const saved = act(s, { type: 'night', by: doctor.id, target: victim.id }, 1, rng);
    const notSaved = act(s, { type: 'night', by: doctor.id, target: mafia.id }, 1, rng);
    expect(playerById(advance(notSaved, 2, rng), victim.id).alive).toBe(false);
    expect(playerById(advance(saved, 2, rng), victim.id).alive).toBe(true);
  });

  it('шериф получает личный результат проверки, один раз за ночь', () => {
    const rng = mulberry32(4);
    let s = start(game(), 0, rng);
    const sheriff = s.players.find((p) => p.role === 'sheriff');
    const mafia = s.players.find(isMafia);
    s = act(s, { type: 'night', by: sheriff.id, target: mafia.id }, 1, rng);
    const msg = s.chat[s.chat.length - 1];
    expect(msg).toMatchObject({ key: 'chat.checkResult', to: sheriff.id, vars: { mafia: true } });
    const other = s.players.find((p) => p.id !== sheriff.id && p.id !== mafia.id);
    expect(act(s, { type: 'night', by: sheriff.id, target: other.id }, 2, rng)).toBe(s);
  });

  it('день → голосование: выставленный с большинством выбывает', () => {
    const rng = mulberry32(5);
    let s = advance(start(game(6), 0, rng), 1, rng); // день
    if (s.phase === 'end') return;
    const [a, b] = alive(s);
    s = act(s, { type: 'nominate', by: a.id, target: b.id }, 2, rng);
    expect(playerById(s, b.id).nominated).toBe(true);
    s = advance(s, 3, rng);
    expect(s.phase).toBe('vote');
    for (const p of alive(s)) if (p.id !== b.id) s = act(s, { type: 'vote', by: p.id, target: b.id }, 4, rng);
    s = advance(s, 5, rng);
    expect(playerById(s, b.id).alive).toBe(false);
    expect(['night', 'end']).toContain(s.phase);
  });

  it('недопустимые действия игнорируются', () => {
    const rng = mulberry32(6);
    const s = start(game(), 0, rng);
    expect(act(s, { type: 'vote', by: 'p0', target: 'p1' }, 1, rng)).toBe(s); // ночью не голосуют
    expect(act(s, { type: 'pause', by: 'p0' }, 1, rng)).toBe(s); // не ведущий
    expect(act(s, { type: 'chat', by: 'p0', text: '   ' }, 1, rng)).toBe(s);
  });

  it('ведущий: микрофон, удаление, новая партия; бот заходит в лобби', () => {
    const rng = mulberry32(7);
    let s = game(5);
    s = act(s, { type: 'join', player: { id: 'n', name: 'New' } }, 1, rng);
    expect(s.players).toHaveLength(6);
    s = start(s, 2, rng);
    s = act(s, { type: 'mute', by: 'host', target: 'p1' }, 3, rng);
    expect(playerById(s, 'p1').muted).toBe(true);
    expect(act(s, { type: 'chat', by: 'p1', text: 'hi' }, 4, rng)).toBe(s);
    s = act(s, { type: 'kick', by: 'host', target: 'p2' }, 5, rng);
    expect(playerById(s, 'p2')).toMatchObject({ alive: false, kicked: true });
    s = act(s, { type: 'restart', by: 'host' }, 6, rng);
    expect(s.phase).toBe('lobby');
    expect(s.players.every((p) => p.alive && !p.role)).toBe(true);
  });

  it('победа определяется по числу мафии', () => {
    const s = start(game(4), 0, mulberry32(8));
    const m = s.players.find(isMafia);
    const noMafia = { ...s, players: s.players.map((p) => (p.id === m.id ? { ...p, alive: false } : p)) };
    expect(winnerOf(noMafia)).toBe('civilians');
    const civ = s.players.filter((p) => !isMafia(p));
    const many = { ...s, players: s.players.map((p) => (p.id === civ[0].id || p.id === civ[1].id ? { ...p, alive: false } : p)) };
    expect(winnerOf(many)).toBe('mafia');
  });

  it('видимость ролей и доступные действия', () => {
    const s = start(game(), 0, mulberry32(9));
    const me = playerById(s, 'p0');
    const other = s.players.find((p) => p.id !== 'p0' && !(isMafia(me) && isMafia(p)));
    expect(visibleRole(s, 'p0', me)).toBe(me.role);
    expect(visibleRole(s, 'p0', other)).toBeNull();
    expect(visibleRole(s, 'host', other)).toBe(other.role);
    const expected = isMafia(me) ? 'kill' : me.role === 'doctor' ? 'heal' : me.role === 'sheriff' ? 'check' : null;
    expect(availableAction(s, 'p0')).toBe(expected);
  });
});
