from cachetools import TTLCache
from typing import Any, Optional
from app.core.config import settings

# كاش مؤقت لتقارير البدالة الحية (الصفحة الأولى)
pbx_cache: TTLCache = TTLCache(maxsize=100, ttl=settings.CACHE_TTL_SECONDS)

# كاش لتقارير الموظفين ومركز خدمة المضمونين (الصفحة الثانية)
employees_cache: dict[str, Any] = {
    "mtime": None,
    "data": None,
}

# مخازن مؤقتة للاختبار اليدوي المباشر عبر واجهة FastAPI (/docs)
manual_pbx_data: Optional[dict[str, Any]] = None
manual_employees_data: Optional[dict[str, Any]] = None