import logging
from datetime import datetime, timezone  # Ensure timezone is imported
from typing import List, Optional, Union
from uuid import UUID

from fastapi import APIRouter, Body, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from .. import schemas
from ..auth import get_current_user  # Keep for protected routes
from ..crud import collection as collection_crud
from ..database import get_db
from ..middleware.limits import (
    FREE_PLAN_LIMITS,
    check_collection_limit,
    check_collection_link_limit,
    get_user_limits,
    validate_nested_collection_creation,
)
from ..middleware.subscription_check import check_pro_access

# Import UserModel if needed for current_user type hint
from ..models import Collection as CollectionModel
from ..models import Link
from ..models import User as UserModel

# Import link_collections for many-to-many relationship
from ..models.collection_sql import link_collections

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/collections",
    tags=["collections"],
    responses={404: {"description": "Not found"}},
)


@router.post("/", response_model=schemas.Collection, status_code=status.HTTP_201_CREATED)
async def create_collection(
    collection_in: schemas.CollectionCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Create a new collection."""
    # Debug nested collection params
    logger.debug(
        f"Creating collection with params: name={collection_in.name}, is_nested={getattr(collection_in, 'is_nested', False)}, parent={getattr(collection_in, 'parent', None)}"
    )

    # Check if the user has reached their collection limit first
    can_create = await check_collection_limit(db, current_user.id)
    if not can_create:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="FREE_LIMIT_COLLECTIONS_EXCEEDED"
        )

    # Check nested collection specific validations
    is_nested = getattr(collection_in, "is_nested", False)
    parent_id = getattr(collection_in, "parent", None)

    if is_nested and parent_id:
        # Validate nested collection creation
        can_create_nested, error_message = await validate_nested_collection_creation(
            db, current_user.id, parent_id
        )
        if not can_create_nested:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=error_message)

    # Check for Pro features using our new helper function
    has_pro_access = check_pro_access(current_user, db)
    has_domain_filters = collection_in.domain_filters and len(collection_in.domain_filters) > 0
    is_auto_collection = getattr(collection_in, "is_auto_collection", False)

    # Only check for Pro requirements if user is actually trying to use auto-categorization features
    if (has_domain_filters or is_auto_collection) and not has_pro_access:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="PRO_FEATURE_AUTO_CATEGORIZE"
        )

    # Create the collection with proper timestamps
    logger.debug(f"ROUTER: Creating collection '{collection_in.name}' for user {current_user.id}")
    logger.debug(f"   Domain filters: {collection_in.domain_filters}")

    db_collection = collection_crud.create_collection(
        db=db, collection=collection_in, user_id=current_user.id
    )

    # Convert SQLAlchemy model to Pydantic model
    # Use get_domain_filters property to ensure domain_filters is always a list
    domain_filters = (
        db_collection.get_domain_filters
        if hasattr(db_collection, "get_domain_filters")
        else (db_collection.domain_filters or [])
    )

    # Debug output to help diagnose domain_filters issues
    logger.debug(
        f"Collection {db_collection.id} domain_filters: {domain_filters} (type: {type(domain_filters)})"
    )

    # Auto-categorize existing links if this is an auto-collection with domain filters
    is_auto = getattr(db_collection, "is_auto_collection", False)
    matched_count = 0

    if is_auto and domain_filters:
        # Use the centralized auto-categorization logic
        from ..utils.auto_categorize import auto_categorize_link

        # Get all links for the current user
        links = db.query(Link).filter(Link.user_id == current_user.id).all()

        # Auto-categorize each link using the centralized function
        for link in links:
            try:
                matched_collections = auto_categorize_link(link.id, current_user.id, db)
                if db_collection.id in matched_collections:
                    matched_count += 1
            except Exception as e:
                logger.warning(f"Error auto-categorizing link {link.id}: {e}")
                continue

        # Refresh collection to get updated data
        db.refresh(db_collection)

        if matched_count > 0:
            logger.debug(
                f"Auto-categorized {matched_count} existing links for new collection {db_collection.id}"
            )

    # Safely get child collections
    child_collections = []
    try:
        if hasattr(db_collection, "child_collections"):
            # Check if it's iterable
            if hasattr(db_collection.child_collections, "__iter__") and not isinstance(
                db_collection.child_collections, (str, bytes)
            ):
                child_collections = [str(child.id) for child in db_collection.child_collections]
            elif db_collection.child_collections is not None:
                # It's a single item, not iterable
                logger.debug(
                    f"child_collections is not iterable: {type(db_collection.child_collections)}"
                )
    except Exception as e:
        logger.warning(f"Error processing child_collections: {str(e)}")

    return schemas.Collection(
        id=db_collection.id,
        user_id=db_collection.user_id,
        name=db_collection.name,
        description=db_collection.description,
        link_ids=[str(link.id) for link in db_collection.links] if db_collection.links else [],
        domain_filters=domain_filters,
        # Include UI customization fields
        color=db_collection.color,
        icon=db_collection.icon,
        is_auto_collection=db_collection.is_auto_collection
        if hasattr(db_collection, "is_auto_collection")
        else False,
        include_subdomains=db_collection.include_subdomains
        if hasattr(db_collection, "include_subdomains")
        else True,
        created_at=db_collection.created_at,
        updated_at=db_collection.updated_at,
        categorized_count=matched_count,  # Include count of newly categorized links
        is_nested=db_collection.is_nested if hasattr(db_collection, "is_nested") else False,
        parent=str(db_collection.parent) if db_collection.parent else None,
        child_collections=[]
        if not hasattr(db_collection, "child_collections")
        else (
            [str(child.id) for child in db_collection.child_collections]
            if isinstance(db_collection.child_collections, list)
            else [str(db_collection.child_collections.id)]
            if db_collection.child_collections
            else []
        ),
    )


@router.get("/", response_model=List[schemas.CollectionMinimal])
async def read_collections(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Retrieve all collections for the current user with optional pagination."""
    # Get all collections for the user
    db_collections = collection_crud.get_collections_by_user(
        db=db, user_id=current_user.id, skip=skip, limit=limit
    )

    # Filter out nested collections to avoid showing them in the main list
    db_collections = [c for c in db_collections if not (hasattr(c, "is_nested") and c.is_nested)]

    logger.debug(
        f"After filtering out nested collections, showing {len(db_collections)} collections"
    )

    # For free users, limit to only the latest 5 collections
    # This handles users who had Pro and created many collections, but then downgraded
    if current_user.plan == "free":
        # Get user's limits - use directly from FREE_PLAN_LIMITS
        max_collections = FREE_PLAN_LIMITS["max_collections"]

        # If user has more collections than the free limit allows,
        # only return the most recent ones
        if len(db_collections) > max_collections:
            # Sort collections by created_at in descending order (newest first)
            db_collections.sort(key=lambda c: c.created_at, reverse=True)
            # Limit to max allowed
            db_collections = db_collections[:max_collections]

    # Convert SQLAlchemy models to Pydantic models
    return [
        schemas.CollectionMinimal(
            id=db_collection.id,
            name=db_collection.name,
            description=db_collection.description,
            color=db_collection.color,
            icon=db_collection.icon,
            is_auto_collection=db_collection.is_auto_collection
            if hasattr(db_collection, "is_auto_collection")
            else False,
            domain_filters=db_collection.get_domain_filters
            if hasattr(db_collection, "get_domain_filters")
            else (db_collection.domain_filters or []),
            include_subdomains=db_collection.include_subdomains
            if hasattr(db_collection, "include_subdomains")
            else True,
            is_nested=db_collection.is_nested if hasattr(db_collection, "is_nested") else False,
            parent=str(db_collection.parent) if db_collection.parent else None,
        )
        for db_collection in db_collections
    ]


@router.get("/all-collections", response_model=List[schemas.CollectionMinimal])
async def read_all_collections(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Retrieve all collections for the current user, including nested collections.

    This is the same as the regular /collections endpoint but without filtering out nested collections.
    """
    # Get all collections for the user
    db_collections = collection_crud.get_collections_by_user(
        db=db, user_id=current_user.id, skip=skip, limit=limit
    )

    logger.debug(f"Returning all collections including nested ones: {len(db_collections)}")

    # For free users, limit to only the latest collections based on plan limits
    if current_user.plan == "free":
        # Get user's limits - use directly from FREE_PLAN_LIMITS
        max_collections = FREE_PLAN_LIMITS["max_collections"]

        # If user has more collections than the free limit allows,
        # only return the most recent ones
        if len(db_collections) > max_collections:
            # Sort collections by created_at in descending order (newest first)
            db_collections.sort(key=lambda c: c.created_at, reverse=True)
            # Limit to max allowed
            db_collections = db_collections[:max_collections]

    # Convert SQLAlchemy models to Pydantic models
    return [
        schemas.CollectionMinimal(
            id=db_collection.id,
            name=db_collection.name,
            description=db_collection.description,
            color=db_collection.color,
            icon=db_collection.icon,
            is_auto_collection=db_collection.is_auto_collection
            if hasattr(db_collection, "is_auto_collection")
            else False,
            domain_filters=db_collection.get_domain_filters
            if hasattr(db_collection, "get_domain_filters")
            else (db_collection.domain_filters or []),
            include_subdomains=db_collection.include_subdomains
            if hasattr(db_collection, "include_subdomains")
            else True,
            is_nested=db_collection.is_nested if hasattr(db_collection, "is_nested") else False,
            parent=str(db_collection.parent) if db_collection.parent else None,
        )
        for db_collection in db_collections
    ]


@router.get("/{collection_id}")
async def read_collection(
    collection_id: Union[UUID, str],
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """
    Retrieve a specific collection by its ID with its associated links.

    Note: For filtering links by collection, consider using GET /links/?collection_id={collection_id}
    which provides consistent pagination and filtering capabilities.
    """
    # Convert string UUID to UUID object if needed
    try:
        if isinstance(collection_id, str):
            collection_id = UUID(collection_id)
    except ValueError:
        # Just log the issue but don't raise an exception that could break the UI
        logger.warning(f"Invalid UUID format in read_collection: {collection_id}")
        # Instead of failing, try to use the string directly

    db_collection = collection_crud.get_collection(
        db=db, collection_id=collection_id, user_id=current_user.id
    )

    if db_collection is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Collection not found")

    # Get all child collections, regardless of whether this is a nested collection or not
    child_collections = (
        db.query(CollectionModel)
        .filter(
            CollectionModel.parent == db_collection.id,
            CollectionModel.user_id == current_user.id,
            # Ensure we only get collections marked as nested
            CollectionModel.is_nested == True,
        )
        .all()
    )

    # Debug child collections for troubleshooting
    logger.debug(f"Collection {db_collection.id} has {len(child_collections)} child collections")
    for child in child_collections:
        logger.debug(
            f"  - Child collection: {child.id}, {child.name}, is_nested={child.is_nested}, parent={child.parent}"
        )

    # Use get_domain_filters property to ensure domain_filters is always a list
    domain_filters = (
        db_collection.get_domain_filters
        if hasattr(db_collection, "get_domain_filters")
        else (db_collection.domain_filters or [])
    )

    # Convert SQLAlchemy model to Pydantic model
    collection_response = schemas.Collection(
        id=db_collection.id,
        user_id=db_collection.user_id,
        name=db_collection.name,
        description=db_collection.description,
        link_ids=[str(link.id) for link in db_collection.links] if db_collection.links else [],
        domain_filters=domain_filters,
        color=db_collection.color,
        icon=db_collection.icon,
        is_auto_collection=db_collection.is_auto_collection
        if hasattr(db_collection, "is_auto_collection")
        else False,
        include_subdomains=db_collection.include_subdomains
        if hasattr(db_collection, "include_subdomains")
        else True,
        created_at=db_collection.created_at,
        updated_at=db_collection.updated_at,
        is_public=db_collection.is_public if hasattr(db_collection, "is_public") else False,
        is_nested=db_collection.is_nested if hasattr(db_collection, "is_nested") else False,
        parent=str(db_collection.parent) if db_collection.parent else None,
        child_collections=[str(child.id) for child in child_collections],
    )

    return collection_response


@router.put("/{collection_id}", response_model=schemas.Collection)
async def update_collection(
    collection_id: Union[UUID, str],
    collection_in: schemas.CollectionUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Update an existing collection."""
    # Convert string UUID to UUID object if needed
    try:
        if isinstance(collection_id, str):
            collection_id = UUID(collection_id)
    except ValueError:
        # Just log the issue but don't raise an exception
        logger.warning(f"Invalid UUID format in update_collection: {collection_id}")
        # Try to continue with the string ID directly

    # Check if user is trying to add domain filters but doesn't have Pro
    has_pro_access = check_pro_access(current_user, db)
    has_domain_filters = (
        hasattr(collection_in, "domain_filters")
        and collection_in.domain_filters is not None
        and len(collection_in.domain_filters) > 0
    )

    if has_domain_filters and not has_pro_access:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Auto-categorization is a Pro feature. Please upgrade your plan to use this feature.",
        )

    db_collection = collection_crud.update_collection(
        db=db, collection_id=collection_id, collection_update=collection_in, user_id=current_user.id
    )

    if db_collection is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Collection not found")

    # Convert SQLAlchemy model to Pydantic model
    # Use get_domain_filters property to ensure domain_filters is always a list
    domain_filters = (
        db_collection.get_domain_filters
        if hasattr(db_collection, "get_domain_filters")
        else (db_collection.domain_filters or [])
    )

    # Debug output to help diagnose domain_filters issues
    logger.debug(
        f"Collection {db_collection.id} domain_filters: {domain_filters} (type: {type(domain_filters)})"
    )

    # Safely get child collections
    child_collections = []
    try:
        if hasattr(db_collection, "child_collections"):
            # Check if it's iterable
            if hasattr(db_collection.child_collections, "__iter__") and not isinstance(
                db_collection.child_collections, (str, bytes)
            ):
                child_collections = [str(child.id) for child in db_collection.child_collections]
            elif db_collection.child_collections is not None:
                # It's a single item, not iterable
                logger.debug(
                    f"child_collections is not iterable: {type(db_collection.child_collections)}"
                )
    except Exception as e:
        logger.warning(f"Error processing child_collections: {str(e)}")

    return schemas.Collection(
        id=db_collection.id,
        user_id=db_collection.user_id,
        name=db_collection.name,
        description=db_collection.description,
        link_ids=[str(link.id) for link in db_collection.links] if db_collection.links else [],
        domain_filters=domain_filters,
        # Include UI customization fields
        color=db_collection.color,
        icon=db_collection.icon,
        is_auto_collection=db_collection.is_auto_collection
        if hasattr(db_collection, "is_auto_collection")
        else False,
        include_subdomains=db_collection.include_subdomains
        if hasattr(db_collection, "include_subdomains")
        else True,
        created_at=db_collection.created_at,
        updated_at=db_collection.updated_at,
        is_nested=db_collection.is_nested if hasattr(db_collection, "is_nested") else False,
        parent=str(db_collection.parent) if db_collection.parent else None,
        child_collections=[]
        if not hasattr(db_collection, "child_collections")
        else (
            [str(child.id) for child in db_collection.child_collections]
            if isinstance(db_collection.child_collections, list)
            else [str(db_collection.child_collections.id)]
            if db_collection.child_collections
            else []
        ),
    )


@router.delete("/{collection_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_collection(
    collection_id: Union[UUID, str],
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Delete a collection."""
    # Convert string UUID to UUID object if needed
    try:
        if isinstance(collection_id, str):
            collection_id = UUID(collection_id)
    except ValueError:
        # Just log the issue but don't raise an exception
        logger.warning(f"Invalid UUID format in delete_collection: {collection_id}")
        # Try to continue with the string ID directly

    success = collection_crud.delete_collection(
        db=db, collection_id=collection_id, user_id=current_user.id
    )

    if not success:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Collection not found")

    return  # Return None for 204 No Content


@router.post("/auto-categorize/{link_id}", response_model=List[str])
async def auto_categorize_link(
    link_id: Union[UUID, str], db: Session = Depends(get_db), current_user=Depends(get_current_user)
):
    """Auto-categorize a link based on its domain."""
    # Check if user has Pro access using our new function
    has_pro_access = check_pro_access(current_user, db)
    if not has_pro_access:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Auto-categorization is a Pro feature. Please upgrade your plan to use this feature.",
        )

    # Convert string UUID to UUID object if needed - with gentle error handling
    try:
        if isinstance(link_id, str):
            link_id = UUID(link_id)
    except ValueError:
        logger.warning(f"Invalid link UUID format in auto_categorize_link: {link_id}")
        # Continue with string ID

    # Auto-categorize the link
    logger.debug(f"ROUTER: Calling auto_categorize_link for link {link_id}, user {current_user.id}")
    # Use the improved auto-categorization from utils instead of crud
    from ..utils.auto_categorize import auto_categorize_link as utils_auto_categorize

    matched_collection_ids = utils_auto_categorize(link_id=link_id, user_id=current_user.id, db=db)

    # Convert UUIDs to string IDs
    logger.debug(f"ROUTER: Auto-categorization returned {len(matched_collection_ids)} matches")
    return [str(collection_id) for collection_id in matched_collection_ids]


@router.post("/{collection_id}/links", status_code=status.HTTP_200_OK)
async def add_link_to_collection_with_body(
    collection_id: Union[UUID, str],
    link_data: dict = Body(...),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Add a link to a collection using many-to-many relationship with link_id in the request body."""
    # Extract link_id from the request body
    link_id = link_data.get("link_id")
    if not link_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="link_id is required in the request body",
        )

    # Convert string UUIDs to UUID objects if needed - with gentle error handling
    try:
        if isinstance(collection_id, str):
            collection_id = UUID(collection_id)
    except ValueError:
        logger.warning(f"Invalid collection UUID format in add_link_to_collection: {collection_id}")
        # Continue with string ID

    try:
        if isinstance(link_id, str):
            link_id = UUID(link_id)
    except ValueError:
        logger.warning(f"Invalid link UUID format in add_link_to_collection: {link_id}")
        # Continue with string ID

    # Verify collection exists and belongs to the user
    collection = (
        db.query(CollectionModel)
        .filter(CollectionModel.id == collection_id, CollectionModel.user_id == current_user.id)
        .first()
    )

    if not collection:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Collection not found or you don't have permission",
        )

    # Check if this is an auto collection but user is on free plan
    if collection.is_auto_collection:
        has_pro_access = check_pro_access(current_user, db)
        if not has_pro_access:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN, detail="FREE_AUTO_COLLECTION_DISABLED"
            )

    # Check if the collection has reached its link limit
    can_add = await check_collection_link_limit(db, str(collection_id))
    if not can_add:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="FREE_LIMIT_LINKS_EXCEEDED"
        )

    try:
        success = collection_crud.add_link_to_collection(
            db=db, collection_id=collection_id, link_id=link_id, user_id=current_user.id
        )

        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Collection or link not found"
            )
    except Exception as e:
        # Log the error and provide a meaningful response
        logger.warning(f"Error adding link to collection: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An error occurred while adding the link to the collection. Please try again later.",
        )

    # Return the updated collection
    db_collection = collection_crud.get_collection(
        db=db, collection_id=collection_id, user_id=current_user.id
    )

    # Use get_domain_filters property to ensure domain_filters is always a list
    domain_filters = (
        db_collection.get_domain_filters
        if hasattr(db_collection, "get_domain_filters")
        else (db_collection.domain_filters or [])
    )

    return schemas.Collection(
        id=db_collection.id,
        user_id=db_collection.user_id,
        name=db_collection.name,
        description=db_collection.description,
        link_ids=[str(link.id) for link in db_collection.links] if db_collection.links else [],
        domain_filters=domain_filters,
        color=db_collection.color,
        icon=db_collection.icon,
        is_auto_collection=db_collection.is_auto_collection
        if hasattr(db_collection, "is_auto_collection")
        else False,
        include_subdomains=db_collection.include_subdomains
        if hasattr(db_collection, "include_subdomains")
        else True,
        created_at=db_collection.created_at,
        updated_at=db_collection.updated_at,
        is_nested=db_collection.is_nested if hasattr(db_collection, "is_nested") else False,
        parent=str(db_collection.parent) if db_collection.parent else None,
        child_collections=[]
        if not hasattr(db_collection, "child_collections")
        else (
            [str(child.id) for child in db_collection.child_collections]
            if isinstance(db_collection.child_collections, list)
            else [str(db_collection.child_collections.id)]
            if db_collection.child_collections
            else []
        ),
    )


