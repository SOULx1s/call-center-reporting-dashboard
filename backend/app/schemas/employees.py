from typing import Dict, List, Optional
from pydantic import BaseModel, Field
from app.schemas.pbx import ChartDataPoint, WeeklyCurvePoint


class CallReasonItem(BaseModel):
    rank: Optional[int] = None
    reason: str
    count: int
    percentage: float


class MetricTrendSeries(BaseModel):
    metric_id: str
    title: str
    unit: str = ""
    weekly_total: float = 0
    monthly_total: float = 0
    monthly_label: str = ""
    weekly_curve: List[WeeklyCurvePoint] = Field(default_factory=list)
    monthly_curve: List[WeeklyCurvePoint] = Field(default_factory=list)


class EmployeePerformanceItem(BaseModel):
    id: str
    name: str
    job_title: Optional[str] = None
    extension: Optional[str] = None
    is_team_leader: bool = False
    avatar_url: Optional[str] = None
    channel: str = "phone"
    total_calls: Optional[int] = 0
    incomplete_calls: int = 0
    status_label: Optional[str] = None


class EmployeesDailyReportResponse(BaseModel):
    report_title: str
    report_date: str
    available_dates: List[str] = Field(default_factory=list)
    report_date_label: str
    generated_at: str
    last_updated: str
    documented_calls: int
    documented_change_percent: float
    completed_rate: float
    peak_hour: str
    peak_hour_calls: int
    after_5pm_rate: float
    call_reasons: List[CallReasonItem] = Field(default_factory=list)
    unrecorded_status_count: int = 0
    employees: List[EmployeePerformanceItem] = Field(default_factory=list)
    other_channel_employees: List[EmployeePerformanceItem] = Field(default_factory=list)
    metric_trends: Dict[str, MetricTrendSeries] = Field(default_factory=dict)


class EmployeeProfileResponse(BaseModel):
    id: str
    name: str
    job_title: str
    department: str
    extension: str
    notes: str
    avatar_url: Optional[str] = None
    channel: str = "phone"
    status_label: Optional[str] = None
    today_calls: int
    today_incomplete: int
    yesterday_calls: int
    change_percent: float
    current_rank: Optional[int] = None
    weekly_total_calls: int
    top_3_count: int
    top_3_days: List[str] = Field(default_factory=list)
    today_vs_yesterday_bar: List[ChartDataPoint] = Field(default_factory=list)
    weekly_curve: List[WeeklyCurvePoint] = Field(default_factory=list)
    monthly_total_calls: int = 0
    monthly_label: str = ""
    monthly_curve: List[WeeklyCurvePoint] = Field(default_factory=list)


class EmployeeProfileUpdate(BaseModel):
    name: str
    job_title: str
    department: str
    extension: str
    notes: str


class DailyEmployeeScoreInput(BaseModel):
    id: str
    total_calls: Optional[int] = 0
    incomplete_calls: int = 0


class SaveDailyReportRequest(BaseModel):
    date: str
    records: List[DailyEmployeeScoreInput]