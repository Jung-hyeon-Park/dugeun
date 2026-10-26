import secrets

from fastapi import Header, HTTPException

from app.core.config import get_settings


async def verify_internal_key(x_internal_key: str = Header(default="")) -> None:
    """백엔드(NestJS)에서 온 내부 호출인지 확인"""
    expected = get_settings().ai_internal_key
    if not expected or not secrets.compare_digest(x_internal_key, expected):
        raise HTTPException(status_code=401, detail="invalid internal key")
