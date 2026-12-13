from pydantic import BaseModel, Field
from typing import List, Optional, Literal
from datetime import datetime
from app.schemas.common import ChartDataPoint, WeeklyCurvePoint


class PBXKPICard(BaseModel):
    """بطاقة مؤشر علوية قابلة للضغط في صفحة البدالة"""
    id: str = Field(..., examples=["total_calls", "abandoned_rate", "avg_wait_time", "avg_talk_time", "callback_calls"])
    title: str = Field(..., examples=["إجمالي المكالمات"])
    numeric_value: float = Field(..., examples=[112.0])
    display_value: str = Field(..., examples=["112", "6.25%", "00:00:09"])
    unit: Optional[str] = Field(None, examples=["مكالمة", "%", "ثانية"])
    change_percent: Optional[float] = Field(None, description="نسبة التغير مقارنة بالبارحة")


class PBXAgentRow(BaseModel):
    """صف بيانات التحويلة في جدول البدالة ولوحة الصدارة"""
    agent_id: str = Field(..., examples=["103"])
    name: str = Field(..., examples=["تحويلة 103"])
    total_calls: int = Field(..., ge=0, examples=[91])
    answered_calls: int = Field(..., ge=0, examples=[20])
    answered_rate: float = Field(..., ge=0, examples=[21.98])
    avg_talk_time: str = Field(..., examples=["00:02:05"])


class PBXReportResponse(BaseModel):
    """الاستجابة الكاملة للصفحة الأولى (البدالات والنسب)"""
    from_date: str = Field(..., examples=["2026-11-20"])
    to_date: str = Field(..., examples=["2026-11-20"])
    last_updated: datetime = Field(default_factory=datetime.now)
    kpis: List[PBXKPICard]
    pie_chart: List[ChartDataPoint]
    bar_chart: List[ChartDataPoint]
    agents: List[PBXAgentRow]


class MetricDetailResponse(BaseModel):
    """صفحة التفاصيل عند الضغط على أي بطاقة علوية في صفحة البدالة"""
    metric_id: str
    title: str
    unit: Optional[str] = None
    today_value: float
    today_display: str
    yesterday_value: float
    yesterday_display: str
    change_percent: float
    trend: Literal["up", "down", "neutral"]
    today_vs_yesterday_bar: List[ChartDataPoint]
    weekly_curve: List[WeeklyCurvePoint]