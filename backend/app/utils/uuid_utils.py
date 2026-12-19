"""
Utilities for handling UUID conversion and validation.
"""

from typing import Optional, Union
from uuid import UUID


def format_uuid(uuid_str: str) -> str:
    """
    Format a UUID string with proper dashes.
    Returns the original string if formatting fails.
    """
    if not uuid_str:
        return uuid_str

    try:
        # Remove any non-hex characters
        clean_uuid = "".join(c for c in uuid_str if c.lower() in "0123456789abcdef")

        # If we have a clean 32-character hex string, format it
        if len(clean_uuid) == 32:
            return f"{clean_uuid[0:8]}-{clean_uuid[8:12]}-{clean_uuid[12:16]}-{clean_uuid[16:20]}-{clean_uuid[20:32]}"

        # If not 32 chars, return the original as it might already be formatted
        return uuid_str
    except Exception:
        return uuid_str


def parse_uuid(uuid_value: Union[str, UUID]) -> Optional[UUID]:
    """
    Convert a string to a UUID object with proper formatting.
    Returns None if the conversion fails.
    """
    if isinstance(uuid_value, UUID):
        return uuid_value

    if not isinstance(uuid_value, str):
        try:
            uuid_value = str(uuid_value)
        except Exception:
            return None

    try:
        # Try to parse directly first
        return UUID(uuid_value)
    except ValueError:
        try:
            # Try to format and parse
            formatted_uuid = format_uuid(uuid_value)
            return UUID(formatted_uuid)
        except ValueError:
            return None
