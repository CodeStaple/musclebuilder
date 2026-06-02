from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=None, extra="ignore")

    database_url: str = "postgresql+asyncpg://musclebuilder:musclebuilder@localhost:5432/musclebuilder"
    cors_origins: str = "http://127.0.0.1:3000,http://localhost:3000"
    # Auth0 — primary user authentication. The API only *validates* access
    # tokens (RS256 via JWKS); login/refresh happen in Auth0 + the web SDK.
    auth0_domain: str = ""  # e.g. "musclebuilder.eu.auth0.com" (no scheme)
    auth0_audience: str = ""  # API identifier configured in Auth0
    auth0_issuer: str = ""  # defaults to https://{auth0_domain}/ when blank
    auth0_algorithms: str = "RS256"
    # Namespace for custom claims (email/name) added via an Auth0 Action.
    auth0_claims_namespace: str = "https://musclebuilder.app/"
    # Personal API tokens for the external CRUD API (minted in-platform).
    api_token_prefix: str = "mb"
    groq_api_key: str = ""
    # Voice coach TTS (Groq PlayAI). Requires accepting the model terms once.
    groq_tts_model: str = "playai-tts"
    groq_tts_voice: str = "Briggs-PlayAI"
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
    public_api_url: str = "http://127.0.0.1:8000"
    # Web push (VAPID) + APNs — shared notifications service (web + iOS).
    vapid_public_key: str = ""
    vapid_private_key: str = ""
    vapid_subject: str = "mailto:admin@musclebuilder.app"
    apns_key_id: str = ""
    apns_team_id: str = ""
    apns_bundle_id: str = "app.musclebuilder.MuscleBuilder"
    apns_key_p8: str = ""  # contents of the AuthKey_XXXX.p8
    apns_use_sandbox: bool = True
    # SMTP (daily newsletter). Unset host -> sender degrades to a logged no-op.
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_use_tls: bool = True  # STARTTLS on submission port 587
    smtp_from_email: str = "coach@musclebuilder.app"
    smtp_from_name: str = "MuscleBuilder"


settings = Settings()
