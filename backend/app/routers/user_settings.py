"""
User settings router for LinkNest

Handles API endpoints for user-specific settings, including domain preferences
for auto-categorization.
"""

from typing import List

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..database import get_db
from ..models.user import User
from ..utils.auto_categorize import clean_domain

router = APIRouter(prefix="/api/user", tags=["user settings"])


class DomainSettings(BaseModel):
    """Model for domain settings updates"""

    domains: List[str]
    include_subdomains: bool = True


@router.get("/domains", response_model=DomainSettings)
async def get_domain_settings(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
):
    """Get the current user's domain settings for auto-categorization"""
    return {
        "domains": current_user.domains or [],
        "include_subdomains": current_user.include_subdomains,
    }


@router.put("/domains", response_model=DomainSettings)
async def update_domain_settings(
    settings: DomainSettings,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Update the user's tracked domains for auto-categorization"""
    # Clean domains (remove duplicates, normalize)
    clean_domains = []
    for domain in settings.domains:
        cleaned = clean_domain(domain)
        if cleaned and cleaned not in clean_domains:
            clean_domains.append(cleaned)

    # Update user settings
    current_user.domains = clean_domains
    current_user.include_subdomains = settings.include_subdomains
    db.commit()

    return {"domains": current_user.domains, "include_subdomains": current_user.include_subdomains}
