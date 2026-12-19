import logging
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..auth import (
    create_access_token,
    create_refresh_token,
    get_current_user,
    get_password_hash,
    get_user_from_refresh_token,
    verify_password,
)
from ..config import (
    ACCESS_TOKEN_EXPIRE_MINUTES,
    COOKIE_DOMAIN,
    REFRESH_TOKEN_EXPIRE_DAYS,
    SECURE_COOKIES,
)
from ..config import COOKIE_SAMESITE as SAMESITE_SETTING
from ..database import get_db
from ..helpers.google_identity import verified_google_email
from ..helpers.security_utils import get_client_ip, log_security_event
from ..models.user import User
from ..schemas import UserCreate

# Simple schemas for password reset (inline definitions)


class PasswordResetRequest(BaseModel):
    username: str  # Changed from email to username


class PasswordResetVerify(BaseModel):
    username: str  # Changed from email to username
    otp: str


class PasswordReset(BaseModel):
    username: str  # Changed from email to username
    otp: str
    new_password: str


# Google auth schemas
class GoogleInitiateRequest(BaseModel):
    accessToken: str
    fullName: Optional[str] = None


class GoogleCompleteRequest(BaseModel):
    accessToken: str
    username: str


# Security Error Response Models
class SecurityErrorDetail(BaseModel):
    message: str
    remaining_attempts: int = None
    lockout_minutes: int = None
    attempt_count: int = None
    max_attempts: int = 5
    is_locked: bool = False
    error_type: str = "authentication_failed"


# Configure logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["authentication"])


def cleanup_expired_otps(db: Session) -> int:
    """Clean up expired OTPs from the database. Returns count of deleted OTPs."""
    from datetime import datetime, timezone

    from ..models.otp import Otp

    current_time = datetime.now(timezone.utc)

    # Delete expired OTPs
    expired_otps = db.query(Otp).filter(Otp.expires_at < current_time)
    count = expired_otps.count()
    expired_otps.delete()

    db.commit()

    logger.info(f"Cleaned up {count} expired OTPs")
    return count


