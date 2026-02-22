import structlog
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.core.config import settings
from app.api.v1 import auth, patients, exams, reports

# Configure structured logging
structlog.configure(
    processors=[
        structlog.contextvars.merge_contextvars,
        structlog.processors.add_log_level,
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.dev.ConsoleRenderer()
        if settings.ENVIRONMENT == "development"
        else structlog.processors.JSONRenderer(),
    ],
    wrapper_class=structlog.make_filtering_bound_logger(
        __import__("logging").getLevelName(settings.LOG_LEVEL)
    ),
)

log = structlog.get_logger(__name__)

app = FastAPI(
    title="CervixAI API",
    description="Sistema de Triagem Cervical com Inteligência Artificial",
    version="1.0.0",
    docs_url="/docs" if settings.ENVIRONMENT == "development" else None,
    redoc_url="/redoc" if settings.ENVIRONMENT == "development" else None,
)

# ── Middleware ────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=1000)

# ── Routers ───────────────────────────────────────────────────
app.include_router(auth.router,     prefix="/api/v1")
app.include_router(patients.router, prefix="/api/v1")
app.include_router(exams.router,    prefix="/api/v1")
app.include_router(reports.router,  prefix="/api/v1")


# ── Health Check ──────────────────────────────────────────────
@app.get("/health", tags=["health"])
async def health():
    return {"status": "ok", "service": "cervixai-backend", "version": "1.0.0"}


@app.on_event("startup")
async def startup():
    log.info("cervixai_backend_started", environment=settings.ENVIRONMENT)
