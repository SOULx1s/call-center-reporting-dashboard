import io
import json
import re
from collections import Counter, defaultdict
from datetime import date, datetime
from typing import Dict, Optional, Set, Tuple

import httpx
import openpyxl

from app.core.config import ENABLE_SHEETS_SYNC, GOOGLE_SHEET_EXPORT_URL
from app.core.database import (
    get_db_connection,
    set_last_sync_status,
    sync_approved_employees_from_code,
)

ARABIC_TO_ENGLISH_MAP: Dict[str, str] = {
    "تبارك محمد": "Tabarak Mohammed",
    "سمير وليد": "Samir Waleed",
    "عبدالرحمن": "Abdulrahman",
    "عبدالعزيز باسم": "Abdulaziz Basim",
    "علي قاسم": "Ali Qasim",
    "مريم حيدر": "Mariam Haider",
    "مريم محمود شاكر": "Mariam Mahmoud Shaker",
    "مصطفى عبد الرزاق": "Mustafa Abdulrazzaq",
    "فاروق فؤاد": "Farooq Fuad",
    "ضحى عبد القادر": "Duha Abdulqader",
    "علي عامر": "Ali Amer",
    "فاطمة مثنى": "Fatima Mathna",
    "اية صفاء": "Aya Safaa",
    "مريم حسام": "Mariam Hussam",
    "نجاة بشار": "Najat Bashar",
    "مريم حيدر عباس": "Mariam Haider Abbas",
    "جعفر سعد": "Jafar Saad",
    "خلود هشام": "Khulood Hisham",
    "طه جاسم":"Taha Jassim",
    "ماهر حيدر":"Maher Haidar",
}


def _normalize_text(text: str) -> str:
    t = text.strip()
    t = re.sub(r"\s+", " ", t)
    t = t.replace("أ", "ا").replace("إ", "ا").replace("آ", "ا")
    t = t.replace("ة", "ه").replace("ى", "ي")
    t = t.replace("عبد ", "عبد")
    return t.lower()


NORMALIZED_AR_MAP: Dict[str, str] = {
    _normalize_text(ar): en for ar, en in ARABIC_TO_ENGLISH_MAP.items()
}


def _parse_date_only(val) -> Optional[str]:
    if val is None:
        return None
    if isinstance(val, datetime):
        return val.strftime("%Y-%m-%d")
    if isinstance(val, date):
        return val.strftime("%Y-%m-%d")
    s = str(val).strip()
    if not s or s == "غير محدد":
        return None
    m = re.search(r"(\d{4})[-/](\d{1,2})[-/](\d{1,2})", s)
    if m:
        return f"{int(m.group(1)):04d}-{int(m.group(2)):02d}-{int(m.group(3)):02d}"
    m2 = re.search(r"(\d{1,2})[-/](\d{1,2})[-/](\d{4})", s)
    if m2:
        return f"{int(m2.group(3)):04d}-{int(m2.group(2)):02d}-{int(m2.group(1)):02d}"
    return None


def _parse_arabic_datetime(val) -> Optional[Tuple[str, int]]:
    if val is None:
        return None
    if isinstance(val, datetime):
        return val.strftime("%Y-%m-%d"), val.hour

    s = str(val).strip()
    date_part = _parse_date_only(s)
    if not date_part:
        return None

    hour = 12
    time_match = re.search(r"(\d{1,2}):(\d{2})(?::\d{2})?\s*([صمAMPMampm]+)?", s)
    if time_match:
        raw_h = int(time_match.group(1))
        meridiem = (time_match.group(3) or "").strip().lower()
        if meridiem in ("م", "pm"):
            hour = raw_h if raw_h == 12 else (raw_h + 12) % 24
        elif meridiem in ("ص", "am"):
            hour = 0 if raw_h == 12 else raw_h % 24
        else:
            hour = raw_h % 24

    return date_part, hour


