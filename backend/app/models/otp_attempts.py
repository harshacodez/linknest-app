import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import Column, DateTime, Integer, String, func
from sqlalchemy.dialects.postgresql import UUID

from ..database import Base


def default_lockout_expiry():
    """Default lockout period of 15 minutes"""
    return datetime.now(timezone.utc) + timedelta(minutes=15)


class OtpAttempt(Base):
    __tablename__ = "otp_attempts"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    email = Column(String, nullable=False, index=True)
    failed_attempts = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    locked_until = Column(DateTime(timezone=True), nullable=True)

    def is_locked(self) -> bool:
        """Check if account is currently locked"""
        if self.locked_until is None:
            return False
        return datetime.now(timezone.utc) < self.locked_until

    def should_lock(self) -> bool:
        """Check if account should be locked based on failed attempts"""
        return self.failed_attempts >= 5  # Lock after 5 failed attempts

    def increment_attempts(self):
        """Increment failed attempts and lock if necessary"""
        self.failed_attempts += 1
        if self.should_lock():
            self.locked_until = default_lockout_expiry()

    def reset_attempts(self):
        """Reset failed attempts after successful verification"""
        self.failed_attempts = 0
        self.locked_until = None
