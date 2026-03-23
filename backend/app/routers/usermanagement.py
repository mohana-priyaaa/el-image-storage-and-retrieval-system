from fastapi import APIRouter, Depends, HTTPException, Request, status, Query
from fastapi import Request
from sqlalchemy.orm import Session
from typing import List, Optional
from ..db.session import get_db
from ..models.user import User
from ..models.role import Role
from ..models.login_attempt import LoginAttempt
from pydantic import BaseModel, EmailStr
from passlib.hash import bcrypt
from datetime import datetime, timedelta, date
import pytz
from sqlalchemy import update, not_, func
from fastapi.responses import JSONResponse
from ..core.security import verify_password, get_current_user, get_current_superadmin

router = APIRouter(prefix="/api/usermanagement")

def validate_admin_password(admin_password: str, db: Session) -> bool:
    """Validate admin password against superadmin user"""
    try:
        superadmin = db.query(User).join(Role).filter(
            Role.name == "superadmin",
            User.username == "superadmin"
        ).first()
        
        if not superadmin:
            return False
        
        return verify_password(admin_password, superadmin.password)
    except Exception as e:
        return False

# --- Schemas ---
class UserOut(BaseModel):
    id: int
    username: str
    email: EmailStr
    phone: Optional[str] = None
    role_id: int
    is_active: bool
    created_at: Optional[datetime] = None
    last_login: Optional[datetime] = None
    failed_login_attempts: Optional[int] = None
    last_failed_login: Optional[datetime] = None
    class Config:
        orm_mode = True

class UserUpdate(BaseModel):
    username: str
    email: EmailStr
    phone: Optional[str] = None
    role_id: int

class PasswordUpdate(BaseModel):
    password: str
    adminPassword: str

class UserUpdateWithPassword(BaseModel):
    username: str
    email: EmailStr
    phone: Optional[str] = None
    role_id: int
    adminPassword: str

class DeleteUserRequest(BaseModel):
    adminPassword: str

class RoleOut(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    class Config:
        orm_mode = True

class AuditLogOut(BaseModel):
    id: int
    user_id: int
    action: str
    timestamp: datetime
    ip_address: Optional[str] = None
    class Config:
        orm_mode = True

class UserCreate(BaseModel):
    username: str
    email: EmailStr
    phone: Optional[str] = None
    password: str
    role_id: int

# --- Models for audit_logs ---
from sqlalchemy import Column, Integer, String, TIMESTAMP
from ..db.base import Base

class AuditLog(Base):
    __tablename__ = 'audit_logs'
    __table_args__ = {'schema': 'logs'}
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer)
    action = Column(String)
    timestamp = Column(TIMESTAMP)
    ip_address = Column(String)

# --- Helper: Log audit ---
def log_audit(db: Session, user_id: int, action: str, ip_address: Optional[str] = None):
    # Use fallback user_id=1 if not provided or invalid
    if not user_id or user_id == 0:
        user_id = 1  # fallback to superadmin or system user
    
    # Get IST timezone
    ist = pytz.timezone('Asia/Kolkata')
    # Get current time in IST
    ist_time = datetime.now(ist)
    
    log = AuditLog(user_id=user_id, action=action, timestamp=ist_time, ip_address=ip_address)
    db.add(log)
    db.commit()
    
# --- Endpoints ---
@router.get('/users/', response_model=List[UserOut], tags=["User Management"])
def get_all_users(db: Session = Depends(get_db), current_user: dict = Depends(get_current_superadmin)):
    """Get all users. SystemAdmin can see all users including superadmins. SuperAdmin cannot see systemadmin."""
    try:
        user_role = current_user.get("role", "").lower()
        if user_role == "systemadmin":
            # SystemAdmin can see all users including superadmins
            return db.query(User).all()
        else:
            # SuperAdmin cannot see systemadmin users - filter by role_id
            systemadmin_role = db.query(Role).filter(Role.name == "systemadmin").first()
            if systemadmin_role:
                return db.query(User).filter(User.role_id != systemadmin_role.id).all()
            else:
                return db.query(User).all()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching users: {str(e)}")

