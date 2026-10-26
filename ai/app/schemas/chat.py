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
    history: list[ChatTurn] = Field(default_factory=list)
    message: str
