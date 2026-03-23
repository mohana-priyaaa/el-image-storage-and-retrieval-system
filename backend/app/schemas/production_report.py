from pydantic import BaseModel
from datetime import datetime, date
from typing import Optional, List

class ProductionReportBase(BaseModel):
    report_date: datetime
    machine_type: str
    production_line: str
    total_images_processed: int = 0
    total_valid_ids: int = 0
    total_failed_count: int = 0
    total_bytes_processed: float = 0.0
    average_processing_time: float = 0.0

class ProductionReportCreate(ProductionReportBase):
    pass

class ProductionReportResponse(ProductionReportBase):
    id: int
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        orm_mode = True

class ProductionSummaryRequest(BaseModel):
    start_date: date
    end_date: date
    machine_type: Optional[str] = None
    production_line: Optional[str] = None

class ProductionSummaryResponse(BaseModel):
    total_images_processed: int
    total_valid_ids: int
    total_failed_count: int
    total_bytes_processed: float
    success_rate: float
    reports: List[ProductionReportResponse]

class ChartDataPoint(BaseModel):
    date: str
    value: int
    machine_type: str

class ProductionChartResponse(BaseModel):
    chart_data: List[ChartDataPoint]
    summary: dict
