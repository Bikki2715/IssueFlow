"""Application configuration loaded from environment variables."""

from functools import lru_cache
import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent.parent
PROJECT_ROOT = BASE_DIR.parent

load_dotenv(PROJECT_ROOT / ".env")
load_dotenv(BASE_DIR / ".env", override=False)


class Settings:
    APP_NAME: str = os.getenv("APP_NAME", "IssueFlow")
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    DEBUG: bool = os.getenv("DEBUG", "true").lower() in {"1", "true", "yes"}

    SECRET_KEY: str = os.getenv(
        "SECRET_KEY",
        "issueflow-dev-secret-key-change-me-in-production-32chars",
    )
    JWT_ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(
        os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "720")
    )

    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        f"sqlite:///{(BASE_DIR / 'issueflow.db').as_posix()}",
    )

    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173",
        ).split(",")
        if origin.strip()
    ]

    SEED_DEMO_DATA: bool = os.getenv("SEED_DEMO_DATA", "true").lower() in {
        "1",
        "true",
        "yes",
    }


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
