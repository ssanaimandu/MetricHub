"""Application configuration management."""

from pydantic_settings import BaseSettings
from pathlib import Path


class Settings(BaseSettings):
    """MetricHub application settings."""

    APP_NAME: str = "MetricHub"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False

    # Server
    HOST: str = "0.0.0.0"
    PORT: int = 8080

    # Internal database (SQLite for settings storage)
    DATABASE_URL: str = "sqlite+aiosqlite:///./data/metrichub.db"
    DATA_DIR: Path = Path("./data")

    # CORS
    CORS_ORIGINS: list[str] = ["*"]

    # Admin
    ADMIN_PASSWORD: str = "admin"

    # Scheduler
    DEFAULT_REFRESH_INTERVAL: int = 60  # seconds

    model_config = {"env_prefix": "METRICHUB_", "env_file": ".env"}


settings = Settings()
