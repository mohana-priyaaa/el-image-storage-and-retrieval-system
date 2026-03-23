from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Simple database configuration without circular imports
# Local connection (commented out)
# DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/tatapowernew"

# Azure PostgreSQL connection
DATABASE_URL = "postgresql://azureuser:qrdstata%402025@tata-power-el.postgres.database.azure.com:5432/tatapower?sslmode=require"

try:
    engine = create_engine(DATABASE_URL)
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
except Exception as e:
    print(f"Database connection error: {e}")
    # Create a dummy session maker for testing
    SessionLocal = None

def get_db():
    if SessionLocal is None:
        raise Exception("Database not configured")
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
