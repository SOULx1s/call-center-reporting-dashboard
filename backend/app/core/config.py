import os
from pathlib import Path
from typing import List

BASE_DIR = Path(__file__).resolve().parent.parent.parent
DATA_DIR = BASE_DIR / "data"
STATIC_DIR = BASE_DIR / "static"
AVATARS_DIR = STATIC_DIR / "avatars"

DATA_DIR.mkdir(parents=True, exist_ok=True)
AVATARS_DIR.mkdir(parents=True, exist_ok=True)

# قراءة متغيرات ملف .env إن وجد
ENV_FILE = BASE_DIR / ".env"
if ENV_FILE.exists():
    for line in ENV_FILE.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip())

DB_PATH = DATA_DIR / "employees.db"

PROJECT_NAME = "Call Center Reporting System"
API_PREFIX = "/api"
CORS_ORIGINS: List[str] = ["*"]

# الرمز السري للتيم ليدر لاستخراج التقارير
EXPORT_PIN = os.getenv("EXPORT_PIN", "2026")

# إعدادات الكاش والبدالة (PBX)
CACHE_TTL_SECONDS = int(os.getenv("CACHE_TTL_SECONDS", "10"))
USE_MOCK_DATA = True
USE_MOCK_PBX_DATA = True
PBX_API_URL = os.getenv("PBX_API_URL", "")
PBX_API_KEY = os.getenv("PBX_API_KEY", "")
PBX_DB_URL = os.getenv("PBX_DB_URL", "")

# إعدادات المزامنة مع Google Sheets (صفحة الموظفين)
ENABLE_SHEETS_SYNC = os.getenv("ENABLE_SHEETS_SYNC", "true").lower() == "true"
GOOGLE_SHEET_EXPORT_URL = os.getenv(
    "GOOGLE_SHEET_EXPORT_URL",
    "https://docs.google.com/spreadsheets/"
    "lkjhgfdsa",
)

# المدة الافتراضية للمزامنة بالدقائق
DEFAULT_SYNC_INTERVAL_MINUTES = int(os.getenv("SHEETS_SYNC_INTERVAL_MINUTES", "60"))


class Settings:
    PROJECT_NAME: str = PROJECT_NAME
    API_PREFIX: str = API_PREFIX
    CORS_ORIGINS: List[str] = CORS_ORIGINS
    BASE_DIR: Path = BASE_DIR
    DATA_DIR: Path = DATA_DIR
    STATIC_DIR: Path = STATIC_DIR
    AVATARS_DIR: Path = AVATARS_DIR
    DB_PATH: Path = DB_PATH
    EXPORT_PIN: str = EXPORT_PIN

    CACHE_TTL_SECONDS: int = CACHE_TTL_SECONDS
    USE_MOCK_DATA: bool = USE_MOCK_DATA
    USE_MOCK_PBX_DATA: bool = USE_MOCK_PBX_DATA
    PBX_API_URL: str = PBX_API_URL
    PBX_API_KEY: str = PBX_API_KEY
    PBX_DB_URL: str = PBX_DB_URL

    ENABLE_SHEETS_SYNC: bool = ENABLE_SHEETS_SYNC
    GOOGLE_SHEET_EXPORT_URL: str = GOOGLE_SHEET_EXPORT_URL
    DEFAULT_SYNC_INTERVAL_MINUTES: int = DEFAULT_SYNC_INTERVAL_MINUTES


settings = Settings()