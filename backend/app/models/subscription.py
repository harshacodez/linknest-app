import uuid

from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    String,
    func,
)
from sqlalchemy.dialects.postgresql import UUID  # If using Postgres

from ..database import Base


class Subscription(Base):
    __tablename__ = "subscriptions"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    user_id = Column(UUID, ForeignKey("users.id"), nullable=False)
    plan = Column(String, nullable=False)  # e.g., "free", "premium"
    start_date = Column(DateTime(timezone=True), server_default=func.now())
    # Optional end date for subscriptions
    end_date = Column(DateTime(timezone=True), nullable=True)
    paypal_order_id = Column(String, nullable=False)  # PayPal order ID
