# apps/web — frontend Mafia QAV 2.0 (React + Vite)

Основа нового интерфейса. Деплой — Vercel, Root Directory `apps/web`.

## Что уже есть

- **React 19 + Vite**, сборка в `dist/`.
- **Три языка** — RU / HY / EN (`src/i18n/`): язык из сохранённого выбора → Telegram → браузера.
  Тест следит, чтобы ключи во всех словарях совпадали.
- **Telegram Mini App** (`src/lib/telegram.js`): `ready()`, `expand()`, цвета. Авторизации пока нет.
- **Клиент realtime-сервера** (`src/lib/realtime.js`) по протоколу `apps/realtime`: переподключение
  с нарастающей паузой, запросы с подтверждением (`rid`), состояние комнат, ожидание сервера при деплое.
- **Индикатор сервера** на главной — `GET /health` раз в 30 с (без входа и без WebSocket).
- **Страница «Тест соединения»** (`#/lab`) — подключение к серверу, создание комнаты, вход, старт;
  для проверки WebSocket с телефона на этапе 4. Включается только `VITE_ENABLE_LAB=true` (Preview).
- Адаптация под телефоны (safe-area, крупные кнопки), доступность (aria, фокус), тёмная тема.

Не подключено (по плану): авторизация, платежи, база данных, игровые экраны.

## Команды

```
npm install
npm run dev       # http://localhost:5173
npm test          # Vitest + Testing Library (jsdom)
npm run build     # → dist/
npm run preview   # просмотр собранной версии
```

## Переменные (Vercel → Settings → Environment Variables)

| Переменная | Preview | Production |
|---|---|---|
| `VITE_REALTIME_URL` | `wss://<preview>.up.railway.app/ws` (когда появится) | позже |
| `VITE_ENABLE_LAB` | `true` | не задавать |

Всё с префиксом `VITE_` попадает в браузер — **никаких секретов**.

## Структура

```
src/
  App.jsx            оболочка: шапка, маршруты (#/ и #/lab), подвал
  config.js          настройки из VITE_*
  i18n/              словари и провайдер языка
  lib/               realtime-клиент, /health, Telegram, хранилище, маршрутизатор
  components/        шапка, логотип, переключатель языка, статус сервера, карточка режима
  pages/             Home, Lab
  test/              тесты Vitest
```
