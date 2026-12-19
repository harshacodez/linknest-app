"""Server-side check of the Google access token sent by the extension.

The client never gets to say who it is: the e-mail always comes from Google,
and only for tokens that were issued to our own OAuth client.
"""

import requests
from fastapi import HTTPException, status

from ..config import GOOGLE_CLIENT_ID

TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo"


def verified_google_email(access_token: str) -> str:
    if not GOOGLE_CLIENT_ID:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, detail="Google sign-in is not configured."
        )
    try:
        response = requests.get(TOKENINFO_URL, params={"access_token": access_token}, timeout=10)
    except requests.RequestException:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY, detail="Could not reach Google. Please try again."
        )

    info = response.json() if response.ok else {}
    verified = str(info.get("email_verified", "")).lower() == "true"
    if info.get("aud") != GOOGLE_CLIENT_ID or not verified or not info.get("email"):
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, detail="Google sign-in could not be verified."
        )
    return info["email"]
