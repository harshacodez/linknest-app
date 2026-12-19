import logging
from datetime import datetime, timezone
from typing import List, Optional, Union
from urllib.parse import urlparse
from uuid import UUID

import sqlalchemy.exc
from sqlalchemy import insert
from sqlalchemy.orm import Session

from .. import models, schemas
from ..models.collection_sql import link_collections

logger = logging.getLogger(__name__)


def get_collection(
    db: Session, collection_id: Union[UUID, str], user_id: Union[UUID, str]
) -> Optional[models.Collection]:
    """Get a specific collection by ID, ensuring it belongs to the user."""
    return (
        db.query(models.Collection)
        .filter(models.Collection.id == collection_id, models.Collection.user_id == user_id)
        .first()
    )


def get_collections_by_user(
    db: Session, user_id: Union[UUID, str], skip: int = 0, limit: int = 100
) -> List[models.Collection]:
    """Get all collections for a specific user with pagination."""
    return (
        db.query(models.Collection)
        .filter(models.Collection.user_id == user_id)
        .offset(skip)
        .limit(limit)
        .all()
    )


# Updated function to use UUID instead of integer for link_id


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
            logger.warning(f"Invalid link UUID format: {link_id}")
            return False

    if isinstance(collection_id, str):
        try:
            collection_id = UUID(collection_id)
        except ValueError:
            logger.warning(f"Invalid collection UUID format: {collection_id}")
            return False

    if isinstance(user_id, str):
        try:
            user_id = UUID(user_id)
        except ValueError:
            logger.warning(f"Invalid user UUID format: {user_id}")
            return False

    # First, explicitly check if the link is already in the collection using the association table
    existing_association = (
        db.query(link_collections)
        .filter(
            link_collections.c.link_id == link_id, link_collections.c.collection_id == collection_id
        )
        .first()
    )

    if existing_association:
        logger.debug(
            f"Link {link_id} is already in collection {collection_id} (checked via association table)"
        )
        return True  # Already exists, no action needed

    # Verify link and collection exist and belong to the user
    link = (
        db.query(models.Link)
        .filter(models.Link.id == link_id, models.Link.user_id == user_id)
        .first()
    )

    collection = (
        db.query(models.Collection)
        .filter(models.Collection.id == collection_id, models.Collection.user_id == user_id)
        .first()
    )

    if not link or not collection:
        logger.debug(
            f"Link or collection not found: link={bool(link)}, collection={bool(collection)}"
        )
        return False

    try:
        # DIRECT FIX: Try to directly insert into link_collections table
        # This is more reliable than using the ORM for many-to-many relationships
        logger.debug(f"Adding link {link_id} to collection {collection_id} via direct table insert")

        db.execute(
            insert(link_collections).values(
                link_id=link_id, collection_id=collection_id, created_at=datetime.now(timezone.utc)
            )
        )

        # Also update the collection_id field in the links table for backward compatibility
        link.collection_id = collection_id

        link.updated_at = datetime.now(timezone.utc)
        collection.updated_at = datetime.now(timezone.utc)

        db.commit()
        logger.debug(f"Successfully added link {link_id} to collection {collection_id}")
        return True

    except (sqlalchemy.exc.IntegrityError, sqlalchemy.exc.DataError) as e:
        db.rollback()
        # If we get a UniqueViolation, it means the link is already in the collection
        if "UniqueViolation" in str(e) and "link_collections_pkey" in str(e):
            # This is okay, the link is already in the collection
            logger.warning(
                f"Link {link_id} already exists in collection {collection_id} (caught via integrity error)"
            )
            return True
        # For other database errors, log the error and return False
        logger.warning(f"Database error in add_link_to_collection: {str(e)}")
        return False
    except Exception as e:
        db.rollback()
        logger.warning(f"Unexpected error in add_link_to_collection: {str(e)}")
        return False


# Updated function to use UUID instead of integer for link_id


