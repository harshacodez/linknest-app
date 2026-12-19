import logging

import requests

from ..config import MAILGUN_API_KEY, MAILGUN_DOMAIN, SUPPORT_EMAIL

logger = logging.getLogger(__name__)


def generate_otp() -> str:
    """
    Generate a cryptographically secure 6-character alphanumeric OTP
    Uses uppercase letters and numbers, excluding confusing characters (0, O, 1, I, L)
    """
    import secrets

    # Define character set excluding confusing characters
    # Remove: 0 (zero), O (oh), 1 (one), I (eye), L (el)
    # This makes OTPs easier to read and type correctly
    characters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"

    # Generate 6-character alphanumeric OTP
    otp = "".join(secrets.choice(characters) for _ in range(6))
    return otp


def sendOTP(email: str) -> str:
    """
    Send OTP via Mailgun with comprehensive error handling
    Returns the OTP code if successful, raises specific exceptions if failed
    """
    otp = generate_otp()
    api_key = MAILGUN_API_KEY

    if not api_key:
        logger.error("MAILGUN_API_KEY environment variable not set")
        raise ValueError("MAILGUN_API_KEY is not set")

    mailgun_domain = MAILGUN_DOMAIN
    from_email = f"LinkNest Support <postmaster@{mailgun_domain}>"

    try:
        logger.info(f"Sending OTP to {email} via Mailgun")

        response = requests.post(
            f"https://api.mailgun.net/v3/{mailgun_domain}/messages",
            auth=("api", api_key),
            data={
                "from": from_email,
                "to": email,
                "subject": "LinkNest Password Reset Code",
                "text": f"""Hi there!

You requested a password reset for your LinkNest account.

Your verification code is: {otp}

This code will expire in 10 minutes. Enter it exactly as shown above (uppercase letters and numbers). If you didn't request this reset, you can safely ignore this email.

Need help? Contact us at {SUPPORT_EMAIL}

— The LinkNest Team
""",
                "html": f"""
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9f9f9;">
    <div style="background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
        <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #333; margin: 0;">Password Reset</h1>
        </div>
        
        <p style="color: #666; font-size: 16px; line-height: 1.5;">Hi there!</p>
        
        <p style="color: #666; font-size: 16px; line-height: 1.5;">
            You requested a password reset for your LinkNest account.
        </p>
        
        <div style="background-color: #f0f8ff; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
            <p style="color: #333; font-size: 14px; margin: 0 0 10px 0;">Your verification code is:</p>
            <div style="font-size: 32px; font-weight: bold; color: #2563eb; letter-spacing: 4px; font-family: monospace;">
                {otp}
            </div>
            <p style="color: #666; font-size: 12px; margin: 10px 0 0 0;">Enter exactly as shown above (uppercase letters and numbers)</p>
        </div>
        
        <p style="color: #666; font-size: 14px; line-height: 1.5;">
            <strong>This code will expire in 10 minutes.</strong> If you didn't request this reset, you can safely ignore this email.
        </p>
        
        <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
        
        <p style="color: #999; font-size: 12px; text-align: center;">
            Need help? Contact us at <a href="mailto:{SUPPORT_EMAIL}" style="color: #2563eb;">{SUPPORT_EMAIL}</a>
            <br>
            — The LinkNest Team
        </p>
    </div>
</div>
""",
            },
            timeout=30,  # 30 second timeout
        )

        # Log the response for debugging
        logger.info(f"Mailgun response status: {response.status_code}")
        logger.debug(f"Mailgun response: {response.text}")

        if response.status_code == 200:
            logger.info(f"OTP sent successfully to {email}")
            return otp
        elif response.status_code == 400:
            logger.error(f"Mailgun 400 error for {email}: {response.text}")
            raise Exception("400 Bad Request: Invalid email format or request data")
        elif response.status_code == 401:
            logger.error("Mailgun 401 error: Unauthorized - Invalid API key")
            raise Exception("401 Unauthorized: Email service authentication failed")
        elif response.status_code == 402:
            logger.error("Mailgun 402 error: Payment required")
            raise Exception("402 Payment Required: Email service quota exceeded")
        elif response.status_code == 404:
            logger.error("Mailgun 404 error: Domain not found")
            raise Exception("404 Not Found: Email service domain not configured")
        elif response.status_code == 429:
            logger.error("Mailgun 429 error: Rate limit exceeded")
            raise Exception("429 Rate Limit: Too many email requests")
        elif response.status_code == 500:
            logger.error("Mailgun 500 error: Server error")
            raise Exception("500 Server Error: Email service temporarily unavailable")
        else:
            logger.error(f"Mailgun unexpected error {response.status_code}: {response.text}")
            raise Exception(f"Failed to send email: HTTP {response.status_code}")

    except requests.exceptions.Timeout:
        logger.error(f"Mailgun timeout for {email}")
        raise Exception("Email service timeout: Please try again")

    except requests.exceptions.ConnectionError:
        logger.error(f"Mailgun connection error for {email}")
        raise Exception("Network connection error: Please check your internet connection")

    except requests.exceptions.RequestException as e:
        logger.error(f"Mailgun request error for {email}: {str(e)}")
        raise Exception(f"Email service error: {str(e)}")

    except Exception as e:
        # Re-raise our custom exceptions
        if "400" in str(e) or "401" in str(e) or "429" in str(e) or "500" in str(e):
            raise e

        # Handle unexpected errors
        logger.error(f"Unexpected error sending OTP to {email}: {str(e)}")
        raise Exception(f"Failed to send email: {str(e)}")
