import asyncio
import json

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse

from app.core.security import verify_internal_key
from app.schemas.chat import ChatStreamRequest
from app.services import llm, memory
from app.services.prompt import build_context_note, build_system_prompt

router = APIRouter(prefix="/v1/chat", dependencies=[Depends(verify_internal_key)])

# 응답 후 기억 추출 태스크가 GC 되지 않도록 참조 유지
_background_tasks: set[asyncio.Task] = set()


def _sse(event: dict) -> str:
    return f"data: {json.dumps(event, ensure_ascii=False)}\n\n"


@router.post("/stream")
async def chat_stream(req: ChatStreamRequest):
    memories = await memory.search(req.user_id, req.character.id, req.message)
    system_prompt = build_system_prompt(req.character, req.user_nickname)
    context_note = build_context_note(memories, req.intimacy_level)
    messages = llm.to_api_messages(req.history, req.message, context_note)

    async def events():
        reply = ""
        async for event in llm.stream_reply(system_prompt, messages):
            if isinstance(event, llm.Delta):
                reply += event.text
                yield _sse({"type": "delta", "text": event.text})
            elif isinstance(event, llm.Failed):
                yield _sse({"type": "error", "message": event.message})
            else:
                yield _sse({"type": "done", "stopReason": event.stop_reason})

        if reply.strip():
            task = asyncio.create_task(
                memory.extract_and_save(req.user_id, req.character.id, req.message, reply)
            )
            _background_tasks.add(task)
            task.add_done_callback(_background_tasks.discard)

    return StreamingResponse(events(), media_type="text/event-stream")