def remove_link_from_collection(
    db: Session,
    link_id: Union[UUID, str],
    collection_id: Union[UUID, str],
    user_id: Union[UUID, str],
) -> bool:
    """Remove a link from a collection."""
    # Convert string UUIDs to UUID objects if needed
    if isinstance(link_id, str):
        try:
            link_id = UUID(link_id)
        except ValueError:
            logger.warning(f"Invalid link UUID format: {link_id}")
            return False

    if isinstance(collection_id, str):
        try:
            collection_id = UUID(collection_id)
        except ValueError:
            logger.warning(f"Invalid collection UUID format: {collection_id}")
            return False

    if isinstance(user_id, str):
        try:
            user_id = UUID(user_id)
        except ValueError:
            logger.warning(f"Invalid user UUID format: {user_id}")
            return False

    # Verify link and collection exist and belong to the user
    link = (
        db.query(models.Link)
        .filter(models.Link.id == link_id, models.Link.user_id == user_id)
        .first()
    )

    collection = (
        db.query(models.Collection)
        .filter(models.Collection.id == collection_id, models.Collection.user_id == user_id)
        .first()
    )

    if not link or not collection:
        logger.debug(
            f"Link or collection not found: link={bool(link)}, collection={bool(collection)}"
        )
        return False

    # Check if the link is actually in the collection
    exists = (
        db.query(link_collections)
        .filter(
            link_collections.c.link_id == link_id, link_collections.c.collection_id == collection_id
        )
        .first()
        is not None
    )

    if not exists:
        logger.debug(f"Link {link_id} is not in collection {collection_id}, no need to remove")
        return True  # Not in collection, no action needed

    try:
        # DIRECT FIX: Use direct SQL delete instead of ORM
        from sqlalchemy import delete

        logger.debug(
            f"Removing link {link_id} from collection {collection_id} via direct table delete"
        )

        db.execute(
            delete(link_collections).where(
                link_collections.c.link_id == link_id,
                link_collections.c.collection_id == collection_id,
            )
        )

        # Update timestamps
        link.updated_at = datetime.now(timezone.utc)
        collection.updated_at = datetime.now(timezone.utc)

        # If this was the collection_id set in the link, clear it
        if link.collection_id == collection_id:
            link.collection_id = None

        db.commit()
        logger.debug(f"Successfully removed link {link_id} from collection {collection_id}")
        return True
    except Exception as e:
        db.rollback()
        logger.warning(f"Error removing link from collection: {str(e)}")
        return False


# Updated function to use UUID instead of integer for link_id


def get_collections_for_link(
    db: Session, link_id: Union[UUID, str], user_id: Union[UUID, str]
) -> List[models.Collection]:
    """Get all collections that contain a specific link."""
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

    link = (
        db.query(models.Link)
        .filter(models.Link.id == link_id, models.Link.user_id == user_id)
        .first()
    )

    if not link:
        return []

    return link.collections


