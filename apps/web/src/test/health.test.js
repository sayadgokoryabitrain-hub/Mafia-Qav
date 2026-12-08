import { describe, it, expect } from 'vitest';
import { healthUrlFrom } from '../lib/useServerHealth.js';

describe('адрес /health из адреса WebSocket', () => {
  it('wss → https, ws → http, путь /ws заменяется на /health', () => {
    expect(healthUrlFrom('wss://mqav.up.railway.app/ws')).toBe('https://mqav.up.railway.app/health');
    expect(healthUrlFrom('ws://localhost:8080/ws')).toBe('http://localhost:8080/health');
    expect(healthUrlFrom('wss://host/prefix/ws/')).toBe('https://host/prefix/health');
  });
  it('пусто или мусор — пустая строка', () => {
    expect(healthUrlFrom('')).toBe('');
    expect(healthUrlFrom('не адрес')).toBe('');
  });
});
