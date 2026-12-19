"""Application settings, read once from the environment (see .env.example)."""

import os
from typing import List

from dotenv import load_dotenv

load_dotenv()


def _bool(name: str, default: str) -> bool:
    return os.getenv(name, default).strip().lower() in ("1", "true", "yes", "on")


def _list(name: str, default: str) -> List[str]:
    return [item.strip() for item in os.getenv(name, default).split(",") if item.strip()]


ENVIRONMENT = os.getenv("ENVIRONMENT", "development").lower()
DEBUG = _bool("DEBUG", "false")
LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO").upper()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://localhost:5432/linknest")

# Auth
JWT_SECRET = os.getenv("JWT_SECRET", "")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "120"))
REFRESH_TOKEN_EXPIRE_DAYS = int(os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", "7"))
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")

# Cookies. Leave COOKIE_DOMAIN empty for localhost.
COOKIE_DOMAIN = os.getenv("COOKIE_DOMAIN") or None
SECURE_COOKIES = _bool("SECURE_COOKIES", "true")
COOKIE_SAMESITE = os.getenv("COOKIE_SAMESITE", "lax")

# Browser clients allowed to call the API
ALLOWED_ORIGINS = _list("ALLOWED_ORIGINS", "http://localhost:5173")
CHROME_EXTENSION_IDS = _list("CHROME_EXTENSION_IDS", "")

# Screenshot storage (Bunny Edge Storage)
BUNNY_API_KEY = os.getenv("BUNNY_API_KEY")
BUNNY_STORAGE_HOST = os.getenv("BUNNY_STORAGE_HOST", "storage.bunnycdn.com")
BUNNY_STORAGE_ZONE = os.getenv("BUNNY_STORAGE_ZONE", "")
CDN_URL = (os.getenv("CDN_URL") or "").rstrip("/")

# Payments
PAYPAL_API = os.getenv("PAYPAL_API", "https://api-m.sandbox.paypal.com")
PAYPAL_CLIENT_ID = os.getenv("PAYPAL_CLIENT_ID")
PAYPAL_CLIENT_SECRET = os.getenv("PAYPAL_CLIENT_SECRET")

# Email (password reset codes)
MAILGUN_API_KEY = os.getenv("MAILGUN_API_KEY")
MAILGUN_DOMAIN = os.getenv("MAILGUN_DOMAIN", "")
SUPPORT_EMAIL = os.getenv("SUPPORT_EMAIL", "support@example.com")

if len(JWT_SECRET) < 32:
    raise RuntimeError("JWT_SECRET must be set to at least 32 characters (see .env.example)")


def cors_origins() -> List[str]:
    """Web origins plus the extension origins that may send credentialed requests."""
    return ALLOWED_ORIGINS + [f"chrome-extension://{i}" for i in CHROME_EXTENSION_IDS]