def create_collection(
    db: Session, collection: schemas.CollectionCreate, user_id: Union[UUID, str]
) -> models.Collection:
    """Create a new collection for a user."""
    # Extract link IDs from the collection create schema
    link_ids = collection.link_ids if collection.link_ids else []

    # Ensure domain_filters is properly processed and stored as a list
    domain_filters = []

    # Process domain_filters based on its type
    if hasattr(collection, "domain_filters") and collection.domain_filters:
        if isinstance(collection.domain_filters, list):
            # Filter out any empty or non-string values
            domain_filters = [
                d.strip().lower() for d in collection.domain_filters if d and isinstance(d, str)
            ]
        elif isinstance(collection.domain_filters, str):
            # If it's a string, convert to a list with that single entry
            domain_filters = [collection.domain_filters.strip().lower()]
        else:
            try:
                # Try to convert to list if it's something else
                domain_filters = list(collection.domain_filters)
            except:
                domain_filters = []

    logger.debug(
        f"Creating collection with domain_filters: {domain_filters} (type: {type(domain_filters)})"
    )

    # AUTO-COLLECTION LOGIC: Automatically determine is_auto_collection based on domain_filters
    auto_collection_flag = False
    if domain_filters and len(domain_filters) > 0:
        auto_collection_flag = True
        logger.debug(
            f"Auto-setting new collection as auto_collection due to domain filters: {domain_filters}"
        )
    else:
        logger.debug("Creating regular collection (no domain filters)")

    # Handle nested collection properties
    is_nested = False
    parent_id = None

    # Check if is_nested attribute exists and is True
    if hasattr(collection, "is_nested") and collection.is_nested:
        is_nested = True
        logger.debug(f"Collection marked as nested: {is_nested}")

    # Convert parent string to UUID if it exists
    if hasattr(collection, "parent") and collection.parent:
        try:
            parent_id = UUID(collection.parent)
            # If parent is specified, always set is_nested to True
            is_nested = True
            logger.debug(f"Parent ID specified: {parent_id}, setting is_nested to True")
        except (ValueError, TypeError) as e:
            logger.warning(f"Error converting parent ID to UUID: {e}")
            parent_id = None

    logger.debug(
        f"Creating {'nested' if is_nested else 'root'} collection"
        + (f" with parent {parent_id}" if parent_id else "")
    )

    # Create the collection with new fields
    db_collection = models.Collection(
        name=collection.name,
        description=collection.description,
        user_id=user_id,
        domain_filters=domain_filters,
        # Add the new UI customization fields
        color=collection.color,
        # Ensure icon is stored as lowercase if it exists
        icon=collection.icon.lower() if collection.icon else None,
        is_auto_collection=auto_collection_flag,
        include_subdomains=collection.include_subdomains
        if hasattr(collection, "include_subdomains")
        else True,
        # Add nested collection fields
        is_nested=is_nested,
        parent=parent_id,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )

    # Debug before committing
    logger.debug(
        f"About to commit collection with is_nested={db_collection.is_nested}, parent={db_collection.parent}"
    )

    db.add(db_collection)
    db.commit()

    # Verify after commit
    db.refresh(db_collection)
    logger.debug(
        f"After commit: collection.is_nested={db_collection.is_nested}, parent={db_collection.parent}"
    )

    # Add links to the collection if any link_ids were provided
    if link_ids:
        # Convert string IDs to UUID objects
        valid_link_ids = []
        for lid in link_ids:
            try:
                valid_link_ids.append(UUID(lid))
            except (ValueError, TypeError):
                continue

        if valid_link_ids:
            links = (
                db.query(models.Link)
                .filter(models.Link.id.in_(valid_link_ids), models.Link.user_id == user_id)
                .all()
            )

            for link in links:
                db_collection.links.append(link)

            db.commit()
            db.refresh(db_collection)

    # MEGA IMPROVEMENT: Auto-categorize existing links if this is an auto-collection
    if auto_collection_flag and domain_filters:
        logger.debug(
            f"NEW AUTO-COLLECTION '{db_collection.name}': Starting auto-categorization of existing links"
        )
        logger.debug(f"Collection settings: include_subdomains={db_collection.include_subdomains}")

        # Get all user's links for auto-categorization
        user_links = db.query(models.Link).filter(models.Link.user_id == user_id).all()

        logger.debug(f"Found {len(user_links)} total links for user")

        categorized_count = 0
        for link in user_links:
            # Use our improved domain extraction
            try:
                # Extract domain from link URL
                from urllib.parse import urlparse

                parsed_url = urlparse(link.url)
                domain = parsed_url.netloc.lower()
                # Remove 'www.' prefix if present
                if domain.startswith("www."):
                    domain = domain[4:]

                logger.debug(
                    f"Checking link {link.id} ({link.title[:40] if link.title else 'No title'}...) with domain: '{domain}'"
                )

                # Test each domain filter
                for filter_domain in domain_filters:
                    is_match = is_domain_match(
                        domain, filter_domain, db_collection.include_subdomains
                    )
                    logger.debug(f"   Testing: '{domain}' vs '{filter_domain}' = {is_match}")

                    if is_match:
                        # Check if link is already in this collection
                        existing = (
                            db.query(link_collections)
                            .filter_by(link_id=link.id, collection_id=db_collection.id)
                            .first()
                        )

                        if not existing:
                            # Add to collection
                            stmt = link_collections.insert().values(
                                link_id=link.id, collection_id=db_collection.id
                            )
                            db.execute(stmt)
                            categorized_count += 1
                            logger.debug(
                                f"Auto-added link {link.id} to new collection (domain: {domain} matches {filter_domain})"
                            )
                        else:
                            logger.debug(f" Link {link.id} already in collection")
                        # Found a match, no need to test other filters for this link
                        break

            except Exception as e:
                logger.warning(f"Error processing link {link.id}: {e}")
                continue

        if categorized_count > 0:
            db.commit()
            logger.debug(
                f"Auto-categorized {categorized_count} existing links into new collection '{db_collection.name}'"
            )
        else:
            logger.debug(
                f"No existing links matched the domain filters for collection '{db_collection.name}'"
            )

    logger.debug(
        f"Collection '{db_collection.name}' created successfully"
        + (f" (auto-collection: {auto_collection_flag})" if auto_collection_flag else "")
    )

    return db_collection


