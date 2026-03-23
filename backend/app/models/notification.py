from sqlalchemy import Column, Integer, String, Boolean, ForeignKey, TIMESTAMP, Text
from sqlalchemy.orm import relationship
from ..db.base import Base

class Notification(Base):
    __tablename__ = 'notifications'
    __table_args__ = {'schema': 'logs'}

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey('auth.users.id', ondelete='CASCADE'), nullable=False)
    message = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False)
    type = Column(String(50), default='password_expired')
    created_at = Column(TIMESTAMP, default=None)
    
    # Relationship to user
    user = relationship("User", backref="notifications")




