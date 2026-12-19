import logging
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, Generic, List, Optional, TypeVar, Union
from uuid import UUID

from pydantic import UUID4, BaseModel, EmailStr, Field, validator

logger = logging.getLogger(__name__)

# Generic type for pagination
T = TypeVar("T")

# Create a new schema for paginated responses


class PaginatedResponse(BaseModel, Generic[T]):
    """Schema for paginated responses."""

    items: List[T]
    total: int
    page: int
    page_size: int
    pages: int
    child_collections: Optional[List[Dict[str, Any]]] = None


# User schemas


class UserBase(BaseModel):
    email: EmailStr
    username: str


class UserCreate(UserBase):
    password: str


# Add the missing LoginRequest schema


class LoginRequest(BaseModel):
    """Schema for login requests"""

    username: str
    password: str


# Google OAuth schemas


class GoogleInitiateRequest(BaseModel):
    """Schema for Google OAuth initiate request"""

    email: EmailStr
    fullName: Optional[str] = None


class GoogleInitiateResponse(BaseModel):
    """Schema for Google OAuth initiate response"""

    action: str  # 'login_success' or 'complete_profile'
    jwt: Optional[str] = None
    email: Optional[str] = None
    existingUsername: Optional[str] = None


class GoogleCompleteRequest(BaseModel):
    """Schema for Google OAuth complete request"""

    email: EmailStr
    username: str


class GoogleCompleteResponse(BaseModel):
    """Schema for Google OAuth complete response"""

    jwt: str
    message: Optional[str] = None


# Link Schemas


class LinkBase(BaseModel):
    url: str = Field(..., description="The URL of the link")
    title: Optional[str] = Field(None, max_length=1000, description="Optional title for the link")
    description: Optional[str] = Field(None, description="Optional description for the link")
    collection_id: Optional[Union[UUID4, str]] = Field(
        None, description="UUID of the collection this link belongs to"
    )

    # Screenshot fields
    is_screenshot: Optional[bool] = Field(False, description="Whether this link is a screenshot")
    piclink: Optional[str] = Field(None, description="URL to the screenshot image on CDN")


class LinkCreate(LinkBase):
    # You can add any additional validation or fields specific to creation here
    pass


class LinkUpdate(BaseModel):
    url: Optional[str] = None
    title: Optional[str] = None
    description: Optional[str] = None
    collection_id: Optional[Union[UUID4, str]] = None
    is_screenshot: Optional[bool] = None
    piclink: Optional[str] = None


class Link(LinkBase):
    id: Union[UUID4, str]  # Changed from int to UUID
    user_id: Union[UUID4, str]
    created_at: datetime
    updated_at: Optional[datetime] = None
    # List of collection IDs this link belongs to
    collection_ids: Optional[List[str]] = []

    class Config:
        from_attributes = True
        json_encoders = {
            # Ensure datetimes are serialized properly with timezone info
            datetime: lambda dt: dt.replace(tzinfo=timezone.utc).isoformat(),
            uuid.UUID: lambda u: str(u),  # Convert UUIDs to strings
        }


class User(UserBase):
    id: Union[UUID4, str]  # Changed from int to UUID
    is_active: bool
    is_google_user: bool = False
    plan: str = "free"  # User subscription plan: "free" or "pro"
    provider: str = "local"  # Authentication provider: "local" or "google"
    domains: Optional[List[str]] = []
    include_subdomains: Optional[bool] = True
    domain_shortlist: Optional[Dict[str, Any]] = None

    class Config:
        from_attributes = True
        json_encoders = {
            uuid.UUID: lambda u: str(u)  # Convert UUIDs to strings
        }


# Collection schemas


class CollectionBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=100, description="The name of the collection")
    description: Optional[str] = Field(
        None, max_length=500, description="A brief description of the collection"
    )
    link_ids: List[str] = Field(
        default_factory=list, description="List of link IDs belonging to this collection"
    )
    domain_filters: List[str] = Field(
        default_factory=list, description="List of domains for automatic categorization"
    )
    color: Optional[str] = Field(None, description="Color of the collection")
    icon: Optional[str] = Field(None, description="Icon of the collection")
    is_auto_collection: bool = Field(
        False, description="Whether this collection auto-categorizes links"
    )
    include_subdomains: bool = Field(
        True, description="Whether to include subdomains in auto-categorization matching"
    )
    is_public: bool = Field(False, description="Whether this collection is public")
    is_nested: bool = Field(False, description="Whether this is a nested collection")
    parent: Optional[str] = Field(
        None, description="Parent collection ID if this is a nested collection"
    )

    # Validator to ensure icon is always lowercase
    @validator("icon")
    def lowercase_icon(cls, v):
        if v is not None:
            return v.lower()
        return v


