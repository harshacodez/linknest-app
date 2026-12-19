"""
Subscription Check Middleware

This middleware checks if a user's subscription has expired each time they attempt
to use a Pro feature, and downgrades them to the free plan if needed.
"""

import logging
from datetime import datetime, timezone

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models import Subscription, User

# Set up logging
logger = logging.getLogger("linknest.subscription")


async def check_subscription_status(
    request: Request, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
):
    """
    Check if the user's subscription has expired and downgrade if needed.

    This should be called before any Pro feature is accessed.
    """
    # Skip check if user is not on a Pro plan
    if not current_user.plan or not current_user.plan.startswith("pro_"):
        return current_user

    # Check if the user has an active subscription
    now = datetime.now(timezone.utc)
    subscription = (
        db.query(Subscription)
        .filter(Subscription.user_id == current_user.id)
        .order_by(Subscription.start_date.desc())  # Get most recent subscription
        .first()
    )

    # If no subscription found or end_date is past, downgrade to free
    if not subscription or (subscription.end_date and subscription.end_date < now):
        # Log the downgrade
        logger.info(
            f"Downgrading user {current_user.id} from {current_user.plan} to free due to expired subscription"
        )

        # Downgrade to free plan
        current_user.plan = "free"
        db.commit()

        # Log to help with debugging
        logger.info(
            f"User {current_user.id} downgraded to free plan during request to {request.url.path}"
        )

        # Only raise exception if this is a Pro-only endpoint
        if request.url.path.endswith("/auto-categorize") or "/pro-only/" in request.url.path:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your Pro subscription has expired. Please upgrade to access this feature.",
            )

    return current_user


def check_pro_access(user: User, db: Session):
    """
    Utility function to check if a user has Pro access.

    Can be called from any route handler that needs to check Pro access.

    Args:
        user: The user to check
        db: Database session

    Returns:
        bool: True if user has Pro access, False otherwise

    Note: This function also updates the user's plan if their subscription has expired.
    """
    # Skip check if user is not on a Pro plan
    if not user.plan or not user.plan.startswith("pro_"):
        return False

    # Check if the user has an active subscription
    now = datetime.now(timezone.utc)
    subscription = (
        db.query(Subscription)
        .filter(Subscription.user_id == user.id)
        .order_by(Subscription.start_date.desc())  # Get most recent subscription
        .first()
    )

    # If no subscription found or end_date is past, downgrade to free
    if not subscription or (subscription.end_date and subscription.end_date < now):
        # Log the downgrade
        logger.info(
            f"Downgrading user {user.id} from {user.plan} to free due to expired subscription"
        )

        # Downgrade to free plan
        user.plan = "free"
        db.commit()

        return False

    return True
