import calendar
import json
from collections import defaultdict
from datetime import datetime
from typing import Dict, List, Optional

from app.core.database import get_db_connection, get_last_sync_info
from app.schemas.employees import (
    CallReasonItem,
    EmployeePerformanceItem,
    EmployeeProfileResponse,
    EmployeeProfileUpdate,
    EmployeesDailyReportResponse,
    MetricTrendSeries,
    SaveDailyReportRequest,
)
from app.schemas.pbx import ChartDataPoint, WeeklyCurvePoint


def _get_available_dates(conn) -> List[str]:
    rows = conn.execute(
        "SELECT DISTINCT report_date FROM daily_call_records ORDER BY report_date DESC"
    ).fetchall()
    dates = [r["report_date"] for r in rows if r["report_date"]]
    if not dates:
        return [datetime.now().strftime("%Y-%m-%d")]
    return dates


def _normalize_date_param(date_val: Optional[str]) -> Optional[str]:
    if not date_val:
        return None
    cleaned = date_val.strip().replace("/", "-")
    return cleaned if cleaned else None


def _format_arabic_date_label(date_str: str) -> str:
    try:
        dt = datetime.strptime(date_str, "%Y-%m-%d")
        return dt.strftime("%Y/%m/%d")
    except ValueError:
        return date_str


