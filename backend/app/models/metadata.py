from sqlalchemy import Column, Integer, String, DateTime
from ..db.base import Base
from datetime import datetime

class ElImage(Base):
    __tablename__ = "elimages"
    __table_args__ = {"schema": "metadata"}
    
    id = Column(Integer, primary_key=True, index=True)
    file_name = Column(String)
    minio_path = Column(String, nullable=True)
    azure_path = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
