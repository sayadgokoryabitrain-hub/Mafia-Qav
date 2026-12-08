import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// jsdom не умеет прокручивать страницу — заглушка, чтобы не засорять вывод.
window.scrollTo = () => {};

afterEach(() => { cleanup(); window.location.hash = ''; try { localStorage.clear(); } catch { /* нет */ } });