@router.delete("/{collection_id}/links/{link_id}", status_code=status.HTTP_200_OK)
async def remove_link_from_collection_endpoint(
    collection_id: Union[UUID, str],
    link_id: Union[UUID, str],
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Remove a link from a collection."""
    # Convert string UUIDs to UUID objects if needed - with gentle error handling
    try:
        if isinstance(collection_id, str):
            collection_id = UUID(collection_id)
    except ValueError:
        logger.warning(
            f"Invalid collection UUID format in remove_link_from_collection: {collection_id}"
        )
        # Continue with string ID

    try:
        if isinstance(link_id, str):
            link_id = UUID(link_id)
    except ValueError:
        logger.warning(f"Invalid link UUID format in remove_link_from_collection: {link_id}")
        # Continue with string ID

    success = collection_crud.remove_link_from_collection(
        db=db, collection_id=collection_id, link_id=link_id, user_id=current_user.id
    )

    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Collection or link not found"
        )

    # Return the updated collection
    db_collection = collection_crud.get_collection(
        db=db, collection_id=collection_id, user_id=current_user.id
    )

    # Use get_domain_filters property to ensure domain_filters is always a list
    domain_filters = (
        db_collection.get_domain_filters
        if hasattr(db_collection, "get_domain_filters")
        else (db_collection.domain_filters or [])
    )

    return schemas.Collection(
        id=db_collection.id,
        user_id=db_collection.user_id,
        name=db_collection.name,
        description=db_collection.description,
        link_ids=[str(link.id) for link in db_collection.links] if db_collection.links else [],
        domain_filters=domain_filters,
        color=db_collection.color,
        icon=db_collection.icon,
        is_auto_collection=db_collection.is_auto_collection
        if hasattr(db_collection, "is_auto_collection")
        else False,
        include_subdomains=db_collection.include_subdomains
        if hasattr(db_collection, "include_subdomains")
        else True,
        created_at=db_collection.created_at,
        updated_at=db_collection.updated_at,
    )


@router.get("/link/{link_id}", response_model=List[schemas.Collection])
async def get_collections_for_link_endpoint(
    link_id: Union[UUID, str], db: Session = Depends(get_db), current_user=Depends(get_current_user)
):
    """Get all collections that contain a specific link."""
    # Convert string UUID to UUID object if needed - with gentle error handling
    try:
        if isinstance(link_id, str):
            link_id = UUID(link_id)
    except ValueError:
        logger.warning(f"Invalid link UUID format in get_collections_for_link: {link_id}")
        # Continue with string ID

    collections = collection_crud.get_collections_for_link(
        db=db, link_id=link_id, user_id=current_user.id
    )

    # Convert SQLAlchemy models to Pydantic models
    return [
        schemas.Collection(
            id=collection.id,
            user_id=collection.user_id,
            name=collection.name,
            description=collection.description,
            link_ids=[str(link.id) for link in collection.links] if collection.links else [],
            domain_filters=collection.get_domain_filters
            if hasattr(collection, "get_domain_filters")
            else (collection.domain_filters or []),
            color=collection.color,
            icon=collection.icon,
            is_auto_collection=collection.is_auto_collection
            if hasattr(collection, "is_auto_collection")
            else False,
            include_subdomains=collection.include_subdomains
            if hasattr(collection, "include_subdomains")
            else True,
            created_at=collection.created_at,
            updated_at=collection.updated_at,
            is_nested=collection.is_nested if hasattr(collection, "is_nested") else False,
            parent=str(collection.parent) if collection.parent else None,
            child_collections=[]
            if not hasattr(collection, "child_collections")
            else (
                [str(child.id) for child in collection.child_collections]
                if isinstance(collection.child_collections, list)
                else [str(collection.child_collections.id)]
                if collection.child_collections
                else []
            ),
        )
        for collection in collections
    ]


@router.patch("/{collection_id}/sharing", response_model=schemas.Collection)
async def update_collection_sharing(
    collection_id: Union[UUID, str],
    # Use CollectionUpdate which includes is_public
    sharing_update: schemas.CollectionUpdate,
    db: Session = Depends(get_db),
    # Protected: only owner can change sharing
    current_user: UserModel = Depends(get_current_user),
):
    """Update a collection's sharing status (public/private)."""
    # Convert string UUID to UUID object if needed - with gentle error handling
    try:
        if isinstance(collection_id, str):
            collection_id = UUID(collection_id)
    except ValueError:
        logger.warning(
            f"Invalid collection UUID format in update_collection_sharing: {collection_id}"
        )
        # Continue with string ID

    db_collection = collection_crud.get_collection(
        db, collection_id=collection_id, user_id=current_user.id
    )

    if db_collection is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Collection not found")

    # Update only the is_public field if provided in the request
    if sharing_update.is_public is not None:
        db_collection.is_public = sharing_update.is_public
        db_collection.updated_at = datetime.now(timezone.utc)  # Explicitly update timestamp
        db.commit()
        db.refresh(db_collection)

    # Get domain filters in a consistent way
    domain_filters = (
        db_collection.get_domain_filters
        if hasattr(db_collection, "get_domain_filters")
        else (db_collection.domain_filters or [])
    )

    return schemas.Collection(
        id=db_collection.id,
        user_id=db_collection.user_id,
        name=db_collection.name,
        description=db_collection.description,
        link_ids=[str(link.id) for link in db_collection.links] if db_collection.links else [],
        domain_filters=domain_filters,
        color=db_collection.color,
        icon=db_collection.icon,
        is_auto_collection=db_collection.is_auto_collection
        if hasattr(db_collection, "is_auto_collection")
        else False,
        include_subdomains=db_collection.include_subdomains
        if hasattr(db_collection, "include_subdomains")
        else True,
        created_at=db_collection.created_at,
        updated_at=db_collection.updated_at,
        is_public=db_collection.is_public,
    )


@router.get("/public/{collection_id}", response_model=schemas.Collection)
async def read_public_collection(collection_id: Union[UUID, str], db: Session = Depends(get_db)):
    """Retrieve a specific public collection by its ID."""
    try:
        if isinstance(collection_id, str):
            collection_id = UUID(collection_id)
    except ValueError:
        logger.warning(f"Invalid collection UUID format in read_public_collection: {collection_id}")
        # Continue with string ID

    # Use the new CRUD function for fetching public collections
    db_collection = collection_crud.get_public_collection(db, collection_id=collection_id)

    if not db_collection:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Public collection not found or is private",
        )

    # Ensure the response matches the Pydantic schema, including link_ids
    # The schemas.Collection model should already handle the structure.
    return db_collection


