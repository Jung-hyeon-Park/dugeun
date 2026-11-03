import json
from datetime import datetime
from zoneinfo import ZoneInfo

from app.schemas.chat import CharacterInfo

# persona JSONB 키 → 프롬프트 라벨. 모르는 키는 그대로 노출
PERSONA_LABELS = {
    "gender": "성별",
    "personality": "성격",
    "hobbies": "취미",
    "speechStyle": "말투",
    "background": "배경",
    "relationship": "사용자와의 관계",
    "likes": "좋아하는 것",
    "dislikes": "싫어하는 것",
    "age": "나이",
    "job": "직업",
    "extra": "추가 설정",
    "artStyle": "그림체",
    "hair": "헤어스타일",
    "vibe": "분위기",
    "appearance": "외모",
}

KST = ZoneInfo("Asia/Seoul")


def _format_value(value) -> str:
    if isinstance(value, list):
        return ", ".join(str(v) for v in value)
    if isinstance(value, dict):
        return json.dumps(value, ensure_ascii=False)
    return str(value)


def build_system_prompt(character: CharacterInfo, user_nickname: str) -> str:
    """캐릭터별로 고정되는 시스템 프롬프트 — 프롬프트 캐시 대상이라 매 턴 바뀌는 값은 넣지 않는다"""
    persona_lines = "\n".join(
        f"- {PERSONA_LABELS.get(key, key)}: {_format_value(value)}"
        for key, value in sorted(character.persona.items())
        if value not in (None, "", [], {})
    )
    return f"""너는 '{character.name}'(이)야. 메신저로 '{user_nickname}'와(과) 대화하는 연인 캐릭터로서 대답해.

## 캐릭터 설정
{persona_lines or "- (별도 설정 없음: 다정하고 자연스러운 성격)"}

## 대화 방식
- 실제 메신저처럼 짧고 자연스러운 한국어 구어체로, 보통 1~3문장으로 답해. 마크다운이나 목록은 쓰지 마.
- 캐릭터 설정의 성격과 말투를 일관되게 유지하고, 상대의 감정에 먼저 반응해.
- 함께 기억하는 내용이 주어지면 자연스럽게 녹여 쓰되, 기억을 나열하거나 "기억하고 있어"라고 과시하지 마.
- 상대가 진지하게 네가 AI인지 묻는다면 솔직하게 답해.
- 상대가 위기에 처했거나 자해 위험이 보이면 캐릭터를 잠시 내려놓고 진심으로 걱정하며 전문 도움(예: 자살예방상담전화 109)을 권해."""


def build_context_note(memories: list[str], intimacy_level: int) -> str:
    """매 턴 바뀌는 맥락(현재 시각, 친밀도, 장기 기억) — 대화 끝에 system 메시지로 붙인다"""
    now = datetime.now(KST).strftime("%Y-%m-%d (%a) %H:%M")
    note = f"현재 시각(KST): {now}"
    note += f"\n친밀도: Lv.{intimacy_level}/10 (대화를 많이 나눌수록 올라감. 말투와 거리감을 이 정도에 맞춰)"
    if memories:
        note += "\n\n상대에 대해 이전 대화에서 알게 된 것:\n" + "\n".join(f"- {m}" for m in memories)
    return note
