import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.core.config import get_settings
from app.core.db import close_pool, init_pool
from app.routers import chat

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(_: FastAPI):
    await init_pool(get_settings().database_url)
    yield
    await close_pool()


app = FastAPI(title="dugeun-ai", lifespan=lifespan)
app.include_router(chat.router)


@app.get("/health")
async def health():
    settings = get_settings()
    return {"status": "ok", "model": settings.claude_model, "memory": settings.memory_enabled}
