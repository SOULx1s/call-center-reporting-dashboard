from pydantic import BaseModel, Field
from typing import Optional


class ChartDataPoint(BaseModel):
    """نقطة بيانات للمخططات الدائرية (Pie) ومخططات الأعمدة (Bar)"""
    name: str
    value: float
    display_value: Optional[str] = None


class WeeklyCurvePoint(BaseModel):
    """نقطة بيانات للمنحنى الأسبوعي (Curve / Line Chart)"""
    day_label: str = Field(..., examples=["الأحد", "2026-11-20"])
    value: float
    display_value: str
    rank: Optional[int] = Field(None, description="ترتيب الموظف في ذلك اليوم إن وجد")