@router.get("/{collection_id}/public-status", response_model=schemas.CollectionPublicStatus)
async def get_collection_public_status(
    collection_id: Union[UUID, str], db: Session = Depends(get_db)
):
    """Get the public status of a collection by its ID.

    This endpoint can be accessed without authentication to check if a collection is public.
    It returns minimal information - just the collection ID and its public status.
    """
    try:
        if isinstance(collection_id, str):
            collection_id = UUID(collection_id)
    except ValueError:
        logger.warning(
            f"Invalid collection UUID format in get_collection_public_status: {collection_id}"
        )
        # Continue with string ID

    # Get the collection from the database
    db_collection = collection_crud.get_collection_public_status(db, collection_id=collection_id)

    if not db_collection:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Collection not found")

    # Return just the ID and public status
    return schemas.CollectionPublicStatus(id=db_collection.id, is_public=db_collection.is_public)


@router.post("/{collection_id}/links/{link_id}", status_code=status.HTTP_200_OK)
async def add_link_to_collection_endpoint(
    collection_id: Union[UUID, str],
    link_id: Union[UUID, str],
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Add a link to a collection using many-to-many relationship."""
    # Convert string UUIDs to UUID objects if needed - with gentle error handling
    try:
        if isinstance(collection_id, str):
            collection_id = UUID(collection_id)
    except ValueError:
        logger.warning(
            f"Invalid collection UUID format in add_link_to_collection_endpoint: {collection_id}"
        )
        # Continue with string ID

    try:
        if isinstance(link_id, str):
            link_id = UUID(link_id)
    except ValueError:
        logger.warning(f"Invalid link UUID format in add_link_to_collection_endpoint: {link_id}")
        # Continue with string ID

    # Verify collection exists and belongs to the user
    collection = (
        db.query(CollectionModel)
        .filter(CollectionModel.id == collection_id, CollectionModel.user_id == current_user.id)
        .first()
    )

    if not collection:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Collection not found or you don't have permission",
        )

    # Check if this is an auto collection but user is on free plan
    if collection.is_auto_collection:
        has_pro_access = check_pro_access(current_user, db)
        if not has_pro_access:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN, detail="FREE_AUTO_COLLECTION_DISABLED"
            )

    # Check if the collection has reached its link limit
    can_add = await check_collection_link_limit(db, str(collection_id))
    if not can_add:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="FREE_LIMIT_LINKS_EXCEEDED"
        )

    try:
        success = collection_crud.add_link_to_collection(
            db=db, collection_id=collection_id, link_id=link_id, user_id=current_user.id
        )

        if not success:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Collection or link not found"
            )
    except Exception as e:
        # Log the error and provide a meaningful response
        logger.warning(f"Error adding link to collection: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An error occurred while adding the link to the collection. Please try again later.",
        )

    # Return the updated collection
    db_collection = collection_crud.get_collection(
        db=db, collection_id=collection_id, user_id=current_user.id
    )

    # Use get_domain_filters property to ensure domain_filters is always a list
    domain_filters = (
        db_collection.get_domain_filters
        if hasattr(db_collection, "get_domain_filters")
        else (db_collection.domain_filters or [])
    )

    return schemas.Collection(
        id=db_collection.id,
        user_id=db_collection.user_id,
        name=db_collection.name,
        description=db_collection.description,
        link_ids=[str(link.id) for link in db_collection.links] if db_collection.links else [],
        domain_filters=domain_filters,
        color=db_collection.color,
        icon=db_collection.icon,
        is_auto_collection=db_collection.is_auto_collection
        if hasattr(db_collection, "is_auto_collection")
        else False,
        include_subdomains=db_collection.include_subdomains
        if hasattr(db_collection, "include_subdomains")
        else True,
        created_at=db_collection.created_at,
        updated_at=db_collection.updated_at,
        is_nested=db_collection.is_nested if hasattr(db_collection, "is_nested") else False,
        parent=str(db_collection.parent) if db_collection.parent else None,
        child_collections=[]
        if not hasattr(db_collection, "child_collections")
        else (
            [str(child.id) for child in db_collection.child_collections]
            if isinstance(db_collection.child_collections, list)
            else [str(db_collection.child_collections.id)]
            if db_collection.child_collections
            else []
        ),
    )


@router.post("/{collection_id}/categorize-existing", response_model=schemas.Collection)
async def categorize_existing_links(
    collection_id: Union[UUID, str],
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """
    Automatically categorize all existing links for this collection's domain filters.
    This is called when a new auto-collection is created to add existing links.
    """
    # Check for Pro access
    has_pro_access = check_pro_access(current_user, db)
    if not has_pro_access:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Auto-categorization is a Pro feature. Please upgrade your plan to use this feature.",
        )

    # Convert string UUID to UUID object if needed - with gentle error handling
    try:
        if isinstance(collection_id, str):
            collection_id = UUID(collection_id)
    except ValueError:
        logger.warning(
            f"Invalid collection UUID format in categorize_existing_links: {collection_id}"
        )
        # Continue with string ID

    # Ensure the collection exists and belongs to the user
    collection = (
        db.query(CollectionModel)
        .filter(CollectionModel.id == collection_id, CollectionModel.user_id == current_user.id)
        .first()
    )

    if not collection:
        raise HTTPException(status_code=404, detail="Collection not found")

    # Skip if not an auto-collection or no domain filters
    if not collection.is_auto_collection or not collection.domain_filters:
        return schemas.Collection.from_orm(collection)

    # Get all domains to match against
    domain_filters = (
        collection.get_domain_filters
        if hasattr(collection, "get_domain_filters")
        else (collection.domain_filters or [])
    )

    if not domain_filters:
        return schemas.Collection.from_orm(collection)

    # Get all links for the current user
    links = db.query(Link).filter(Link.user_id == current_user.id).all()

    # No links to process
    if not links:
        return schemas.Collection.from_orm(collection)

    # Use the centralized auto-categorization logic
    from ..utils.auto_categorize import auto_categorize_link

    logger.debug(
        f"ROUTER: Calling categorize_existing_links for collection {collection_id}, user {current_user.id}"
    )
    matched_count = 0
    for link in links:
        try:
            matched_collections = auto_categorize_link(link.id, current_user.id, db)
            if collection.id in matched_collections:
                matched_count += 1
        except Exception as e:
            logger.warning(f"Error auto-categorizing link {link.id}: {e}")
            continue

    logger.debug(f"ROUTER: Categorized {matched_count} existing links")

    # Refresh collection to get updated data
    db.refresh(collection)

    # Convert to Pydantic model with all necessary data
    return schemas.Collection(
        id=collection.id,
        user_id=collection.user_id,
        name=collection.name,
        description=collection.description,
        link_ids=[str(link.id) for link in collection.links] if collection.links else [],
        domain_filters=domain_filters,
        color=collection.color,
        icon=collection.icon,
        is_auto_collection=collection.is_auto_collection,
        include_subdomains=collection.include_subdomains
        if hasattr(collection, "include_subdomains")
        else True,
        created_at=collection.created_at,
        updated_at=collection.updated_at,
        categorized_count=matched_count,  # Include count of newly categorized links
    )


@router.get("/{collection_id}/link-count", response_model=dict)
async def get_collection_link_count(
    collection_id: Union[UUID, str],
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """
    Returns only the count of links in a collection.
    This is a lightweight endpoint for UI display purposes.
    """
    # Convert string UUID to UUID object if needed
    try:
        if isinstance(collection_id, str):
            collection_id = UUID(collection_id)
    except ValueError:
        logger.warning(f"Invalid UUID format in get_collection_link_count: {collection_id}")

    # Get the collection first to verify it exists and belongs to the user
    db_collection = collection_crud.get_collection(
        db=db, collection_id=collection_id, user_id=current_user.id
    )

    if db_collection is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Collection not found")

    # Count the links directly with a query for efficiency using the link_collections association table
    link_count = (
        db.query(link_collections).filter(link_collections.c.collection_id == collection_id).count()
    )

    return {"count": link_count}


@router.get("/{collection_id}/links")
async def get_collection_links(
    collection_id: Union[UUID, str],
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
    search_query: Optional[str] = Query(None, description="Search query"),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """
    Get links from a collection. This endpoint redirects to the proper links endpoint.

    Note: This endpoint exists for compatibility. The recommended approach is to use
    GET /links?collection_id={collection_id} which provides more filtering options.
    """
    # Convert string UUID to UUID object if needed
    try:
        if isinstance(collection_id, str):
            collection_id = UUID(collection_id)
    except ValueError:
        logger.warning(f"Invalid UUID format in get_collection_links: {collection_id}")

    # Verify the collection exists and belongs to the user
    db_collection = collection_crud.get_collection(
        db=db, collection_id=collection_id, user_id=current_user.id
    )

    if db_collection is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Collection not found")

    # Import the links router function to get links with collection filter
    from ..schemas import LinkQuery
    from .link import read_links

    # Create a LinkQuery object with the collection filter
    link_query = LinkQuery(
        page=page, page_size=page_size, collection_id=str(collection_id), search_query=search_query
    )

    # Call the links endpoint with the collection filter
    return read_links(query=link_query, db=db, current_user=current_user)


@router.get("/limits")
async def get_user_limits_info(
    db: Session = Depends(get_db), current_user=Depends(get_current_user)
):
    """Get user limits information efficiently without fetching full collection data."""
    try:
        # Get user's plan
        user_plan = current_user.plan or "free"
        is_pro = user_plan.lower().startswith("pro")

        # Get limits for the user's plan
        limits = get_user_limits(user_plan)

        # Count collections efficiently using database aggregates
        total_collections = (
            db.query(func.count(CollectionModel.id))
            .filter(CollectionModel.user_id == current_user.id)
            .scalar()
            or 0
        )

        # Count nested collections efficiently
        nested_collections = (
            db.query(func.count(CollectionModel.id))
            .filter(CollectionModel.user_id == current_user.id, CollectionModel.is_nested == True)
            .scalar()
            or 0
        )

        return {
            "plan": user_plan,
            "is_pro": is_pro,
            "collections": {
                "current": total_collections,
                "maximum": limits["max_collections"],
                "can_create_more": total_collections < limits["max_collections"] or is_pro,
            },
            "nested_collections": {
                "current": nested_collections,
                "maximum": limits["max_nested_collections"],
                "can_create_more": nested_collections < limits["max_nested_collections"] or is_pro,
            },
        }
    except Exception as e:
        logger.warning(f"Error fetching user limits: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to fetch user limits"
        )
