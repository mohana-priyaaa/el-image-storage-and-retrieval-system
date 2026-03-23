from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from ..db.session import get_db
from ..models.notification import Notification
from ..models.user import User
from ..models.role import Role
from ..core.security import get_current_superadmin
from pydantic import BaseModel
from datetime import datetime

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])

class NotificationOut(BaseModel):
    id: int
    user_id: int
    message: str
    is_read: bool
    type: str
    created_at: datetime
    
    class Config:
        orm_mode = True

@router.get("", response_model=List[NotificationOut])
def get_notifications(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_superadmin),
    show_all: bool = Query(False, description="If true, return all notifications (read and unread). If false, return only unread.")
):
    """
    Get notifications for the current superadmin user
    - By default, returns only unread notifications
    - Set show_all=true to get all notifications (read and unread)
    """
    import logging
    logger = logging.getLogger(__name__)
    
    try:
        # Get current user
        user_id = current_user.get("user_id")
        logger.info(f"Fetching notifications for user_id: {user_id}, show_all: {show_all}")
        
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            logger.warning(f"User not found for user_id: {user_id}")
            raise HTTPException(status_code=404, detail="User not found")
        
        # Verify user is superadmin (case-insensitive check)
        role = db.query(Role).filter(Role.id == user.role_id).first()
        if not role or role.name.lower() != "superadmin":
            logger.warning(f"User {user.username} (role: {role.name if role else 'None'}) is not superadmin")
            raise HTTPException(status_code=403, detail="Only superadmin can access notifications")
        
        # Get notifications based on show_all parameter
        query = db.query(Notification).filter(Notification.user_id == user.id)
        
        if not show_all:
            # Only unread notifications
            query = query.filter(Notification.is_read == False)
        
        notifications = query.order_by(Notification.created_at.desc()).all()
        
        logger.info(f"Found {len(notifications)} notifications for user {user.username} (show_all={show_all})")
        return notifications
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching notifications: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@router.put("/{notification_id}/read", response_model=NotificationOut)
def mark_notification_as_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_superadmin)
):
    """
    Mark a notification as read
    """
    # Get current user
    user = db.query(User).filter(User.id == current_user.get("user_id")).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Verify user is superadmin (case-insensitive check)
    role = db.query(Role).filter(Role.id == user.role_id).first()
    if not role or role.name.lower() != "superadmin":
        raise HTTPException(status_code=403, detail="Only superadmin can mark notifications as read")
    
    # Get notification
    notification = db.query(Notification).filter(
        Notification.id == notification_id,
        Notification.user_id == user.id
    ).first()
    
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")
    
    # Mark as read
    notification.is_read = True
    db.commit()
    db.refresh(notification)
    
    return notification

@router.delete("/{notification_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_notification(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_superadmin)
):
    """
    Delete a notification
    """
    import logging
    logger = logging.getLogger(__name__)
    
    try:
        # Get current user
        user = db.query(User).filter(User.id == current_user.get("user_id")).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        
        # Verify user is superadmin (case-insensitive check)
        role = db.query(Role).filter(Role.id == user.role_id).first()
        if not role or role.name.lower() != "superadmin":
            raise HTTPException(status_code=403, detail="Only superadmin can delete notifications")
        
        # Get notification
        notification = db.query(Notification).filter(
            Notification.id == notification_id,
            Notification.user_id == user.id
        ).first()
        
        if not notification:
            raise HTTPException(status_code=404, detail="Notification not found")
        
        # Delete notification
        db.delete(notification)
        db.commit()
        
        logger.info(f"Deleted notification {notification_id} for user {user.username}")
        return None
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting notification: {str(e)}", exc_info=True)
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@router.delete("", status_code=status.HTTP_200_OK)
def delete_all_notifications(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_superadmin)
):
    """
    Delete all notifications for the current superadmin user
    """
    import logging
    logger = logging.getLogger(__name__)
    
    try:
        # Get current user
        user = db.query(User).filter(User.id == current_user.get("user_id")).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        
        # Verify user is superadmin (case-insensitive check)
        role = db.query(Role).filter(Role.id == user.role_id).first()
        if not role or role.name.lower() != "superadmin":
            raise HTTPException(status_code=403, detail="Only superadmin can delete notifications")
        
        # Get all notifications for this user
        notifications = db.query(Notification).filter(
            Notification.user_id == user.id
        ).all()
        
        # Delete all notifications
        deleted_count = len(notifications)
        for notification in notifications:
            db.delete(notification)
        
        db.commit()
        
        logger.info(f"Deleted {deleted_count} notifications for user {user.username}")
        return {"message": f"Successfully deleted {deleted_count} notifications", "deleted_count": deleted_count}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting all notifications: {str(e)}", exc_info=True)
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

