from typing import Optional
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Collection, Link, User
from app.models.collection_sql import link_collections

router = APIRouter(
    prefix="/api/public",
    tags=["public_collections"],
    responses={404: {"description": "Not found"}},
)


def get_favicon_url(url: str) -> str:
    """Generate a favicon URL using Google's favicon service."""
    try:
        parsed_url = urlparse(url)
        hostname = parsed_url.hostname
        if hostname:
            return f"https://www.google.com/s2/favicons?domain={hostname}&sz=64"
    except Exception:
        pass
    return None


@router.get("/collections/{collection_id}")
def get_public_collection(
    collection_id: str,
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(10, ge=1, le=100, description="Number of items per page"),
    search: Optional[str] = None,
    db: Session = Depends(get_db),
):
    """
    Get a public collection by its ID, including paginated links.
    This endpoint is designed for the domain website, not the Chrome extension.
    """
    # Retrieve the collection with owner information
    collection_query = (
        select(Collection, User.username)
        .join(User, Collection.user_id == User.id)
        .where(Collection.id == collection_id)
    )
    collection_result = db.execute(collection_query)
    result = collection_result.one_or_none()

    if not result:
        raise HTTPException(status_code=404, detail="Collection does not exist")

    collection, owner_username = result

    if not collection.is_public:
        raise HTTPException(status_code=403, detail="Collection is not public")

    # FIXED: Build query for links using the many-to-many relationship
    # Join through the link_collections association table
    links_query = (
        select(Link)
        .join(link_collections, Link.id == link_collections.c.link_id)
        .where(link_collections.c.collection_id == collection_id)
    )

    # Add search filter if provided
    if search:
        search_term = f"%{search}%"
        links_query = links_query.where(
            (Link.title.ilike(search_term))
            | (Link.description.ilike(search_term))
            | (Link.url.ilike(search_term))
        )

    # Count total links in the collection using the corrected query
    count_query = select(func.count()).select_from(links_query.subquery())
    count_result = db.execute(count_query)
    total_links = count_result.scalar() or 0

    # Calculate pagination values
    total_pages = (total_links + page_size - 1) // page_size if total_links > 0 else 1
    offset = (page - 1) * page_size

    # Retrieve links for the current page
    paginated_query = links_query.order_by(Link.created_at.desc()).offset(offset).limit(page_size)
    links_result = db.execute(paginated_query)
    links = links_result.scalars().all()

    # Format the response
    link_data = []
    for link in links:
        # Get favicon URL using Google's service
        favicon_url = get_favicon_url(link.url)

        # ONLY use actual piclink field for image_url, do not generate URLs
        image_url = None
        if hasattr(link, "piclink") and link.piclink:
            image_url = link.piclink

        link_item = {
            "id": link.id,
            "url": link.url,
            "title": link.title,
            "description": link.description,
            "favicon_url": favicon_url,
            "image_url": image_url,
            "created_at": link.created_at,
            "updated_at": link.updated_at,
            "is_screenshot": link.is_screenshot,
        }

        link_data.append(link_item)

    return {
        "id": collection.id,
        "name": collection.name,
        "description": collection.description,
        "color": collection.color,
        "icon": collection.icon,
        "item_count": total_links,
        "is_public": collection.is_public,
        "created_at": collection.created_at,
        "updated_at": collection.updated_at,
        "owner_username": owner_username,
        "links": link_data,
        "page": page,
        "page_size": page_size,
        "total_links": total_links,
        "total_pages": total_pages,
    }
