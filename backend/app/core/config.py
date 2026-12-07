import os
from pathlib import Path
from urllib.parse import urlsplit

from cryptography.fernet import Fernet
from pydantic import EmailStr, Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url

ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")

    environment: str = "development"
    database_url: SecretStr = SecretStr(f"sqlite:///{(ROOT / '.data/app.sqlite3').as_posix()}")
    app_encryption_key: SecretStr | None = None
    public_origin: str = "http://127.0.0.1:4317"
    legal_operator_name: str = ""
    privacy_contact_email: EmailStr | None = None
    support_contact_email: EmailStr | None = None
    gemini_api_key: SecretStr | None = None
    gemini_model: str = Field(default="gemini-3.5-flash-lite", pattern=r"^gemini-[a-z0-9.-]{1,70}$")
    additional_origins: str = "http://127.0.0.1:5173,http://localhost:4317,http://localhost:5173"
    upstash_redis_rest_url: str = ""
    upstash_redis_rest_token: SecretStr | None = None
    enable_demo: bool | None = None
    enable_signup: bool = True
    link_days: int = 30
    session_hours: int = 24
    release_sha: str = os.environ.get("RENDER_GIT_COMMIT", "local")
    health_host: str = os.environ.get("RENDER_EXTERNAL_HOSTNAME", "")
    dist_dir: Path = ROOT / "dist"
    local_key_file: Path = ROOT / ".data/app.key"

    @property
    def production(self):
        return self.environment == "production"

    @property
    def demo_enabled(self):
        return self.enable_demo if self.enable_demo is not None else not self.production

    @property
    def origins(self):
        aliases = set() if self.production else set(self.additional_origins.split(","))
        return {origin.rstrip("/") for origin in aliases | {self.public_origin} if origin}

    @property
    def db_url(self):
        url = make_url(self.database_url.get_secret_value())
        return url.set(drivername="postgresql+psycopg") if url.drivername in {"postgres", "postgresql"} else url

    @model_validator(mode="after")
    def validate_values(self):
        if self.environment not in {"development", "test", "production"}:
            raise ValueError("Unknown application environment.")
        if not 1 <= self.link_days <= 90 or not 1 <= self.session_hours <= 168:
            raise ValueError("Invalid link or session lifetime.")
        if bool(self.upstash_redis_rest_url) != bool(self.upstash_redis_rest_token):
            raise ValueError("Set both Upstash REST variables.")
        if self.upstash_redis_rest_url and urlsplit(self.upstash_redis_rest_url).scheme != "https":
            raise ValueError("Use an HTTPS Upstash endpoint.")
        if self.production:
            if self.db_url.get_backend_name() != "postgresql" or self.db_url.query.get("sslmode") not in {
                "require",
                "verify-ca",
                "verify-full",
            }:
                raise ValueError("Production requires a TLS-enabled PostgreSQL connection.")
            origin = urlsplit(self.public_origin)
            if (
                origin.scheme != "https"
                or not origin.hostname
                or origin.path.strip("/")
                or origin.query
                or origin.fragment
            ):
                raise ValueError("Set PUBLIC_ORIGIN to the HTTPS origin of the deployed app.")
            if not self.app_encryption_key or not self.upstash_redis_rest_token:
                raise ValueError("Production requires the encryption key and Upstash credentials.")
        return self


def load_key(settings: Settings) -> bytes:
    if settings.app_encryption_key:
        return settings.app_encryption_key.get_secret_value().encode()
    path = settings.local_key_file
    path.parent.mkdir(parents=True, exist_ok=True)
    try:
        descriptor = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
        with os.fdopen(descriptor, "wb") as handle:
            handle.write(Fernet.generate_key())
    except FileExistsError:
        pass
    return path.read_bytes().strip()
