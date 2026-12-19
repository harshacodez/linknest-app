"""
Auto-categorization utilities for LinkNest

This module provides functions to automatically categorize links based on their domains
and the domain filters configured in collections.
"""

import logging
from typing import List, Union
from urllib.parse import urlparse
from uuid import UUID

from sqlalchemy.orm import Session

from ..models.collection_sql import Collection, link_collections

logger = logging.getLogger(__name__)


def clean_domain(domain: str) -> str:
    """
    Clean and normalize a domain string by removing www, protocols, and paths

    Args:
        domain: Raw domain string that may include protocols or www

    Returns:
        Cleaned domain string
    """
    if not domain:
        return ""

    domain = domain.lower().strip()

    # Remove protocol if present
    if domain.startswith("http://"):
        domain = domain[7:]
    elif domain.startswith("https://"):
        domain = domain[8:]

    # Remove www prefix
    if domain.startswith("www."):
        domain = domain[4:]

    # Remove any path components
    domain = domain.split("/")[0]

    return domain


def extract_domain_from_url(url: str) -> str:
    """
    Extract and clean the domain from a URL

    Args:
        url: Full URL to extract domain from

    Returns:
        Cleaned domain string
    """
    try:
        parsed_url = urlparse(url)
        if not parsed_url.netloc:
            return ""

        return clean_domain(parsed_url.netloc)
    except:
        return ""


def is_domain_match(test_domain: str, filter_domain: str, include_subdomains: bool) -> bool:
    """
    Check if a domain matches a filter domain, respecting subdomain settings

    Args:
        test_domain: Domain to test
        filter_domain: Domain filter to match against
        include_subdomains: Whether to include subdomains in matching

    Returns:
        True if the domain matches the filter
    """
    if not test_domain or not filter_domain:
        return False

    # Handle exact match
    if test_domain == filter_domain:
        return True

    # Check if test_domain is a subdomain of filter_domain
    if include_subdomains and test_domain.endswith("." + filter_domain):
        return True

    return False


def auto_categorize_link(
    link_id: Union[UUID, str], user_id: Union[UUID, str], db: Session
) -> List[Union[UUID, str]]:
    """
    Auto-categorize a link based on its domain and user's collections with domain filters.

    Args:
        link_id: UUID of the link to categorize
        user_id: UUID of the user who owns the link
        db: SQLAlchemy database session

    Returns:
        List of collection UUIDs where the link was added
    """
    logger.debug(f"AUTO-CATEGORIZE: Starting for link {link_id}, user {user_id}")
    from ..models.link import Link

    # Convert string UUID to UUID object if needed
    if isinstance(link_id, str):
        try:
            link_id = UUID(link_id)
        except ValueError:
            return []

    if isinstance(user_id, str):
        try:
            user_id = UUID(user_id)
        except ValueError:
            return []

    # Fetch the link
    link = db.query(Link).filter(Link.id == link_id).first()
    if not link:
        return []

    # Extract domain from link URL
    domain = extract_domain_from_url(link.url)
    if not domain:
        return []  # Invalid URL

    # Find all collections with domain filters that match
    matching_collections = []

    # Get ALL collections for this user (not just auto-collections)
    # because any collection with domain filters should auto-categorize
    collections = db.query(Collection).filter(Collection.user_id == user_id).all()

    logger.debug(f"AUTO-CATEGORIZE: Found {len(collections)} total collections for user")

    collections_with_filters = 0
    for collection in collections:
        # Check if collection has domain filters
        if not collection.domain_filters:
            continue

        collections_with_filters += 1
        logger.debug(
            f"AUTO-CATEGORIZE: Checking collection '{collection.name}' (auto: {getattr(collection, 'is_auto_collection', 'UNKNOWN')})"
        )
        logger.debug(f"   Domain filters: {collection.domain_filters}")

        # Ensure domain_filters is a list
        domain_filters = collection.domain_filters
        if not isinstance(domain_filters, list):
            try:
                if isinstance(domain_filters, str):
                    domain_filters = [domain_filters]
                else:
                    domain_filters = list(domain_filters)
            except:
                continue

        # Check each domain filter
        for filter_domain in domain_filters:
            if not filter_domain or not isinstance(filter_domain, str):
                continue

            filter_domain = filter_domain.strip().lower()

            is_match = is_domain_match(domain, filter_domain, collection.include_subdomains)
            logger.debug(f"   Testing: '{domain}' vs '{filter_domain}' = {is_match}")

            if is_match:
                # Check if link is already in collection
                existing = (
                    db.query(link_collections)
                    .filter_by(link_id=link.id, collection_id=collection.id)
                    .first()
                )

                if not existing:
                    # Add link to collection
                    stmt = link_collections.insert().values(
                        link_id=link.id, collection_id=collection.id
                    )
                    db.execute(stmt)

                    matching_collections.append(collection.id)
                    logger.debug(
                        f"AUTO-CATEGORIZE: Added link to collection '{collection.name}' (domain: {domain} matches {filter_domain})"
                    )
                else:
                    logger.debug(
                        f" AUTO-CATEGORIZE: Link already in collection '{collection.name}'"
                    )
                # Match found for this collection, no need to check other filters
                break

    logger.debug(
        f"AUTO-CATEGORIZE: Processed {collections_with_filters} collections with domain filters"
    )
    logger.debug(
        f"AUTO-CATEGORIZE: Matched {len(matching_collections)} collections: {matching_collections}"
    )

    # Commit changes if any matches were found
    if matching_collections:
        db.commit()
        logger.debug(f"AUTO-CATEGORIZE: Committed {len(matching_collections)} auto-categorizations")
    else:
        logger.debug("AUTO-CATEGORIZE: No matches found")

    return matching_collections
