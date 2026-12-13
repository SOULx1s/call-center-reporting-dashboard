import json
from datetime import datetime
from pathlib import Path
from typing import Optional
from fastapi import HTTPException

from app.core.config import settings
from app.core.cache import pbx_cache, manual_pbx_data
from app.schemas.common import ChartDataPoint, WeeklyCurvePoint
from app.schemas.pbx import (
    PBXKPICard,
    PBXAgentRow,
    PBXReportResponse,
    MetricDetailResponse,
)


def _ensure_mock_pbx_exists(file_path: str) -> None:
    """Creates mock PBX data in English matching real metrics on first run"""
    path = Path(file_path)
    if path.exists():
        return

    path.parent.mkdir(parents=True, exist_ok=True)
    sample_data = {
        "from_date": "2026-11-20",
        "to_date": "2026-11-20",
        "kpis": [
            {
                "id": "total_calls",
                "title": "Total Calls",
                "numeric_value": 112,
                "display_value": "112",
                "unit": "calls",
                "change_percent": 14.3,
            },
            {
                "id": "abandoned_rate",
                "title": "Abandoned Rate",
                "numeric_value": 6.25,
                "display_value": "6.25%",
                "unit": "%",
                "change_percent": -1.8,
            },
            {
                "id": "avg_wait_time",
                "title": "Average Wait Time",
                "numeric_value": 9,
                "display_value": "00:00:09",
                "unit": "sec",
                "change_percent": -18.2,
            },
            {
                "id": "avg_talk_time",
                "title": "Average Talk Time",
                "numeric_value": 156,
                "display_value": "00:02:36",
                "unit": "sec",
                "change_percent": 5.4,
            },
            {
                "id": "callback_calls",
                "title": "Callback Calls",
                "numeric_value": 0,
                "display_value": "0",
                "unit": "calls",
                "change_percent": 0.0,
            },
        ],
        "agents": [
            {"agent_id": "101", "name": "-", "total_calls": 115, "answered_calls": 0, "answered_rate": 0.00, "avg_talk_time": "00:00:00"},
            {"agent_id": "102", "name": "-", "total_calls": 98, "answered_calls": 14, "answered_rate": 14.29, "avg_talk_time": "00:02:26"},
            {"agent_id": "103", "name": "-", "total_calls": 91, "answered_calls": 20, "answered_rate": 21.98, "avg_talk_time": "00:02:05"},
            {"agent_id": "104", "name": "-", "total_calls": 91, "answered_calls": 12, "answered_rate": 13.19, "avg_talk_time": "00:02:05"},
            {"agent_id": "105", "name": "-", "total_calls": 94, "answered_calls": 10, "answered_rate": 10.64, "avg_talk_time": "00:03:35"},
            {"agent_id": "106", "name": "-", "total_calls": 92, "answered_calls": 10, "answered_rate": 10.87, "avg_talk_time": "00:03:01"},
            {"agent_id": "107", "name": "-", "total_calls": 210, "answered_calls": 0, "answered_rate": 0.00, "avg_talk_time": "00:00:00"},
            {"agent_id": "108", "name": "-", "total_calls": 112, "answered_calls": 1, "answered_rate": 0.89, "avg_talk_time": "00:01:14"},
            {"agent_id": "109", "name": "-", "total_calls": 277, "answered_calls": 0, "answered_rate": 0.00, "avg_talk_time": "00:00:00"},
            {"agent_id": "110", "name": "-", "total_calls": 89, "answered_calls": 13, "answered_rate": 14.61, "avg_talk_time": "00:02:47"},
        ],
        "metrics_details": {
            "total_calls": {
                "title": "Total Calls",
                "unit": "calls",
                "today_value": 112,
                "today_display": "112",
                "yesterday_value": 98,
                "yesterday_display": "98",
                "change_percent": 14.3,
                "trend": "up",
                "weekly_curve": [
                    {"day_label": "Sat", "value": 85, "display_value": "85 calls"},
                    {"day_label": "Sun", "value": 104, "display_value": "104 calls"},
                    {"day_label": "Mon", "value": 119, "display_value": "119 calls"},
                    {"day_label": "Tue", "value": 95, "display_value": "95 calls"},
                    {"day_label": "Wed", "value": 108, "display_value": "108 calls"},
                    {"day_label": "Thu", "value": 98, "display_value": "98 calls"},
                    {"day_label": "Fri", "value": 112, "display_value": "112 calls"},
                ],
            },
            "abandoned_rate": {
                "title": "Abandoned Rate",
                "unit": "%",
                "today_value": 6.25,
                "today_display": "6.25%",
                "yesterday_value": 8.05,
                "yesterday_display": "8.05%",
                "change_percent": -1.8,
                "trend": "down",
                "weekly_curve": [
                    {"day_label": "Sat", "value": 9.1, "display_value": "9.10%"},
                    {"day_label": "Sun", "value": 7.4, "display_value": "7.40%"},
                    {"day_label": "Mon", "value": 8.8, "display_value": "8.80%"},
                    {"day_label": "Tue", "value": 6.9, "display_value": "6.90%"},
                    {"day_label": "Wed", "value": 7.2, "display_value": "7.20%"},
                    {"day_label": "Thu", "value": 8.05, "display_value": "8.05%"},
                    {"day_label": "Fri", "value": 6.25, "display_value": "6.25%"},
                ],
            },
            "avg_wait_time": {
                "title": "Average Wait Time",
                "unit": "sec",
                "today_value": 9,
                "today_display": "00:00:09",
                "yesterday_value": 11,
                "yesterday_display": "00:00:11",
                "change_percent": -18.2,
                "trend": "down",
                "weekly_curve": [
                    {"day_label": "Sat", "value": 14, "display_value": "00:00:14"},
                    {"day_label": "Sun", "value": 12, "display_value": "00:00:12"},
                    {"day_label": "Mon", "value": 15, "display_value": "00:00:15"},
                    {"day_label": "Tue", "value": 10, "display_value": "00:00:10"},
                    {"day_label": "Wed", "value": 11, "display_value": "00:00:11"},
                    {"day_label": "Thu", "value": 11, "display_value": "00:00:11"},
                    {"day_label": "Fri", "value": 9, "display_value": "00:00:09"},
                ],
            },
            "avg_talk_time": {
                "title": "Average Talk Time",
                "unit": "sec",
                "today_value": 156,
                "today_display": "00:02:36",
                "yesterday_value": 148,
                "yesterday_display": "00:02:28",
                "change_percent": 5.4,
                "trend": "up",
                "weekly_curve": [
                    {"day_label": "Sat", "value": 140, "display_value": "00:02:20"},
                    {"day_label": "Sun", "value": 152, "display_value": "00:02:32"},
                    {"day_label": "Mon", "value": 161, "display_value": "00:02:41"},
                    {"day_label": "Tue", "value": 145, "display_value": "00:02:25"},
                    {"day_label": "Wed", "value": 150, "display_value": "00:02:30"},
                    {"day_label": "Thu", "value": 148, "display_value": "00:02:28"},
                    {"day_label": "Fri", "value": 156, "display_value": "00:02:36"},
                ],
            },
            "callback_calls": {
                "title": "Callback Calls",
                "unit": "calls",
                "today_value": 0,
                "today_display": "0",
                "yesterday_value": 2,
                "yesterday_display": "2",
                "change_percent": -100.0,
                "trend": "down",
                "weekly_curve": [
                    {"day_label": "Sat", "value": 3, "display_value": "3 calls"},
                    {"day_label": "Sun", "value": 1, "display_value": "1 call"},
                    {"day_label": "Mon", "value": 4, "display_value": "4 calls"},
                    {"day_label": "Tue", "value": 0, "display_value": "0 calls"},
                    {"day_label": "Wed", "value": 1, "display_value": "1 call"},
                    {"day_label": "Thu", "value": 2, "display_value": "2 calls"},
                    {"day_label": "Fri", "value": 0, "display_value": "0 calls"},
                ],
            },
        },
    }
    with open(path, "w", encoding="utf-8") as f:
        json.dump(sample_data, f, ensure_ascii=False, indent=2)


