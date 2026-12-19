"""Screenshots are converted to WebP and kept in a Bunny Edge Storage zone."""

import logging
from io import BytesIO
from uuid import uuid4

import requests
from fastapi import HTTPException
from PIL import Image, UnidentifiedImageError

from ..config import BUNNY_API_KEY, BUNNY_STORAGE_HOST, BUNNY_STORAGE_ZONE, CDN_URL

logger = logging.getLogger(__name__)


def _storage_url(filename: str) -> str:
    return f"https://{BUNNY_STORAGE_HOST}/{BUNNY_STORAGE_ZONE}/{filename}"


def to_webp(image: bytes, quality: int = 90) -> bytes:
    try:
        buffer = BytesIO()
        Image.open(BytesIO(image)).save(buffer, format="WEBP", quality=quality, optimize=True)
    except (UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(status_code=400, detail="Invalid image")
    return buffer.getvalue()


def upload_screenshot(image: bytes) -> str:
    """Store an image and return its public CDN URL."""
    if not (BUNNY_API_KEY and BUNNY_STORAGE_ZONE and CDN_URL):
        raise HTTPException(status_code=503, detail="Screenshot storage is not configured")

    filename = f"screenshot-{uuid4()}.webp"
    try:
        response = requests.put(
            _storage_url(filename),
            data=to_webp(image),
            headers={"AccessKey": BUNNY_API_KEY, "Content-Type": "image/webp"},
            timeout=30,
        )
    except requests.RequestException:
        logger.exception("Screenshot upload failed")
        raise HTTPException(status_code=502, detail="Failed to upload screenshot")
    if response.status_code != 201:
        logger.error("Screenshot upload failed: %s", response.status_code)
        raise HTTPException(status_code=502, detail="Failed to upload screenshot")
    return f"{CDN_URL}/{filename}"


def delete_screenshot(url: str) -> bool:
    """Remove a screenshot by its CDN URL. A file that is already gone counts as deleted."""
    filename = url.rsplit("/", 1)[-1]
    if not (BUNNY_API_KEY and CDN_URL and url == f"{CDN_URL}/{filename}"):
        logger.warning("Not deleting %s: not in the configured storage zone", url)
        return False
    try:
        response = requests.delete(
            _storage_url(filename), headers={"AccessKey": BUNNY_API_KEY}, timeout=30
        )
    except requests.RequestException:
        logger.exception("Screenshot deletion failed")
        return False
    return response.status_code in (200, 404)
