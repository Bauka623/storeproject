from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.metrics import setup_metrics
from app.routers import ai_assistant, auth, cart, categories, orders, products
from app.routers import telegram_webhook
from app.telegram_bot import polling_loop


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Start Telegram polling in background
    import asyncio
    task = asyncio.create_task(polling_loop())
    yield
    task.cancel()


app = FastAPI(
    title=settings.APP_TITLE,
    version=settings.APP_VERSION,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

# ── CORS ──────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Prometheus metrics ────────────────────────────────────────────────────────
setup_metrics(app)

# ── Routers ───────────────────────────────────────────────────────────────────
app.include_router(auth.router)
app.include_router(products.router)
app.include_router(categories.router)
app.include_router(cart.router)
app.include_router(orders.router)
app.include_router(ai_assistant.router)
app.include_router(telegram_webhook.router)


# ── Health check ──────────────────────────────────────────────────────────────
@app.get("/health", tags=["health"], include_in_schema=True)
async def health_check() -> dict:
    """Liveness probe — returns 200 OK when the service is running."""
    return {"status": "ok"}