def _load_raw_pbx_data() -> dict:
    if manual_pbx_data is not None:
        return manual_pbx_data
    if settings.USE_MOCK_DATA:
        _ensure_mock_pbx_exists(settings.MOCK_PBX_PATH)
        with open(settings.MOCK_PBX_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    raise NotImplementedError("Live PBX database connection not enabled yet.")


def get_pbx_report(
    from_date: Optional[str] = None,
    to_date: Optional[str] = None,
) -> PBXReportResponse:
    cache_key = f"pbx_{from_date}_{to_date}"
    if not settings.USE_MOCK_DATA and manual_pbx_data is None and cache_key in pbx_cache:
        return pbx_cache[cache_key]

    raw = _load_raw_pbx_data()

    formatted_agents: list[PBXAgentRow] = []
    for item in raw.get("agents", []):
        raw_name = str(item.get("name", "")).strip()
        agent_id = str(item["agent_id"])
        display_name = f"Ext {agent_id}" if raw_name in ("", "-", "None") else raw_name

        formatted_agents.append(
            PBXAgentRow(
                agent_id=agent_id,
                name=display_name,
                total_calls=int(item["total_calls"]),
                answered_calls=int(item["answered_calls"]),
                answered_rate=float(item["answered_rate"]),
                avg_talk_time=str(item["avg_talk_time"]),
            )
        )

    sorted_agents = sorted(
        formatted_agents,
        key=lambda a: (a.answered_calls, a.answered_rate),
        reverse=True,
    )

    total_answered = sum(a.answered_calls for a in sorted_agents)
    total_calls_kpi = next((k["numeric_value"] for k in raw.get("kpis", []) if k["id"] == "total_calls"), 112)
    abandoned_rate_kpi = next((k["numeric_value"] for k in raw.get("kpis", []) if k["id"] == "abandoned_rate"), 6.25)
    estimated_abandoned = round(total_calls_kpi * (abandoned_rate_kpi / 100))

    pie_chart = [
        ChartDataPoint(name="Answered Calls", value=float(total_answered), display_value=f"{total_answered} calls"),
        ChartDataPoint(name="Abandoned Calls", value=float(estimated_abandoned), display_value=f"{abandoned_rate_kpi}%"),
    ]

    bar_chart = [
        ChartDataPoint(
            name=agent.name,
            value=float(agent.answered_calls),
            display_value=f"{agent.answered_calls} answered ({agent.answered_rate}%)",
        )
        for agent in sorted_agents
    ]

    report = PBXReportResponse(
        from_date=from_date or raw.get("from_date", "2026-11-20"),
        to_date=to_date or raw.get("to_date", "2026-11-20"),
        last_updated=datetime.now(),
        kpis=[PBXKPICard(**k) for k in raw.get("kpis", [])],
        pie_chart=pie_chart,
        bar_chart=bar_chart,
        agents=sorted_agents,
    )

    if not settings.USE_MOCK_DATA and manual_pbx_data is None:
        pbx_cache[cache_key] = report

    return report


def get_pbx_metric_detail(metric_id: str) -> MetricDetailResponse:
    raw = _load_raw_pbx_data()
    details_map = raw.get("metrics_details", {})

    if metric_id not in details_map:
        raise HTTPException(status_code=404, detail=f"Metric '{metric_id}' not found")

    detail = details_map[metric_id]
    today_vs_yesterday_bar = [
        ChartDataPoint(
            name="Yesterday",
            value=float(detail["yesterday_value"]),
            display_value=str(detail["yesterday_display"]),
        ),
        ChartDataPoint(
            name="Today",
            value=float(detail["today_value"]),
            display_value=str(detail["today_display"]),
        ),
    ]

    return MetricDetailResponse(
        metric_id=metric_id,
        title=detail["title"],
        unit=detail.get("unit"),
        today_value=float(detail["today_value"]),
        today_display=str(detail["today_display"]),
        yesterday_value=float(detail["yesterday_value"]),
        yesterday_display=str(detail["yesterday_display"]),
        change_percent=float(detail["change_percent"]),
        trend=detail["trend"],
        today_vs_yesterday_bar=today_vs_yesterday_bar,
        weekly_curve=[WeeklyCurvePoint(**pt) for pt in detail.get("weekly_curve", [])],
    )