class CollectionCreate(CollectionBase):
    # Explicitly include nested collection fields to make sure they're not lost during validation
    is_nested: Optional[bool] = False
    parent: Optional[Union[UUID4, str]] = None


class CollectionUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    description: Optional[str] = Field(None, max_length=500)
    link_ids: Optional[List[str]] = None
    domain_filters: Optional[List[str]] = None
    color: Optional[str] = None
    icon: Optional[str] = None
    is_auto_collection: Optional[bool] = None
    include_subdomains: Optional[bool] = None
    is_public: Optional[bool] = None

    # Validator to ensure icon is always lowercase
    @validator("icon")
    def lowercase_icon(cls, v):
        if v is not None:
            return v.lower()
        return v


class Collection(CollectionBase):
    id: Union[UUID4, str]
    user_id: Union[UUID4, str]
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
        json_encoders = {
            datetime: lambda dt: dt.replace(tzinfo=timezone.utc).isoformat(),
            uuid.UUID: lambda u: str(u),  # Convert UUIDs to strings
        }


class CollectionMinimal(BaseModel):
    id: Union[UUID4, str]
    name: str
    description: Optional[str] = None
    color: Optional[str] = None
    icon: Optional[str] = None
    is_auto_collection: bool = False
    domain_filters: List[str] = Field(default_factory=list)
    include_subdomains: bool = True
    is_nested: bool = False
    parent: Optional[str] = None

    class Config:
        from_attributes = True
        json_encoders = {
            uuid.UUID: lambda u: str(u)  # Convert UUIDs to strings
        }


# Token schemas for authentication


class TokenData(BaseModel):
    """Schema for JWT token data"""

    username: Optional[str] = None
    exp: Optional[datetime] = None


class Subscription(BaseModel):
    """Schema for subscription details"""

    plan: str
    status: str
    start_date: datetime
    end_date: datetime
    trial_end_date: Optional[datetime] = None
    cancel_at_period_end: bool = False


class Payment(BaseModel):
    user_id: Union[UUID4, str]
    amount: float
    payment_date: datetime
    status: str


class CollectionPublicStatus(BaseModel):
    """Schema for collection public status response.
    This is a minimal schema that only returns the ID and public status of a collection.
    """

    id: Union[UUID4, str]
    is_public: bool

    class Config:
        from_attributes = True
        json_encoders = {
            uuid.UUID: lambda u: str(u)  # Convert UUIDs to strings
        }


class CollectionLimitsInfo(BaseModel):
    """Schema for collection limits information."""

    current: int
    maximum: int
    can_add_more: bool


class UserLimitsInfo(BaseModel):
    """Schema for user limits information."""

    plan: str
    collections: Dict[str, Any]
    links: Optional[Dict[str, Any]] = None
    has_exceeded_limits: bool = False
    message: Optional[str] = None

    class Config:
        json_encoders = {
            uuid.UUID: lambda u: str(u)  # Convert UUIDs to strings
        }


class LinkQuery(BaseModel):
    page: int = Field(1, ge=1)
    page_size: int = Field(20, ge=1, le=100)
    collection_id: Optional[Union[UUID, str]] = None
    search_query: Optional[str] = None
    screenshots_only: bool = False
    links_only: bool = False  # Add this field
    sort_by: str = "created_at"
    sort_order: str = "desc"

    @validator("sort_by")
    def validate_sort_by(cls, v):
        """Validate sort_by parameter"""
        valid_sort_fields = ["created_at", "title", "url"]
        if v not in valid_sort_fields:
            logger.warning(f"Invalid sort_by '{v}', defaulting to 'created_at'")
            return "created_at"
        return v

    @validator("sort_order")
    def validate_sort_order(cls, v):
        """Validate sort_order parameter"""
        valid_sort_orders = ["asc", "desc"]
        if v not in valid_sort_orders:
            logger.warning(f"Invalid sort_order '{v}', defaulting to 'desc'")
            return "desc"
        return v
