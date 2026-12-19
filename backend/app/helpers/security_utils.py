import logging
from typing import Optional

from fastapi import Request

logger = logging.getLogger(__name__)


def get_client_ip(request: Request) -> Optional[str]:
    """
    Extract client IP address from request headers
    Handles various proxy configurations and load balancers
    """
    # Check for forwarded IP (most common with reverse proxies)
    forwarded_for = request.headers.get("X-Forwarded-For")
    if forwarded_for:
        # X-Forwarded-For can contain multiple IPs, take the first one
        client_ip = forwarded_for.split(",")[0].strip()
        return client_ip

    # Check for real IP (some load balancers use this)
    real_ip = request.headers.get("X-Real-IP")
    if real_ip:
        return real_ip.strip()

    # Check for Cloudflare connecting IP
    cf_connecting_ip = request.headers.get("CF-Connecting-IP")
    if cf_connecting_ip:
        return cf_connecting_ip.strip()

    # Fallback to direct client IP
    if hasattr(request, "client") and request.client:
        return request.client.host

    return None


def log_security_event(
    event_type: str,
    identifier: str,
    ip_address: Optional[str] = None,
    severity: str = "info",
    details: str = "",
):
    """
    Log security events with consistent formatting
    """
    ip_info = f" from IP {ip_address}" if ip_address else ""
    message = f"SECURITY EVENT [{severity.upper()}]: {event_type} for {identifier}{ip_info}"

    if details:
        message += f" - {details}"

    if severity == "critical":
        logger.critical(message)
    elif severity == "high":
        logger.error(message)
    elif severity == "medium":
        logger.warning(message)
    else:
        logger.info(message)


def is_suspicious_pattern(failed_attempts: int, time_window_hours: int = 1) -> bool:
    """
    Detect suspicious login patterns
    """
    # More than 3 failed attempts in an hour is suspicious
    if failed_attempts >= 3 and time_window_hours <= 1:
        return True

    # More than 10 failed attempts total is highly suspicious
    if failed_attempts >= 10:
        return True

    return False


def get_lockout_message(remaining_minutes: int, severity: str) -> str:
    """
    Generate user-friendly lockout messages based on severity
    """
    if remaining_minutes <= 0:
        return "Account access restored."

    if remaining_minutes >= 60:
        hours = remaining_minutes // 60
        minutes = remaining_minutes % 60
        time_str = f"{hours} hour{'s' if hours > 1 else ''}"
        if minutes > 0:
            time_str += f" and {minutes} minute{'s' if minutes > 1 else ''}"
    else:
        time_str = f"{remaining_minutes} minute{'s' if remaining_minutes > 1 else ''}"

    if severity == "critical":
        return f"Account temporarily locked due to repeated security violations. Please try again in {time_str} or contact support."
    elif severity == "high":
        return f"Too many failed login attempts. Account locked for {time_str}."
    else:
        return f"Multiple failed attempts detected. Please wait {time_str} before trying again."
