-- Mafia QAV 2.0 — начальная схема PostgreSQL (этап 3).
-- Принципы:
--  * Ничего не теряем: в каждой перенесённой записи хранится исходный JSON (legacy),
--    даже поля, которые пока не вынесены в отдельные колонки.
--  * Пароли переносятся в существующем формате scrypt (соль + хеш), без перехеширования.
--  * Балансы меняются только через журнал операций с уникальным ключом идемпотентности:
--    одно и то же начисление невозможно провести дважды.
--  * Платёж уникален по (провайдер, внешний id): повторный webhook ничего не начислит.

BEGIN;

CREATE TABLE accounts (
  id            text PRIMARY KEY,                 -- id из старой базы сайта (сохраняется)
  tg_id         bigint UNIQUE,                    -- Telegram id (связь с ботом)
  tg_username   text,
  login         text UNIQUE,
  pw_algo       text,                             -- 'scrypt:N=16384,r=8,p=1,len=64'
  pw_salt       text,
  pw_hash       text,
  name          text NOT NULL,
  avatar        text,
  rating        integer NOT NULL DEFAULT 0,
  games         integer NOT NULL DEFAULT 0,
  wins          integer NOT NULL DEFAULT 0,
  vip_until     timestamptz,
  banned_until  timestamptz,
  clan_id       text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  source        text NOT NULL,                    -- 'site' | 'bot' | 'site+bot'
  legacy        jsonb NOT NULL,                   -- исходная запись целиком
  CHECK ((pw_hash IS NULL) = (pw_salt IS NULL))
);

-- Балансы по валютам: coins, diamonds, kozyri (Дурак), bot_coins, bot_gems и т.д.
CREATE TABLE balances (
  account_id text   NOT NULL REFERENCES accounts(id),
  currency   text   NOT NULL,
  amount     bigint NOT NULL DEFAULT 0 CHECK (amount >= 0),
  PRIMARY KEY (account_id, currency)
);

-- Журнал всех изменений баланса (только добавление, без правок и удалений).
CREATE TABLE ledger (
  id              bigserial PRIMARY KEY,
  account_id      text        NOT NULL REFERENCES accounts(id),
  currency        text        NOT NULL,
  delta           bigint      NOT NULL CHECK (delta <> 0),
  balance_after   bigint      NOT NULL,
  reason          text        NOT NULL,          -- 'payment', 'shop', 'reward', 'admin', 'migration' …
  idempotency_key text        NOT NULL UNIQUE,   -- защита от повторного начисления
  meta            jsonb       NOT NULL DEFAULT '{}',
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ledger_account_idx ON ledger (account_id, created_at);

CREATE OR REPLACE FUNCTION ledger_no_update() RETURNS trigger AS $$
BEGIN RAISE EXCEPTION 'ledger is append-only'; END $$ LANGUAGE plpgsql;
CREATE TRIGGER ledger_append_only BEFORE UPDATE OR DELETE ON ledger
  FOR EACH ROW EXECUTE FUNCTION ledger_no_update();

-- Единственный способ изменить баланс. Повторный вызов с тем же ключом ничего не меняет
-- и возвращает уже записанный результат (applied = false).
CREATE OR REPLACE FUNCTION apply_balance_change(
  p_account text, p_currency text, p_delta bigint, p_reason text, p_key text, p_meta jsonb DEFAULT '{}'
) RETURNS TABLE (applied boolean, balance bigint) AS $$
DECLARE v_new bigint;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(p_key));
  IF EXISTS (SELECT 1 FROM ledger WHERE idempotency_key = p_key) THEN
    RETURN QUERY SELECT false, l.balance_after FROM ledger l WHERE l.idempotency_key = p_key;
    RETURN;
  END IF;
  INSERT INTO balances (account_id, currency, amount) VALUES (p_account, p_currency, 0)
    ON CONFLICT DO NOTHING;
  UPDATE balances SET amount = amount + p_delta
    WHERE account_id = p_account AND currency = p_currency
    RETURNING amount INTO v_new;            -- CHECK (amount >= 0) не даст уйти в минус
  INSERT INTO ledger (account_id, currency, delta, balance_after, reason, idempotency_key, meta)
    VALUES (p_account, p_currency, p_delta, v_new, p_reason, p_key, p_meta);
  RETURN QUERY SELECT true, v_new;
END $$ LANGUAGE plpgsql;

-- Платежи всех провайдеров (Crypto Pay, Telegram Stars, Idram, ручные).
CREATE TABLE payments (
  id            bigserial PRIMARY KEY,
  provider      text        NOT NULL,           -- 'cryptopay' | 'stars' | 'idram' | 'manual'
  external_id   text        NOT NULL,           -- id счёта у провайдера
  account_id    text        NOT NULL REFERENCES accounts(id),
  status        text        NOT NULL CHECK (status IN ('created','paid','expired','failed','refunded')),
  amount        numeric(18,8) NOT NULL CHECK (amount > 0),
  currency      text        NOT NULL,           -- валюта счёта: USDT, XTR, AMD …
  product       text        NOT NULL,           -- что покупается (пакет алмазов и т.п.)
  credit_currency text      NOT NULL,
  credit_amount bigint      NOT NULL CHECK (credit_amount > 0),
  credited_at   timestamptz,                    -- когда начислено (через ledger)
  raw           jsonb       NOT NULL DEFAULT '{}',  -- ответ/вебхук провайдера
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, external_id)
);

-- Журнал всех входящих вебхуков (включая отклонённые) — для разбора и аудита.
CREATE TABLE payment_events (
  id          bigserial PRIMARY KEY,
  provider    text        NOT NULL,
  external_id text,
  verified    boolean     NOT NULL,             -- подпись проверена
  outcome     text        NOT NULL,             -- 'credited' | 'duplicate' | 'bad_signature' | 'amount_mismatch' …
  payload     jsonb       NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);

-- Игровые комнаты: авторитетное состояние + дедлайн фазы (таймеры переживают перезапуск).
CREATE TABLE rooms (
  id            text PRIMARY KEY,
  kind          text        NOT NULL DEFAULT 'mafia',   -- 'mafia' | 'durak'
  status        text        NOT NULL,
  seq           bigint      NOT NULL,
  phase_ends_at timestamptz,
  state         jsonb       NOT NULL,
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rooms_active_idx ON rooms (phase_ends_at) WHERE status = 'game';

CREATE TABLE room_actions (
  room_id   text        NOT NULL REFERENCES rooms(id),
  action_id text        NOT NULL,
  seq       bigint      NOT NULL,
  action    jsonb       NOT NULL,
  at        timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, action_id),               -- один ход нельзя применить дважды
  UNIQUE (room_id, seq)                           -- нет двух изменений с одним номером
);

-- Прочие разделы старых баз переносятся без потерь как документы,
-- пока для них не сделаны отдельные таблицы (кланы, тикеты, промокоды, ЛС, журнал админов…).
CREATE TABLE legacy_docs (
  source     text  NOT NULL,                    -- 'site' | 'bot'
  section    text  NOT NULL,                    -- 'clans', 'tickets', 'promos' …
  doc_id     text  NOT NULL,
  data       jsonb NOT NULL,
  PRIMARY KEY (source, section, doc_id)
);

-- Отчёт о каждой миграции: сколько записей было и сколько перенесено.
CREATE TABLE migration_runs (
  id          bigserial PRIMARY KEY,
  started_at  timestamptz NOT NULL DEFAULT now(),
  source_file text        NOT NULL,
  source_sha256 text      NOT NULL,
  counts      jsonb       NOT NULL,
  ok          boolean     NOT NULL
);

COMMIT;