def mask_email(email: str) -> str:
    """
    Intelligently masks an email address - shows enough for user recognition but not others.
    Adaptive algorithm based on email length for optimal privacy vs usability.

    Examples:
    - ab@test.com -> a*@test.com
    - john@gmail.com -> j**n@gmail.com
    - johnsmith@gmail.com -> j***mit**@gmail.com
    - longusername@gmail.com -> l***use*****@gmail.com
    - very.long.username@company.co.uk -> v***lon*********@company.co.uk
    - a@x.com -> *@x.com
    """
    if not email or "@" not in email:
        return email

    local, domain = email.split("@", 1)

    # Handle very short local parts
    if len(local) <= 1:
        return f"*@{domain}"
    elif len(local) == 2:
        return f"{local[0]}*@{domain}"
    elif len(local) == 3:
        return f"{local[0]}**@{domain}"

    # Intelligent masking for longer local parts
    if len(local) <= 6:
        # Short emails: show first + last, mask middle
        # john -> j**n, smith -> s***h
        masked_local = local[0] + "*" * (len(local) - 2) + local[-1]

    elif len(local) <= 10:
        # Medium emails: show first + 2-3 middle chars + mask rest
        # johnsmith (9) -> j***mit**
        middle_start = len(local) // 3
        middle_length = 3
        middle_chars = local[middle_start : middle_start + middle_length]

        prefix_asterisks = "*" * middle_start
        suffix_asterisks = "*" * (len(local) - middle_start - middle_length)

        masked_local = local[0] + prefix_asterisks + middle_chars + suffix_asterisks

    else:
        # Long emails: show first + 3-4 middle chars + mask rest
        # verylongusername (16) -> v***lon*********
        middle_start = len(local) // 4
        middle_length = min(4, len(local) // 4)  # Adaptive middle length
        middle_chars = local[middle_start : middle_start + middle_length]

        prefix_asterisks = "*" * middle_start
        suffix_asterisks = "*" * (len(local) - middle_start - middle_length)

        masked_local = local[0] + prefix_asterisks + middle_chars + suffix_asterisks

    # Keep full domain for service recognition
    return f"{masked_local}@{domain}"


def set_auth_cookies(response: Response, access_token: str, refresh_token: str) -> None:
    """Set authentication cookies with production-ready settings"""
    try:
        # Set access token cookie
        response.set_cookie(
            key="access_token",
            value=access_token,
            max_age=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            httponly=True,
            secure=SECURE_COOKIES,
            samesite=SAMESITE_SETTING,
            domain=COOKIE_DOMAIN,
            path="/",
        )

        # Set refresh token cookie
        response.set_cookie(
            key="refresh_token",
            value=refresh_token,
            max_age=REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60,
            httponly=True,
            secure=SECURE_COOKIES,
            samesite=SAMESITE_SETTING,
            domain=COOKIE_DOMAIN,
            path="/",
        )

        logger.info("Auth cookies set successfully")

    except Exception as e:
        logger.error(f"Failed to set auth cookies: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to set authentication cookies",
        )


def clear_auth_cookies(response: Response) -> None:
    """Clear authentication cookies with all possible domain variations"""
    try:
        # Clear with domain (production)
        response.delete_cookie(
            key="access_token",
            domain=COOKIE_DOMAIN,
            secure=SECURE_COOKIES,
            samesite=SAMESITE_SETTING,
            path="/",
        )
        response.delete_cookie(
            key="refresh_token",
            domain=COOKIE_DOMAIN,
            secure=SECURE_COOKIES,
            samesite=SAMESITE_SETTING,
            path="/",
        )

        # Clear without domain (development/fallback)
        response.delete_cookie(
            key="access_token", secure=SECURE_COOKIES, samesite=SAMESITE_SETTING, path="/"
        )
        response.delete_cookie(
            key="refresh_token", secure=SECURE_COOKIES, samesite=SAMESITE_SETTING, path="/"
        )

        logger.info("Auth cookies cleared successfully")

    except Exception as e:
        logger.error(f"Failed to clear auth cookies: {str(e)}")
        # Don't raise exception here - continue with logout


@router.post("/register")
async def register(user_data: UserCreate, db: Session = Depends(get_db)):
    """
    USER REGISTRATION ENDPOINT

    Creates new users with email/password.
    """
    try:
        logger.info(f"Registration attempt for email: {user_data.email}")

        # Check if user already exists
        existing_user = (
            db.query(User)
            .filter((User.email == user_data.email) | (User.username == user_data.username))
            .first()
        )

        if existing_user:
            if existing_user.email == user_data.email:
                logger.warning(f"Registration failed - email already exists: {user_data.email}")
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST, detail="Email already registered"
                )
            else:
                logger.warning(
                    f"Registration failed - username already exists: {user_data.username}"
                )
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST, detail="Username already taken"
                )

        # Create new user
        try:
            hashed_password = get_password_hash(user_data.password)
            db_user = User(
                username=user_data.username,
                email=user_data.email,
                hashed_password=hashed_password,
                provider="local",
                is_google_user=False,
                plan="free",
                is_active=True,
            )

            db.add(db_user)
            db.commit()
            db.refresh(db_user)

            logger.info(f"User registered successfully: {user_data.email}")

        except Exception as e:
            logger.error(f"User creation failed: {str(e)}")
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to create account. Please try again.",
            )

        return {
            "message": "User registered successfully",
            "user": {
                "id": str(db_user.id),
                "username": db_user.username,
                "email": db_user.email,
                "plan": db_user.plan,
                "provider": db_user.provider,
            },
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Unexpected registration error: {str(e)}")
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Registration failed. Please try again.",
        )


