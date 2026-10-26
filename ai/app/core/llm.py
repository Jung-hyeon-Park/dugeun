import anthropic

from app.core.config import get_settings

_client: anthropic.AsyncAnthropic | None = None


def get_client() -> anthropic.AsyncAnthropic:
    global _client
    if _client is None:
        key = get_settings().anthropic_api_key
        # 키가 없으면 SDK 기본 자격 증명 탐색(ANTHROPIC_API_KEY 등)에 맡김
        _client = anthropic.AsyncAnthropic(api_key=key) if key else anthropic.AsyncAnthropic()
    return _client