def _format_hour_label(hour_24: int) -> str:
    suffix = "AM" if hour_24 < 12 else "PM"
    h12 = hour_24 % 12
    if h12 == 0:
        h12 = 12
    return f"{h12:02d}:00 {suffix}"


def _find_registered_employee(
    registered_rows: list, raw_name: str, channel: str = "phone"
) -> Optional[str]:
    """
    يبحث عن الموظف ضمن القائمة المعتمدة المسجلة في SQLite فقط.
    إذا لم يكن مسجلاً في approved_employees.py، يعيد None ولا يُنشئ أي سجل جديد.
    """
    norm_incoming = _normalize_text(raw_name)
    mapped_en = NORMALIZED_AR_MAP.get(norm_incoming)

    for r in registered_rows:
        if (r["channel"] or "phone") != channel:
            continue

        # 1. المطابقة مع حقل الاسم في الشيت (name_ar)
        if r["name_ar"] and _normalize_text(r["name_ar"]) == norm_incoming:
            return r["id"]

        # 2. المطابقة المباشرة مع الاسم المعروض (name)
        if r["name"] and _normalize_text(r["name"]) == norm_incoming:
            return r["id"]

        # 3. المطابقة عبر قاموس الترجمة إذا كان الموظف مسجلاً بالاسم الإنجليزي فقط
        if mapped_en and r["name"]:
            db_name = r["name"].strip().lower()
            target_en = mapped_en.lower()
            if db_name == target_en:
                return r["id"]

    return None


