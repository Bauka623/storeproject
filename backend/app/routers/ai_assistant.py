import httpx
from fastapi import APIRouter, Depends

from app.core.config import settings
from app.dependencies import get_current_user
from app.models.user import User

router = APIRouter(prefix="/ai", tags=["ai-assistant"])

_FALLBACK_REPLY = "ИИ-ассистент сейчас недоступен. Для активации настройте OPENAI_API_KEY в .env файле."

_DEMO_REPLIES = {
    "привет": "Привет! Я ассистент интернет-магазина. Могу помочь с выбором товаров. Что вас интересует?",
    "hello": "Привет! Чем могу помочь?",
    "товар": "У нас есть отличные товары в категориях: Электроника, Одежда, Книги, Спорт, Дом и сад. Загляните в каталог!",
    "цена": "Цены на товары указаны в каталоге. Перейдите в раздел 'Каталог' чтобы посмотреть все предложения.",
    "доставка": "Доставка осуществляется по указанному адресу при оформлении заказа.",
    "заказ": "Чтобы оформить заказ: добавьте товары в корзину и нажмите 'Оформить заказ'.",
}


@router.post("/chat")
async def ai_chat(
    body: dict,
    current_user: User = Depends(get_current_user),
) -> dict:
    message: str = body.get("message", "").strip()
    webhook_url = f"{settings.N8N_WEBHOOK_URL}/webhook/ai-chat"

    # Try n8n first
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.post(webhook_url, json={"message": message})
            response.raise_for_status()
            data = response.json()
            reply = data.get("reply", data.get("output", ""))
            if reply:
                return {"reply": reply}
    except Exception:
        pass

    # Demo fallback — keyword matching
    msg_lower = message.lower()
    for keyword, reply in _DEMO_REPLIES.items():
        if keyword in msg_lower:
            return {"reply": reply}

    return {"reply": f"Вы написали: «{message}». Я демо-ассистент. Для полноценной работы настройте OpenAI API ключ."}
