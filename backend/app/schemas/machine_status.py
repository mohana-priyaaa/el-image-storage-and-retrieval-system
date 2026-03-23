from pydantic import BaseModel
from datetime import datetime
from typing import Optional

class MachineCopyStatusSchema(BaseModel):
    id: int
    machine_id: int
    machine_type: str
    machine_name: str
    cycle_start_time: Optional[datetime] = None
    cycle_end_time: Optional[datetime] = None
    status: str
    error_message: Optional[str] = None
    valid_ids_copied: int = 0
    bytes_copied: int = 0
    failed_count: int = 0
    copy_duration_seconds: float = 0.0
    total_ids_found: Optional[int] = 0
    total_files_in_source: Optional[int] = 0
    
    # New ID tracking fields
    total_unique_ids: Optional[int] = 0
    already_copied_ids: Optional[int] = 0
    new_ids_to_copy: Optional[int] = 0
    newly_copied_ids: Optional[int] = 0

    class Config:
        orm_mode = True 