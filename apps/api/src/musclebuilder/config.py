from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=None, extra="ignore")

    database_url: str = "postgresql+asyncpg://musclebuilder:musclebuilder@localhost:5432/musclebuilder"
    cors_origins: str = "http://127.0.0.1:3000,http://localhost:3000"
    jwt_secret: str = "dev-secret-change-me"
    refresh_token_secret: str = "dev-refresh-secret"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    refresh_token_expire_days: int = 30
    groq_api_key: str = ""
    usda_fdc_api_key: str = ""
    s3_endpoint: str = "http://localhost:9000"
    s3_bucket: str = "musclebuilder"
    s3_access_key: str = "minioadmin"
    s3_secret_key: str = "minioadmin"
    redis_url: str = "redis://localhost:6379/0"
    max_ai_requests_per_day: int = 200
    log_level: str = "info"
    sentry_dsn: str = ""
    garmin_consumer_key: str = ""
    garmin_consumer_secret: str = ""
    garmin_callback_url: str = "http://127.0.0.1:8000/health/garmin/callback"
    public_app_url: str = "http://127.0.0.1:3000"


settings = Settings()
