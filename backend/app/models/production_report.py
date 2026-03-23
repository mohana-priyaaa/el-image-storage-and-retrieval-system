from sqlalchemy import Column, Integer, String, DateTime, Float
from ..db.base import Base

class ProductionReport(Base):
    __tablename__ = "production_reports"
    __table_args__ = {"schema": "reports"}
    
    id = Column(Integer, primary_key=True, index=True)
    report_date = Column(DateTime, nullable=False)
    machine_type = Column(String, nullable=False)  # 'el', 'rfid', 'ivc'
    production_line = Column(String, nullable=False)  # Production line identifier
    total_images_processed = Column(Integer, default=0)
    total_valid_ids = Column(Integer, default=0)
    total_failed_count = Column(Integer, default=0)
    total_bytes_processed = Column(Float, default=0.0)
    average_processing_time = Column(Float, default=0.0)  # in seconds
    created_at = Column(DateTime)
    updated_at = Column(DateTime)
