from sqlalchemy import Column, Integer, String, Boolean, ForeignKey, TIMESTAMP, Text
from sqlalchemy.orm import relationship
from ..db.base import Base

class User(Base):
    __tablename__ = 'users'
    __table_args__ = {'schema': 'auth'}

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, nullable=False)
    email = Column(String, unique=True, nullable=False)
    phone = Column(String, unique=True)
    password = Column(String, nullable=False)
    role_id = Column(Integer, ForeignKey('auth.roles.id'))
    is_active = Column(Boolean, default=True)
    created_at = Column(TIMESTAMP)
    last_login = Column(TIMESTAMP)
    password_updated_at = Column(TIMESTAMP)
    
    # Login attempt tracking fields
    failed_login_attempts = Column(Integer, default=0)
    last_failed_login = Column(TIMESTAMP, nullable=True)
    
    # Relationships for user activity tracking
    activities = relationship("UserActivity", back_populates="user")
    downloads = relationship("DownloadHistory", back_populates="user")
    sessions = relationship("SearchSession", back_populates="user")
    login_attempts = relationship("LoginAttempt", back_populates="user") 