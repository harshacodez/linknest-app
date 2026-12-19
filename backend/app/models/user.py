# backend/app/models/user.py
import uuid

from sqlalchemy import ARRAY, Boolean, Column, DateTime, Integer, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from ..database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    # Made nullable for Google users
    hashed_password = Column(String, nullable=True)
    is_active = Column(Boolean, default=True)
    is_google_user = Column(Boolean, default=False)
    google_id = Column(String, unique=True, nullable=True)
    # User subscription plan
    plan = Column(String, default="free", nullable=False)
    provider = Column(String, default="local", nullable=False)  # "local" or "google"

    # Domain settings field for auto-categorization
    domains = Column(ARRAY(String), nullable=False, default=list)  # PostgreSQL array type
    include_subdomains = Column(Boolean, default=True, nullable=False)
    domain_shortlist = Column(String, nullable=True)  # stored as JSON string

    # Security fields
    wrong_attempts = Column(Integer, default=0, nullable=False)
    last_login = Column(DateTime(timezone=True), nullable=True)

    # Relationships
    collections = relationship("Collection", back_populates="owner")
    links = relationship("Link", back_populates="owner")

    # Example relationship (uncomment and adjust if you have an Item model)
    # items = relationship("Item", back_populates="owner")
