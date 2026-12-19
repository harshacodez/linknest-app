# app/crud/user.py
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.user import User


def getUserIdFromUsername(db: Session, username: str):
    result = db.execute(select(User.id).where(User.username == username))
    return result.scalar_one_or_none()  # <-- synchronous; no await