@router.post("/login")
async def login(
    request: Request,
    response: Response,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    """Simple login endpoint with user-based attempt tracking"""
    try:
        identifier = form_data.username.lower().strip()
        client_ip = get_client_ip(request)

        logger.info(f"Login attempt for user: {identifier} from IP: {client_ip}")

        # Find user by username or email
        user = (
            db.query(User)
            .filter((User.username == identifier) | (User.email == identifier))
            .first()
        )

        # If user doesn't exist, return generic error (prevent enumeration)
        if not user:
            log_security_event("LOGIN_FAILED_USER_NOT_FOUND", identifier, client_ip, "medium")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password"
            )

        # Check if user has too many wrong attempts (5 or more)
        if user.wrong_attempts >= 5:
            log_security_event("LOGIN_BLOCKED_TOO_MANY_ATTEMPTS", identifier, client_ip, "high")

            error_detail = SecurityErrorDetail(
                message="Account locked - Use 'Forgot Password' to unlock",
                remaining_attempts=0,
                attempt_count=user.wrong_attempts,
                max_attempts=5,
                is_locked=True,
                error_type="password_reset_required",
            )

            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=error_detail.dict()
            )

        # Verify password
        if not user.hashed_password:
            log_security_event("LOGIN_ERROR_NO_PASSWORD_HASH", identifier, client_ip, "high")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Account configuration error. Please contact support.",
            )

        if not verify_password(form_data.password, user.hashed_password):
            log_security_event("LOGIN_FAILED_INVALID_PASSWORD", identifier, client_ip, "medium")

            # Increment wrong attempts
            user.wrong_attempts += 1
            db.commit()

            # Calculate remaining attempts
            remaining_attempts = 5 - user.wrong_attempts

            if user.wrong_attempts >= 5:
                # User has reached max attempts
                error_detail = SecurityErrorDetail(
                    message="Account locked - Use 'Forgot Password' to unlock",
                    remaining_attempts=0,
                    attempt_count=user.wrong_attempts,
                    max_attempts=5,
                    is_locked=True,
                    error_type="password_reset_required",
                )

                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=error_detail.dict()
                )
            else:
                # Still have attempts left
                message = f"Invalid credentials. {remaining_attempts} attempts left."

                error_detail = SecurityErrorDetail(
                    message=message,
                    remaining_attempts=remaining_attempts,
                    attempt_count=user.wrong_attempts,
                    max_attempts=5,
                    is_locked=False,
                    error_type="invalid_credentials",
                )

                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED, detail=error_detail.dict()
                )

        # Successful login - reset wrong attempts and update last login
        user.wrong_attempts = 0
        user.last_login = datetime.now(timezone.utc)
        db.commit()

        log_security_event("LOGIN_SUCCESS", identifier, client_ip, "info")

        # Create JWT tokens
        try:
            access_token = create_access_token(
                data={"sub": user.username},
                expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
            )
            refresh_token = create_refresh_token(
                data={"sub": user.username}, expires_delta=timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)
            )
        except Exception as e:
            logger.error(f"Token generation failed: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Login successful but token generation failed. Please try again.",
            )

        # Set secure cookies
        try:
            set_auth_cookies(response, access_token, refresh_token)
        except Exception as e:
            logger.error(f"Cookie setting failed: {str(e)}")
            # Continue anyway - tokens can still be used

        logger.info(f"Login successful for user: {identifier}")

        return {
            "token_type": "bearer",
            "user": {
                "id": str(user.id),
                "username": user.username,
                "email": user.email,
                "plan": user.plan,
                "provider": user.provider,
            },
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Unexpected login error: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Login failed. Please try again.",
        )


@router.post("/refresh")
async def refresh_token(request: Request, response: Response, db: Session = Depends(get_db)):
    """Refresh access token with robust error handling"""
    try:
        logger.debug("Token refresh attempt")

        # Use existing auth system to get user from refresh token
        user = get_user_from_refresh_token(request, db)
        if not user:
            logger.warning("Token refresh failed - invalid or missing refresh token")
            clear_auth_cookies(response)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token"
            )

        # Create new tokens using username
        new_access_token = create_access_token(
            data={"sub": user.username},
            expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
        )
        new_refresh_token = create_refresh_token(
            data={"sub": user.username}, expires_delta=timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)
        )

        # Set new cookies
        set_auth_cookies(response, new_access_token, new_refresh_token)

        logger.info(f"Token refresh successful for user: {user.username}")

        return {
            "token_type": "bearer",
            "user": {
                "id": str(user.id),
                "username": user.username,
                "email": user.email,
                "plan": user.plan,
            },
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Token refresh error: {str(e)}")
        clear_auth_cookies(response)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Token refresh failed"
        )


