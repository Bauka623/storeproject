"""
Telegram notification service for order management.
Sends order notifications with Accept/Reject inline buttons.
"""
import asyncio
import logging
from decimal import Decimal

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)


async def send_order_notification(
    order_id: str,
    user_email: str,
    total_amount: Decimal,
    shipping_address: str,
    items_summary: str,
) -> None:
    """Send a new order notification to Telegram with Accept/Reject buttons."""
    if not settings.TELEGRAM_BOT_TOKEN or settings.TELEGRAM_BOT_TOKEN == "change_me":
        logger.info("Telegram bot token not configured, skipping notification")
        return

    text = (
        f"🛒 Новый заказ!\n\n"
        f"ID: {order_id[:8]}...\n"
        f"Покупатель: {user_email}\n"
        f"Товары: {items_summary}\n"
        f"Сумма: {total_amount:,.0f} тенге\n"
        f"Адрес: {shipping_address}\n\n"
        f"Выберите действие:"
    )

    payload = {
        "chat_id": settings.TELEGRAM_CHAT_ID,
        "text": text,
        "reply_markup": {
            "inline_keyboard": [
                [
                    {
                        "text": "✅ Принять",
                        "callback_data": f"accept_{order_id}",
                    },
                    {
                        "text": "❌ Отклонить",
                        "callback_data": f"reject_{order_id}",
                    },
                ]
            ]
        },
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}/sendMessage",
                json=payload,
            )
            if not resp.is_success:
                logger.warning(f"Telegram API error: {resp.status_code} {resp.text}")
            else:
                resp.raise_for_status()
                logger.info(f"Telegram notification sent for order {order_id}")
    except Exception as e:
        logger.warning(f"Failed to send Telegram notification: {e}")


async def answer_callback_query(callback_query_id: str, text: str) -> None:
    """Answer a Telegram callback query (removes loading spinner)."""
    if not settings.TELEGRAM_BOT_TOKEN or settings.TELEGRAM_BOT_TOKEN == "change_me":
        return
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            await client.post(
                f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}/answerCallbackQuery",
                json={"callback_query_id": callback_query_id, "text": text},
            )
    except Exception:
        pass


async def edit_message_text(chat_id: str, message_id: int, text: str) -> None:
    """Edit an existing Telegram message after button press."""
    if not settings.TELEGRAM_BOT_TOKEN or settings.TELEGRAM_BOT_TOKEN == "change_me":
        return
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            await client.post(
                f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}/editMessageText",
                json={
                    "chat_id": chat_id,
                    "message_id": message_id,
                    "text": text,
                },
            )
    except Exception:
        pass
