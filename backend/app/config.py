from pathlib import Path

from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")

    database_url: str = "postgresql+psycopg://localhost:5432/insightiq_dev"
    ai_user_limit: int = 10  # questions per user per day
    ai_total_limit: int = 50  # questions for the whole app per day
    max_users: int = 100
    max_datasets: int = 5  # per user
    cookie_secure: bool = False  # set to true when served over HTTPS
    gemini_api_key: SecretStr = SecretStr("")
    gemini_model: str = "gemini-3.5-flash-lite"

    @field_validator("database_url")
    @classmethod
    def use_psycopg(cls, url: str) -> str:
        # Hosts give addresses starting postgresql://; SQLAlchemy needs the driver named.
        return url.replace("postgresql://", "postgresql+psycopg://", 1)


settings = Settings()
