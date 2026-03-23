from sqlalchemy import Column, Integer, String, Boolean, DateTime
from ..db.base import Base
from datetime import datetime

class CopyAllState(Base):
    __tablename__ = "copy_all_state"
    __table_args__ = {"schema": "machines"}
    id = Column(Integer, primary_key=True, index=True)
    machine_type = Column(String(16), unique=True, nullable=False)  # 'el', 'rfid', 'ivc'
    is_active = Column(Boolean, default=False, nullable=False)
    last_triggered = Column(DateTime, default=datetime.utcnow)
    next_scheduled_time = Column(DateTime, nullable=True)
    last_execution_time = Column(DateTime, nullable=True)
    last_execution_status = Column(String(20), nullable=True)  # 'success', 'failed', 'running', 'pending' 