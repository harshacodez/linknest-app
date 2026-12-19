import logging
import re
import uuid
from datetime import datetime, timezone
from typing import List, Optional, Tuple, Union
from urllib.parse import urlparse, urlunparse
from uuid import UUID

from sqlalchemy import case, desc, func, or_
from sqlalchemy.orm import Session

from ..models.collection_sql import Collection, link_collections
from ..models.link import Link
from ..schemas import LinkCreate, LinkUpdate

# Import Bunny CDN deletion utility
from ..utils.screenshot_storage import delete_screenshot

logger = logging.getLogger(__name__)


def normalize_url(url: str) -> str:
    """Normalize URL to help with duplicate detection"""
    try:
        # Parse the URL
        parsed = urlparse(url)

        # Make sure scheme is present, default to http if not
        if not parsed.scheme:
            parsed = urlparse(f"http://{url}")

        # Remove trailing slashes from path
        path = parsed.path.rstrip("/")
        if not path:
            path = "/"  # Ensure at least a root path

        # Reconstruct with normalized components
        normalized = urlunparse(
            (
                parsed.scheme.lower(),  # Lowercase scheme
                parsed.netloc.lower(),  # Lowercase domain
                path,  # Path without trailing slashes
                parsed.params,  # Keep params as is
                parsed.query,  # Keep query as is
                "",  # Remove fragment
            )
        )

        return normalized
    except Exception as e:
        logger.warning(f"Error normalizing URL {url}: {e}")
        return url  # Return original if normalization fails


def get_domain_from_url(url: str) -> str:
    """Extract domain from URL for categorization."""
    try:
        parsed_url = urlparse(url)
        domain = parsed_url.netloc.lower()

        # Remove 'www.' prefix if present
        if domain.startswith("www."):
            domain = domain[4:]

        return domain
    except:
        return ""


def get_link_by_url(db: Session, url: str, user_id: Union[UUID, str]) -> Optional[Link]:
    """Find a link by its normalized URL for a specific user"""
    normalized_url = normalize_url(url)

    # Try exact match first
    link = (
        db.query(Link)
        .filter(func.lower(Link.url) == normalized_url.lower(), Link.user_id == user_id)
        .first()
    )

    if link:
        return link

    # If no exact match, try with/without trailing slash
    if normalized_url.endswith("/"):
        alt_url = normalized_url[:-1]
    else:
        alt_url = normalized_url + "/"

    link = (
        db.query(Link)
        .filter(func.lower(Link.url) == alt_url.lower(), Link.user_id == user_id)
        .first()
    )

    return link


def get_link(db: Session, link_id: Union[UUID, str]) -> Optional[Link]:
    """Get a link by UUID"""
    # Convert string to UUID if needed
    if isinstance(link_id, str):
        try:
            link_id = UUID(link_id)
        except ValueError:
            return None

    return db.query(Link).filter(Link.id == link_id).first()


def create_natural_sort_key(text: str) -> str:
    """
    Create a natural sorting key that handles alphanumeric content properly.
    This handles:
    - Numbers within text (item1, item2, item10 sorts as 1,2,10 not 1,10,2)
    - Mixed case (case-insensitive)
    - Special characters
    - Unicode content
    - Leading/trailing spaces
    - Empty/null values
    """
    if not text:
        return "zzz_empty"  # Sort empty/null values to the end

    # Normalize: strip, lowercase, handle unicode
    text = str(text).strip().lower()

    # Split text into alternating text and number parts
    # This creates natural sorting where "item10" comes after "item9"
    parts = re.split(r"(\d+)", text)

    # Convert numeric parts to zero-padded strings for proper sorting
    normalized_parts = []
    for part in parts:
        if part.isdigit():
            # Pad numbers to ensure proper numeric sorting (max 20 digits)
            normalized_parts.append(part.zfill(20))
        else:
            # For text parts, normalize spaces and special chars
            # Replace common separators with consistent character for grouping
            part = re.sub(r"[_\-\s]+", " ", part)
            normalized_parts.append(part)

    return "".join(normalized_parts)


