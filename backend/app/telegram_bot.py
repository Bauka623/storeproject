"""
Telegram bot polling service.
Runs as a background task, polls Telegram for button callbacks,
and updates order status in the database.
"""
import asyncio
import logging
import uuid

import httpx
from sqlalchemy import select

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.models.order import Order

logger = logging.getLogger(__name__)

_last_update_id = 0


async def process_updates() -> None:
    """Poll Telegram for updates and process button callbacks."""
    global _last_update_id

    if not settings.TELEGRAM_BOT_TOKEN or settings.TELEGRAM_BOT_TOKEN == "change_me":
        return

    url = f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}/getUpdates"
    params = {"timeout": 1, "offset": _last_update_id + 1}

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(url, params=params)
            if not resp.is_success:
                return
            data = resp.json()

        updates = data.get("result", [])
        for update in updates:
            _last_update_id = update["update_id"]
            logger.info(f"Got update: {update.get('update_id')} keys={list(update.keys())}")
            callback = update.get("callback_query")
            if callback:
                logger.info(f"Processing callback: {callback.get('data')}")
                await handle_callback(callback)

    except Exception as e:
        logger.debug(f"Telegram polling error: {e}")


async def handle_callback(callback: dict) -> None:
    """Handle a button press callback."""
    callback_id = callback.get("id")
    callback_data = callback.get("data", "")
    chat_id = str(callback.get("message", {}).get("chat", {}).get("id", ""))
    message_id = callback.get("message", {}).get("message_id")

    if "_" not in callback_data:
        return

    action, order_id_str = callback_data.split("_", 1)
    if action not in ("accept", "reject"):
        return

    try:
        order_id = uuid.UUID(order_id_str)
    except ValueError:
        return

    new_status = "confirmed" if action == "accept" else "cancelled"
    status_label = "✅ Принят" if action == "accept" else "❌ Отклонён"

    async with AsyncSessionLocal() as db:
        try:
            result = await db.execute(select(Order).where(Order.id == order_id))
            order = result.scalar_one_or_none()
            if order:
                order.status = new_status
                await db.commit()
                logger.info(f"Order {order_id} -> {new_status}")

                # Answer callback query
                await answer_callback(callback_id, f"Заказ {status_label}")

                # Edit message
                await edit_message(
                    chat_id, message_id,
                    f"Заказ #{str(order_id)[:8]}...\n"
                    f"Статус: {status_label}\n"
                    f"Сумма: {order.total_amount:,.0f} тенге\n"
                    f"Адрес: {order.shipping_address}"
                )
        except Exception as e:
            logger.error(f"Error handling callback: {e}")
            await db.rollback()


async def answer_callback(callback_id: str, text: str) -> None:
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            await client.post(
                f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}/answerCallbackQuery",
                json={"callback_query_id": callback_id, "text": text, "show_alert": True},
            )
    except Exception:
        pass


async def edit_message(chat_id: str, message_id: int, text: str) -> None:
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            await client.post(
                f"https://api.telegram.org/bot{settings.TELEGRAM_BOT_TOKEN}/editMessageText",
                json={"chat_id": chat_id, "message_id": message_id, "text": text},
            )
    except Exception:
        pass


async def polling_loop() -> None:
    """Infinite polling loop — runs as background task."""
    logger.info("Telegram bot polling started")
    while True:
        try:
            await process_updates()
        except Exception as e:
            logger.debug(f"Polling loop error: {e}")
        await asyncio.sleep(2)
