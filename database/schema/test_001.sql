-- Проверки схемы: идемпотентность начислений, запрет минуса, журнал только на добавление.
\set ON_ERROR_STOP on
BEGIN;
INSERT INTO accounts (id, name, source, legacy) VALUES ('u1', 'Test', 'site', '{}');

DO $$
DECLARE r record;
BEGIN
  SELECT * INTO r FROM apply_balance_change('u1','diamonds',100,'payment','cryptopay:inv1');
  ASSERT r.applied AND r.balance = 100, 'первое начисление';
  SELECT * INTO r FROM apply_balance_change('u1','diamonds',100,'payment','cryptopay:inv1');
  ASSERT NOT r.applied AND r.balance = 100, 'повтор не начисляет второй раз';
  SELECT * INTO r FROM apply_balance_change('u1','diamonds',-30,'shop','shop:order1');
  ASSERT r.applied AND r.balance = 70, 'списание';
  BEGIN
    PERFORM apply_balance_change('u1','diamonds',-1000,'shop','shop:order2');
    RAISE EXCEPTION 'минус не должен проходить';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  ASSERT (SELECT amount FROM balances WHERE account_id='u1' AND currency='diamonds') = 70, 'баланс после отказа';
  BEGIN
    UPDATE ledger SET delta = 999;
    RAISE EXCEPTION 'журнал не должен меняться';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'ledger is append-only' THEN RAISE; END IF;
  END;
  BEGIN
    INSERT INTO payments (provider, external_id, account_id, status, amount, currency, product, credit_currency, credit_amount)
      VALUES ('cryptopay','inv1','u1','paid',1,'USDT','d10','diamonds',10),
             ('cryptopay','inv1','u1','paid',1,'USDT','d10','diamonds',10);
    RAISE EXCEPTION 'дубль платежа не должен проходить';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  RAISE NOTICE 'ВСЕ ПРОВЕРКИ СХЕМЫ ПРОЙДЕНЫ';
END $$;
ROLLBACK;
