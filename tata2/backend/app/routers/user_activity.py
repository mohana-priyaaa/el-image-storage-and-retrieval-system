from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from typing import List, Optional
from datetime import datetime, timedelta
import uuid

from ..db.session import get_db
from ..models.user_activity import UserActivity, DownloadHistory, SearchSession
from ..models.user import User
from ..schemas.user_activity import (
    UserActivityCreate, 
    DownloadHistoryCreate, 
    SearchSessionCreate,
    UserActivityResponse,
    DownloadHistoryResponse,
    SearchSessionResponse,
    UserReportResponse,
    SystemAnalyticsResponse
)
from ..core.security import get_current_user

router = APIRouter()

@router.post("/track-activity")
def track_user_activity(
    activity: UserActivityCreate,
    current_user: User = Depends(get_current_user),
    request: Request = None,
    db: Session = Depends(get_db)
):
    """Track user activity with full context"""
    try:
        # Get client IP and user agent
        client_ip = request.client.host if request else None
        user_agent = request.headers.get("user-agent") if request else None
        
        # Handle both dict and model objects
        user_id = current_user.get('user_id') if isinstance(current_user, dict) else current_user.id
        user_name = current_user.get('username') if isinstance(current_user, dict) else current_user.username
        
        # Debug logging
        print(f"DEBUG: current_user type: {type(current_user)}")
        print(f"DEBUG: current_user content: {current_user}")
        print(f"DEBUG: extracted user_id: {user_id}, user_name: {user_name}")
        
        if user_id is None:
            raise HTTPException(status_code=400, detail=f"User ID not found in token. Available keys: {list(current_user.keys()) if isinstance(current_user, dict) else 'Not a dict'}")
        
        activity_data = UserActivity(
            user_id=user_id,
            user_name=user_name,
            activity_type=activity.activity_type,
            search_type=activity.search_type,
            query=activity.query,
            extracted_ids=activity.extracted_ids,
            results_count=activity.results_count,
            response_time=activity.response_time,
            ip_address=client_ip,
            user_agent=user_agent,
            session_id=activity.session_id
        )
        
        db.add(activity_data)
        db.commit()
        db.refresh(activity_data)
        
        return {"status": "success", "activity_id": activity_data.id}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to track activity: {str(e)}")

@router.post("/track-download")
def track_download(
    download: DownloadHistoryCreate,
    current_user: User = Depends(get_current_user),
    request: Request = None,
    db: Session = Depends(get_db)
):
    """Track file downloads with full context"""
    try:
        # Get client IP
        client_ip = request.client.host if request else None
        
        # Handle both dict and model objects
        user_id = current_user.get('user_id') if isinstance(current_user, dict) else current_user.id
        user_name = current_user.get('username') if isinstance(current_user, dict) else current_user.username
        
        download_data = DownloadHistory(
            user_id=user_id,
            user_name=user_name,
            file_name=download.file_name,
            file_size=download.file_size,
            search_type=download.search_type,
            extracted_ids=download.extracted_ids,
            download_url=download.download_url,
            download_duration=download.download_duration,
            ip_address=client_ip,
            session_id=download.session_id
        )
        
        db.add(download_data)
        db.commit()
        db.refresh(download_data)
        
        return {"status": "success", "download_id": download_data.id}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to track download: {str(e)}")

@router.post("/create-session")
def create_search_session(
    session_data: SearchSessionCreate,
    current_user: User = Depends(get_current_user),
    request: Request = None,
    db: Session = Depends(get_db)
):
    """Create a new search session"""
    try:
        # Generate unique session ID if not provided
        session_id = session_data.session_id or str(uuid.uuid4())
        
        # Get client IP and user agent
        client_ip = request.client.host if request else None
        user_agent = request.headers.get("user-agent") if request else None
        
        # Handle both dict and model objects
        user_id = current_user.get('user_id') if isinstance(current_user, dict) else current_user.id
        user_name = current_user.get('username') if isinstance(current_user, dict) else current_user.username
        
        # End any existing active sessions for this user
        db.query(SearchSession).filter(
            SearchSession.user_id == user_id,
            SearchSession.is_active == True
        ).update({"is_active": False, "session_end": datetime.utcnow()})
        
        # Create new session
        session = SearchSession(
            user_id=user_id,
            user_name=user_name,
            session_id=session_id,
            search_type=session_data.search_type,
            ip_address=client_ip,
            user_agent=user_agent
        )
        
        db.add(session)
        db.commit()
        db.refresh(session)
        
        return {"status": "success", "session_id": session_id}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to create session: {str(e)}")

