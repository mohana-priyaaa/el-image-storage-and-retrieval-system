from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..db.session import get_db
from ..models.copy_all_state import CopyAllState
from ..schemas.copy_all_state import CopyAllStateSchema
from datetime import datetime

router = APIRouter()

@router.get("/copy-all-state/{machine_type}", response_model=CopyAllStateSchema)
def get_copy_all_state(machine_type: str, db: Session = Depends(get_db)):
    state = db.query(CopyAllState).filter_by(machine_type=machine_type).first()
    if not state:
        # Create default if not exists
        state = CopyAllState(machine_type=machine_type, is_active=False)
        db.add(state)
        db.commit()
        db.refresh(state)
    return state

@router.post("/copy-all-state/{machine_type}", response_model=CopyAllStateSchema)
def set_copy_all_state(machine_type: str, is_active: bool, db: Session = Depends(get_db)):
    state = db.query(CopyAllState).filter_by(machine_type=machine_type).first()
    if not state:
        state = CopyAllState(
            machine_type=machine_type,
            is_active=is_active,
            last_triggered=datetime.now() if is_active else None
        )
        db.add(state)
    else:
        state.is_active = is_active
        # Only update last_triggered when activating
        if is_active:
            state.last_triggered = datetime.now()
    db.commit()
    db.refresh(state)
    return state 