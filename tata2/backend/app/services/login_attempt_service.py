from sqlalchemy.orm import Session
from datetime import datetime
import pytz
from ..models.user import User
from ..models.login_attempt import LoginAttempt
from ..core.config import settings
from fastapi import Request

# IST timezone
IST = pytz.timezone('Asia/Kolkata')

def get_ist_now():
    """Get current time in IST"""
    return datetime.now(IST)

def reset_failed_attempts(db: Session, user: User):
    """Reset failed login attempts on successful login"""
    user.failed_login_attempts = 0
    user.last_failed_login = None
    db.commit()

def increment_failed_attempts(db: Session, user: User):
    """Increment failed login attempts and disable account if threshold reached"""
    user.failed_login_attempts += 1
    user.last_failed_login = get_ist_now()
    
    if user.failed_login_attempts >= settings.MAX_LOGIN_ATTEMPTS:
        # Disable the user account using existing is_active column
        user.is_active = False
    
    db.commit()

def log_login_attempt(
    db: Session,
    username: str,
    user_id: int = None,
    success: bool = False,
    failure_reason: str = None,
    request: Request = None
):
    """Log login attempt to database"""
    attempt = LoginAttempt(
        user_id=user_id,
        username=username,
        ip_address=request.client.host if request and request.client else None,
        user_agent=request.headers.get("user-agent") if request else None,
        success=success,
        failure_reason=failure_reason,
        attempted_at=get_ist_now()
    )
    db.add(attempt)
    db.commit()

