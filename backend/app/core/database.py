import sqlite3
from datetime import datetime
from typing import Optional
from app.core.config import DB_PATH, DEFAULT_SYNC_INTERVAL_MINUTES


def get_db_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def _ensure_column(conn: sqlite3.Connection, table: str, column: str, definition: str) -> None:
    cols = [row["name"] for row in conn.execute(f"PRAGMA table_info({table})").fetchall()]
    if column not in cols:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")


def sync_approved_employees_from_code() -> None:
    """مزامنة جدول الموظفين في SQLite ليطابق القائمة المكتوبة في approved_employees.py فقط"""
    from app.core.approved_employees import APPROVED_EMPLOYEES

    conn = get_db_connection()
    try:
        approved_ids = [emp["id"] for emp in APPROVED_EMPLOYEES]

        # 1. حذف أي موظف غير موجود في القائمة المعتمدة مع حذف سجلاته اليومية
        if approved_ids:
            placeholders = ",".join("?" for _ in approved_ids)
            conn.execute(
                f"DELETE FROM daily_call_records WHERE employee_id NOT IN ({placeholders})",
                approved_ids,
            )
            conn.execute(
                f"DELETE FROM employees WHERE id NOT IN ({placeholders})",
                approved_ids,
            )
        else:
            conn.execute("DELETE FROM daily_call_records")
            conn.execute("DELETE FROM employees")

        # 2. إضافة أو تحديث بيانات الموظفين المعتمدين (مع الحفاظ على الصورة الشخصية المرفوعة)
        for emp in APPROVED_EMPLOYEES:
            conn.execute(
                """
                INSERT INTO employees (
                    id, name, name_ar, job_title, department, extension, is_team_leader, channel
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    name = excluded.name,
                    name_ar = excluded.name_ar,
                    job_title = excluded.job_title,
                    department = excluded.department,
                    extension = excluded.extension,
                    is_team_leader = excluded.is_team_leader,
                    channel = excluded.channel
                """,
                (
                    emp["id"],
                    emp["name"],
                    emp["name_ar"],
                    emp.get("job_title", "Support Specialist"),
                    emp.get("department", "Call Center"),
                    emp.get("extension", ""),
                    1 if emp.get("is_team_leader") else 0,
                    emp.get("channel", "phone"),
                ),
            )

        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    conn = get_db_connection()
    try:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS employees (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                name_ar TEXT,
                job_title TEXT DEFAULT 'Support Specialist',
                department TEXT DEFAULT 'Call Center',
                extension TEXT DEFAULT '',
                is_team_leader INTEGER DEFAULT 0,
                avatar_url TEXT,
                notes TEXT DEFAULT '',
                channel TEXT DEFAULT 'phone'
            )
            """
        )
        _ensure_column(conn, "employees", "name_ar", "TEXT")
        _ensure_column(conn, "employees", "channel", "TEXT DEFAULT 'phone'")

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS daily_call_records (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                employee_id TEXT NOT NULL,
                report_date TEXT NOT NULL,
                total_calls INTEGER DEFAULT 0,
                incomplete_calls INTEGER DEFAULT 0,
                updated_at TEXT NOT NULL,
                UNIQUE(employee_id, report_date),
                FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
            )
            """
        )

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS daily_report_stats (
                report_date TEXT PRIMARY KEY,
                peak_hour TEXT DEFAULT '11:00 AM',
                peak_hour_calls INTEGER DEFAULT 0,
                after_5pm_rate REAL DEFAULT 0.0,
                top_reasons_json TEXT DEFAULT '[]',
                updated_at TEXT NOT NULL
            )
            """
        )

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS system_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )

        now_iso = datetime.now().isoformat(timespec="seconds")
        conn.execute(
            """
            INSERT OR IGNORE INTO system_settings (key, value, updated_at)
            VALUES ('sync_interval_minutes', ?, ?)
            """,
            (str(DEFAULT_SYNC_INTERVAL_MINUTES), now_iso),
        )

        conn.commit()
    finally:
        conn.close()

    # تطبيق قائمة الموظفين المعتمدة من الكود فوراً عند تشغيل السيرفر
    sync_approved_employees_from_code()


def get_sync_interval_minutes() -> int:
    conn = get_db_connection()
    try:
        row = conn.execute(
            "SELECT value FROM system_settings WHERE key = 'sync_interval_minutes'"
        ).fetchone()
        if row and str(row["value"]).isdigit():
            return max(1, int(row["value"]))
        return max(1, DEFAULT_SYNC_INTERVAL_MINUTES)
    finally:
        conn.close()


def set_sync_interval_minutes(minutes: int) -> int:
    safe_minutes = max(1, min(int(minutes), 1440))
    now_iso = datetime.now().isoformat(timespec="seconds")
    conn = get_db_connection()
    try:
        conn.execute(
            """
            INSERT INTO system_settings (key, value, updated_at)
            VALUES ('sync_interval_minutes', ?, ?)
            ON CONFLICT(key) DO UPDATE SET
                value = excluded.value,
                updated_at = excluded.updated_at
            """,
            (str(safe_minutes), now_iso),
        )
        conn.commit()
        return safe_minutes
    finally:
        conn.close()


def get_last_sync_info() -> dict:
    conn = get_db_connection()
    try:
        row = conn.execute(
            "SELECT value, updated_at FROM system_settings WHERE key = 'last_sync_status'"
        ).fetchone()
        return {
            "interval_minutes": get_sync_interval_minutes(),
            "last_status": row["value"] if row else "Not synced yet",
            "last_synced_at": row["updated_at"] if row else None,
        }
    finally:
        conn.close()


def set_last_sync_status(status: str, synced_at: Optional[str] = None) -> None:
    ts = synced_at or datetime.now().isoformat(timespec="seconds")
    conn = get_db_connection()
    try:
        conn.execute(
            """
            INSERT INTO system_settings (key, value, updated_at)
            VALUES ('last_sync_status', ?, ?)
            ON CONFLICT(key) DO UPDATE SET
                value = excluded.value,
                updated_at = excluded.updated_at
            """,
            (status, ts),
        )
        conn.commit()
    finally:
        conn.close()