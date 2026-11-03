from typing import Any, Literal

from pydantic import BaseModel, Field


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class CharacterInfo(BaseModel):
    id: str
    name: str
    persona: dict[str, Any] = Field(default_factory=dict)
    greeting: str | None = None


class ChatStreamRequest(BaseModel):
    user_id: str
    user_nickname: str
    character: CharacterInfo
    # 친밀도 레벨 1~10 (backend 가 메시지 수로 계산)
    intimacy_level: int = Field(default=1, ge=1, le=10)
    history: list[ChatTurn] = Field(default_factory=list)
    message: str
