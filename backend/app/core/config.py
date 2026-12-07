"""Configuración de la aplicación, leída de variables de entorno (.env)."""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "ClinicaApp API"
    database_url: str = "postgresql+psycopg://clinica:clinica@localhost:5432/clinica"

    # Seguridad (HU-101)
    secret_key: str = "cambia-esta-clave-en-produccion"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60

    # CORS: orígenes separados por coma
    cors_origins: str = "http://localhost:5173,http://localhost:8080"

    # IA (HU-012). Si llm_api_key está vacío se usa el resumen por reglas.
    llm_api_key: str | None = None
    llm_base_url: str = "https://api.openai.com/v1"
    llm_model: str = "gpt-4o-mini"
    llm_timeout_seconds: float = 20.0

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
