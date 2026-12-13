from fastapi import APIRouter, Query
from typing import Optional

from app.schemas.pbx import PBXReportResponse, MetricDetailResponse
from app.services.pbx_service import get_pbx_report, get_pbx_metric_detail
from app.core import cache

router = APIRouter()


@router.get("/report", response_model=PBXReportResponse)
def read_pbx_report(
    from_date: Optional[str] = Query(None, description="تاريخ البداية YYYY-MM-DD"),
    to_date: Optional[str] = Query(None, description="تاريخ النهاية YYYY-MM-DD"),
):
    """جلب بيانات الصفحة الأولى: البطاقات العليا، الدوائر، البارات، وجدول التحويلات"""
    return get_pbx_report(from_date=from_date, to_date=to_date)


@router.get("/metrics/{metric_id}", response_model=MetricDetailResponse)
def read_pbx_metric_detail(metric_id: str):
    """جلب تفاصيل المؤشر عند الضغط على أي بطاقة علوية (اليوم vs البارحة + المنحنى الأسبوعي)"""
    return get_pbx_metric_detail(metric_id=metric_id)


@router.post("/test/manual")
def inject_manual_pbx(payload: dict):
    """حقن بيانات تجريبية يدوياً لصفحة البدالة من المتصفح"""
    cache.manual_pbx_data = payload
    return {"status": "تم تحديث بيانات البدالة التجريبية بنجاح"}


@router.delete("/test/manual")
def reset_manual_pbx():
    """العودة إلى قراءة البيانات من ملف mock_pbx.json"""
    cache.manual_pbx_data = None
    return {"status": "تمت العودة إلى ملف محاكاة البدالة الافتراضي"}