@router.get('/users/status-management/', response_model=List[UserOut], tags=["User Management"])
def get_users_for_status_management(db: Session = Depends(get_db), current_user: dict = Depends(get_current_superadmin)):
    """Get all users except superadmin users for status management. SystemAdmin can see all users."""
    user_role = current_user.get("role", "").lower()
    if user_role == "systemadmin":
        # SystemAdmin can see all users
        return db.query(User).all()
    else:
        # SuperAdmin cannot see systemadmin or superadmin users - filter by role_id
        admin_roles = db.query(Role).filter(Role.name.in_(["superadmin", "systemadmin"])).all()
        admin_role_ids = [role.id for role in admin_roles]
        if admin_role_ids:
            return db.query(User).filter(not_(User.role_id.in_(admin_role_ids))).all()
        else:
            return db.query(User).all()

@router.post('/users/', response_model=UserOut, tags=["User Management"])
def create_user(req: UserCreate, request: Request, db: Session = Depends(get_db), current_user: dict = Depends(get_current_superadmin)):
    requesting_user_role = current_user.get("role", "").lower()
    
    # Check if trying to create systemadmin role (only systemadmin can do this)
    role = db.query(Role).filter(Role.id == req.role_id).first()
    if role and role.name == "systemadmin" and requesting_user_role != "systemadmin":
        raise HTTPException(status_code=403, detail="Cannot create systemadmin users")
    
    if db.query(User).filter((User.username == req.username) | (User.email == req.email)).first():
        raise HTTPException(status_code=400, detail="Username or email already exists")
    if req.phone is not None and db.query(User).filter(User.phone == req.phone).first():
        raise HTTPException(status_code=400, detail="Phone number already registered")
    hashed_pw = bcrypt.hash(req.password)
    from datetime import datetime
    user = User(
        username=req.username,
        email=req.email,
        phone=req.phone,
        password=hashed_pw,
        role_id=req.role_id,
        is_active=True,
        password_updated_at=datetime.now(),
        failed_login_attempts=0  # Initialize to 0
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    acting_user_id = current_user.get('user_id', 0)
    log_audit(db, int(acting_user_id), f"created user '{user.username}'", request.client.host if request.client else None)
    return user

@router.put('/users/{id}', response_model=UserOut, tags=["User Management"])
def update_user(id: int, req: UserUpdateWithPassword, request: Request, db: Session = Depends(get_db), current_user: dict = Depends(get_current_superadmin)):
    requesting_user_role = current_user.get("role", "").lower()
    
    # Get the current SuperAdmin user to verify password
    admin_user = db.query(User).filter(User.id == current_user.get("user_id")).first()
    if not admin_user or not verify_password(req.adminPassword, admin_user.password):
        raise HTTPException(status_code=401, detail="Authentication failed. Please verify your admin credentials and try again.")
    
    user = db.query(User).filter(User.id == id).first()
    if not user:
        raise HTTPException(status_code=404, detail='User not found')
    
    # Check if trying to update systemadmin user (only systemadmin can do this)
    user_role_obj = db.query(Role).filter(Role.id == user.role_id).first()
    if user_role_obj and user_role_obj.name == "systemadmin" and requesting_user_role != "systemadmin":
        raise HTTPException(status_code=404, detail='User not found')
    
    # Check if trying to assign systemadmin role (only systemadmin can do this)
    new_role = db.query(Role).filter(Role.id == req.role_id).first()
    if new_role and new_role.name == "systemadmin" and requesting_user_role != "systemadmin":
        raise HTTPException(status_code=403, detail="Cannot assign systemadmin role")
    
    user.username = req.username
    user.email = req.email
    user.phone = req.phone
    user.role_id = req.role_id
    db.commit()
    db.refresh(user)
    acting_user_id = current_user.get('user_id', 0)
    log_audit(db, int(acting_user_id), f"updated user info for '{user.username}'", request.client.host if request.client else None)
    return user

@router.patch('/users/{id}/status', response_model=UserOut, tags=["User Management"])
def toggle_user_status(id: int, request: Request, db: Session = Depends(get_db), current_user: dict = Depends(get_current_superadmin)):
    requesting_user_role = current_user.get("role", "").lower()
    
    # Prevent SuperAdmin from deactivating themselves
    if current_user.get("user_id") == id:
        raise HTTPException(status_code=400, detail="Cannot deactivate your own account")
    
    user = db.query(User).filter(User.id == id).first()
    if not user:
        raise HTTPException(status_code=404, detail='User not found')
    
    # Check if trying to update systemadmin user (only systemadmin can do this)
    user_role_obj = db.query(Role).filter(Role.id == user.role_id).first()
    if user_role_obj and user_role_obj.name == "systemadmin" and requesting_user_role != "systemadmin":
        raise HTTPException(status_code=404, detail='User not found')
    
    user.is_active = not user.is_active
    
    # If activating a locked account, reset failed attempts
    from ..core.config import settings
    if user.is_active and user.failed_login_attempts >= settings.MAX_LOGIN_ATTEMPTS:
        user.failed_login_attempts = 0
        user.last_failed_login = None
    
    db.commit()
    db.refresh(user)
    acting_user_id = current_user.get('user_id', 0)
    log_audit(db, int(acting_user_id), f"toggled status for '{user.username}'", request.client.host if request.client else None)
    return user

@router.patch('/users/{id}/password', tags=["User Management"])
def change_password(id: int, req: PasswordUpdate, request: Request, db: Session = Depends(get_db), current_user: dict = Depends(get_current_superadmin)):
    requesting_user_role = current_user.get("role", "").lower()
    
    # Get the current SuperAdmin user to verify password
    admin_user = db.query(User).filter(User.id == current_user.get("user_id")).first()
    if not admin_user or not verify_password(req.adminPassword, admin_user.password):
        raise HTTPException(status_code=401, detail="Authentication failed. Please verify your admin credentials and try again.")
    
    user = db.query(User).filter(User.id == id).first()
    if not user:
        raise HTTPException(status_code=404, detail='User not found')
    
    # Check if trying to change systemadmin password (only systemadmin can do this, but password is fixed)
    user_role_obj = db.query(Role).filter(Role.id == user.role_id).first()
    if user_role_obj and user_role_obj.name == "systemadmin":
        if requesting_user_role != "systemadmin":
            raise HTTPException(status_code=404, detail='User not found')
        # SystemAdmin password is fixed, cannot be changed
        raise HTTPException(status_code=400, detail="SystemAdmin password cannot be changed")
    
    user.password = bcrypt.hash(req.password)
    # Update password_updated_at timestamp
    from datetime import datetime
    user.password_updated_at = datetime.now()
    db.commit()
    acting_user_id = current_user.get('user_id', 0)
    log_audit(db, int(acting_user_id), f"changed password for '{user.username}'", request.client.host if request.client else None)
    return JSONResponse(content={"detail": "Password updated successfully."})

@router.get('/users/{id}', response_model=UserOut, tags=["User Management"])
def get_user(id: int, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    user = db.query(User).filter(User.id == id).first()
    if not user:
        raise HTTPException(status_code=404, detail='User not found')
    
    # Get the user's role
    user_role_obj = db.query(Role).filter(Role.id == user.role_id).first()
    requesting_user_role = current_user.get("role", "").lower()
    
    # SystemAdmin can view any user
    if requesting_user_role == "systemadmin":
        return user
    
    # Prevent non-systemadmin users from viewing systemadmin users
    if user_role_obj and user_role_obj.name == "systemadmin":
        raise HTTPException(status_code=404, detail='User not found')
    
    # Allow users to view their own profile or SuperAdmins to view any profile (except systemadmin)
    if current_user.get("user_id") != id and requesting_user_role != "superadmin":
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    
    return user

@router.delete('/users/{id}', tags=["User Management"])
def delete_user(id: int, req: DeleteUserRequest, request: Request, db: Session = Depends(get_db), current_user: dict = Depends(get_current_superadmin)):
    requesting_user_role = current_user.get("role", "").lower()
    
    # Prevent SuperAdmin from deleting themselves
    if current_user.get("user_id") == id:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")
    
    # Get the current SuperAdmin user to verify password
    admin_user = db.query(User).filter(User.id == current_user.get("user_id")).first()
    if not admin_user or not verify_password(req.adminPassword, admin_user.password):
        raise HTTPException(status_code=401, detail="Authentication failed. Please verify your admin credentials and try again.")
    
    user = db.query(User).filter(User.id == id).first()
    if not user:
        raise HTTPException(status_code=404, detail='User not found')
    
    # Check if trying to delete systemadmin user (only systemadmin can do this, but systemadmin cannot delete themselves)
    user_role_obj = db.query(Role).filter(Role.id == user.role_id).first()
    if user_role_obj and user_role_obj.name == "systemadmin":
        if requesting_user_role != "systemadmin":
            raise HTTPException(status_code=404, detail='User not found')
        # SystemAdmin cannot delete themselves
        raise HTTPException(status_code=400, detail="Cannot delete systemadmin account")
    
    username_for_log = user.username  # Store username before deletion
    db.delete(user)
    db.commit()
    acting_user_id = current_user.get('user_id', 0)
    log_audit(db, int(acting_user_id), f"deleted user '{username_for_log}'", request.client.host if request.client else None)
    return {"detail": "User deleted successfully."}

@router.get('/roles/', response_model=List[RoleOut], tags=["Role Management"])
def get_all_roles(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    """Get all roles. SystemAdmin role is hidden from non-systemadmin users."""
    user_role = current_user.get("role", "").lower()
    if user_role == "systemadmin":
        # SystemAdmin can see all roles
        return db.query(Role).all()
    else:
        # Hide systemadmin role from other users
        return db.query(Role).filter(Role.name != "systemadmin").all()

@router.get('/audit-logs/', response_model=List[AuditLogOut], tags=["Audit Logs"])
def get_all_audit_logs(
    start_date: Optional[date] = Query(None, description="Start date for filtering logs (YYYY-MM-DD)"),
    end_date: Optional[date] = Query(None, description="End date for filtering logs (YYYY-MM-DD)"),
    db: Session = Depends(get_db), 
    current_user: dict = Depends(get_current_superadmin)
):
    query = db.query(AuditLog)
    
    # Apply date filters if provided
    # Use SQL DATE() function to extract date part from timestamp for comparison
    # This handles timezone-aware timestamps correctly
    if start_date:
        # Extract date from timestamp and compare
        query = query.filter(func.date(AuditLog.timestamp) >= start_date)
    if end_date:
        # Extract date from timestamp and compare
        query = query.filter(func.date(AuditLog.timestamp) <= end_date)
    
    result = query.order_by(AuditLog.timestamp.desc()).all()
    print(f"DEBUG: Filtered audit logs - start_date: {start_date}, end_date: {end_date}, count: {len(result)}")
    if result:
        print(f"DEBUG: First log timestamp: {result[0].timestamp}")
    return result

class DeleteAuditLogsRequest(BaseModel):
    adminPassword: str
    start_date: Optional[date] = None
    end_date: Optional[date] = None

class LoginAttemptOut(BaseModel):
    id: int
    user_id: Optional[int] = None
    username: str
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    success: bool
    failure_reason: Optional[str] = None
    attempted_at: datetime
    class Config:
        orm_mode = True

class DeleteLoginAttemptsRequest(BaseModel):
    adminPassword: str
    start_date: Optional[date] = None
    end_date: Optional[date] = None

@router.delete('/audit-logs/', tags=["Audit Logs"])
def delete_audit_logs_by_date_range(
    request_body: DeleteAuditLogsRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_superadmin)
):
    """Delete audit logs within a date range. Requires admin password verification."""
    # Validate admin password
    if not validate_admin_password(request_body.adminPassword, db):
        raise HTTPException(status_code=403, detail="Invalid admin password")
    
    # Build query for logs to delete
    query = db.query(AuditLog)
    
    # Apply date filters - both dates are required for deletion
    if not request_body.start_date or not request_body.end_date:
        raise HTTPException(
            status_code=400, 
            detail="Both start_date and end_date are required for deletion"
        )
    
    # Convert dates to datetime
    start_datetime = datetime.combine(request_body.start_date, datetime.min.time())
    end_datetime = datetime.combine(request_body.end_date, datetime.max.time())
    
    # Get count before deletion for logging
    logs_to_delete = query.filter(
        AuditLog.timestamp >= start_datetime,
        AuditLog.timestamp <= end_datetime
    ).all()
    
    deleted_count = len(logs_to_delete)
    
    if deleted_count == 0:
        return {
            "message": "No logs found in the specified date range",
            "deleted_count": 0
        }
    
    # Delete logs
    query.filter(
        AuditLog.timestamp >= start_datetime,
        AuditLog.timestamp <= end_datetime
    ).delete(synchronize_session=False)
    
    db.commit()
    
    # Log the deletion action
    user_id = current_user.get("user_id") or current_user.get("id", 1)
    ip_address = request.client.host if request.client else None
    log_audit(
        db, 
        int(user_id), 
        f"deleted {deleted_count} audit log(s) from {request_body.start_date} to {request_body.end_date}", 
        ip_address
    )
    
    return {
        "message": f"Successfully deleted {deleted_count} audit log(s)",
        "deleted_count": deleted_count,
        "start_date": str(request_body.start_date),
        "end_date": str(request_body.end_date)
    }

@router.get('/role-capabilities/', tags=["Role Management"])
def get_role_capabilities(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    """Get role capabilities information for UI display. SystemAdmin role is hidden from non-systemadmin users."""
    try:
        user_role = current_user.get("role", "").lower()
        
        capabilities = {
            "superadmin": {
                "name": "SuperAdmin",
                "description": "Full system access with administrative privileges",
                "capabilities": [
                    "Manage all users and their accounts",
                    "Create, edit, and delete user accounts",
                    "Toggle user active/inactive status",
                    "Reset passwords for all users",
                    "View audit logs",
                    "Storage Monitor",
                    "Schedule copy for all production lines",
                    "Report Generation"
                ],
                "color": "#1890ff",
                "icon": "crown"
            },
            "user": {
                "name": "User",
                "description": "Standard user with limited access permissions", 
                "capabilities": [
                    "Retrieve Images using serial number ,IVC,RFID,EL",
                    "View machine status and data",
                    "Check download progress",
                ],
                "color": "#52c41a",
                "icon": "user"
            }
        }
        
        # Only systemadmin can see systemadmin role capabilities
        if user_role == "systemadmin":
            capabilities["systemadmin"] = {
                "name": "SystemAdmin",
                "description": "System administrator with full access and visibility of all users",
                "capabilities": [
                    "Manage all users and their accounts (including superadmins)",
                    "View all users in the system",
                    "Access all administrative features",
                    "View audit logs",
                    "Storage Monitor",
                    "Schedule copy for all production lines",
                    "Report Generation"
                ],
                "color": "#722ed1",
                "icon": "setting"
            }
        
        return capabilities
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching role capabilities: {str(e)}")

@router.get('/login-attempts/', response_model=List[LoginAttemptOut], tags=["Login Attempts"])
def get_all_login_attempts(
    start_date: Optional[date] = Query(None, description="Start date for filtering attempts (YYYY-MM-DD)"),
    end_date: Optional[date] = Query(None, description="End date for filtering attempts (YYYY-MM-DD)"),
    username: Optional[str] = Query(None, description="Filter by username"),
    db: Session = Depends(get_db), 
    current_user: dict = Depends(get_current_superadmin)
):
    """Get all login attempts with optional date and username filters."""
    query = db.query(LoginAttempt)
    
    # Apply date filters if provided
    if start_date:
        query = query.filter(func.date(LoginAttempt.attempted_at) >= start_date)
    if end_date:
        query = query.filter(func.date(LoginAttempt.attempted_at) <= end_date)
    
    # Apply username filter if provided
    if username:
        query = query.filter(LoginAttempt.username.ilike(f"%{username}%"))
    
    result = query.order_by(LoginAttempt.attempted_at.desc()).all()
    return result

@router.delete('/login-attempts/', tags=["Login Attempts"])
def delete_login_attempts_by_date_range(
    request_body: DeleteLoginAttemptsRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_superadmin)
):
    """Delete login attempts within a date range. Requires admin password verification."""
    # Validate admin password
    if not validate_admin_password(request_body.adminPassword, db):
        raise HTTPException(status_code=403, detail="Invalid admin password")
    
    # Build query for attempts to delete
    query = db.query(LoginAttempt)
    
    # Apply date filters - both dates are required for deletion
    if not request_body.start_date or not request_body.end_date:
        raise HTTPException(
            status_code=400, 
            detail="Both start_date and end_date are required for deletion"
        )
    
    # Convert dates to datetime
    start_datetime = datetime.combine(request_body.start_date, datetime.min.time())
    end_datetime = datetime.combine(request_body.end_date, datetime.max.time())
    
    # Get count before deletion for logging
    attempts_to_delete = query.filter(
        LoginAttempt.attempted_at >= start_datetime,
        LoginAttempt.attempted_at <= end_datetime
    ).all()
    
    deleted_count = len(attempts_to_delete)
    
    if deleted_count == 0:
        return {
            "message": "No login attempts found in the specified date range",
            "deleted_count": 0
        }
    
    # Delete attempts
    query.filter(
        LoginAttempt.attempted_at >= start_datetime,
        LoginAttempt.attempted_at <= end_datetime
    ).delete(synchronize_session=False)
    
    db.commit()
    
    # Log the deletion action
    user_id = current_user.get("user_id") or current_user.get("id", 1)
    ip_address = request.client.host if request.client else None
    log_audit(
        db, 
        int(user_id), 
        f"deleted {deleted_count} login attempt(s) from {request_body.start_date} to {request_body.end_date}", 
        ip_address
    )
    
    return {
        "message": f"Successfully deleted {deleted_count} login attempt(s)",
        "deleted_count": deleted_count,
        "start_date": str(request_body.start_date),
        "end_date": str(request_body.end_date)
    } 