@router.post("/logout")
async def logout(response: Response):
    """Logout with robust cookie clearing"""
    try:
        logger.info("Logout request received")

        # Clear authentication cookies
        clear_auth_cookies(response)

        logger.info("Logout successful")

        return {"message": "Successfully logged out"}

    except Exception as e:
        logger.error(f"Logout error: {str(e)}")
        # Still try to clear cookies even if there's an error
        try:
            clear_auth_cookies(response)
        except:
            pass

        return {"message": "Logout completed"}


@router.get("/me")
async def get_current_user_info(current_user: User = Depends(get_current_user)):
    """Get current user information with error handling"""
    try:
        logger.debug(f"User info request for user: {current_user.username}")
        return {
            "id": str(current_user.id),
            "username": current_user.username,
            "email": current_user.email,
            "plan": current_user.plan,
            "is_active": current_user.is_active,
        }
    except Exception as e:
        logger.error(f"Get current user error: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve user information",
        )


# Password reset endpoints with robust error handling and Mailgun integration


@router.post("/forgot-password")
async def forgot_password(request: PasswordResetRequest, db: Session = Depends(get_db)):
    """Send password reset OTP with proper Mailgun integration and error handling"""
    try:
        logger.info(f"Password reset request for username: {request.username}")

        # Check if user exists by username
        user = db.query(User).filter(User.username == request.username).first()
        if not user:
            # For security, don't reveal if username exists or not (prevent user enumeration)
            # Always return success message to prevent attackers from discovering valid usernames
            logger.warning(
                f"Password reset requested for non-existent username: {request.username}"
            )
            return {
                "message": "If the username exists in our system, a reset code has been sent to the associated email.",
                "email_sent": True,
            }

        # Get the user's email for sending OTP
        user_email = user.email
        masked_email = mask_email(user_email)

        # Import here to avoid circular imports
        from datetime import datetime, timedelta, timezone

        from ..helpers.sendOtp import sendOTP
        from ..models.otp import Otp

        # Check for existing valid OTP first (critical fix!)
        current_time = datetime.now(timezone.utc)

        # Clean up expired OTPs first
        cleanup_expired_otps(db)

        # Check if user has an existing valid OTP
        existing_otp = db.query(Otp).filter(Otp.email == user_email).first()

        if existing_otp:
            # If OTP has expired, clean it up before proceeding
            if existing_otp.is_expired():
                logger.info(f"Cleaning up expired OTP for {user_email}")
                db.delete(existing_otp)
                db.commit()
            else:
                # OTP exists and is not expired
                if existing_otp.invalid_attempts > 0:
                    # Has failed attempts - generate NEW OTP (but continue with generation flow)
                    logger.info(
                        f"Existing OTP has {existing_otp.invalid_attempts} failed attempts, generating new OTP for {user_email}"
                    )
                    # Delete the old OTP with failed attempts
                    db.delete(existing_otp)
                    db.commit()
                    # Continue to generate new OTP below
                else:
                    # No failed attempts - just inform that OTP already exists
                    remaining_minutes = existing_otp.get_remaining_minutes()
                    logger.info(
                        f"Valid OTP already exists for {user_email}, {remaining_minutes} minutes remaining"
                    )
                    return {
                        "message": f"Reset code already sent to {masked_email}! Check your email and spam folder. Code expires in {remaining_minutes} minutes.",
                        "email_sent": False,  # We didn't send a new email
                        "masked_email": masked_email,
                        "existing_otp": True,
                        "remaining_minutes": remaining_minutes,
                    }

        # Rate limiting for new OTP generation only
        # (This only applies when we need to generate a new OTP, not when reusing existing valid ones)

        # Count recent OTP generation attempts (within last hour)
        recent_otp_generations = (
            db.query(Otp)
            .filter(Otp.email == user_email, Otp.created_at > current_time - timedelta(hours=1))
            .count()
        )

        # Progressive cooldown periods for NEW OTP generation
        if recent_otp_generations >= 5:
            # 5+ generations: 15 minute cooldown
            cooldown_minutes = 15
        elif recent_otp_generations >= 3:
            # 3-4 generations: 10 minute cooldown
            cooldown_minutes = 10
        elif recent_otp_generations >= 2:
            # 2 generations: 5 minute cooldown
            cooldown_minutes = 5
        else:
            # First generation: 2 minute cooldown
            cooldown_minutes = 2

        # Check if still in cooldown period for NEW OTP generation
        last_otp_generation = (
            db.query(Otp).filter(Otp.email == user_email).order_by(Otp.created_at.desc()).first()
        )

        if last_otp_generation:
            time_since_last = current_time - last_otp_generation.created_at
            cooldown_seconds = cooldown_minutes * 60
            remaining_seconds = cooldown_seconds - int(time_since_last.total_seconds())

            if remaining_seconds > 0:
                remaining_minutes = remaining_seconds // 60
                remaining_secs = remaining_seconds % 60

                if remaining_minutes > 0:
                    time_msg = f"{remaining_minutes} minutes and {remaining_secs} seconds"
                else:
                    time_msg = f"{remaining_secs} seconds"

                logger.warning(
                    f"Rate limit hit for NEW OTP generation for {user_email}, {time_msg} remaining (generation #{recent_otp_generations + 1})"
                )
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=f"Please wait {time_msg} before requesting a new verification code. If you already have a code, please use it.",
                )

        try:
            # Generate and send OTP via Mailgun to the user's email
            otp_code = sendOTP(user_email)
            logger.info(f"New OTP generated and sent via Mailgun for email: {user_email}")

            # Store OTP in database
            # Clean up only expired OTPs for this email
            db.query(Otp).filter(
                Otp.email == user_email,
                Otp.expires_at < current_time,  # Only delete expired OTPs
            ).delete()

            # Create new OTP record
            otp_record = Otp(
                email=user_email, otp=otp_code, expires_at=current_time + timedelta(minutes=10)
            )
            db.add(otp_record)
            db.commit()

            logger.info(f"New OTP stored in database for email: {user_email}")

            return {
                "message": f"New reset code sent to {masked_email}! Check your email and spam folder.",
                "email_sent": True,
                "masked_email": masked_email,
                "new_otp": True,
            }

        except ValueError as ve:
            # Mailgun API key not configured
            logger.error(f"Mailgun configuration error: {str(ve)}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Email service is not configured. Please contact support.",
            )

        except Exception as mail_error:
            # Mailgun API errors (network, authentication, etc.)
            logger.error(f"Mailgun API error for {user_email}: {str(mail_error)}")

            # Parse Mailgun error response for specific feedback
            error_message = str(mail_error)
            if "401" in error_message or "Unauthorized" in error_message:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Email service authentication failed. Please contact support.",
                )
            elif "400" in error_message:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid email address format."
                )
            elif "429" in error_message or "rate limit" in error_message.lower():
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many email requests. Please wait a few minutes before trying again.",
                )
            elif "network" in error_message.lower() or "connection" in error_message.lower():
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Email service temporarily unavailable. Please try again in a few minutes.",
                )
            else:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Failed to send reset email. Please try again or contact support.",
                )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Unexpected password reset error: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred. Please try again.",
        )


