from sqlalchemy import Column, Integer, String, DateTime, JSON, Float, Boolean, ForeignKey
from sqlalchemy.orm import relationship
from ..db.base import Base
from datetime import datetime

class UserActivity(Base):
    __tablename__ = "user_activities"
    __table_args__ = {"schema": "logs"}

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("auth.users.id"), nullable=False)
    user_name = Column(String, nullable=False)
    activity_type = Column(String, nullable=False)  # 'search', 'download', 'report'
    search_type = Column(String, nullable=True)     # 'EL Images', 'RFID', 'IVC Files'
    query = Column(String, nullable=True)
    extracted_ids = Column(JSON, nullable=True)     # Store the actual IDs searched
    results_count = Column(Integer, nullable=True)
    response_time = Column(Float, nullable=True)    # Track performance in seconds
    ip_address = Column(String, nullable=True)
    user_agent = Column(String, nullable=True)
    session_id = Column(String, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow, nullable=False)
    
    # Relationship to user
    user = relationship("User", back_populates="activities")

class DownloadHistory(Base):
    __tablename__ = "download_histories"
    __table_args__ = {"schema": "logs"}

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("auth.users.id"), nullable=False)
    user_name = Column(String, nullable=False)
    file_name = Column(String, nullable=False)
    file_size = Column(String, nullable=True)
    search_type = Column(String, nullable=True)     # 'EL Images', 'RFID', 'IVC Files'
    extracted_ids = Column(JSON, nullable=True)     # Store IDs for re-download
    download_url = Column(String, nullable=True)
    download_duration = Column(Float, nullable=True)  # Track download time in seconds
    ip_address = Column(String, nullable=True)
    session_id = Column(String, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow, nullable=False)
    
    # Relationship to user
    user = relationship("User", back_populates="downloads")

class SearchSession(Base):
    __tablename__ = "search_sessions"
    __table_args__ = {"schema": "logs"}

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("auth.users.id"), nullable=False)
    user_name = Column(String, nullable=False)
    session_id = Column(String, nullable=False, unique=True)
    search_type = Column(String, nullable=True)
    total_searches = Column(Integer, default=0)
    total_downloads = Column(Integer, default=0)
    session_start = Column(DateTime, default=datetime.utcnow, nullable=False)
    session_end = Column(DateTime, nullable=True)
    is_active = Column(Boolean, default=True)
    ip_address = Column(String, nullable=True)
    user_agent = Column(String, nullable=True)
    
    # Relationship to user
    user = relationship("User", back_populates="sessions")
