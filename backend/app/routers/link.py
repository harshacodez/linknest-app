import base64
import logging
import math
from typing import Dict, Optional, Union
from uuid import UUID

from dotenv import load_dotenv
from fastapi import (
    APIRouter,
    Body,
    Depends,
    File,
    Form,
    HTTPException,
    UploadFile,
)
from sqlalchemy import text
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..crud.link import create_link, delete_link, get_link, get_links, update_link
from ..database import get_db
from ..schemas import Link, LinkCreate, LinkQuery, LinkUpdate, PaginatedResponse

# Import our new auto-categorization utility
from ..utils.auto_categorize import auto_categorize_link

# Import BunnyCDN delete utility
from ..utils.screenshot_storage import upload_screenshot

logger = logging.getLogger(__name__)

# Load environment variables
load_dotenv()

router = APIRouter(
    prefix="/links",
    tags=["links"],
    responses={404: {"description": "Not found"}},
)


@router.post("/", response_model=Link)
def create_link_endpoint(
    link: LinkCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)
):
    # Create the link
    link_db = create_link(db=db, link=link, user_id=current_user.id)

    # Automatically categorize the link based on domain filters using our optimized utility
    matched_collections = auto_categorize_link(link_db.id, current_user.id, db)

    # Log matches for debugging
    if matched_collections:
        logger.debug(f"Auto-categorized link {link_db.id} into collections: {matched_collections}")

    return link_db


