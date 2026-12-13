import asyncio
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.employees_routes import router as employees_router
from app.api.pbx_routes import router as pbx_router
from app.core.config import CORS_ORIGINS, PROJECT_NAME, STATIC_DIR
from app.core.database import get_sync_interval_minutes, init_db
from app.services.sheets_sync_service import sync_from_google_sheets


async def _sheets_background_scheduler():
    # 1. سحب فوري عند إقلاع السيرفر لملء قاعدة البيانات من أول ثانية
    await sync_from_google_sheets()
    last_run = time.monotonic()

    # 2. حلقة مرنة تتحقق من المدة المحفوظة في قاعدة البيانات كل 30 ثانية
    while True:
        await asyncio.sleep(30)
        interval_seconds = get_sync_interval_minutes() * 60
        if (time.monotonic() - last_run) >= interval_seconds:
            await sync_from_google_sheets()
            last_run = time.monotonic()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    sync_task = asyncio.create_task(_sheets_background_scheduler())
    yield
    sync_task.cancel()


app = FastAPI(title=PROJECT_NAME, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

app.include_router(pbx_router)
app.include_router(employees_router)


@app.get("/health")
def health_check():
    return {"status": "ok"}