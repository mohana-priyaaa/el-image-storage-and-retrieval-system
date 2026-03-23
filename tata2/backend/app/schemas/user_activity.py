from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from datetime import datetime

class UserActivityCreate(BaseModel):
    activity_type: str  # 'search', 'download', 'report'
    search_type: Optional[str] = None  # 'EL Images', 'RFID', 'IVC Files'
    query: Optional[str] = None
    extracted_ids: Optional[List[str]] = None
    results_count: Optional[int] = None
    response_time: Optional[float] = None
    session_id: Optional[str] = None

class DownloadHistoryCreate(BaseModel):
    file_name: str
    file_size: Optional[str] = None
    search_type: Optional[str] = None
    extracted_ids: Optional[List[str]] = None
    download_url: Optional[str] = None
    download_duration: Optional[float] = None
    session_id: Optional[str] = None

class SearchSessionCreate(BaseModel):
    search_type: Optional[str] = None
    session_id: str

class UserActivityResponse(BaseModel):
    id: int
    user_id: int
    user_name: str
    activity_type: str
    search_type: Optional[str]
    query: Optional[str]
    extracted_ids: Optional[List[str]]
    results_count: Optional[int]
    response_time: Optional[float]
    ip_address: Optional[str]
    timestamp: datetime

    class Config:
        from_attributes = True

class DownloadHistoryResponse(BaseModel):
    id: int
    user_id: int
    user_name: str
    file_name: str
    file_size: Optional[str]
    search_type: Optional[str]
    extracted_ids: Optional[List[str]]
    download_url: Optional[str]
    download_duration: Optional[float]
    timestamp: datetime

    class Config:
        from_attributes = True

class SearchSessionResponse(BaseModel):
    id: int
    user_id: int
    user_name: str
    session_id: str
    search_type: Optional[str]
    total_searches: int
    total_downloads: int
    session_start: datetime
    session_end: Optional[datetime]
    is_active: bool

    class Config:
        from_attributes = True

class UserReportResponse(BaseModel):
    user_id: int
    user_name: str
    total_searches: int
    total_downloads: int
    search_breakdown: Dict[str, int]  # search_type -> count
    recent_activities: List[UserActivityResponse]
    recent_downloads: List[DownloadHistoryResponse]

class SystemAnalyticsResponse(BaseModel):
    total_users: int
    total_searches: int
    total_downloads: int
    searches_by_type: Dict[str, int]
    downloads_by_user: Dict[str, int]
    recent_activities: List[UserActivityResponse]
    top_users: List[Dict[str, Any]]