@router.post("/verify-reset-otp")
async def verify_reset_otp(request: PasswordResetVerify, db: Session = Depends(get_db)):
    """Verify password reset OTP with brute force protection"""
    try:
        logger.info(f"OTP verification attempt for username: {request.username}")

        # Get user by username to find their email
        user = db.query(User).filter(User.username == request.username).first()
        if not user:
            logger.warning(f"OTP verification for non-existent username: {request.username}")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid verification code."
            )

        user_email = user.email

        from ..models.otp import Otp

        # Find the OTP record
        otp_record = db.query(Otp).filter(Otp.email == user_email, Otp.otp == request.otp).first()

        if not otp_record:
            # Find any OTP record for this email to track invalid attempts
            any_otp_record = db.query(Otp).filter(Otp.email == user_email).first()

            if any_otp_record:
                # Increment invalid attempts
                any_otp_record.increment_invalid_attempts()
                db.commit()

                remaining_attempts = any_otp_record.get_remaining_attempts()
                logger.warning(
                    f"Invalid OTP attempt {any_otp_record.invalid_attempts} for username: {request.username}"
                )

                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Invalid verification code. {remaining_attempts} attempts remaining.",
                )
            else:
                # No OTP record found at all
                logger.warning(f"No OTP record found for username: {request.username}")
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid verification code. Please request a new code.",
                )

        # Check if OTP has expired using the model method
        if otp_record.is_expired():
            logger.warning(f"Expired OTP attempt for username: {request.username}")
            # Clean up expired OTP
            db.delete(otp_record)
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Verification code has expired. Please request a new one.",
            )

        # Successful verification - reset invalid attempts but DO NOT delete OTP yet
        # OTP will be deleted after successful password reset
        otp_record.reset_attempts()
        db.commit()

        logger.info(f"OTP verified successfully for username: {request.username}")
        return {"valid": True}

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"OTP verification error: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to verify code. Please try again.",
        )


