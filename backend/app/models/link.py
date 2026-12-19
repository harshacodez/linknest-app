import uuid

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, String, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from ..database import Base  # Import Base from your database module
from .collection_sql import link_collections


class Link(Base):  # Use the existing Base instance instead of creating a new one
    __tablename__ = "links"

    id = Column(
        UUID(as_uuid=True), primary_key=True, index=True, default=uuid.uuid4
    )  # Changed to UUID
    url = Column(String, index=True, nullable=False)
    title = Column(String(1000), index=True)
    description = Column(String, nullable=True)
    collection_id = Column(
        UUID(as_uuid=True), ForeignKey("collections.id", ondelete="SET NULL"), nullable=True
    )
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)

    # Screenshot-related fields
    is_screenshot = Column(Boolean, default=False, nullable=False)
    # URL to the screenshot image in CDN
    piclink = Column(String(1000), nullable=True)

    # Timestamps with UTC timezone
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    # Relationships
    collection = relationship("Collection", foreign_keys=[collection_id], back_populates="links")
    collections = relationship(
        "Collection",
        secondary=link_collections,
        back_populates="links",
        primaryjoin="Link.id==link_collections.c.link_id",
        secondaryjoin="Collection.id==link_collections.c.collection_id",
    )
    owner = relationship("User", back_populates="links")
