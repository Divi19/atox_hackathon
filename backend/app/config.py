"""Environment settings (PRD section 6). Values come from backend/.env locally, Render env in production."""
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
REPO_DIR = BACKEND_DIR.parent
DATA_DIR = REPO_DIR / "data"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    gemini_api_key: str = ""  # single-key fallback, used only when GEMINI_API_KEY_1..5 are all empty
    gemini_api_key_1: str = ""
    gemini_api_key_2: str = ""
    gemini_api_key_3: str = ""
    gemini_api_key_4: str = ""
    gemini_api_key_5: str = ""
    gemini_model_fast: str = ""
    gemini_model_reason: str = ""

    supabase_url: str = ""
    supabase_service_role_key: str = ""

    resend_api_key: str = ""
    email_from: str = "onboarding@resend.dev"
    demo_mode: bool = True
    demo_inbox: str = ""

    allowed_origins: str = "http://localhost:3000"
    usd_myr: str = ""  # indicative rate; blank means MYR is not shown

    @property
    def gemini_api_keys(self) -> list[str]:
        """GEMINI_API_KEY_1..5 in order, skipping empty ones."""
        keys = [k.strip() for k in (self.gemini_api_key_1, self.gemini_api_key_2, self.gemini_api_key_3,
                                    self.gemini_api_key_4, self.gemini_api_key_5) if k and k.strip()]
        if not keys and self.gemini_api_key.strip():
            keys = [self.gemini_api_key.strip()]
        return keys

    @property
    def origins(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]

    @property
    def usd_myr_rate(self) -> float | None:
        try:
            return float(self.usd_myr) if self.usd_myr.strip() else None
        except ValueError:
            return None

    @property
    def use_supabase(self) -> bool:
        return bool(self.supabase_url and self.supabase_service_role_key)


@lru_cache
def get_settings() -> Settings:
    return Settings()