def update_collection(
    db: Session,
    collection_id: Union[UUID, str],
    collection_update: schemas.CollectionUpdate,
    user_id: Union[UUID, str],
) -> Optional[models.Collection]:
    """Update a collection by ID."""
    # Find the collection
    db_collection = (
        db.query(models.Collection)
        .filter(models.Collection.id == collection_id, models.Collection.user_id == user_id)
        .first()
    )

    if not db_collection:
        return None

    # Update fields if they are provided in the update schema
    update_data = collection_update.dict(exclude_unset=True)

    # Add debug logging for include_subdomains
    if "include_subdomains" in update_data:
        logger.debug(
            f"Updating include_subdomains for collection {collection_id}: {update_data['include_subdomains']}"
        )

    # Handle domain_filters specifically to ensure it's properly stored
    if "domain_filters" in update_data:
        domain_filters = []
        if update_data["domain_filters"] is None:
            domain_filters = []
        elif isinstance(update_data["domain_filters"], list):
            domain_filters = [
                d.strip().lower() for d in update_data["domain_filters"] if d and isinstance(d, str)
            ]
        elif isinstance(update_data["domain_filters"], str):
            domain_filters = [update_data["domain_filters"].strip().lower()]
        else:
            try:
                domain_filters = [
                    str(d).strip().lower() for d in update_data["domain_filters"] if d
                ]
            except:
                domain_filters = []
        update_data["domain_filters"] = domain_filters

    # AUTO-COLLECTION LOGIC: Automatically set is_auto_collection based on domain_filters
    if "domain_filters" in update_data:
        domain_filters = update_data["domain_filters"]
        if domain_filters and len(domain_filters) > 0:
            # If domains are added, make it an auto collection
            update_data["is_auto_collection"] = True
            logger.debug(
                f"Auto-setting collection {collection_id} as auto_collection due to domain filters: {domain_filters}"
            )
        else:
            # If domains are removed/empty, make it a regular collection
            update_data["is_auto_collection"] = False
            logger.debug(
                f"Auto-setting collection {collection_id} as regular collection (no domain filters)"
            )

    # Ensure icon is stored as lowercase
    if "icon" in update_data and update_data["icon"]:
        if isinstance(update_data["icon"], str):
            update_data["icon"] = update_data["icon"].lower()

    # Update timestamp
    update_data["updated_at"] = datetime.now(timezone.utc)

    for key, value in update_data.items():
        setattr(db_collection, key, value)

    db.commit()
    db.refresh(db_collection)
    return db_collection


def delete_collection(
    db: Session, collection_id: Union[UUID, str], user_id: Union[UUID, str]
) -> bool:
    """
    Delete a collection safely by handling all foreign key constraints.

    This function:
    1. Removes all links from the collection (link_collections table)
    2. Sets collection_id to NULL for any links that have this as their primary collection
    3. Handles nested collections by setting parent to NULL for child collections
    4. Finally deletes the collection itself

    Args:
        db: Database session
        collection_id: ID of the collection to delete
        user_id: ID of the user (for authorization)

    Returns:
        bool: True if deletion was successful, False if collection not found
    """
    # Convert string UUID to UUID object if needed
    if isinstance(collection_id, str):
        try:
            collection_id = UUID(collection_id)
        except ValueError:
            logger.warning(f"Invalid UUID format: {collection_id}")
            return False

    if isinstance(user_id, str):
        try:
            user_id = UUID(user_id)
        except ValueError:
            logger.warning(f"Invalid user UUID format: {user_id}")
            return False

    # Get the collection to ensure it exists and belongs to the user
    db_collection = get_collection(db, collection_id, user_id)
    if not db_collection:
        logger.debug(f"Collection {collection_id} not found or doesn't belong to user {user_id}")
        return False

    try:
        logger.debug(
            f"Starting deletion process for collection {collection_id} ('{db_collection.name}')"
        )

        # Step 1: Remove all many-to-many relationships in link_collections table
        # This should work automatically due to ON DELETE CASCADE, but let's be explicit
        from sqlalchemy import delete

        delete_stmt = delete(link_collections).where(
            link_collections.c.collection_id == collection_id
        )
        result = db.execute(delete_stmt)
        logger.debug(f"Removed {result.rowcount} link-collection associations")

        # Step 2: Set collection_id to NULL for any links that have this as their primary collection
        # This handles the foreign key constraint in links.collection_id
        links_updated = (
            db.query(models.Link)
            .filter(models.Link.collection_id == collection_id, models.Link.user_id == user_id)
            .update({models.Link.collection_id: None}, synchronize_session=False)
        )
        logger.debug(f"Updated {links_updated} links to remove primary collection reference")

        # Step 3: Handle nested collections - set parent to NULL for any child collections
        child_collections_updated = (
            db.query(models.Collection)
            .filter(models.Collection.parent == collection_id, models.Collection.user_id == user_id)
            .update({models.Collection.parent: None}, synchronize_session=False)
        )
        if child_collections_updated > 0:
            logger.debug(
                f"Updated {child_collections_updated} child collections to remove parent reference"
            )

        # Step 4: Now we can safely delete the collection
        db.delete(db_collection)
        db.commit()

        logger.debug(f"Successfully deleted collection {collection_id} ('{db_collection.name}')")
        return True

    except Exception as e:
        db.rollback()
        logger.warning(f"Error deleting collection {collection_id}: {str(e)}")
        return False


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