@router.post("/reset-password")
async def reset_password(request: PasswordReset, db: Session = Depends(get_db)):
    """Reset password with OTP verification"""
    try:
        logger.info(f"Password reset attempt for username: {request.username}")

        # Get user by username to find their email
        user = db.query(User).filter(User.username == request.username).first()
        if not user:
            logger.warning(f"Password reset for non-existent username: {request.username}")
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired verification code. Please start over.",
            )

        user_email = user.email

        import bcrypt

        from ..models.otp import Otp

        # Verify OTP again for security
        otp_record = db.query(Otp).filter(Otp.email == user_email, Otp.otp == request.otp).first()

        if not otp_record:
            logger.warning(f"Invalid OTP for password reset: {request.username}")

            # Find any OTP record for this email to track invalid attempts
            any_otp_record = db.query(Otp).filter(Otp.email == user_email).first()

            if any_otp_record:
                # Increment invalid attempts
                any_otp_record.increment_invalid_attempts()
                db.commit()

                remaining_attempts = any_otp_record.get_remaining_attempts()
                logger.warning(
                    f"Invalid OTP attempt {any_otp_record.invalid_attempts} for password reset: {request.username}"
                )

                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Invalid verification code. {remaining_attempts} attempts remaining.",
                )
            else:
                # No OTP record found at all
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid or expired verification code. Please start over.",
                )

        # Check if OTP has expired using the model method
        if otp_record.is_expired():
            logger.warning(f"Expired OTP for password reset: {request.username}")
            # Clean up expired OTP
            db.delete(otp_record)
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Verification code has expired. Please start over.",
            )

        # Validate password strength
        password = request.new_password
        if len(password) < 8:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Password must be at least 8 characters long.",
            )

        # Check for uppercase, lowercase, and numbers
        has_upper = any(c.isupper() for c in password)
        has_lower = any(c.islower() for c in password)
        has_digit = any(c.isdigit() for c in password)

        if not (has_upper and has_lower and has_digit):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Password must contain at least one uppercase letter, one lowercase letter, and one number.",
            )

        # Hash the new password
        hashed_password = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt())

        # Update user password
        user.hashed_password = hashed_password.decode("utf-8")

        # Reset wrong attempts completely after successful password reset
        user.wrong_attempts = 0

        # Clean up the OTP record
        db.delete(otp_record)

        # Commit changes
        db.commit()

        logger.info(f"Password reset successful for username: {request.username}")

        return {
            "message": "Password reset successful! You can now log in with your new password.",
            "success": True,
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Password reset error: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to reset password. Please try again.",
        )


