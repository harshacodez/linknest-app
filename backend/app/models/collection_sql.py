import json
import uuid

from sqlalchemy import JSON, Boolean, Column, DateTime, ForeignKey, String, Table, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from ..database import Base

# Association table for many-to-many relationship between links and collections
link_collections = Table(
    "link_collections",
    Base.metadata,
    Column(
        "link_id", UUID(as_uuid=True), ForeignKey("links.id", ondelete="CASCADE"), primary_key=True
    ),
    Column(
        "collection_id",
        UUID(as_uuid=True),
        ForeignKey("collections.id", ondelete="CASCADE"),
        primary_key=True,
    ),
    Column("created_at", DateTime, server_default=func.now()),
)


class Collection(Base):
    __tablename__ = "collections"

    # Changed to UUID to match the Pydantic model
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    name = Column(String(100), index=True, nullable=False)
    description = Column(Text, nullable=True)  # Use Text for potentially longer descriptions
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    # Store domains for automatic filtering as a JSON array
    domain_filters = Column(JSON, nullable=True, default=lambda: [])

    # Add new columns for UI customization
    color = Column(String(50), nullable=True)
    icon = Column(String(50), nullable=True)
    is_auto_collection = Column(Boolean, default=False, nullable=False)
    include_subdomains = Column(Boolean, default=True, nullable=False)  # Control subdomain matching
    is_public = Column(Boolean, default=False, nullable=False)  # Control collection visibility

    # Nested collections fields
    is_nested = Column(
        Boolean, default=False, nullable=False
    )  # Whether this is a nested collection
    parent = Column(
        UUID(as_uuid=True), ForeignKey("collections.id", ondelete="SET NULL"), nullable=True
    )  # Parent collection ID

    # Add creation and update timestamps
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    # Relationships
    owner = relationship("User", back_populates="collections")
    # Update relationship to use the many-to-many association table
    links = relationship("Link", secondary=link_collections, back_populates="collections")
    # Add relationship for child collections
    child_collections = relationship(
        "Collection",
        backref="parent_collection",
        foreign_keys=[parent],
        remote_side=[id],
        primaryjoin="Collection.parent==Collection.id",
    )

    # Helper method to ensure domain_filters is always a list
    @property
    def get_domain_filters(self):
        """Ensure domain_filters is always returned as a list"""
        if self.domain_filters is None:
            return []
        if isinstance(self.domain_filters, list):
            return self.domain_filters
        if isinstance(self.domain_filters, str):
            try:
                # Try to parse as JSON
                parsed = json.loads(self.domain_filters)
                if isinstance(parsed, list):
                    return parsed
                return [self.domain_filters]
            except:
                return [self.domain_filters]
        # Default fallback
        return []