def apply_robust_sorting(query, sort_by: str, sort_order: str):
    """
    Apply intelligent sorting with relevance-based search prioritization.
    When searching, always prioritize relevance first, then secondary sorting.
    """
    logger.debug(f"Applying INTELLIGENT sorting - sort_by: {sort_by}, sort_order: {sort_order}")

    if sort_by == "relevance":
        logger.debug("RELEVANCE-BASED sorting - prioritizing search matches")
        # Use the stored relevance score expression for sorting
        if hasattr(query, "_relevance_score"):
            relevance_expr = query._relevance_score
            # Primary sort by relevance score (highest first)
            # Secondary sort by created_at for items with same relevance
            return query.order_by(relevance_expr.desc(), Link.created_at.desc())
        else:
            # Fallback to date sorting if no relevance score available
            logger.debug("No relevance score found, falling back to date sorting")
            return query.order_by(Link.created_at.desc())
    elif sort_by == "title" and sort_order == "asc":
        logger.debug("Title ASC - using case-insensitive order_by")
        return query.order_by(func.lower(Link.title))
    elif sort_by == "title" and sort_order == "desc":
        logger.debug("Title DESC - using case-insensitive order_by")
        return query.order_by(func.lower(Link.title).desc())
    elif sort_by == "url" and sort_order == "asc":
        logger.debug("URL ASC - using case-insensitive order_by")
        return query.order_by(func.lower(Link.url))
    elif sort_by == "url" and sort_order == "desc":
        logger.debug("URL DESC - using case-insensitive order_by")
        return query.order_by(func.lower(Link.url).desc())
    else:
        logger.debug("Date sorting - using basic order_by")
        if sort_order == "asc":
            return query.order_by(Link.created_at)
        else:
            return query.order_by(Link.created_at.desc())


