"""Crypto Pay API (@CryptoBot): создание счетов и проверка оплаты.

Работает без вебхуков и без белого IP: бот сам раз в CRYPTO_CHECK_SECONDS спрашивает
у Crypto Pay статусы активных счетов (getInvoices) и зачисляет кристаллы ровно один раз.
Только стандартная библиотека Python — ничего ставить не нужно.
"""
import asyncio
import json
import logging
import urllib.error
import urllib.request

from . import config as C

log = logging.getLogger("mafia_qav.cryptopay")


class CryptoPayError(Exception):
    pass


def base_url() -> str:
    host = "testnet-pay.crypt.bot" if C.CRYPTO_PAY_TESTNET else "pay.crypt.bot"
    return f"https://{host}/api/"


def enabled() -> bool:
    return bool(C.CRYPTO_PAY_TOKEN)


def _call_sync(method: str, params: dict) -> dict | list:
    body = json.dumps({k: v for k, v in params.items() if v is not None}).encode()
    req = urllib.request.Request(
        base_url() + method, data=body, method="POST",
        headers={"Crypto-Pay-API-Token": C.CRYPTO_PAY_TOKEN, "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            data = json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        try:
            data = json.loads(e.read().decode())
        except Exception:
            raise CryptoPayError(f"HTTP {e.code}") from None
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        raise CryptoPayError(f"нет связи с Crypto Pay: {e}") from None
    if not data.get("ok"):
        err = data.get("error") or {}
        raise CryptoPayError(f"{err.get('code', '')} {err.get('name', data)}".strip())
    return data["result"]


async def _call_httpx(method: str, params: dict):
    """httpx ставится вместе с python-telegram-bot и берёт сертификаты из certifi —
    так не бывает ошибки CERTIFICATE_VERIFY_FAILED на Windows/macOS."""
    import httpx
    body = {k: v for k, v in params.items() if v is not None}
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            r = await client.post(base_url() + method, json=body,
                                  headers={"Crypto-Pay-API-Token": C.CRYPTO_PAY_TOKEN})
        data = r.json()
    except (httpx.HTTPError, ValueError) as e:
        raise CryptoPayError(f"нет связи с Crypto Pay: {e!r}") from None
    if not data.get("ok"):
        err = data.get("error") or {}
        raise CryptoPayError(f"{err.get('code', '')} {err.get('name', data)}".strip())
    return data["result"]


async def call(method: str, **params):
    if not enabled():
        raise CryptoPayError("не задан CRYPTO_PAY_TOKEN")
    try:
        import httpx  # noqa: F401
    except ImportError:
        return await asyncio.to_thread(_call_sync, method, params)
    return await _call_httpx(method, params)


async def get_me() -> dict:
    return await call("getMe")


async def create_invoice(amount: str, description: str, payload: str, bot_username: str) -> dict:
    params = dict(
        currency_type="fiat", fiat=C.CRYPTO_FIAT, accepted_assets=C.CRYPTO_ASSETS,
        amount=amount, description=description[:1024], payload=payload[:4096],
        paid_btn_name="openBot", paid_btn_url=f"https://t.me/{bot_username}",
        allow_comments=False, allow_anonymous=False, expires_in=C.CRYPTO_INVOICE_TTL,
    )
    try:
        return await call("createInvoice", **params)
    except CryptoPayError as e:
        if "нет связи" in str(e) or "TOKEN" in str(e).upper():
            raise
        log.warning("createInvoice: %s — пробую упрощённый счёт", e)
    # запасной вариант: без списка монет и без кнопки (принимаются все монеты Crypto Bot)
    for k in ("accepted_assets", "paid_btn_name", "paid_btn_url", "allow_comments", "allow_anonymous"):
        params.pop(k)
    try:
        return await call("createInvoice", **params)
    except CryptoPayError as e:
        log.warning("createInvoice (упрощённый): %s — пробую счёт в USDT", e)
    # последний вариант: счёт прямо в USDT (1 USD ≈ 1 USDT)
    for k in ("currency_type", "fiat"):
        params.pop(k)
    return await call("createInvoice", asset="USDT", **params)


async def get_invoices(ids: list[str]) -> list[dict]:
    if not ids:
        return []
    res = await call("getInvoices", invoice_ids=",".join(ids), count=len(ids))
    return res.get("items", []) if isinstance(res, dict) else res


def pay_url(inv: dict) -> str:
    return inv.get("bot_invoice_url") or inv.get("mini_app_invoice_url") or inv.get("pay_url") or ""