def _build_center_metric_trends(
    conn, selected_date: str, available_dates: List[str], strictly_before: List[str]
) -> Dict[str, MetricTrendSeries]:
    """حساب المنحنيات الأسبوعية والشهرية لمؤشرات المركز الرئيسية"""
    past_or_equal = [d for d in available_dates if d <= selected_date]
    if selected_date in past_or_equal:
        week_dates = list(reversed(past_or_equal[:7]))
    else:
        week_dates = list(reversed(strictly_before[:6])) + [selected_date]

    month_prefix = selected_date[:7]
    try:
        year_num, month_num = map(int, month_prefix.split("-"))
        days_in_month = calendar.monthrange(year_num, month_num)[1]
    except ValueError:
        year_num, month_num, days_in_month = 2026, 12, 30

    month_dates = [
        f"{year_num:04d}-{month_num:02d}-{day_num:02d}"
        for day_num in range(1, days_in_month + 1)
    ]
    all_needed_dates = sorted(set(week_dates + month_dates))

    # 1. جلب مجموع المكالمات وغير المكتملة لكل يوم
    calls_by_day: Dict[str, tuple[int, int]] = {}
    if all_needed_dates:
        placeholders = ",".join("?" for _ in all_needed_dates)
        call_rows = conn.execute(
            f"""
            SELECT
                d.report_date,
                COALESCE(SUM(d.total_calls), 0) AS total_calls,
                COALESCE(SUM(d.incomplete_calls), 0) AS incomplete_calls
            FROM daily_call_records d
            LEFT JOIN employees e ON e.id = d.employee_id
            WHERE d.report_date IN ({placeholders})
              AND COALESCE(e.channel, 'phone') != 'whatsapp'
            GROUP BY d.report_date
            """,
            all_needed_dates,
        ).fetchall()
        for cr in call_rows:
            calls_by_day[cr["report_date"]] = (
                int(cr["total_calls"] or 0),
                int(cr["incomplete_calls"] or 0),
            )

    # 2. جلب إحصائيات ساعة الذروة وبعد 5 مساءً لكل يوم
    stats_by_day: Dict[str, dict] = {}
    if all_needed_dates:
        placeholders = ",".join("?" for _ in all_needed_dates)
        stat_rows = conn.execute(
            f"SELECT report_date, peak_hour, peak_hour_calls, after_5pm_rate FROM daily_report_stats WHERE report_date IN ({placeholders})",
            all_needed_dates,
        ).fetchall()
        for sr in stat_rows:
            stats_by_day[sr["report_date"]] = {
                "peak_hour": sr["peak_hour"] or "",
                "peak_hour_calls": int(sr["peak_hour_calls"] or 0),
                "after_5pm_rate": float(sr["after_5pm_rate"] or 0.0),
            }

    def _day_metrics(d_str: str):
        tot, inc = calls_by_day.get(d_str, (0, 0))
        comp_rate = (
            round((max(tot - inc, 0) / tot) * 100, 1) if tot > 0 else 0.0
        )
        st = stats_by_day.get(d_str, {})
        pk_calls = st.get("peak_hour_calls", 0)
        pk_hour = st.get("peak_hour", "")
        after5 = st.get("after_5pm_rate", 0.0)
        return tot, comp_rate, pk_calls, pk_hour, after5

    # بناء سلاسل الأسبوع والشهر للمؤشرات الأربعة
    doc_w, doc_m = [], []
    comp_w, comp_m = [], []
    peak_w, peak_m = [], []
    after5_w, after5_m = [], []

    for d_str in week_dates:
        lbl = d_str[5:]
        tot, comp_rate, pk_calls, pk_hour, after5 = _day_metrics(d_str)
        doc_w.append(WeeklyCurvePoint(day_label=lbl, value=float(tot), display_value=f"{tot} مكالمة"))
        comp_w.append(WeeklyCurvePoint(day_label=lbl, value=float(comp_rate), display_value=f"{comp_rate}%"))
        peak_lbl = f"{pk_hour} ({pk_calls} مكالمة)" if pk_hour else f"{pk_calls} مكالمة"
        peak_w.append(WeeklyCurvePoint(day_label=lbl, value=float(pk_calls), display_value=peak_lbl))
        after5_w.append(WeeklyCurvePoint(day_label=lbl, value=float(after5), display_value=f"{after5}%"))

    for d_str in month_dates:
        lbl = d_str[8:10]
        tot, comp_rate, pk_calls, pk_hour, after5 = _day_metrics(d_str)
        doc_m.append(WeeklyCurvePoint(day_label=lbl, value=float(tot), display_value=f"{tot} مكالمة"))
        comp_m.append(WeeklyCurvePoint(day_label=lbl, value=float(comp_rate), display_value=f"{comp_rate}%"))
        peak_lbl = f"{pk_hour} ({pk_calls} مكالمة)" if pk_hour else f"{pk_calls} مكالمة"
        peak_m.append(WeeklyCurvePoint(day_label=lbl, value=float(pk_calls), display_value=peak_lbl))
        after5_m.append(WeeklyCurvePoint(day_label=lbl, value=float(after5), display_value=f"{after5}%"))

    active_comp_days = [p.value for p in comp_m if p.value > 0]
    active_after5_days = [p.value for p in after5_m if p.value > 0]

    return {
        "documented_calls": MetricTrendSeries(
            metric_id="documented_calls",
            title="المكالمات الموثقة",
            unit="مكالمة",
            weekly_total=sum(p.value for p in doc_w),
            monthly_total=sum(p.value for p in doc_m),
            monthly_label=month_prefix,
            weekly_curve=doc_w,
            monthly_curve=doc_m,
        ),
        "completed_rate": MetricTrendSeries(
            metric_id="completed_rate",
            title="نسبة اكتمال المكالمات",
            unit="%",
            weekly_total=round(sum(p.value for p in comp_w if p.value > 0) / max(len([p for p in comp_w if p.value > 0]), 1), 1),
            monthly_total=round(sum(active_comp_days) / max(len(active_comp_days), 1), 1),
            monthly_label=month_prefix,
            weekly_curve=comp_w,
            monthly_curve=comp_m,
        ),
        "peak_hour": MetricTrendSeries(
            metric_id="peak_hour",
            title="مكالمات ساعة الذروة",
            unit="مكالمة",
            weekly_total=sum(p.value for p in peak_w),
            monthly_total=sum(p.value for p in peak_m),
            monthly_label=month_prefix,
            weekly_curve=peak_w,
            monthly_curve=peak_m,
        ),
        "after_5pm_rate": MetricTrendSeries(
            metric_id="after_5pm_rate",
            title="المكالمات بعد 5 مساءً",
            unit="%",
            weekly_total=round(sum(p.value for p in after5_w) / max(len(after5_w), 1), 1),
            monthly_total=round(sum(active_after5_days) / max(len(active_after5_days), 1), 1),
            monthly_label=month_prefix,
            weekly_curve=after5_w,
            monthly_curve=after5_m,
        ),
    }


