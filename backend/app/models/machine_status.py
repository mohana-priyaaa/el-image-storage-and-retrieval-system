from sqlalchemy import Column, Integer, String, DateTime
from ..db.base import Base

class MachineCopyStatus(Base):
    __tablename__ = "machine_copy_status"
    __table_args__ = {"schema": "machines"}
    id = Column(Integer, primary_key=True, index=True)
    machine_id = Column(Integer, nullable=False)
    machine_type = Column(String, nullable=False)  # 'el', 'rfid', 'ivc'
    machine_name = Column(String, nullable=False)
    cycle_start_time = Column(DateTime)
    cycle_end_time = Column(DateTime)
    status = Column(String)  # 'copied', 'not' 
    error_message = Column(String, nullable=True)
    valid_ids_copied = Column(Integer, nullable=True)
    bytes_copied = Column(Integer, nullable=True)
    failed_count = Column(Integer, nullable=True)
    copy_duration_seconds = Column(Integer, nullable=True) 
    total_ids_found = Column(Integer, nullable=True)  # Valid files in source (excluding system files)
    total_files_in_source = Column(Integer, nullable=True)  # New files in source (excluding already copied files)
    
    # New ID tracking fields
    total_unique_ids = Column(Integer, nullable=True)  # Total unique IDs in source
    already_copied_ids = Column(Integer, nullable=True)  # IDs already in destination
    new_ids_to_copy = Column(Integer, nullable=True)  # New IDs available to copy
    newly_copied_ids = Column(Integer, nullable=True)  # New IDs actually copied in this session 