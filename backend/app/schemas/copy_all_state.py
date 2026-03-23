from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class CopyAllStateSchema(BaseModel):
    machine_type: str
    is_active: bool
    last_triggered: Optional[datetime]

    class Config:
        orm_mode = True 