async def sync_from_google_sheets() -> dict:
    if not ENABLE_SHEETS_SYNC:
        return {"ok": False, "message": "Sheets sync is disabled"}

    now_iso = datetime.now().isoformat(timespec="seconds")
    print(f"[Sheets Sync] جاري الاتصال بـ Google Sheets وسحب بيانات الموظفين المعتمدين... ({now_iso})")

    try:
        async with httpx.AsyncClient(follow_redirects=True, timeout=60.0) as client:
            response = await client.get(GOOGLE_SHEET_EXPORT_URL)
            response.raise_for_status()
            content_type = response.headers.get("content-type", "")
            workbook_bytes = response.content

        if "text/html" in content_type.lower() or workbook_bytes[:2] != b"PK":
            err_msg = "الرابط أعاد صفحة HTML بدل ملف Excel — تأكد أن المشاركة (Viewer)."
            print(f"[Sheets Sync ERROR] {err_msg}")
            set_last_sync_status(err_msg, now_iso)
            return {"ok": False, "message": err_msg, "synced_at": now_iso}

        wb = openpyxl.load_workbook(
            io.BytesIO(workbook_bytes), data_only=True, read_only=True
        )

        phone_daily: Dict[str, Dict[str, Dict[str, int]]] = defaultdict(
            lambda: defaultdict(lambda: {"total": 0, "incomplete": 0})
        )
        whatsapp_daily: Dict[str, Dict[str, Dict[str, int]]] = defaultdict(
            lambda: defaultdict(lambda: {"total": 0, "incomplete": 0})
        )

        # 1. قراءة ورقة _cube
        if "_cube" in wb.sheetnames:
            ws_cube = wb["_cube"]
            rows_iter = ws_cube.iter_rows(values_only=True)
            headers = next(rows_iter, None)
            if headers:
                h_map = {str(h).strip().lower(): i for i, h in enumerate(headers) if h is not None}
                day_idx = h_map.get("day", 0)
                agent_idx = h_map.get("agent", 1)
                cat_idx = h_map.get("cat", 3)
                count_idx = h_map.get("count", 4)

                for row in rows_iter:
                    if not row or len(row) <= max(day_idx, agent_idx, count_idx):
                        continue
                    day_str = _parse_date_only(row[day_idx])
                    agent_raw = str(row[agent_idx] or "").strip()
                    if not day_str or not agent_raw or agent_raw == "غير محدد":
                        continue

                    cat_val = str(row[cat_idx] or "").strip() if len(row) > cat_idx else ""
                    try:
                        cnt = int(float(str(row[count_idx] or 0).strip()))
                    except ValueError:
                        cnt = 0

                    if cnt <= 0:
                        continue

                    phone_daily[day_str][agent_raw]["total"] += cnt
                    if "انقطع" in cat_val:
                        phone_daily[day_str][agent_raw]["incomplete"] += cnt

        cube_dates = set(phone_daily.keys())

        # 2. قراءة أوراق التفصيل لإحصاء الذروة وأسباب الاتصال وإكمال أي تاريخ غير موجود في _cube
        hourly_counts: Dict[str, Counter] = defaultdict(Counter)
        after_5pm_counts: Dict[str, int] = defaultdict(int)
        total_detail_counts: Dict[str, int] = defaultdict(int)
        reason_counts: Dict[str, Counter] = defaultdict(Counter)

        for target_kw in ("المشاكل اثناء المكالمة", "الاشهر السابقة"):
            sheet_name = next((n for n in wb.sheetnames if target_kw in n), None)
            if not sheet_name:
                continue

            ws = wb[sheet_name]
            rows_iter = ws.iter_rows(values_only=True)
            headers = next(rows_iter, None)
            if not headers:
                continue

            h_list = [str(h).strip() if h is not None else "" for h in headers]
            date_idx = next((i for i, h in enumerate(h_list) if "التاريخ" in h or "day" in h.lower()), 0)
            agent_idx = next((i for i, h in enumerate(h_list) if "الموظف" in h or "agent" in h.lower()), 1)
            cat_idx = next((i for i, h in enumerate(h_list) if "تصنيف" in h or "cat" in h.lower()), 3)
            reason_idx = next((i for i, h in enumerate(h_list) if "الحالة التي اتصل" in h), 4)

            for row in rows_iter:
                if not row or len(row) <= date_idx:
                    continue
                parsed_dt = _parse_arabic_datetime(row[date_idx])
                if not parsed_dt:
                    continue
                day_str, hour_24 = parsed_dt

                total_detail_counts[day_str] += 1
                hourly_counts[day_str][hour_24] += 1
                if hour_24 >= 17:
                    after_5pm_counts[day_str] += 1

                if len(row) > reason_idx and row[reason_idx]:
                    r_text = str(row[reason_idx]).strip()
                    if r_text and r_text != "غير محدد":
                        reason_counts[day_str][r_text] += 1

                if day_str not in cube_dates and len(row) > agent_idx and row[agent_idx]:
                    agent_raw = str(row[agent_idx]).strip()
                    if agent_raw and agent_raw != "غير محدد":
                        phone_daily[day_str][agent_raw]["total"] += 1
                        cat_val = str(row[cat_idx] or "") if len(row) > cat_idx else ""
                        if "انقطع" in cat_val:
                            phone_daily[day_str][agent_raw]["incomplete"] += 1

        # 3. قراءة ورقة (المشاكل البطاقة واتساب)
        wa_sheet_name = next((n for n in wb.sheetnames if "واتساب" in n), None)
        if wa_sheet_name:
            ws_wa = wb[wa_sheet_name]
            rows_iter = ws_wa.iter_rows(values_only=True)
            headers = next(rows_iter, None)
            if headers:
                h_list = [str(h).strip().lower() if h is not None else "" for h in headers]
                date_idx = next((i for i, h in enumerate(h_list) if "phone" in h or "date" in h or "تاريخ" in h), 0)
                emp_idx = next((i for i, h in enumerate(h_list) if "employee" in h or "موظف" in h), 1)
                status_idx = next((i for i, h in enumerate(h_list) if "status" in h or "حالة" in h), 3)

                for row in rows_iter:
                    if not row or len(row) <= max(date_idx, emp_idx):
                        continue
                    day_str = _parse_date_only(row[date_idx])
                    emp_raw = str(row[emp_idx] or "").strip()
                    if not day_str or not emp_raw or emp_raw == "غير محدد":
                        continue
                    whatsapp_daily[day_str][emp_raw]["total"] += 1
                    st_val = str(row[status_idx] or "").strip() if len(row) > status_idx else ""
                    if "غير" in st_val or "معلق" in st_val:
                        whatsapp_daily[day_str][emp_raw]["incomplete"] += 1

        wb.close()

        # 4. تطبيق القائمة المعتمدة من approved_employees.py وحفظ أرقامهم فقط في SQLite
        sync_approved_employees_from_code()

        conn = get_db_connection()
        upserted_rows = 0
        ignored_names: Set[str] = set()
        try:
            registered_rows = conn.execute(
                "SELECT id, name, name_ar, channel FROM employees"
            ).fetchall()

            for channel, source_dict in (("phone", phone_daily), ("whatsapp", whatsapp_daily)):
                for day_str, agents_dict in source_dict.items():
                    for agent_name, stats in agents_dict.items():
                        emp_id = _find_registered_employee(registered_rows, agent_name, channel=channel)
                        if not emp_id:
                            ignored_names.add(agent_name)
                            continue

                        conn.execute(
                            """
                            INSERT INTO daily_call_records (
                                employee_id, report_date, total_calls, incomplete_calls, updated_at
                            )
                            VALUES (?, ?, ?, ?, ?)
                            ON CONFLICT(employee_id, report_date) DO UPDATE SET
                                total_calls = excluded.total_calls,
                                incomplete_calls = excluded.incomplete_calls,
                                updated_at = excluded.updated_at
                            """,
                            (
                                emp_id,
                                day_str,
                                stats["total"],
                                stats["incomplete"],
                                now_iso,
                            ),
                        )
                        upserted_rows += 1

            all_days = sorted(set(phone_daily.keys()) | set(whatsapp_daily.keys()) | set(total_detail_counts.keys()))
            for day_str in all_days:
                day_total = total_detail_counts.get(day_str, 0)
                if hourly_counts[day_str]:
                    top_h, top_h_calls = hourly_counts[day_str].most_common(1)[0]
                    peak_label = _format_hour_label(top_h)
                else:
                    peak_label, top_h_calls = "11:00 AM", 0

                after_5_rate = (
                    round((after_5pm_counts[day_str] / day_total) * 100, 1)
                    if day_total > 0
                    else 0.0
                )

                top_5 = reason_counts[day_str].most_common(5)
                reasons_payload = [
                    {
                        "rank": idx + 1,
                        "reason": reason,
                        "count": cnt,
                        "percentage": round((cnt / day_total) * 100, 1) if day_total > 0 else 0.0,
                    }
                    for idx, (reason, cnt) in enumerate(top_5)
                ]

                conn.execute(
                    """
                    INSERT INTO daily_report_stats (
                        report_date, peak_hour, peak_hour_calls, after_5pm_rate, top_reasons_json, updated_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?)
                    ON CONFLICT(report_date) DO UPDATE SET
                        peak_hour = excluded.peak_hour,
                        peak_hour_calls = excluded.peak_hour_calls,
                        after_5pm_rate = excluded.after_5pm_rate,
                        top_reasons_json = excluded.top_reasons_json,
                        updated_at = excluded.updated_at
                    """,
                    (
                        day_str,
                        peak_label,
                        top_h_calls,
                        after_5_rate,
                        json.dumps(reasons_payload, ensure_ascii=False),
                        now_iso,
                    ),
                )

            conn.commit()
        finally:
            conn.close()

        msg = (
            f"Synced {upserted_rows} records for {len(registered_rows)} approved employee(s) | "
            f"Ignored {len(ignored_names)} unregistered name(s)"
        )
        print(f"[Sheets Sync SUCCESS] {msg}")
        set_last_sync_status(msg, now_iso)
        return {"ok": True, "message": msg, "synced_at": now_iso}

    except Exception as exc:
        err_msg = f"Sync error: {str(exc)}"
        print(f"[Sheets Sync ERROR] {err_msg}")
        set_last_sync_status(err_msg, now_iso)
        return {"ok": False, "message": err_msg, "synced_at": now_iso}