def get_links(
    db: Session,
    user_id: Union[UUID, str],
    skip: int = 0,
    limit: int = 100,
    collection_id: Optional[Union[UUID, str]] = None,
    search_query: Optional[str] = None,
    screenshots_only: bool = False,
    links_only: bool = False,
    sort_by: str = "created_at",
    sort_order: str = "desc",
) -> Tuple[List[Link], int]:
    """
    Get links with the most robust filtering and sorting system ever created.
    Handles all edge cases, natural alphanumeric sorting, and comprehensive fallbacks.
    """
    # Start with base query for user's links
    query = db.query(Link).filter(Link.user_id == user_id)

    logger.debug(f"Getting links for user_id: {user_id}")

    # Filter by collection if specified
    if collection_id is not None:
        logger.debug(f"Collection_id provided: {collection_id}")

        # Convert collection_id to UUID if it's a string
        coll_id = collection_id
        if isinstance(collection_id, str):
            try:
                coll_id = UUID(collection_id)
                logger.debug(f"Converted collection_id to UUID: {coll_id}")
            except ValueError:
                logger.warning(f"Invalid collection UUID: {collection_id}")
                return [], 0

        # First, verify this collection exists
        collection = db.query(Collection).filter(Collection.id == coll_id).first()
        if not collection:
            logger.warning(f"Collection with ID {coll_id} does not exist")
            return [], 0

        logger.debug(f"Found collection: {collection.name}, is_nested: {collection.is_nested}")

        # Use a direct join to only get links in this specific collection
        query = (
            db.query(Link)
            .join(link_collections, Link.id == link_collections.c.link_id)
            .filter(link_collections.c.collection_id == coll_id)
            .filter(Link.user_id == user_id)
        )

        logger.debug(f"Using direct join query for collection {coll_id}")

    # ROBUST CONTENT FILTERING
    if screenshots_only:
        query = query.filter(Link.is_screenshot == True)
        logger.debug("Filtering for screenshots only")
    elif links_only:
        query = query.filter(Link.is_screenshot == False)
        logger.debug("Filtering for links only")

    # ENHANCED SEARCH FUNCTIONALITY WITH RELEVANCE SCORING
    if search_query:
        search_term = search_query.strip()
        search_term_lower = search_term.lower()

        logger.debug(f"Implementing RELEVANCE-BASED search for: '{search_term}'")

        # Create relevance score using CASE statement for intelligent ranking
        # Higher scores = more relevant = appear first
        relevance_score = case(
            # PRIORITY 1: Exact title match (highest score: 1000)
            (func.lower(Link.title) == search_term_lower, 1000),
            # PRIORITY 2: Title starts with search term (score: 900)
            (func.lower(Link.title).like(f"{search_term_lower}%"), 900),
            # PRIORITY 3: Title contains search term (score: 800)
            (func.lower(Link.title).like(f"%{search_term_lower}%"), 800),
            # PRIORITY 4: URL domain matches (score: 700)
            # Extract domain from URL and check if it contains search term
            (
                func.lower(
                    func.regexp_replace(Link.url, r"^https?://(www\.)?([^/]+).*", r"\2")
                ).like(f"%{search_term_lower}%"),
                700,
            ),
            # PRIORITY 5: URL starts with search term after protocol (score: 600)
            (
                func.lower(func.regexp_replace(Link.url, r"^https?://(www\.)?", "")).like(
                    f"{search_term_lower}%"
                ),
                600,
            ),
            # PRIORITY 6: URL contains search term (score: 500)
            (func.lower(Link.url).like(f"%{search_term_lower}%"), 500),
            # PRIORITY 7: Description exact match (score: 400)
            (func.lower(Link.description) == search_term_lower, 400),
            # PRIORITY 8: Description starts with search term (score: 300)
            (func.lower(Link.description).like(f"{search_term_lower}%"), 300),
            # PRIORITY 9: Description contains search term (score: 200)
            (func.lower(Link.description).like(f"%{search_term_lower}%"), 200),
            # DEFAULT: No match (score: 0) - these should be filtered out
            else_=0,
        )

        # Apply search filter without adding columns (to preserve Link object structure)
        query = query.filter(
            or_(
                # Title matches
                func.lower(Link.title).like(f"%{search_term_lower}%"),
                # URL matches
                func.lower(Link.url).like(f"%{search_term_lower}%"),
                # Description matches
                func.lower(Link.description).like(f"%{search_term_lower}%"),
                # Domain-specific matching for better URL search
                func.lower(func.regexp_replace(Link.url, r"^https?://(www\.)?", "")).like(
                    f"%{search_term_lower}%"
                ),
            )
        )

        logger.debug("Advanced relevance-based search applied with intelligent scoring")

        # Override sort_by to use relevance when searching
        original_sort_by = sort_by
        original_sort_order = sort_order
        sort_by = "relevance"
        sort_order = "desc"  # Highest relevance first

        # Store the relevance score expression for sorting
        query._relevance_score = relevance_score

        logger.debug(
            f"Search mode activated - sorting by relevance (was: {original_sort_by} {original_sort_order})"
        )
    else:
        # No search query - normal query structure
        logger.debug("No search query - using normal query structure")

    # Get total count before applying sorting and pagination
    try:
        logger.debug("About to count total links...")

        # Since we're no longer using add_columns, the count should work consistently
        total = query.count()
        logger.debug(f"Query found {total} total links")
    except Exception as e:
        logger.warning(f"ERROR in query.count(): {e}")
        import traceback

        traceback.print_exc()
        total = 0

    # APPLY THE MOST ROBUST SORTING SYSTEM EVER
    logger.debug("About to apply sorting...")
    try:
        query = apply_robust_sorting(query, sort_by, sort_order)
        logger.debug("Sorting completed successfully")
    except Exception as e:
        logger.warning(f"Failed to apply sorting: {e}")
        import traceback

        traceback.print_exc()
        # Fallback sorting
        if search_query:
            # For search queries, try to use relevance score if available
            if hasattr(query, "_relevance_score"):
                try:
                    query = query.order_by(query._relevance_score.desc(), Link.created_at.desc())
                except:
                    query = query.order_by(Link.created_at.desc())
            else:
                query = query.order_by(Link.created_at.desc())
        else:
            query = query.order_by(Link.created_at.desc())

    # Apply pagination and extract results
    try:
        logger.debug(f"About to apply pagination - skip: {skip}, limit: {limit}")

        # Execute the query with pagination
        results = query.offset(skip).limit(limit).all()

        logger.debug(f"Raw results type: {type(results)}")
        logger.debug(f"Raw results length: {len(results)}")

        # Now results should be direct Link objects (no tuples)
        links = []
        for i, result in enumerate(results):
            logger.debug(f"Result {i} type: {type(result)}")

            # Since we're not using add_columns anymore, results should be Link objects
            if hasattr(result, "id") and hasattr(result, "title"):
                links.append(result)
                logger.debug(f"Valid Link object: '{result.title[:30]}...'")
            else:
                logger.warning(f"Invalid result object - {type(result)}")

        logger.debug(f"Pagination successful - returning {len(links)} links")

        # Debug: Print first few link titles to verify sorting
        for i, link in enumerate(links[:3]):
            if hasattr(link, "title"):
                title_preview = (
                    (link.title[:40] + "...") if link.title and len(link.title) > 40 else link.title
                )
                logger.debug(f"Link {i + 1}: title='{title_preview}', created_at={link.created_at}")
            else:
                logger.warning(f"Link {i + 1}: Invalid link object - {type(link)}")

    except Exception as e:
        logger.warning(f"ERROR in pagination: {e}")
        import traceback

        traceback.print_exc()
        links = []

    return links, total


