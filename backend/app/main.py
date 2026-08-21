import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api.v1 import router
from app.core.config import get_settings
from app.core.logging import configure_logging
from app.db.session import engine
from app.services.cache import get_redis

settings = get_settings()
configure_logging(settings.log_level)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI):
    logger.info("starting %s in %s", settings.app_name, settings.environment)
    yield
    engine.dispose()


app = FastAPI(title=settings.app_name, version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=settings.allowed_origins, allow_credentials=False, allow_methods=["*"], allow_headers=["*"])


@app.middleware("http")
async def request_logging(request: Request, call_next):
    started = time.perf_counter()
    response = await call_next(request)
    logger.info("%s %s status=%s elapsed_ms=%.1f", request.method, request.url.path, response.status_code, (time.perf_counter() - started) * 1000)
    return response


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_: Request, exc: RequestValidationError):
    return JSONResponse(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, content={"code": 1001, "message": "validation error", "data": exc.errors()})


@app.exception_handler(HTTPException)
async def http_exception_handler(_: Request, exc: HTTPException):
    error_code = 1004 if exc.status_code == status.HTTP_404_NOT_FOUND else 1003 if exc.status_code == status.HTTP_409_CONFLICT else 1000
    return JSONResponse(status_code=exc.status_code, content={"code": error_code, "message": str(exc.detail), "data": None})


@app.exception_handler(Exception)
async def unexpected_exception_handler(_: Request, exc: Exception):
    logger.exception("unexpected server error", exc_info=exc)
    return JSONResponse(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, content={"code": 2000, "message": "internal server error", "data": None})


@app.get("/api/v1/health")
def health_check():
    database = "ok"
    cache = "ok"
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except Exception:
        logger.warning("database health check failed", exc_info=True)
        database = "unavailable"
    try:
        get_redis().ping()
    except Exception:
        logger.warning("redis health check failed", exc_info=True)
        cache = "unavailable"
    http_status = status.HTTP_200_OK if database == "ok" else status.HTTP_503_SERVICE_UNAVAILABLE
    return JSONResponse(status_code=http_status, content={"code": 0 if http_status == 200 else 2001, "message": "success" if http_status == 200 else "dependency unavailable", "data": {"mysql": database, "redis": cache}})


app.include_router(router)