@router.post("/screenshot", response_model=Link)
async def create_screenshot_link(
    url: str = Form(...),
    title: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    collection_id: Optional[Union[UUID, str]] = Form(None),
    screenshot: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """
    Create a new link with a screenshot image uploaded to BunnyCDN
    """
    try:
        # Read the screenshot file
        contents = await screenshot.read()

        piclink = upload_screenshot(contents)

        # Convert collection_id to UUID if it's a string
        if collection_id and isinstance(collection_id, str):
            try:
                collection_id = UUID(collection_id)
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid collection ID format")

        # Create link object with screenshot info
        link_data = LinkCreate(
            url=url,
            title=title or "Screenshot",
            description=description,
            collection_id=collection_id,
            is_screenshot=True,
            piclink=piclink,
        )

        # Save to database
        link = create_link(db=db, link=link_data, user_id=current_user.id)

        # Automatically categorize the link based on domain filters using our optimized utility
        matched_collections = auto_categorize_link(link.id, current_user.id, db)

        # Log matches for debugging
        if matched_collections:
            logger.debug(
                f"Auto-categorized screenshot link {link.id} into collections: {matched_collections}"
            )

        return link

    except HTTPException:
        raise
    except Exception:
        logger.exception("Could not save screenshot link")
        raise HTTPException(status_code=500, detail="Error saving screenshot")


@router.post("/base64screenshot", response_model=Link)
async def create_base64_screenshot_link(
    data: Dict[str, str] = Body(...),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """
    Create a new link with a base64-encoded screenshot
    Converts the image to WebP format with 90% quality before uploading to BunnyCDN
    """
    try:
        # Extract data from request body
        url = data.get("url", "")
        title = data.get("title", "Screenshot")
        description = data.get("description", "")
        collection_id = data.get("collection_id")
        base64_image = data.get("base64_image", "")

        if not url:
            raise HTTPException(status_code=400, detail="URL is required")

        if not base64_image:
            raise HTTPException(status_code=400, detail="base64_image is required")

        # Convert collection_id to UUID if it's provided as a string
        if collection_id and isinstance(collection_id, str):
            try:
                collection_id = UUID(collection_id)
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid collection ID format")

        # Decode base64 data
        try:
            # Remove data URL prefix if present
            if "base64," in base64_image:
                base64_image = base64_image.split("base64,")[1]

            image_data = base64.b64decode(base64_image)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Invalid base64 image: {str(e)}")

        piclink = upload_screenshot(image_data)

        # Create link object with screenshot info
        link_data = LinkCreate(
            url=url,
            title=title,
            description=description,
            collection_id=collection_id if collection_id else None,
            is_screenshot=True,
            piclink=piclink,
        )

        # Save to database
        link = create_link(db=db, link=link_data, user_id=current_user.id)

        # Automatically categorize the link based on domain filters
        matched_collections = auto_categorize_link(link.id, current_user.id, db)

        # Log matches for debugging
        if matched_collections:
            logger.debug(
                f"Auto-categorized base64 screenshot link {link.id} into collections: {matched_collections}"
            )

        return link

    except HTTPException:
        # Re-raise HTTP exceptions
        raise
    except Exception as e:
        logger.warning(f"Unexpected error in screenshot upload: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error saving screenshot: {str(e)}")


@router.get("/", response_model=PaginatedResponse[Link])
def read_links(
    query: LinkQuery = Depends(),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """
    Get links with various filters and sorting options:
    - Filter by collection_id
    - Search by query string
    - Filter screenshots only
    - Filter non-screenshot links only
    - Sort by different fields (created_at, title, url)
    - Sort in ascending or descending order

    All filters and sorting options can be combined
    """
    logger.debug("=== LINK QUERY DEBUG ===")
    logger.debug("Received query parameters:")
    logger.debug(f"  sort_by: {query.sort_by}")
    logger.debug(f"  sort_order: {query.sort_order}")
    logger.debug(f"  page: {query.page}")
    logger.debug(f"  page_size: {query.page_size}")
    logger.debug(f"  collection_id: {query.collection_id}")
    logger.debug(f"  search_query: {query.search_query}")
    logger.debug(f"  screenshots_only: {query.screenshots_only}")
    logger.debug(f"  links_only: {query.links_only}")
    logger.debug("========================")

    # Convert collection_id to UUID if it's a string
    if query.collection_id and isinstance(query.collection_id, str):
        try:
            query.collection_id = UUID(query.collection_id)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid collection ID format")

    # Validate sort parameters
    valid_sort_fields = ["created_at", "title", "url"]
    valid_sort_orders = ["asc", "desc"]

    if query.sort_by not in valid_sort_fields:
        query.sort_by = "created_at"  # Default to created_at if invalid

    if query.sort_order not in valid_sort_orders:
        query.sort_order = "desc"  # Default to descending if invalid

    # Cannot have both screenshots_only and links_only set to True
    if query.screenshots_only and query.links_only:
        raise HTTPException(
            status_code=400, detail="Cannot set both screenshots_only and links_only to true"
        )

    # Convert page to skip
    skip = (query.page - 1) * query.page_size

    # Get links with total count
    links, total_count = get_links(
        db,
        user_id=current_user.id,
        skip=skip,
        limit=query.page_size,
        collection_id=query.collection_id,
        search_query=query.search_query,
        screenshots_only=query.screenshots_only,
        links_only=query.links_only,
        sort_by=query.sort_by,
        sort_order=query.sort_order,
    )

    # Add collection IDs to each link
    from ..crud.collection import get_collections_for_link

    links_with_collections = []
    for link in links:
        # When filtering by collection, we already know the link belongs to that collection
        # So we can either just include that collection_id or get all collections
        if query.collection_id:
            # If we're filtering by collection, just include that collection
            collections = [query.collection_id]
        else:
            # Otherwise get all collections for this link
            collections_obj = get_collections_for_link(db, link.id, current_user.id)
            collections = [c.id for c in collections_obj]

        # Create a dictionary from the link
        link_dict = {
            "id": link.id,
            "url": link.url,
            "title": link.title,
            "description": link.description,
            "user_id": link.user_id,
            "collection_id": link.collection_id,
            "is_screenshot": link.is_screenshot,
            "piclink": link.piclink,
            "created_at": link.created_at,
            "updated_at": link.updated_at,
            # Add list of collection IDs
            "collection_ids": [str(c) for c in collections],
        }
        links_with_collections.append(link_dict)

    # Calculate total pages
    total_pages = math.ceil(total_count / query.page_size) if total_count > 0 else 1

    # If collection_id is provided, get child collections
    child_collections = []
    if query.collection_id:
        from ..models import Collection as CollectionModel

        try:
            # Verify collection_id is in the correct format for database query
            coll_id = query.collection_id
            logger.debug(f"Getting child collections for parent {coll_id} (type: {type(coll_id)})")

            # Run a raw SQL query to verify if the nested collections exist
            raw_results = db.execute(
                text(
                    "SELECT id, name, is_nested, parent FROM collections WHERE parent = :coll_id AND user_id = :user_id AND is_nested = true"
                ),
                {"coll_id": coll_id, "user_id": current_user.id},
            ).fetchall()
            logger.debug(f"Raw SQL query found {len(raw_results)} nested collections:")
            for r in raw_results:
                logger.debug(f"  - Raw result: {r}")

            # Use the ORM query to get full collection objects
            nested_collections = (
                db.query(CollectionModel)
                .filter(
                    CollectionModel.parent == coll_id,
                    CollectionModel.user_id == current_user.id,
                    CollectionModel.is_nested == True,
                )
                .all()
            )

            logger.debug(
                f"ORM query found {len(nested_collections)} nested collections for parent {coll_id}"
            )

            # Convert to minimal format for API response
            for child in nested_collections:
                logger.debug(f"  - Adding child collection to response: {child.id}, {child.name}")
                child_collections.append(
                    {
                        "id": str(child.id),
                        "name": child.name,
                        "color": child.color,
                        "icon": child.icon,
                        "is_nested": True,
                        "parent": str(child.parent) if child.parent else None,
                        "link_count": len(child.links) if hasattr(child, "links") else 0,
                    }
                )

            logger.debug(
                f"Found {len(child_collections)} child collections for parent {query.collection_id}"
            )

            # If we still haven't found any, try a more direct approach
            if len(child_collections) == 0:
                logger.debug("Trying alternate query approach for child collections")
                # Direct query using string comparison as fallback
                parent_str = str(coll_id)
                alt_collections = (
                    db.query(CollectionModel)
                    .filter(
                        CollectionModel.is_nested == True,
                        CollectionModel.user_id == current_user.id,
                    )
                    .all()
                )

                for coll in alt_collections:
                    if str(coll.parent) == parent_str:
                        logger.debug(f"  - Found via string comparison: {coll.id}, {coll.name}")
                        child_collections.append(
                            {
                                "id": str(coll.id),
                                "name": coll.name,
                                "color": coll.color,
                                "icon": coll.icon,
                                "is_nested": True,
                                "parent": parent_str,
                                "link_count": len(coll.links) if hasattr(coll, "links") else 0,
                            }
                        )

        except Exception as e:
            logger.warning(f"ERROR getting child collections: {str(e)}")
            import traceback

            traceback.print_exc()

    # Create response with pagination metadata and child collections
    response = {
        "items": links_with_collections,
        "total": total_count,
        "page": query.page,
        "page_size": query.page_size,
        "pages": total_pages,
    }

    # Add child_collections to the response if we have any
    if query.collection_id:
        response["child_collections"] = child_collections

    return response


@router.get("/{link_id}", response_model=Link)
def read_link(
    link_id: Union[UUID, str], db: Session = Depends(get_db), current_user=Depends(get_current_user)
):
    # Convert string to UUID if needed
    if isinstance(link_id, str):
        try:
            link_id = UUID(link_id)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid link ID format")

    db_link = get_link(db, link_id=link_id)
    if db_link is None or db_link.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Link not found")

    # Get collections for this link
    from ..crud.collection import get_collections_for_link

    collections = get_collections_for_link(db, link_id, current_user.id)

    # Create a response dictionary with collection information
    link_dict = {
        "id": db_link.id,
        "url": db_link.url,
        "title": db_link.title,
        "description": db_link.description,
        "user_id": db_link.user_id,
        "collection_id": db_link.collection_id,
        "is_screenshot": db_link.is_screenshot,
        "piclink": db_link.piclink,
        "created_at": db_link.created_at,
        "updated_at": db_link.updated_at,
        "collection_ids": [str(c.id) for c in collections],
    }

    return link_dict


@router.put("/{link_id}", response_model=Link)
def update_link_endpoint(
    link_id: Union[UUID, str],
    link: LinkUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    # Convert string to UUID if needed
    if isinstance(link_id, str):
        try:
            link_id = UUID(link_id)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid link ID format")

    db_link = get_link(db, link_id=link_id)
    if db_link is None or db_link.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Link not found")

    # Convert collection_id to UUID if it's a string
    if link.collection_id and isinstance(link.collection_id, str):
        try:
            link.collection_id = UUID(link.collection_id)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid collection ID format")

    updated_link = update_link(db=db, link_id=link_id, link=link)

    # Get collections for this link
    from ..crud.collection import get_collections_for_link

    collections = get_collections_for_link(db, link_id, current_user.id)

    # Create a response dictionary with collection information
    link_dict = {
        "id": updated_link.id,
        "url": updated_link.url,
        "title": updated_link.title,
        "description": updated_link.description,
        "user_id": updated_link.user_id,
        "collection_id": updated_link.collection_id,
        "is_screenshot": updated_link.is_screenshot,
        "piclink": updated_link.piclink,
        "created_at": updated_link.created_at,
        "updated_at": updated_link.updated_at,
        "collection_ids": [str(c.id) for c in collections],
    }

    return link_dict


@router.delete("/{link_id}", response_model=dict)
def delete_link_endpoint(
    link_id: Union[UUID, str], db: Session = Depends(get_db), current_user=Depends(get_current_user)
):
    # Convert string to UUID if needed
    if isinstance(link_id, str):
        try:
            link_id = UUID(link_id)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid link ID format")

    db_link = get_link(db, link_id=link_id)
    if db_link is None or db_link.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Link not found")

    # Also removes the screenshot from the CDN, if there is one
    delete_link(db=db, link_id=link_id)
    return {"status": "success", "message": "Link deleted"}
