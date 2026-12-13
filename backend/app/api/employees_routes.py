import hmac
import shutil
import time
import uuid
from pathlib import Path
from typing import Dict, List, Optional

from fastapi import APIRouter, File, HTTPException, Query, Request, UploadFile
from pydantic import BaseModel

from app.core.config import AVATARS_DIR, settings
from app.core.database import get_last_sync_info, set_sync_interval_minutes
from app.schemas.employees import (
    EmployeeProfileResponse,
    EmployeeProfileUpdate,
    EmployeesDailyReportResponse,
    SaveDailyReportRequest,
)
from app.services.employees_service import (
    get_employee_profile,
    get_employees_daily_report,
    save_daily_employee_records,
    update_employee_avatar,
    update_employee_profile,
)
from app.services.sheets_sync_service import sync_from_google_sheets

router = APIRouter(prefix="/api/employees", tags=["Employees"])

# سجل محاولات الرمز السري لمنع التخمين (5 محاولات -> حظر 5 دقائق)
_PIN_ATTEMPTS: Dict[str, List[float]] = {}
MAX_PIN_ATTEMPTS = 5
LOCKOUT_SECONDS = 300


class SyncIntervalUpdate(BaseModel):
    interval_minutes: int


class ExportPinVerifyRequest(BaseModel):
    pin: str


@router.post("/verify-export-pin")
def verify_export_pin(payload: ExportPinVerifyRequest, request: Request):
    client_ip = request.client.host if request.client else "unknown"
    now = time.monotonic()

    recent_failures = [
        ts for ts in _PIN_ATTEMPTS.get(client_ip, []) if (now - ts) < LOCKOUT_SECONDS
    ]
    _PIN_ATTEMPTS[client_ip] = recent_failures

    if len(recent_failures) >= MAX_PIN_ATTEMPTS:
        remaining = int(LOCKOUT_SECONDS - (now - recent_failures[0]))
        raise HTTPException(
            status_code=429,
            detail=f"تم تجاوز عدد المحاولات المسموحة. حاول بعد {max(remaining, 1)} ثانية.",
        )

    entered = (payload.pin or "").strip()
    expected = (settings.EXPORT_PIN or "").strip()

    if not entered or not hmac.compare_digest(entered, expected):
        _PIN_ATTEMPTS.setdefault(client_ip, []).append(now)
        left = max(MAX_PIN_ATTEMPTS - len(_PIN_ATTEMPTS[client_ip]), 0)
        raise HTTPException(
            status_code=401,
            detail=f"الرمز السري غير صحيح (المتبقي {left} محاولات).",
        )

    _PIN_ATTEMPTS.pop(client_ip, None)
    return {"ok": True}


@router.get("/report", response_model=EmployeesDailyReportResponse)
def read_employees_report(date: Optional[str] = Query(default=None)):
    return get_employees_daily_report(date)


@router.post("/daily-records", response_model=EmployeesDailyReportResponse)
def save_daily_records(payload: SaveDailyReportRequest):
    return save_daily_employee_records(payload)


@router.get("/sync-settings")
def read_sync_settings():
    return get_last_sync_info()


@router.put("/sync-settings")
def update_sync_settings(payload: SyncIntervalUpdate):
    new_val = set_sync_interval_minutes(payload.interval_minutes)
    return {
        "ok": True,
        "interval_minutes": new_val,
        "message": f"Sync interval updated to every {new_val} minute(s)",
    }


@router.post("/sync-now")
async def trigger_manual_sync():
    return await sync_from_google_sheets()


@router.get("/{employee_id}", response_model=EmployeeProfileResponse)
def read_employee_detail(employee_id: str, date: Optional[str] = Query(default=None)):
    profile = get_employee_profile(employee_id, date)
    if not profile:
        raise HTTPException(status_code=404, detail="Employee not found")
    return profile


@router.put("/{employee_id}/profile", response_model=EmployeeProfileResponse)
def edit_employee_profile(employee_id: str, payload: EmployeeProfileUpdate):
    updated = update_employee_profile(employee_id, payload)
    if not updated:
        raise HTTPException(status_code=404, detail="Employee not found")
    return updated


@router.post("/{employee_id}/avatar", response_model=EmployeeProfileResponse)
async def upload_avatar(employee_id: str, file: UploadFile = File(...)):
    ext = Path(file.filename or "avatar.jpg").suffix.lower() or ".jpg"
    if ext not in {".jpg", ".jpeg", ".png", ".webp", ".gif"}:
        raise HTTPException(status_code=400, detail="Unsupported image format")

    filename = f"{employee_id}_{uuid.uuid4().hex[:8]}{ext}"
    dest_path = AVATARS_DIR / filename

    with dest_path.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    avatar_url = f"/static/avatars/{filename}"
    updated = update_employee_avatar(employee_id, avatar_url)
    if not updated:
        raise HTTPException(status_code=404, detail="Employee not found")
    return updated