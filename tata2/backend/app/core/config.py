import os
from dotenv import load_dotenv
from sqlalchemy.orm import Session
from passlib.context import CryptContext
from passlib.hash import bcrypt

# Handle imports for both direct execution and package import
try:
    from ..models.role import Role
    from ..models.user import User
except ImportError:
    # For direct execution, add the parent directory to path
    import sys
    from pathlib import Path
    sys.path.append(str(Path(__file__).parent.parent))
    from models.role import Role
    from models.user import User

load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), '../../.env'))

class Settings:
    DATABASE_URL: str = os.getenv('DATABASE_URL')
    JWT_SECRET: str = os.getenv('JWT_SECRET')
    JWT_ALGORITHM: str = os.getenv('JWT_ALGORITHM', 'HS256')
    PASSWORD_EXPIRY_DAYS: int = int(os.getenv('PASSWORD_EXPIRY_DAYS', '90'))
    # For testing: if PASSWORD_EXPIRY_MINUTES is set, it overrides PASSWORD_EXPIRY_DAYS
    PASSWORD_EXPIRY_MINUTES: int = int(os.getenv('PASSWORD_EXPIRY_MINUTES', '0'))
    # Login attempt tracking settings
    MAX_LOGIN_ATTEMPTS: int = int(os.getenv('MAX_LOGIN_ATTEMPTS', '3'))

settings = Settings()

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# Fixed password for systemadmin
SYSTEMADMIN_PASSWORD = "TataPowerQRDSAdmin#@2025"

def ensure_roles_and_superadmin():
    # Handle imports for both direct execution and package import
    try:
        from ..db.session import SessionLocal
    except ImportError:
        import sys
        from pathlib import Path
        sys.path.append(str(Path(__file__).parent.parent))
        from db.session import SessionLocal
    
    db: Session = SessionLocal()
    try:
        # Ensure roles
        for role_name in ["superadmin", "user", "systemadmin"]:
            role = db.query(Role).filter_by(name=role_name).first()
            if not role:
                db.add(Role(name=role_name, description=f"{role_name} role"))
        db.commit()
        # Ensure superadmin user
        from datetime import datetime
        superadmin_role = db.query(Role).filter_by(name="superadmin").first()
        superadmin = db.query(User).filter_by(username="superadmin").first()
        if not superadmin and superadmin_role:
            hashed_pw = pwd_context.hash("superadmin")
            db.add(User(
                username="superadmin",
                email="superadmin@example.com",
                phone=None,
                password=hashed_pw,
                role_id=superadmin_role.id,
                is_active=True,
                password_updated_at=datetime.now(),
                failed_login_attempts=0
            ))
            db.commit()
        # Ensure systemadmin user with fixed password
        systemadmin_role = db.query(Role).filter_by(name="systemadmin").first()
        systemadmin = db.query(User).filter_by(username="systemadmin").first()
        if not systemadmin and systemadmin_role:
            hashed_pw = pwd_context.hash(SYSTEMADMIN_PASSWORD)
            db.add(User(
                username="systemadmin",
                email="systemadmin@system.internal",
                phone=None,
                password=hashed_pw,
                role_id=systemadmin_role.id,
                is_active=True,
                password_updated_at=datetime.now(),
                failed_login_attempts=0
            ))
            db.commit()
        # Update systemadmin password if user exists but password might have changed
        elif systemadmin and systemadmin_role:
            # Always ensure the password matches the fixed password
            if not pwd_context.verify(SYSTEMADMIN_PASSWORD, systemadmin.password):
                systemadmin.password = pwd_context.hash(SYSTEMADMIN_PASSWORD)
                db.commit()
            # Update email if it's the old invalid one
            if systemadmin.email == "systemadmin@system.local":
                systemadmin.email = "systemadmin@system.internal"
                db.commit()
    finally:
        db.close() 