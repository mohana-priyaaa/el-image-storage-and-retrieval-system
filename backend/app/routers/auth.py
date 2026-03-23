from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from ..db.session import SessionLocal
from ..models.user import User
from ..models.role import Role
from ..schemas.auth import LoginRequest, RegisterRequest
from ..core.security import verify_password, get_password_hash, create_access_token
from ..core.config import SYSTEMADMIN_PASSWORD, settings
from ..services.login_attempt_service import (
    reset_failed_attempts,
    increment_failed_attempts,
    log_login_attempt
)

router = APIRouter()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@router.post("/login")
def login(request: LoginRequest, http_request: Request, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == request.username).first()
    
    # Track login attempt for non-existent user
    if not user:
        log_login_attempt(
            db=db,
            username=request.username,
            success=False,
            failure_reason="user_not_found",
            request=http_request
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Username not found. Please check your username and try again."
        )
    
    # Check if account is inactive (could be disabled due to lockout or manual deactivation)
    if not user.is_active:
        log_login_attempt(
            db=db,
            username=request.username,
            user_id=user.id,
            success=False,
            failure_reason="inactive_user",
            request=http_request
        )
        
        # Check if it was locked due to failed attempts
        if user.failed_login_attempts >= settings.MAX_LOGIN_ATTEMPTS:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Sign in failed. Your account has been disabled. Please contact superadmin."
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account is inactive. Please contact your administrator for assistance."
            )
    
    # Password verification
    password_valid = False
    role = db.query(Role).filter(Role.id == user.role_id).first()
    
    # Special handling for systemadmin
    if role and role.name == "systemadmin":
        if request.password != SYSTEMADMIN_PASSWORD:
            password_valid = False
        else:
            password_valid = True
            # Ensure password hash in DB matches fixed password
            if not verify_password(SYSTEMADMIN_PASSWORD, user.password):
                user.password = get_password_hash(SYSTEMADMIN_PASSWORD)
                db.commit()
    else:
        # Normal password verification
        password_valid = verify_password(request.password, user.password)
    
    # Handle failed login
    if not password_valid:
        increment_failed_attempts(db, user)
        remaining_attempts = max(0, settings.MAX_LOGIN_ATTEMPTS - user.failed_login_attempts)
        
        log_login_attempt(
            db=db,
            username=request.username,
            user_id=user.id,
            success=False,
            failure_reason="invalid_password",
            request=http_request
        )
        
        if user.failed_login_attempts >= settings.MAX_LOGIN_ATTEMPTS:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Sign in failed. Your account has been disabled. Please contact superadmin."
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=f"Incorrect password. {remaining_attempts} attempt(s) remaining."
            )
    
    # Successful login - reset failed attempts
    reset_failed_attempts(db, user)
    
    # Update last_login on successful login
    from datetime import datetime
    import pytz
    ist = pytz.timezone('Asia/Kolkata')
    user.last_login = datetime.now(ist)
    db.commit()
    
    # Log successful attempt
    log_login_attempt(
        db=db,
        username=request.username,
        user_id=user.id,
        success=True,
        request=http_request
    )
    
    # Get role if not already fetched
    if not role:
        role = db.query(Role).filter(Role.id == user.role_id).first()
    
    access_token = create_access_token({
        "sub": user.username,
        "username": user.username, 
        "user_id": user.id,
        "role": role.name,
        "role_id": user.role_id
    })
    return {"access_token": access_token, "token_type": "bearer"}

@router.post("/register")
def register(request: RegisterRequest, db: Session = Depends(get_db)):
    if db.query(User).filter((User.username == request.username) | (User.email == request.email)).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Username or email already exists")
    user_role = db.query(Role).filter(Role.name == request.role).first()
    if not user_role:
        raise HTTPException(status_code=400, detail="Role not found")
    hashed_pw = get_password_hash(request.password)
    user = User(
        username=request.username,
        email=request.email,
        phone=request.phone,
        password=hashed_pw,
        role_id=user_role.id,
        is_active=True,
        failed_login_attempts=0  # Initialize to 0
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"msg": f"User registered successfully with role {request.role}"} 