def get_employees_daily_report(date: Optional[str] = None) -> EmployeesDailyReportResponse:
    conn = get_db_connection()
    try:
        available_dates = _get_available_dates(conn)
        requested_date = _normalize_date_param(date)
        selected_date = requested_date or available_dates[0]

        strictly_before = [d for d in available_dates if d < selected_date]
        prev_date = strictly_before[0] if strictly_before else None

        rows = conn.execute(
            """
            SELECT
                e.id,
                e.name,
                e.job_title,
                e.extension,
                e.is_team_leader,
                e.avatar_url,
                e.channel,
                COALESCE(d.total_calls, 0) AS total_calls,
                COALESCE(d.incomplete_calls, 0) AS incomplete_calls
            FROM employees e
            LEFT JOIN daily_call_records d
                ON e.id = d.employee_id AND d.report_date = ?
            ORDER BY total_calls DESC, e.name ASC
            """,
            (selected_date,),
        ).fetchall()

        employees_list: List[EmployeePerformanceItem] = []
        whatsapp_list: List[EmployeePerformanceItem] = []
        total_documented = 0
        total_incomplete = 0

        for r in rows:
            calls = int(r["total_calls"] or 0)
            inc = int(r["incomplete_calls"] or 0)
            ch = r["channel"] or "phone"

            item = EmployeePerformanceItem(
                id=r["id"],
                name=r["name"],
                job_title=r["job_title"],
                extension=r["extension"],
                is_team_leader=bool(r["is_team_leader"]),
                avatar_url=r["avatar_url"],
                channel=ch,
                total_calls=calls,
                incomplete_calls=inc,
                status_label=None,
            )
            if ch == "whatsapp":
                whatsapp_list.append(item)
            else:
                total_documented += calls
                total_incomplete += inc
                employees_list.append(item)

        prev_total = 0
        if prev_date:
            prev_row = conn.execute(
                "SELECT COALESCE(SUM(total_calls), 0) AS s FROM daily_call_records WHERE report_date = ?",
                (prev_date,),
            ).fetchone()
            prev_total = int(prev_row["s"] or 0)

        change_percent = (
            round(((total_documented - prev_total) / prev_total) * 100, 1)
            if prev_total > 0
            else 0.0
        )

        completed_calls = max(total_documented - total_incomplete, 0)
        completed_rate = (
            round((completed_calls / total_documented) * 100, 1)
            if total_documented > 0
            else 100.0
        )

        stat_row = conn.execute(
            "SELECT * FROM daily_report_stats WHERE report_date = ?",
            (selected_date,),
        ).fetchone()

        peak_hour = stat_row["peak_hour"] if stat_row else "11:00 AM"
        peak_hour_calls = int(stat_row["peak_hour_calls"]) if stat_row else 0
        after_5pm_rate = float(stat_row["after_5pm_rate"]) if stat_row else 0.0

        reasons: List[CallReasonItem] = []
        if stat_row and stat_row["top_reasons_json"]:
            try:
                raw_reasons = json.loads(stat_row["top_reasons_json"])
                reasons = [CallReasonItem(**item) for item in raw_reasons]
            except Exception:
                reasons = []

        metric_trends = _build_center_metric_trends(
            conn=conn,
            selected_date=selected_date,
            available_dates=available_dates,
            strictly_before=strictly_before,
        )

        sync_info = get_last_sync_info()
        last_updated_str = sync_info.get("last_synced_at") or datetime.now().strftime("%Y-%m-%d %H:%M")

        return EmployeesDailyReportResponse(
            report_title="تقرير كفاءة الموظفين اليومي",
            report_date=selected_date,
            available_dates=available_dates,
            report_date_label=_format_arabic_date_label(selected_date),
            generated_at=last_updated_str,
            last_updated=last_updated_str,
            documented_calls=total_documented,
            documented_change_percent=change_percent,
            completed_rate=completed_rate,
            peak_hour=peak_hour,
            peak_hour_calls=peak_hour_calls,
            after_5pm_rate=after_5pm_rate,
            call_reasons=reasons,
            unrecorded_status_count=0,
            employees=employees_list,
            other_channel_employees=whatsapp_list,
            metric_trends=metric_trends,
        )
    finally:
        conn.close()


