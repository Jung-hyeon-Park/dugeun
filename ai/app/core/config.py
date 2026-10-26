from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql://dugeun:dugeun@localhost:5432/dugeun"
    ai_internal_key: str = ""

    anthropic_api_key: str = ""
    claude_model: str = "claude-opus-5-5"
    claude_effort: str = "low"
    # adaptive thinking 토큰도 여기 포함되므로 넉넉하게
    claude_max_tokens: int = 8000

    voyage_api_key: str = ""
    embedding_model: str = "voyage-3.5"
    memory_top_k: int = 6

    @property
    def memory_enabled(self) -> bool:
        return bool(self.voyage_api_key)


@lru_cache
def get_settings() -> Settings:
    return Settings()