@router.post("/google/initiate")
def google_initiate(
    request: GoogleInitiateRequest, response: Response, db: Session = Depends(get_db)
):
    """
    Google OAuth Initiate Endpoint

    Handles initial Google authentication request.
    Returns either login_success with cookies or complete_profile action.
    """
    try:
        email = verified_google_email(request.accessToken)
        full_name = request.fullName

        logger.info(f"Google initiate for email: {email}")

        # Check if user exists
        existing_user = db.query(User).filter(User.email == email).first()

        if existing_user:
            if existing_user.provider == "google":
                # Existing Google user - log them in directly
                logger.info(f"Existing Google user login: {email}")

                # Update full name if provided and different
                if (
                    full_name
                    and hasattr(existing_user, "full_name")
                    and existing_user.full_name != full_name
                ):
                    existing_user.full_name = full_name
                    db.commit()
                    db.refresh(existing_user)

                # Generate tokens and set cookies (like local auth)
                access_token = create_access_token(
                    data={"sub": existing_user.username},
                    expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
                )
                refresh_token = create_refresh_token(
                    data={"sub": existing_user.username},
                    expires_delta=timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS),
                )

                # Set cookies like local auth
                set_auth_cookies(response, access_token, refresh_token)

                return {
                    "action": "login_success",
                    "user": {
                        "id": str(existing_user.id),
                        "username": existing_user.username,
                        "email": existing_user.email,
                        "plan": existing_user.plan,
                        "provider": existing_user.provider,
                    },
                }

            elif existing_user.provider == "local":
                # Local user wanting to link with Google
                logger.info(f"Local user linking with Google: {email}")
                return {
                    "action": "complete_profile",
                    "email": existing_user.email,
                    "existingUsername": existing_user.username,
                }
            else:
                # Unknown provider
                logger.warning(f"Unknown provider for user {email}: {existing_user.provider}")
                return {"action": "complete_profile", "email": email}
        else:
            # New user via Google
            logger.info(f"New Google user initiate: {email}")
            return {"action": "complete_profile", "email": email}

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Google initiate error: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An internal error occurred while processing your Google sign-in.",
        )


@router.post("/google/complete")
def google_complete_profile(
    request: GoogleCompleteRequest, response: Response, db: Session = Depends(get_db)
):
    """
    Google OAuth Complete Profile Endpoint

    Completes Google authentication by setting/confirming username.
    Sets auth cookies for successful login.
    """
    try:
        email = verified_google_email(request.accessToken)
        username = request.username

        if (
            not username
            or not isinstance(username, str)
            or len(username.strip()) < 3
            or len(username.strip()) > 30
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Username is invalid (3-30 chars required).",
            )

        # Additional username validation
        import re

        if not re.match("^[a-zA-Z0-9_]+$", username.strip()):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Username can only contain letters, numbers, and underscores.",
            )

        clean_username = username.strip()

        logger.info(f"Google complete profile for {email} with username: {clean_username}")

        # Check if username is taken by someone else
        conflicting_user = db.query(User).filter(User.username == clean_username).first()
        if conflicting_user and conflicting_user.email != email:
            logger.warning(f"Username conflict: {clean_username} taken by different user")
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This username is already taken. Please choose another.",
            )

        # Find user by email
        user = db.query(User).filter(User.email == email).first()

        if user:
            # Update existing user
            logger.info(f"Updating existing user {email} for Google auth")
            user.username = clean_username
            user.provider = "google"
            user.is_google_user = True
            user.hashed_password = None  # Clear password for Google users

            db.commit()
            db.refresh(user)

        else:
            # Create new Google user
            logger.info(f"Creating new Google user: {email}")
            user = User(
                username=clean_username,
                email=email,
                hashed_password=None,
                provider="google",
                is_google_user=True,
                plan="free",
                is_active=True,
            )

            db.add(user)
            db.commit()
            db.refresh(user)

        # Generate tokens and set cookies (like local auth)
        access_token = create_access_token(
            data={"sub": user.username},
            expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
        )
        refresh_token = create_refresh_token(
            data={"sub": user.username}, expires_delta=timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)
        )

        # Set cookies like local auth
        set_auth_cookies(response, access_token, refresh_token)

        logger.info(f"Google auth complete for user: {user.username}")

        return {
            "success": True,
            "message": "Profile completed successfully.",
            "user": {
                "id": str(user.id),
                "username": user.username,
                "email": user.email,
                "plan": user.plan,
                "provider": user.provider,
            },
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Google complete profile error: {str(e)}")
        # Handle database constraint errors
        if "unique constraint" in str(e).lower() or "duplicate key" in str(e).lower():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT, detail="Username or email already registered."
            )

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An internal error occurred while completing your profile.",
        )
