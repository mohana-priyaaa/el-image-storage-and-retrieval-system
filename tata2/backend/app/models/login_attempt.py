from sqlalchemy import Column, Integer, String, Boolean, ForeignKey, TIMESTAMP, Text
from sqlalchemy.orm import relationship
from ..db.base import Base
from datetime import datetime

class LoginAttempt(Base):
    __tablename__ = 'login_attempts'
    __table_args__ = {'schema': 'logs'}

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey('auth.users.id'), nullable=True)  # Nullable for non-existent users
    username = Column(String, nullable=False)  # Store username even if user doesn't exist
    ip_address = Column(String, nullable=True)
    user_agent = Column(Text, nullable=True)
    success = Column(Boolean, nullable=False)
    failure_reason = Column(String, nullable=True)  # 'invalid_password', 'account_locked', 'inactive_user', 'user_not_found'
    attempted_at = Column(TIMESTAMP, default=datetime.utcnow, nullable=False)
    
    # Relationship to user (nullable for failed attempts on non-existent users)
    user = relationship("User", back_populates="login_attempts")

