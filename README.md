# Mafia QAV 2.0

Перенос Mafia QAV (mafiaqav.fun) с домашнего компьютера в облако без потери аккаунтов,
балансов и игровых правил.

> **Статус: архитектура на согласовании; технический прототип готов.** Подробно — [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md).
> Рабочая игра по-прежнему работает на старой системе.
> Реальные игроки на новую систему не переключаются до успешного тестирования.

## Структура

| Папка | Что это | Состояние |
|---|---|---|
| `apps/realtime` | Игровой сервер: комнаты, WebSocket, таймеры, переподключение | Прототип, 15 тестов ✅ |
| `apps/web` | Интерфейс React + Vite (Vercel) | Не начат |
| `database/schema` | Схема PostgreSQL: аккаунты, балансы, журнал, платежи, комнаты | Проверена на Postgres 16 ✅ |
| `apps/api`, `apps/bot`, `packages/*` | Заготовки папок (только README) | Не начаты |
| `docs` | Статус, предложение по архитектуре, план реализации | — |

Будут добавлены: `apps/bot` (текущий Python-бот), `packages/game-engine` (правила из
`game.js` / `durak.js` без изменений), `packages/payments` (PaymentService), миграция JSON → Postgres.

## Архитектура (кратко)

Vercel (сайт) + Node.js realtime на Railway + Postgres на Neon. Подробно: [docs/ARCHITECTURE_PROPOSAL.md](docs/ARCHITECTURE_PROPOSAL.md), план — [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md).

## Проверка

```
cd apps/realtime && node --test          # Node.js 22+
psql -f database/schema/001_init.sql            # схема
psql -f database/schema/test_001.sql            # проверки схемы
```

CI (GitHub Actions) запускает обе проверки на каждый push и pull request.

## Секреты

Токены бота, Crypto Pay, TURN и строки подключения к базе хранятся **только** в переменных
окружения Railway/Vercel. Пример — `.env.example`. В репозиторий их не добавлять.
