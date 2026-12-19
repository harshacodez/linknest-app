import uuid

from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    Numeric,
    String,
    func,
)
from sqlalchemy.dialects.postgresql import UUID  # If using Postgres

from ..database import Base


class Payment(Base):
    __tablename__ = "payments"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    user_id = Column(UUID, ForeignKey("users.id"), nullable=False)
    amount = Column(Numeric(10, 2), nullable=False)
    status = Column(String, nullable=False)  # e.g., "COMPLETED", "PENDING"
    payment_date = Column(DateTime(timezone=True), server_default=func.now())
    paypal_order_id = Column(String, nullable=False)  # PayPal order ID
