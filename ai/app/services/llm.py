import logging
from collections.abc import AsyncIterator
from dataclasses import dataclass

import anthropic

from app.core.config import get_settings
from app.core.llm import get_client
from app.schemas.chat import ChatTurn

logger = logging.getLogger(__name__)

# 안전 분류기가 요청을 거절하면 서버 측에서 거절 사유에 맞는 모델로 자동 재시도
FALLBACK_BETA = "server-side-fallback-2026-07-01"


@dataclass
class Delta:
    text: str


@dataclass
class Done:
    stop_reason: str | None


@dataclass
class Failed:
    message: str


def to_api_messages(history: list[ChatTurn], message: str, context_note: str) -> list[dict]:
    turns = [t for t in history if t.content.strip()]
    # API 는 user 메시지로 시작해야 함 — 캐릭터 첫인사(assistant)는 앞에서 잘라낸다
    while turns and turns[0].role == "assistant":
        turns.pop(0)
    return [
        *({"role": t.role, "content": t.content} for t in turns),
        {"role": "user", "content": message},
        # 매 턴 바뀌는 맥락은 mid-conversation system 메시지로 붙여 앞부분 캐시를 지킨다
        {"role": "system", "content": context_note},
    ]


async def stream_reply(system_prompt: str, messages: list[dict]) -> AsyncIterator[Delta | Done | Failed]:
    settings = get_settings()
    try:
        async with get_client().beta.messages.stream(
            model=settings.claude_model,
            max_tokens=settings.claude_max_tokens,
            system=[{"type": "text", "text": system_prompt, "cache_control": {"type": "ephemeral"}}],
            messages=messages,
            output_config={"effort": settings.claude_effort},
            betas=[FALLBACK_BETA],
            fallbacks="default",
        ) as stream:
            async for text in stream.text_stream:
                yield Delta(text)
            final = await stream.get_final_message()
    except anthropic.RateLimitError:
        yield Failed("지금 대화가 많아서 잠깐 쉬어야 할 것 같아. 조금 있다가 다시 말 걸어줘!")
        return
    except anthropic.APIStatusError as e:
        logger.error("Claude API error %s: %s", e.status_code, e.message)
        yield Failed("답장을 보내다가 문제가 생겼어. 다시 한 번 보내줄래?")
        return
    except anthropic.APIConnectionError:
        logger.exception("Claude API connection error")
        yield Failed("연결이 잠깐 끊겼어. 다시 한 번 보내줄래?")
        return
    except Exception:
        # 예: ANTHROPIC_API_KEY 미설정 시 SDK 가 요청 전에 TypeError 를 던짐
        logger.exception("unexpected error while calling Claude")
        yield Failed("답장을 보내다가 문제가 생겼어. 다시 한 번 보내줄래?")
        return

    if final.stop_reason == "refusal":
        logger.warning("refusal: %s", final.stop_details)
        yield Failed("그 얘기는 내가 이어가기 어려울 것 같아. 다른 얘기 하자!")
        return
    yield Done(final.stop_reason)