@router.get("/user-activity/{user_id}", response_model=List[UserActivityResponse])
def get_user_activity(
    user_id: int,
    limit: int = 50,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get activity history for a specific user"""
    # Check if user can access this data (admin or own data)
    current_user_id = current_user.get('user_id') if isinstance(current_user, dict) else current_user.id
    current_user_role = current_user.get('role_id') if isinstance(current_user, dict) else current_user.role_id
    
    if current_user_id != user_id and current_user_role != 1:  # Assuming role_id 1 is admin
        raise HTTPException(status_code=403, detail="Access denied")
    
    activities = db.query(UserActivity).filter(
        UserActivity.user_id == user_id
    ).order_by(desc(UserActivity.timestamp)).limit(limit).all()
    
    return activities

@router.get("/user-downloads/{user_id}", response_model=List[DownloadHistoryResponse])
def get_user_downloads(
    user_id: int,
    limit: int = 20,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get download history for a specific user"""
    # Check if user can access this data (admin or own data)
    current_user_id = current_user.get('user_id') if isinstance(current_user, dict) else current_user.id
    current_user_role = current_user.get('role_id') if isinstance(current_user, dict) else current_user.role_id
    
    if current_user_id != user_id and current_user_role != 1:
        raise HTTPException(status_code=403, detail="Access denied")
    
    downloads = db.query(DownloadHistory).filter(
        DownloadHistory.user_id == user_id
    ).order_by(desc(DownloadHistory.timestamp)).limit(limit).all()
    
    return downloads

@router.get("/user-report/{user_id}", response_model=UserReportResponse)
def get_user_report(
    user_id: int,
    days: int = 30,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get comprehensive user report"""
    # Check if user can access this data (admin or own data)
    current_user_id = current_user.get('user_id') if isinstance(current_user, dict) else current_user.id
    current_user_role = current_user.get('role_id') if isinstance(current_user, dict) else current_user.role_id
    
    # Debug logging
    print(f"DEBUG: get_user_report - user_id: {user_id}, current_user_id: {current_user_id}, current_user_role: {current_user_role}")
    print(f"DEBUG: current_user type: {type(current_user)}, content: {current_user}")
    
    # Allow access if user is accessing their own data OR if they are admin
    is_own_data = current_user_id == user_id
    is_admin = current_user_role == 1  # Assuming role_id 1 is admin
    
    if not is_own_data and not is_admin:
        print(f"DEBUG: Access denied - user_id mismatch and not admin")
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Calculate date range
    end_date = datetime.utcnow()
    start_date = end_date - timedelta(days=days)
    
    # Get user info
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Get total searches and downloads
    total_searches = db.query(UserActivity).filter(
        UserActivity.user_id == user_id,
        UserActivity.activity_type == 'search',
        UserActivity.timestamp >= start_date
    ).count()
    
    total_downloads = db.query(DownloadHistory).filter(
        DownloadHistory.user_id == user_id,
        DownloadHistory.timestamp >= start_date
    ).count()
    
    # Get search breakdown by type
    search_breakdown = db.query(
        UserActivity.search_type,
        func.count(UserActivity.id).label('count')
    ).filter(
        UserActivity.user_id == user_id,
        UserActivity.activity_type == 'search',
        UserActivity.timestamp >= start_date
    ).group_by(UserActivity.search_type).all()
    
    search_breakdown_dict = {item.search_type or 'Unknown': item.count for item in search_breakdown}
    
    # Get recent activities
    recent_activities = db.query(UserActivity).filter(
        UserActivity.user_id == user_id,
        UserActivity.timestamp >= start_date
    ).order_by(desc(UserActivity.timestamp)).limit(10).all()
    
    # Get recent downloads
    recent_downloads = db.query(DownloadHistory).filter(
        DownloadHistory.user_id == user_id,
        DownloadHistory.timestamp >= start_date
    ).order_by(desc(DownloadHistory.timestamp)).limit(10).all()
    
    return UserReportResponse(
        user_id=user.id,
        user_name=user.username,
        total_searches=total_searches,
        total_downloads=total_downloads,
        search_breakdown=search_breakdown_dict,
        recent_activities=recent_activities,
        recent_downloads=recent_downloads
    )

@router.get("/system-analytics", response_model=SystemAnalyticsResponse)
def get_system_analytics(
    days: int = 30,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get system-wide analytics for reports (admin only)"""
    current_user_role = current_user.get('role_id') if isinstance(current_user, dict) else current_user.role_id
    
    if current_user_role != 1:  # Assuming role_id 1 is admin
        raise HTTPException(status_code=403, detail="Admin access required")
    
    # Calculate date range
    end_date = datetime.utcnow()
    start_date = end_date - timedelta(days=days)
    
    # Get total counts
    total_users = db.query(User).filter(User.is_active == True).count()
    total_searches = db.query(UserActivity).filter(
        UserActivity.activity_type == 'search',
        UserActivity.timestamp >= start_date
    ).count()
    total_downloads = db.query(DownloadHistory).filter(
        DownloadHistory.timestamp >= start_date
    ).count()
    
    # Get searches by type
    searches_by_type = db.query(
        UserActivity.search_type,
        func.count(UserActivity.id).label('count')
    ).filter(
        UserActivity.activity_type == 'search',
        UserActivity.timestamp >= start_date
    ).group_by(UserActivity.search_type).all()
    
    searches_by_type_dict = {item.search_type or 'Unknown': item.count for item in searches_by_type}
    
    # Get downloads by user
    downloads_by_user = db.query(
        UserActivity.user_name,
        func.count(UserActivity.id).label('downloads')
    ).filter(
        UserActivity.activity_type == 'download',
        UserActivity.timestamp >= start_date
    ).group_by(UserActivity.user_name).all()
    
    downloads_by_user_dict = {item.user_name: item.downloads for item in downloads_by_user}
    
    # Get recent activity
    recent_activities = db.query(UserActivity).filter(
        UserActivity.timestamp >= start_date
    ).order_by(desc(UserActivity.timestamp)).limit(20).all()
    
    # Get top users by activity
    top_users = db.query(
        UserActivity.user_name,
        func.count(UserActivity.id).label('total_activities')
    ).filter(
        UserActivity.timestamp >= start_date
    ).group_by(UserActivity.user_name).order_by(desc('total_activities')).limit(10).all()
    
    top_users_list = [
        {"user_name": user.user_name, "total_activities": user.total_activities}
        for user in top_users
    ]
    
    return SystemAnalyticsResponse(
        total_users=total_users,
        total_searches=total_searches,
        total_downloads=total_downloads,
        searches_by_type=searches_by_type_dict,
        downloads_by_user=downloads_by_user_dict,
        recent_activities=recent_activities,
        top_users=top_users_list
    )

@router.get("/recent-activity", response_model=List[UserActivityResponse])
def get_recent_activity(
    limit: int = 20,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get recent activity across all users (admin only)"""
    current_user_role = current_user.get('role_id') if isinstance(current_user, dict) else current_user.role_id
    
    if current_user_role != 1:  # Assuming role_id 1 is admin
        raise HTTPException(status_code=403, detail="Admin access required")
    
    activities = db.query(UserActivity).order_by(
        desc(UserActivity.timestamp)
    ).limit(limit).all()
    
    return activities

@router.get("/recent-downloads", response_model=List[DownloadHistoryResponse])
def get_recent_downloads(
    limit: int = 20,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get recent downloads across all users (admin only)"""
    current_user_role = current_user.get('role_id') if isinstance(current_user, dict) else current_user.role_id
    
    if current_user_role != 1:  # Assuming role_id 1 is admin
        raise HTTPException(status_code=403, detail="Admin access required")
    
    downloads = db.query(DownloadHistory).order_by(
        desc(DownloadHistory.timestamp)
    ).limit(limit).all()
    
    return downloads