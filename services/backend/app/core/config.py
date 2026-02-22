from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import AnyHttpUrl, field_validator
from typing import List


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # ── App ──────────────────────────────────────
    ENVIRONMENT: str = "development"
    LOG_LEVEL: str = "INFO"

    # ── PostgreSQL ───────────────────────────────
    POSTGRES_HOST: str = "localhost"
    POSTGRES_PORT: int = 5432
    POSTGRES_DB: str = "cervixai"
    POSTGRES_USER: str = "cervixai"
    POSTGRES_PASSWORD: str = "changeme_postgres"

    @property
    def DATABASE_URL(self) -> str:
        return (
            f"postgresql+asyncpg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}"
            f"@{self.POSTGRES_HOST}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
        )

    # ── Redis ────────────────────────────────────
    REDIS_URL: str = "redis://localhost:6379/0"

    # ── MinIO ────────────────────────────────────
    MINIO_ENDPOINT: str = "localhost:9000"
    MINIO_ACCESS_KEY: str = "minioadmin"
    MINIO_SECRET_KEY: str = "changeme_minio"
    MINIO_BUCKET_EXAMS: str = "exams"
    MINIO_SECURE: bool = False

    # ── JWT ──────────────────────────────────────
    JWT_SECRET_KEY: str = "changeme_jwt_super_secret_key_at_least_32_chars"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # ── ML Service ───────────────────────────────
    ML_SERVICE_URL: str = "http://ml-service:8001"

    # ── CORS ─────────────────────────────────────
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://localhost:8081",
        "exp://localhost:8081",
    ]

    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors(cls, v):
        if isinstance(v, str):
            import json
            return json.loads(v)
        return v


settings = Settings()

# Detecta segredos padrão em produção e aborta com mensagem clara.
if settings.ENVIRONMENT == "production":
    _DEFAULT_SECRETS = {
        "POSTGRES_PASSWORD": "changeme_postgres",
        "MINIO_SECRET_KEY": "changeme_minio",
        "JWT_SECRET_KEY": "changeme_jwt_super_secret_key_at_least_32_chars",
    }
    for _var, _default in _DEFAULT_SECRETS.items():
        if getattr(settings, _var) == _default:
            raise RuntimeError(
                f"[SEGURANÇA] {_var} está com o valor padrão de desenvolvimento. "
                "Gere segredos seguros com scripts/generate-secrets.sh antes de rodar em produção."
            )