def get_employee_profile(employee_id: str, date: Optional[str] = None) -> Optional[EmployeeProfileResponse]:
    conn = get_db_connection()
    try:
        emp = conn.execute("SELECT * FROM employees WHERE id = ?", (employee_id,)).fetchone()
        if not emp:
            return None

        available_dates = _get_available_dates(conn)
        requested_date = _normalize_date_param(date)
        selected_date = requested_date or available_dates[0]

        strictly_before = [d for d in available_dates if d < selected_date]
        prev_date = strictly_before[0] if strictly_before else None

        today_row = conn.execute(
            "SELECT total_calls, incomplete_calls FROM daily_call_records WHERE employee_id = ? AND report_date = ?",
            (employee_id, selected_date),
        ).fetchone()
        today_calls = int(today_row["total_calls"]) if today_row else 0
        today_inc = int(today_row["incomplete_calls"]) if today_row else 0

        yesterday_calls = 0
        if prev_date:
            y_row = conn.execute(
                "SELECT total_calls FROM daily_call_records WHERE employee_id = ? AND report_date = ?",
                (employee_id, prev_date),
            ).fetchone()
            yesterday_calls = int(y_row["total_calls"]) if y_row else 0

        change_percent = (
            round(((today_calls - yesterday_calls) / yesterday_calls) * 100, 1)
            if yesterday_calls > 0
            else 0.0
        )

        rank_rows = conn.execute(
            """
            SELECT employee_id, total_calls
            FROM daily_call_records
            WHERE report_date = ?
            ORDER BY total_calls DESC
            """,
            (selected_date,),
        ).fetchall()
        current_rank = None
        for idx, rr in enumerate(rank_rows, start=1):
            if rr["employee_id"] == employee_id and int(rr["total_calls"] or 0) > 0:
                current_rank = idx
                break

        past_or_equal = [d for d in available_dates if d <= selected_date]
        if selected_date in past_or_equal:
            week_dates = list(reversed(past_or_equal[:7]))
        else:
            week_dates = list(reversed(strictly_before[:6])) + [selected_date]

        weekly_total = 0
        top_3_days: List[str] = []
        weekly_curve: List[WeeklyCurvePoint] = []

        for d_str in week_dates:
            day_ranks = conn.execute(
                """
                SELECT employee_id, total_calls
                FROM daily_call_records
                WHERE report_date = ?
                ORDER BY total_calls DESC
                """,
                (d_str,),
            ).fetchall()

            d_calls = 0
            d_rank = None
            for idx, rr in enumerate(day_ranks, start=1):
                if rr["employee_id"] == employee_id:
                    d_calls = int(rr["total_calls"] or 0)
                    if d_calls > 0:
                        d_rank = idx
                    break

            weekly_total += d_calls
            if d_rank is not None and d_rank <= 3:
                top_3_days.append(d_str[5:])

            weekly_curve.append(
                WeeklyCurvePoint(
                    day_label=d_str[5:],
                    value=float(d_calls),
                    display_value=f"{d_calls} calls",
                    rank=d_rank,
                )
            )

        month_prefix = selected_date[:7]
        try:
            year_num, month_num = map(int, month_prefix.split("-"))
            days_in_month = calendar.monthrange(year_num, month_num)[1]
        except ValueError:
            year_num, month_num, days_in_month = 2026, 11, 30

        month_records = conn.execute(
            """
            SELECT report_date, employee_id, total_calls
            FROM daily_call_records
            WHERE report_date LIKE ?
            ORDER BY report_date ASC, total_calls DESC
            """,
            (f"{month_prefix}-%",),
        ).fetchall()

        records_by_day: Dict[str, List[tuple]] = defaultdict(list)
        for mr in month_records:
            records_by_day[mr["report_date"]].append(
                (mr["employee_id"], int(mr["total_calls"] or 0))
            )

        monthly_total = 0
        monthly_curve: List[WeeklyCurvePoint] = []

        for day_num in range(1, days_in_month + 1):
            full_day_str = f"{year_num:04d}-{month_num:02d}-{day_num:02d}"
            day_entries = records_by_day.get(full_day_str, [])

            m_calls = 0
            m_rank = None
            for idx, (eid, c_val) in enumerate(day_entries, start=1):
                if eid == employee_id:
                    m_calls = c_val
                    if c_val > 0:
                        m_rank = idx
                    break

            monthly_total += m_calls
            monthly_curve.append(
                WeeklyCurvePoint(
                    day_label=f"{day_num:02d}",
                    value=float(m_calls),
                    display_value=f"{m_calls} calls",
                    rank=m_rank,
                )
            )

        return EmployeeProfileResponse(
            id=emp["id"],
            name=emp["name"],
            job_title=emp["job_title"] or "Support Specialist",
            department=emp["department"] or "Call Center",
            extension=emp["extension"] or "",
            notes=emp["notes"] or "",
            avatar_url=emp["avatar_url"],
            channel=emp["channel"] or "phone",
            status_label=None,
            today_calls=today_calls,
            today_incomplete=today_inc,
            yesterday_calls=yesterday_calls,
            change_percent=change_percent,
            current_rank=current_rank,
            weekly_total_calls=weekly_total,
            top_3_count=len(top_3_days),
            top_3_days=top_3_days,
            today_vs_yesterday_bar=[
                ChartDataPoint(name="Yesterday", value=float(yesterday_calls), display_value=str(yesterday_calls)),
                ChartDataPoint(name="Selected Day", value=float(today_calls), display_value=str(today_calls)),
            ],
            weekly_curve=weekly_curve,
            monthly_total_calls=monthly_total,
            monthly_label=month_prefix,
            monthly_curve=monthly_curve,
        )
    finally:
        conn.close()


