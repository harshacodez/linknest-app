"""
Middleware to enforce limits for free users:
- Maximum 5 collections
- Maximum 30 links per collection
"""

from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..models.collection_sql import Collection, link_collections
from ..models.user import User

# Constants for plan limits
FREE_PLAN_LIMITS = {
    "max_collections": 5,
    "max_links_per_collection": 30,
    "max_total_links": 250,  # Optional total limit
    "max_nested_collections": 3,  # Maximum nested collections for free users
}

PRO_PLAN_LIMITS = {
    "max_collections": float("inf"),  # Unlimited
    "max_links_per_collection": float("inf"),  # Unlimited
    "max_total_links": float("inf"),  # Unlimited
    "max_nested_collections": float("inf"),  # Unlimited
}


def get_user_limits(user_plan: str):
    """Get the limits for a user based on their plan."""
    if user_plan.lower().startswith("pro"):
        return PRO_PLAN_LIMITS
    else:
        return FREE_PLAN_LIMITS


async def check_collection_limit(db: Session, user_id: str) -> bool:
    """
    Check if a user has reached their collection limit.
    Returns True if user can create more collections, False otherwise.
    """
    # Get the user's plan
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    # Get the user's limits based on their plan
    limits = get_user_limits(user.plan)

    # Count the user's collections
    collection_count = (
        db.query(func.count(Collection.id)).filter(Collection.user_id == user_id).scalar()
    )

    # Check if the user has reached their collection limit
    return collection_count < limits["max_collections"]


async def check_collection_link_limit(db: Session, collection_id: str) -> bool:
    """
    Check if a collection has reached its link limit.
    Returns True if more links can be added, False otherwise.
    """
    # Get the collection and its owner
    collection = db.query(Collection).filter(Collection.id == collection_id).first()
    if not collection:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Collection not found")

    # Get the user's plan
    user = db.query(User).filter(User.id == collection.user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    # Get the user's limits based on their plan
    limits = get_user_limits(user.plan)

    # Count the links in the collection
    link_count = (
        db.query(func.count(link_collections.c.link_id))
        .filter(link_collections.c.collection_id == collection_id)
        .scalar()
    )

    # Check if the collection has reached its link limit
    return link_count < limits["max_links_per_collection"]


async def check_nested_collection_limit(db: Session, user_id: str) -> bool:
    """
    Check if a user has reached their nested collection limit.
    Returns True if user can create more nested collections, False otherwise.
    """
    # Get the user's plan
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    # Get the user's limits based on their plan
    limits = get_user_limits(user.plan)

    # Count the user's nested collections
    nested_collection_count = (
        db.query(func.count(Collection.id))
        .filter(Collection.user_id == user_id, Collection.is_nested == True)
        .scalar()
    )

    # Check if the user has reached their nested collection limit
    return nested_collection_count < limits["max_nested_collections"]


async def validate_nested_collection_creation(
    db: Session, user_id: str, parent_id: str
) -> tuple[bool, str]:
    """
    Validate if a nested collection can be created under the given parent.
    Returns (can_create, error_message).
    """
    # Get the user's plan
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    # Get the parent collection
    parent_collection = (
        db.query(Collection)
        .filter(Collection.id == parent_id, Collection.user_id == user_id)
        .first()
    )

    if not parent_collection:
        return False, "Parent collection not found"

    # Check if parent is already nested (free users cannot create nested collections under nested collections)
    if user.plan == "free" and parent_collection.is_nested:
        return False, "FREE_NESTED_UNDER_NESTED_NOT_ALLOWED"

    # Check nested collection limit for free users
    if user.plan == "free":
        can_create_nested = await check_nested_collection_limit(db, user_id)
        if not can_create_nested:
            return False, "FREE_LIMIT_NESTED_COLLECTIONS_EXCEEDED"

    return True, ""


def get_collection_limits_info(db: Session, user_id: str, collection_id: Optional[str] = None):
    """
    Get information about a user's collection limits.
    Returns a dictionary with limit information.
    """
    # Get the user's plan
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    # Get the user's limits based on their plan
    limits = get_user_limits(user.plan)

    # Count the user's collections
    collection_count = (
        db.query(func.count(Collection.id)).filter(Collection.user_id == user_id).scalar()
    )

    # Get all collections for the user to check if they had more than free limit allows
    all_collections = db.query(Collection).filter(Collection.user_id == user_id).all()

    # Check if user has more collections than free plan allows (downgraded from pro)
    has_exceeded_collection_limit = (
        user.plan == "free" and collection_count > limits["max_collections"]
    )

    # Build message for collection limits
    message = None
    if has_exceeded_collection_limit:
        message = "Your Pro plan has expired. Only your 5 most recent collections are shown. Upgrade to Pro to access all your collections."

    result = {
        "plan": user.plan,
        "collections": {
            "current": collection_count,
            "maximum": limits["max_collections"],
            "can_create_more": collection_count < limits["max_collections"],
        },
        "has_exceeded_limits": has_exceeded_collection_limit,
        "message": message,
    }

    # If a collection ID is provided, get link count for that collection
    if collection_id:
        collection = (
            db.query(Collection)
            .filter(Collection.id == collection_id, Collection.user_id == user_id)
            .first()
        )

        if collection:
            link_count = (
                db.query(func.count(link_collections.c.link_id))
                .filter(link_collections.c.collection_id == collection_id)
                .scalar()
            )

            # Check if collection has more links than free plan allows
            has_exceeded_link_limit = (
                user.plan == "free" and link_count > limits["max_links_per_collection"]
            )

            if has_exceeded_link_limit and not message:
                result["message"] = (
                    "This collection has more links than your current plan allows. Some links may not be visible. Upgrade to Pro to access all your links."
                )
                result["has_exceeded_limits"] = True

            result["links"] = {
                "current": link_count,
                "maximum": limits["max_links_per_collection"],
                "can_add_more": link_count < limits["max_links_per_collection"],
            }

            # Check if this is an auto collection
            if collection.is_auto_collection and user.plan == "free":
                result["message"] = (
                    "Auto collections require a Pro subscription. Upgrade to Pro to continue using this feature."
                )
                result["has_exceeded_limits"] = True

    return result