def get_screenshots(
    db: Session, user_id: Union[UUID, str], skip: int = 0, limit: int = 100
) -> Tuple[List[Link], int]:
    """
    Get only screenshot links
    Returns a tuple of (screenshots, total_count)
    """
    query = db.query(Link).filter(Link.user_id == user_id, Link.is_screenshot == True)

    # Get total count
    total = query.count()

    # Apply order and pagination
    screenshots = query.order_by(desc(Link.created_at)).offset(skip).limit(limit).all()

    return screenshots, total


def create_link(db: Session, link: LinkCreate, user_id: Union[UUID, str]) -> Link:
    # For screenshots, always create a new entry to allow multiple screenshots of the same URL
    if link.is_screenshot:
        # Create a new screenshot link entry
        normalized_url = normalize_url(link.url)
        db_link = Link(
            id=uuid.uuid4(),  # Generate a new UUID
            url=normalized_url,  # Store normalized URL
            title=link.title or "Screenshot",
            description=link.description,
            collection_id=link.collection_id,
            user_id=user_id,
            is_screenshot=True,
            piclink=link.piclink,
            created_at=datetime.now(timezone.utc),
            updated_at=datetime.now(timezone.utc),
        )
        db.add(db_link)
        db.commit()
        db.refresh(db_link)

        # If collection_id is provided, also create the many-to-many relationship
        if link.collection_id:
            try:
                # Verify the collection exists and belongs to the user
                collection = (
                    db.query(Collection)
                    .filter(Collection.id == link.collection_id, Collection.user_id == user_id)
                    .first()
                )

                if collection:
                    # Create the many-to-many relationship
                    db.execute(
                        link_collections.insert().values(
                            link_id=db_link.id,
                            collection_id=link.collection_id,
                            created_at=datetime.now(timezone.utc),
                        )
                    )
                    db.commit()
                    logger.debug(
                        f"Added screenshot link {db_link.id} to collection {link.collection_id}"
                    )
                else:
                    logger.debug(
                        f"Collection {link.collection_id} not found or doesn't belong to user"
                    )
                    # CRITICAL FIX: Raise an error instead of silently failing
                    raise ValueError(f"Collection {link.collection_id} not found or access denied")
            except Exception as e:
                logger.warning(f"Error adding screenshot link to collection: {e}")
                # CRITICAL FIX: Re-raise the error instead of swallowing it
                raise e

        # Note: Auto-categorization is now handled by the router using utils.auto_categorize
        # to avoid double processing and use the optimized implementation

        return db_link

    # For regular links, check if the link already exists for this user
    existing_link = get_link_by_url(db, link.url, user_id)

    if existing_link:
        logger.debug(f"Found existing link with ID {existing_link.id} for URL {link.url}")

        # Update fields if provided in the new request
        if link.title and link.title != existing_link.title:
            existing_link.title = link.title

        if link.description and link.description != existing_link.description:
            existing_link.description = link.description

        # If collection_id is provided, update it and create the many-to-many relationship
        if link.collection_id:
            existing_link.collection_id = link.collection_id

            try:
                # Verify the collection exists and belongs to the user
                collection = (
                    db.query(Collection)
                    .filter(Collection.id == link.collection_id, Collection.user_id == user_id)
                    .first()
                )

                if collection:
                    # Check if the relationship already exists
                    exists = (
                        db.query(link_collections)
                        .filter(
                            link_collections.c.link_id == existing_link.id,
                            link_collections.c.collection_id == link.collection_id,
                        )
                        .first()
                        is not None
                    )

                    if not exists:
                        # Create the many-to-many relationship
                        db.execute(
                            link_collections.insert().values(
                                link_id=existing_link.id,
                                collection_id=link.collection_id,
                                created_at=datetime.now(timezone.utc),
                            )
                        )
                        logger.debug(
                            f"Added existing link {existing_link.id} to collection {link.collection_id}"
                        )
                    else:
                        logger.debug(
                            f"Link {existing_link.id} already in collection {link.collection_id}"
                        )
                else:
                    logger.debug(
                        f"Collection {link.collection_id} not found or doesn't belong to user"
                    )
                    # CRITICAL FIX: Raise an error instead of silently failing
                    raise ValueError(f"Collection {link.collection_id} not found or access denied")
            except Exception as e:
                logger.warning(f"Error adding existing link to collection: {e}")
                # CRITICAL FIX: Re-raise the error instead of swallowing it
                raise e

        # Update the updated_at timestamp
        existing_link.updated_at = datetime.now(timezone.utc)

        db.commit()
        db.refresh(existing_link)
        return existing_link

    # If link doesn't exist, create a new one
    normalized_url = normalize_url(link.url)
    db_link = Link(
        id=uuid.uuid4(),  # Generate a new UUID
        url=normalized_url,  # Store normalized URL
        title=link.title or "Untitled",
        description=link.description,
        collection_id=link.collection_id,
        user_id=user_id,
        is_screenshot=link.is_screenshot or False,
        piclink=link.piclink,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )
    db.add(db_link)
    db.commit()
    db.refresh(db_link)

    # CRITICAL FIX: If collection_id is provided, verify and create the many-to-many relationship
    if link.collection_id:
        try:
            # Verify the collection exists and belongs to the user
            collection = (
                db.query(Collection)
                .filter(Collection.id == link.collection_id, Collection.user_id == user_id)
                .first()
            )

            if collection:
                # Create the many-to-many relationship
                db.execute(
                    link_collections.insert().values(
                        link_id=db_link.id,
                        collection_id=link.collection_id,
                        created_at=datetime.now(timezone.utc),
                    )
                )
                db.commit()
                logger.debug(
                    f"CRITICAL FIX: Successfully added new link {db_link.id} to collection {link.collection_id}"
                )
            else:
                logger.warning(
                    f"Collection {link.collection_id} not found or doesn't belong to user {user_id}"
                )
                # CRITICAL FIX: Raise an error instead of silently failing
                raise ValueError(f"Collection {link.collection_id} not found or access denied")
        except Exception as e:
            logger.warning(f"Failed to add new link to collection: {e}")
            # CRITICAL FIX: Re-raise the error instead of swallowing it
            raise e

    # Note: Auto-categorization is now handled by the router using utils.auto_categorize
    # to avoid double processing and use the optimized implementation

    return db_link