def update_employee_profile(employee_id: str, payload: EmployeeProfileUpdate) -> Optional[EmployeeProfileResponse]:
    conn = get_db_connection()
    try:
        conn.execute(
            """
            UPDATE employees
            SET name = ?, job_title = ?, department = ?, extension = ?, notes = ?
            WHERE id = ?
            """,
            (
                payload.name,
                payload.job_title,
                payload.department,
                payload.extension,
                payload.notes,
                employee_id,
            ),
        )
        conn.commit()
    finally:
        conn.close()
    return get_employee_profile(employee_id)


def update_employee_avatar(employee_id: str, avatar_url: str) -> Optional[EmployeeProfileResponse]:
    conn = get_db_connection()
    try:
        conn.execute(
            "UPDATE employees SET avatar_url = ? WHERE id = ?",
            (avatar_url, employee_id),
        )
        conn.commit()
    finally:
        conn.close()
    return get_employee_profile(employee_id)


def save_daily_employee_records(payload: SaveDailyReportRequest) -> EmployeesDailyReportResponse:
    conn = get_db_connection()
    now_iso = datetime.now().isoformat(timespec="seconds")
    try:
        for rec in payload.records:
            conn.execute(
                """
                INSERT INTO daily_call_records (employee_id, report_date, total_calls, incomplete_calls, updated_at)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(employee_id, report_date) DO UPDATE SET
                    total_calls = excluded.total_calls,
                    incomplete_calls = excluded.incomplete_calls,
                    updated_at = excluded.updated_at
                """,
                (
                    rec.id,
                    payload.date,
                    int(rec.total_calls or 0),
                    int(rec.incomplete_calls or 0),
                    now_iso,
                ),
            )
        conn.commit()
    finally:
        conn.close()
    return get_employees_daily_report(payload.date)