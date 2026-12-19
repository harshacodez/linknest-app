import uuid
from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class CollectionBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=100, description="The name of the collection")
    description: Optional[str] = Field(
        None, max_length=500, description="A brief description of the collection"
    )
    # Assuming links are stored as a list of IDs or URLs. Adjust if links are complex objects.
    link_ids: List[str] = Field(
        default_factory=list, description="List of link IDs belonging to this collection"
    )
    domain_filters: List[str] = Field(
        default_factory=list, description="List of domains for automatic categorization"
    )
    # Add new fields for UI customization
    color: Optional[str] = Field(None, description="Color of the collection")
    icon: Optional[str] = Field(None, description="Icon of the collection")
    is_public: bool = Field(False, description="Whether the collection is public or private")
    is_auto_collection: bool = Field(
        False, description="Whether this collection auto-categorizes links"
    )
    include_subdomains: bool = Field(
        True, description="Whether to include subdomains in auto-categorization matching"
    )
    # New fields for nested collections
    is_nested: bool = Field(
        False, description="Whether this collection is nested under another collection"
    )
    parent: Optional[str] = Field(
        None, description="ID of the parent collection if this is a nested collection"
    )


class CollectionCreate(CollectionBase):
    pass


class CollectionUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    description: Optional[str] = Field(None, max_length=500)
    link_ids: Optional[List[str]] = None
    domain_filters: Optional[List[str]] = None
    color: Optional[str] = None
    icon: Optional[str] = None
    is_auto_collection: Optional[bool] = None
    include_subdomains: Optional[bool] = None
    # Allow updating nested status
    is_nested: Optional[bool] = None
    parent: Optional[str] = None


class Collection(CollectionBase):
    id: str = Field(
        default_factory=lambda: str(uuid.uuid4()),
        description="Unique identifier for the collection",
    )
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        orm_mode: bool = True  # orm_mode is deprecated, use from_attributes=True for Pydantic v2
        # Keep this if using ORM, otherwise remove or set to False
        # If not using ORM, ensure your data fetching returns dicts matching this model
        from_attributes = True


# Example Usage (for testing or reference)
# {
#     "name": "My Favorite Tech Blogs",
#     "description": "A collection of blogs I follow for tech news.",
#     "link_ids": ["link_id_1", "link_id_2"],
#     "domain_filters": ["dev.to", "medium.com"],
#     "color": "blue",
#     "icon": "globe",
#     "is_auto_collection": false,
#     "include_subdomains": true,
#     "is_nested": false,
#     "parent": null
# }