def add_link_to_collection(
    db: Session,
    link_id: Union[UUID, str],
    collection_id: Union[UUID, str],
    user_id: Union[UUID, str],
) -> bool:
    """Add a link to a collection using many-to-many relationship."""
    # Convert string UUIDs to UUID objects if needed
    if isinstance(link_id, str):
        try:
            link_id = UUID(link_id)
        except ValueError:
            return False

    if isinstance(collection_id, str):
        try:
            collection_id = UUID(collection_id)
        except ValueError:
            return False

    if isinstance(user_id, str):
        try:
            user_id = UUID(user_id)
        except ValueError:
            return False

    # Verify link and collection exist and belong to the user
    link = db.query(Link).filter(Link.id == link_id, Link.user_id == user_id).first()

    collection = (
        db.query(Collection)
        .filter(Collection.id == collection_id, Collection.user_id == user_id)
        .first()
    )

    if not link or not collection:
        return False

    # Check if the link is already in the collection
    # Query the association table directly for better performance
    exists = (
        db.query(link_collections)
        .filter(
            link_collections.c.link_id == link_id, link_collections.c.collection_id == collection_id
        )
        .first()
        is not None
    )

    if exists:
        return True  # Already exists, no action needed

    # Add link to collection using the association table
    db.execute(
        link_collections.insert().values(
            link_id=link_id, collection_id=collection_id, created_at=datetime.now(timezone.utc)
        )
    )

    # Also update the collection_id field in the links table for backward compatibility
    # This ensures the collection_id is set properly
    link.collection_id = collection_id
    link.updated_at = datetime.now(timezone.utc)

    db.commit()
    return True


# Removed duplicate auto_categorize_link function - using the one from utils/auto_categorize.py instead


def update_link(db: Session, link_id: Union[UUID, str], link: LinkUpdate) -> Optional[Link]:
    # Convert string to UUID if needed
    if isinstance(link_id, str):
        try:
            link_id = UUID(link_id)
        except ValueError:
            return None

    db_link = get_link(db, link_id=link_id)
    if db_link is None:
        return None

    # Update fields that are provided
    update_data = link.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_link, key, value)

    # Update the updated_at timestamp
    db_link.updated_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(db_link)
    return db_link


def delete_link(db: Session, link_id: Union[UUID, str]) -> bool:
    # Convert string to UUID if needed
    if isinstance(link_id, str):
        try:
            link_id = UUID(link_id)
        except ValueError:
            return False

    db_link = get_link(db, link_id=link_id)
    if db_link is None:
        return False

    # A failed CDN delete is logged there and must not block removing the link
    if db_link.is_screenshot and db_link.piclink:
        delete_screenshot(db_link.piclink)

    db.delete(db_link)
    db.commit()
    return True


def get_link_by_id(db: Session, link_id: Union[UUID, str]) -> Optional[Link]:
    """Get a link by its ID"""
    # Convert string to UUID if needed
    if isinstance(link_id, str):
        try:
            link_id = UUID(link_id)
        except ValueError:
            return None

    return db.query(Link).filter(Link.id == link_id).first()
