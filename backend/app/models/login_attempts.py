import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import Boolean, Column, DateTime, Integer, String, func
from sqlalchemy.dialects.postgresql import UUID

from ..database import Base


def default_lockout_expiry():
    """Default lockout period of 30 minutes for login attempts"""
    return datetime.now(timezone.utc) + timedelta(minutes=30)


class LoginAttempt(Base):
    __tablename__ = "login_attempts"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    identifier = Column(String, nullable=False, index=True)  # email or username
    # for IP-based tracking
    ip_address = Column(String, nullable=True, index=True)
    failed_attempts = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
    locked_until = Column(DateTime(timezone=True), nullable=True)
    is_suspicious = Column(Boolean, default=False)  # flag for unusual patterns

    def is_locked(self) -> bool:
        """Check if account is currently locked"""
        if self.locked_until is None:
            return False
        return datetime.now(timezone.utc) < self.locked_until

    def should_lock(self) -> bool:
        """Check if account should be locked based on failed attempts"""
        return self.failed_attempts >= 5  # Lock after 5 failed attempts

    def should_extended_lock(self) -> bool:
        """Check if account should get extended lock (repeated offenses)"""
        return self.failed_attempts >= 10  # Extended lock after 10 attempts

    def increment_attempts(self):
        """Increment failed attempts and lock if necessary"""
        self.failed_attempts += 1

        if self.should_extended_lock():
            # Extended lockout for repeated offenses (2 hours)
            self.locked_until = datetime.now(timezone.utc) + timedelta(hours=2)
            self.is_suspicious = True
        elif self.should_lock():
            # Standard lockout (30 minutes)
            self.locked_until = default_lockout_expiry()

    def reset_attempts(self):
        """Reset failed attempts after successful login"""
        self.failed_attempts = 0
        self.locked_until = None
        # Keep is_suspicious flag for monitoring

    def get_remaining_lockout_minutes(self) -> int:
        """Get remaining lockout time in minutes"""
        if not self.is_locked():
            return 0

        remaining_seconds = (self.locked_until - datetime.now(timezone.utc)).total_seconds()
        return max(0, int(remaining_seconds / 60))

    def get_lockout_severity(self) -> str:
        """Get lockout severity level"""
        if self.failed_attempts >= 10:
            return "critical"
        elif self.failed_attempts >= 5:
            return "high"
        elif self.failed_attempts >= 3:
            return "medium"
        else:
            return "low"
