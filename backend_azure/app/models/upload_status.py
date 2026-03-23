from sqlalchemy import Column, Integer, String, DateTime, Boolean
from ..db.base import Base
from datetime import datetime

class UploadStatus(Base):
    __tablename__ = "upload_status"
    __table_args__ = {"schema": "machines"}
    
    id = Column(Integer, primary_key=True, index=True)
    machine_type = Column(String(16), nullable=False)  # 'el', 'rfid', 'ivc'
    upload_type = Column(String(16), nullable=False)   # 'minio', 'azure'
    last_upload_time = Column(DateTime, nullable=True)
    last_upload_status = Column(String(20), nullable=True)  # 'success', 'failed', 'running'
    last_upload_count = Column(Integer, nullable=True)  # Number of files uploaded
    last_upload_skipped = Column(Integer, nullable=True)  # Number of files skipped
    last_upload_errors = Column(Integer, nullable=True)  # Number of errors
    last_error_message = Column(String, nullable=True)
    is_scheduled = Column(Boolean, default=False)  # Whether recurring upload is scheduled
    next_scheduled_upload = Column(DateTime, nullable=True)  # Next scheduled upload time
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