# Updated function to use UUID instead of integer for link_id


def auto_categorize_link(
    db: Session, link_id: Union[UUID, str], user_id: Union[UUID, str]
) -> List[Union[UUID, str]]:
    """Automatically categorize a link based on domain filters."""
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

    # Get the link
    link = (
        db.query(models.Link)
        .filter(models.Link.id == link_id, models.Link.user_id == user_id)
        .first()
    )

    if not link:
        return []

    # Extract domain from the link
    link_domain = get_domain_from_url(link.url)
    if not link_domain:
        return []

    logger.debug(f"Auto-categorizing link with domain: {link_domain}")

    # Find all collections with matching domain filters
    collections = db.query(models.Collection).filter(models.Collection.user_id == user_id).all()

    matched_collection_ids = []
    for collection in collections:
        # Debug output to see what domain_filters look like
        logger.debug(f"Collection {collection.id} domain_filters: {collection.domain_filters}")

        # Check if any domain filter matches the link domain
        if collection.domain_filters:
            # Ensure domain_filters is a list
            filters = collection.domain_filters
            if not isinstance(filters, list):
                try:
                    # Try to convert to list if it's not already
                    if isinstance(filters, str):
                        filters = [filters]
                    else:
                        filters = list(filters)
                except Exception as e:
                    logger.warning(f"Error converting domain_filters to list: {e}")
                    filters = []

            # Now check each filter using proper domain matching
            for domain_filter in filters:
                if not domain_filter or not isinstance(domain_filter, str):
                    continue

                domain_filter = domain_filter.strip().lower()

                # Use the proper domain matching function that respects include_subdomains
                if is_domain_match(link_domain, domain_filter, collection.include_subdomains):
                    logger.debug(
                        f"Match found: domain '{link_domain}' matches filter '{domain_filter}' (include_subdomains: {collection.include_subdomains})"
                    )

                    # If match found, add link to collection using our improved function
                    add_success = add_link_to_collection(
                        db=db, link_id=link_id, collection_id=collection.id, user_id=user_id
                    )

                    if add_success:
                        logger.debug(
                            f"Link {link_id} added to collection {collection.id} via auto-categorization"
                        )
                        matched_collection_ids.append(collection.id)

                    break

    return matched_collection_ids


def get_public_collection(
    db: Session, collection_id: Union[UUID, str]
) -> Optional[models.Collection]:
    """Get a specific collection by ID if it is public."""
    return (
        db.query(models.Collection)
        .filter(models.Collection.id == collection_id, models.Collection.is_public == True)
        .first()
    )


def get_collection_public_status(
    db: Session, collection_id: Union[UUID, str]
) -> Optional[models.Collection]:
    """Get a collection's public status by ID.

    This function returns a minimal collection object containing just the ID and is_public status.
    It can be called without user authentication to check if a collection is public.
    """
    return db.query(models.Collection).filter(models.Collection.id == collection_id).first()


def is_domain_match(domain: str, filter_domain: str, include_subdomains: bool = True) -> bool:
    """
    Check if a domain matches a filter domain, with option to include subdomains.

    Args:
        domain: The domain to check (e.g., "example.com" or "sub.example.com")
        filter_domain: The filter domain to match against (e.g., "example.com")
        include_subdomains: Whether to match subdomains (True) or require exact match (False)

    Returns:
        bool: True if the domain matches the filter, False otherwise
    """
    if not domain or not filter_domain:
        return False

    # Clean and normalize domains
    domain = domain.lower().strip()
    filter_domain = filter_domain.lower().strip()

    # Exact match always works
    if domain == filter_domain:
        return True

    # If including subdomains, check if the domain ends with the filter
    if include_subdomains:
        # Check if it's a subdomain by ensuring it ends with .filter_domain
        if domain.endswith(f".{filter_domain}"):
            return True

    return False
