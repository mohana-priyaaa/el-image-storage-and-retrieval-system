from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Handle imports for both direct execution and package import
try:
    from ..core.config import settings
except ImportError:
    # For direct execution, add the parent directory to path
    import sys
    from pathlib import Path
    sys.path.append(str(Path(__file__).parent.parent))
    from core.config import settings

engine = create_engine(settings.DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close() 