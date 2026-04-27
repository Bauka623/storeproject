"""
Telegram webhook handler.
Receives button callbacks (Accept/Reject order) from Telegram Bot API.
"""
import logging
import uuid

from fastapi import APIRouter, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.models.order import Order
from app.services.telegram_service import answer_callback_query, edit_message_text

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/telegram", tags=["telegram"])


@router.post("/webhook")
async def telegram_webhook(request: Request) -> dict:
    """Handle incoming Telegram updates (button presses)."""
    try:
        data = await request.json()
    except Exception:
        return {"ok": True}

    # Handle callback queries (inline button presses)
    callback = data.get("callback_query")
    if not callback:
        return {"ok": True}

    callback_id = callback.get("id")
    callback_data = callback.get("data", "")
    chat_id = str(callback.get("message", {}).get("chat", {}).get("id", ""))
    message_id = callback.get("message", {}).get("message_id")

    # Parse action and order_id from callback_data
    # Format: "accept_<uuid>" or "reject_<uuid>"
    if "_" not in callback_data:
        return {"ok": True}

    action, order_id_str = callback_data.split("_", 1)

    try:
        order_id = uuid.UUID(order_id_str)
    except ValueError:
        return {"ok": True}

    # Update order status in DB
    new_status = "confirmed" if action == "accept" else "cancelled"
    status_label = "✅ Принят" if action == "accept" else "❌ Отклонён"

    async with AsyncSessionLocal() as db:
        try:
            result = await db.execute(select(Order).where(Order.id == order_id))
            order = result.scalar_one_or_none()

            if order:
                order.status = new_status
                await db.commit()
                logger.info(f"Order {order_id} status updated to {new_status} via Telegram")

                # Answer callback to remove loading spinner
                await answer_callback_query(
                    callback_id,
                    f"Заказ {status_label.lower()}"
                )

                # Edit original message to show result
                await edit_message_text(
                    chat_id,
                    message_id,
                    f"Заказ #{str(order_id)[:8]}...\n\n"
                    f"Статус изменён: {status_label}\n"
                    f"Сумма: {order.total_amount:,.0f} тенге\n"
                    f"Адрес: {order.shipping_address}"
                )
            else:
                await answer_callback_query(callback_id, "Заказ не найден")

        except Exception as e:
            logger.error(f"Error processing Telegram callback: {e}")
            await db.rollback()

    return {"ok": True}
