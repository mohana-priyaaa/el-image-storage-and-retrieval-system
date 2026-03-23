import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), '../../.env'))

class Settings:
    # Local connection (commented out)
    # DATABASE_URL: str = os.getenv('DATABASE_URL', 'postgresql://postgres:postgres@localhost:5432/tatapowernew')
    
    # Azure PostgreSQL connection
    DATABASE_URL: str = os.getenv('DATABASE_URL', 'postgresql://azureuser:qrdstata%402025@tata-power-el.postgres.database.azure.com:5432/tatapower?sslmode=require')
    JWT_SECRET: str = os.getenv('JWT_SECRET', 'your-secret-key-here')
    JWT_ALGORITHM: str = os.getenv('JWT_ALGORITHM', 'HS256')

settings = Settings()
