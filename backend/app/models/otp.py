import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import Column, DateTime, Integer, String, func
from sqlalchemy.dialects.postgresql import UUID

from ..database import Base


def default_expiry():
    return datetime.now(timezone.utc) + timedelta(minutes=10)


class Otp(Base):
    __tablename__ = "otps"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    email = Column(String, nullable=False)
    otp = Column(String, nullable=False)
    invalid_attempts = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    expires_at = Column(DateTime(timezone=True), default=default_expiry, nullable=False)

    def is_expired(self) -> bool:
        """Check if OTP has expired"""
        return datetime.now(timezone.utc) > self.expires_at

    def is_valid(self) -> bool:
        """Check if OTP is valid (not expired)"""
        return not self.is_expired()

    def increment_invalid_attempts(self):
        """Increment invalid attempts"""
        self.invalid_attempts += 1

    def reset_attempts(self):
        """Reset invalid attempts after successful verification"""
        self.invalid_attempts = 0

    def get_remaining_attempts(self) -> int:
        """Get remaining attempts (no limit now, just for tracking)"""
        return max(0, 10 - self.invalid_attempts)  # Just for display purposes

    def get_remaining_minutes(self) -> int:
        """Get remaining time before expiration in minutes"""
        if self.is_expired():
            return 0
        remaining = self.expires_at - datetime.now(timezone.utc)
        return max(0, int(remaining.total_seconds() / 60))
