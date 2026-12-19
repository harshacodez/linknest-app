import logging
import time

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app import config
from app.routers import (
    auth,
    collection,
    link,
    payment,
    public_collections,
    user_settings,
)

logging.basicConfig(
    level=config.LOG_LEVEL,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("linknest")

app = FastAPI(
    title="LinkNest API",
    description="Links, screenshots and shareable collections.",
    version="1.0.0",
    debug=config.DEBUG,
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    elapsed = time.perf_counter() - start
    response.headers["X-Response-Time"] = f"{elapsed:.4f}"
    logger.info(
        "%s %s -> %s (%.0f ms)",
        request.method,
        request.url.path,
        response.status_code,
        elapsed * 1000,
    )
    return response


app.add_middleware(
    CORSMiddleware,
    allow_origins=config.cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Response-Time"],
)

for module in (auth, collection, link, user_settings, payment, public_collections):
    app.include_router(module.router)


@app.get("/health")
async def health_check():
    return {"status": "healthy"}
