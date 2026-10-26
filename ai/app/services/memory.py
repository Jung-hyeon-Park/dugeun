"""장기 기억: 대화에서 오래 기억할 사실을 추출 → 임베딩 → pgvector 저장/검색"""

import logging

import httpx
from pydantic import BaseModel

from app.core.config import get_settings
from app.core.db import get_pool
from app.core.llm import get_client

logger = logging.getLogger(__name__)

VOYAGE_URL = "https://api.voyageai.com/v1/embeddings"
# cosine distance 가 이보다 작으면 이미 있는 기억으로 보고 저장하지 않음
DUPLICATE_DISTANCE = 0.1


class ExtractedMemory(BaseModel):
    content: str
    importance: int


class MemoryExtraction(BaseModel):
    memories: list[ExtractedMemory]


EXTRACT_PROMPT = """아래는 사용자와 연인 캐릭터의 최근 대화 한 턴이야.
나중 대화에서도 기억해 두면 좋을 '사용자'에 관한 사실만 뽑아줘.
(이름/호칭, 취향, 일정과 약속, 중요한 사건, 감정 상태의 변화, 인간관계 등)

- 각 항목은 "사용자는 ~" 형태의 한 문장으로, 대화 맥락 없이도 이해되게 써.
- importance 는 1(사소함)~5(매우 중요) 정수.
- 인사, 잡담처럼 기억할 가치가 없으면 빈 목록을 반환해.

<user>{user}</user>
<assistant>{assistant}</assistant>"""


def _to_pgvector(embedding: list[float]) -> str:
    return "[" + ",".join(map(str, embedding)) + "]"


async def embed(texts: list[str], input_type: str) -> list[list[float]]:
    settings = get_settings()
    async with httpx.AsyncClient(timeout=20) as http:
        res = await http.post(
            VOYAGE_URL,
            headers={"Authorization": f"Bearer {settings.voyage_api_key}"},
            json={"input": texts, "model": settings.embedding_model, "input_type": input_type},
        )
        res.raise_for_status()
    data = sorted(res.json()["data"], key=lambda d: d["index"])
    return [d["embedding"] for d in data]


async def search(user_id: str, character_id: str, query: str) -> list[str]:
    settings = get_settings()
    if not settings.memory_enabled:
        return []
    try:
        [vector] = await embed([query], "query")
        rows = await get_pool().fetch(
            """
            SELECT content FROM memories
            WHERE user_id = $1::uuid AND character_id = $2::uuid AND embedding IS NOT NULL
            ORDER BY embedding <=> $3::vector
            LIMIT $4
            """,
            user_id,
            character_id,
            _to_pgvector(vector),
            settings.memory_top_k,
        )
        return [r["content"] for r in rows]
    except Exception:
        # 기억 검색 실패가 채팅을 막지 않도록
        logger.exception("memory search failed")
        return []


async def extract_and_save(user_id: str, character_id: str, user_text: str, assistant_text: str) -> None:
    settings = get_settings()
    if not settings.memory_enabled:
        return
    try:
        response = await get_client().messages.parse(
            model=settings.claude_model,
            max_tokens=8000,
            output_config={"effort": "low"},
            messages=[
                {"role": "user", "content": EXTRACT_PROMPT.format(user=user_text, assistant=assistant_text)}
            ],
            output_format=MemoryExtraction,
        )
        if response.stop_reason == "refusal" or response.parsed_output is None:
            return
        memories = [m for m in response.parsed_output.memories if m.content.strip()]
        if not memories:
            return

        vectors = await embed([m.content for m in memories], "document")
        async with get_pool().acquire() as conn:
            for memory, vector in zip(memories, vectors):
                vec = _to_pgvector(vector)
                duplicate = await conn.fetchval(
                    """
                    SELECT 1 FROM memories
                    WHERE user_id = $1::uuid AND character_id = $2::uuid
                      AND embedding <=> $3::vector < $4
                    LIMIT 1
                    """,
                    user_id,
                    character_id,
                    vec,
                    DUPLICATE_DISTANCE,
                )
                if duplicate:
                    continue
                await conn.execute(
                    """
                    INSERT INTO memories (id, user_id, character_id, content, importance, embedding)
                    VALUES (gen_random_uuid(), $1::uuid, $2::uuid, $3, $4, $5::vector)
                    """,
                    user_id,
                    character_id,
                    memory.content,
                    min(max(memory.importance, 1), 5),
                    vec,
                )
    except Exception:
        logger.exception("memory extraction failed")
