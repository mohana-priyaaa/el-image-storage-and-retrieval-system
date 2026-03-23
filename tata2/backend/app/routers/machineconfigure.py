from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from typing import List, Optional
from ..db.session import get_db
from pydantic import BaseModel, Field, IPvAnyAddress
from datetime import datetime
from sqlalchemy import Column, Integer, String, Boolean, DateTime
from ..db.base import Base
from ..core.security import verify_password, get_current_user
from ..models.user import User
from ..models.role import Role
# Import AuditLog and log_audit from usermanagement to avoid duplicate table definition
from .usermanagement import log_audit

router = APIRouter(prefix="/api/machineconfigure", tags=["Machine Management"])

def validate_admin_password(admin_password: str, db: Session) -> bool:
    """Validate admin password against superadmin user"""
    superadmin = db.query(User).join(Role).filter(
        Role.name == "superadmin",
        User.username == "superadmin"
    ).first()
    
    if not superadmin:
        return False
    
    return verify_password(admin_password, superadmin.password)

# SQLAlchemy Models
class EL_Machine(Base):
    __tablename__ = "el_machines"
    __table_args__ = {"schema": "machines"}
    id = Column(Integer, primary_key=True, index=True)
    machine_name = Column(String, unique=True, nullable=False)
    network_path = Column(String, nullable=False)
    ip_address = Column(String, nullable=False)  # Store as string for compatibility
    login_name = Column(String)
    password = Column(String)
    machine_type = Column(String)
    is_active = Column(Boolean, default=True)
    last_copied_on = Column(DateTime)
    configured_year = Column(Integer)

class RFID_Machine(Base):
    __tablename__ = "rfid_machines"
    __table_args__ = {"schema": "machines"}
    id = Column(Integer, primary_key=True, index=True)
    machine_name = Column(String, unique=True, nullable=False)
    network_path = Column(String, nullable=False)
    ip_address = Column(String, nullable=False)
    login_name = Column(String)
    password = Column(String)
    is_active = Column(Boolean, default=True)
    last_copied_on = Column(DateTime)
    configured_year = Column(Integer)

class IVC_Machine(Base):
    __tablename__ = "ivc_machines"
    __table_args__ = {"schema": "machines"}
    id = Column(Integer, primary_key=True, index=True)
    machine_name = Column(String, unique=True, nullable=False)
    network_path = Column(String, nullable=False)
    ip_address = Column(String, nullable=False)
    login_name = Column(String)
    password = Column(String)
    is_active = Column(Boolean, default=True)
    last_copied_on = Column(DateTime)
    configured_year = Column(Integer)

# Pydantic Schemas
class MachineBase(BaseModel):
    machine_name: str
    network_path: str
    ip_address: IPvAnyAddress
    login_name: Optional[str] = None
    password: Optional[str] = None
    is_active: Optional[bool] = True
    last_copied_on: Optional[datetime] = None
    configured_year: Optional[int] = None

class EL_MachineCreate(MachineBase):
    machine_type: Optional[str] = None

class EL_MachineOut(EL_MachineCreate):
    id: int
    class Config:
        from_attributes = True

class RFID_MachineCreate(MachineBase):
    pass

class RFID_MachineOut(RFID_MachineCreate):
    id: int
    class Config:
        from_attributes = True

class IVC_MachineCreate(MachineBase):
    pass

class IVC_MachineOut(IVC_MachineCreate):
    id: int
    class Config:
        from_attributes = True

# CRUD Endpoints for EL Machines
@router.post("/el", response_model=EL_MachineOut)
def create_el_machine(
    machine: EL_MachineCreate, 
    request: Request,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    data = machine.model_dump(exclude_unset=True)
    data['ip_address'] = str(data['ip_address'])
    db_machine = EL_Machine(**data)
    db.add(db_machine)
    db.commit()
    db.refresh(db_machine)
    
    # Log audit event
    user_id = current_user.get("user_id") or current_user.get("id", 1)
    ip_address = request.client.host if request.client else None
    log_audit(db, int(user_id), f"created EL machine '{db_machine.machine_name}'", ip_address)
    
    return db_machine

@router.get("/el", response_model=List[EL_MachineOut])
def list_el_machines(db: Session = Depends(get_db)):
    return db.query(EL_Machine).all()

@router.get("/el/{machine_id}", response_model=EL_MachineOut)
def get_el_machine(machine_id: int, db: Session = Depends(get_db)):
    machine = db.query(EL_Machine).filter(EL_Machine.id == machine_id).first()
    if not machine:
        raise HTTPException(status_code=404, detail="EL Machine not found")
    return machine

@router.put("/el/{machine_id}", response_model=EL_MachineOut)
def update_el_machine(
    machine_id: int, 
    machine: EL_MachineCreate, 
    request: Request,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    db_machine = db.query(EL_Machine).filter(EL_Machine.id == machine_id).first()
    if not db_machine:
        raise HTTPException(status_code=404, detail="EL Machine not found")
    machine_name = db_machine.machine_name
    data = machine.model_dump(exclude_unset=True)
    data['ip_address'] = str(data['ip_address'])
    for key, value in data.items():
        setattr(db_machine, key, value)
    db.commit()
    db.refresh(db_machine)
    
    # Log audit event
    user_id = current_user.get("user_id") or current_user.get("id", 1)
    ip_address = request.client.host if request.client else None
    log_audit(db, int(user_id), f"updated EL machine '{machine_name}'", ip_address)
    
    return db_machine

class DeleteMachineRequest(BaseModel):
    adminPassword: str

@router.delete("/el/{machine_id}", status_code=200)
def delete_el_machine(
    machine_id: int, 
    request_body: DeleteMachineRequest, 
    request: Request,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    # Validate admin password
    if not validate_admin_password(request_body.adminPassword, db):
        raise HTTPException(status_code=403, detail="Invalid admin password")
    
    db_machine = db.query(EL_Machine).filter(EL_Machine.id == machine_id).first()
    if not db_machine:
        raise HTTPException(status_code=404, detail="EL Machine not found")
    machine_name = db_machine.machine_name
    path = db_machine.network_path
    db.delete(db_machine)
    db.commit()
    
    # Log audit event
    user_id = current_user.get("user_id") or current_user.get("id", 1)
    ip_address = request.client.host if request.client else None
    log_audit(db, int(user_id), f"deleted EL machine '{machine_name}'", ip_address)
    
    return {"message": f"Machine {path} deleted"}

# CRUD Endpoints for RFID Machines
@router.post("/rfid", response_model=RFID_MachineOut)
def create_rfid_machine(
    machine: RFID_MachineCreate, 
    request: Request,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    data = machine.model_dump(exclude_unset=True)
    data['ip_address'] = str(data['ip_address'])
    db_machine = RFID_Machine(**data)
    db.add(db_machine)
    db.commit()
    db.refresh(db_machine)
    
    # Log audit event
    user_id = current_user.get("user_id") or current_user.get("id", 1)
    ip_address = request.client.host if request.client else None
    log_audit(db, int(user_id), f"created RFID machine '{db_machine.machine_name}'", ip_address)
    
    return db_machine

@router.get("/rfid", response_model=List[RFID_MachineOut])
def list_rfid_machines(db: Session = Depends(get_db)):
    return db.query(RFID_Machine).all()

@router.get("/rfid/{machine_id}", response_model=RFID_MachineOut)
def get_rfid_machine(machine_id: int, db: Session = Depends(get_db)):
    machine = db.query(RFID_Machine).filter(RFID_Machine.id == machine_id).first()
    if not machine:
        raise HTTPException(status_code=404, detail="RFID Machine not found")
    return machine

@router.put("/rfid/{machine_id}", response_model=RFID_MachineOut)
def update_rfid_machine(
    machine_id: int, 
    machine: RFID_MachineCreate, 
    request: Request,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    db_machine = db.query(RFID_Machine).filter(RFID_Machine.id == machine_id).first()
    if not db_machine:
        raise HTTPException(status_code=404, detail="RFID Machine not found")
    machine_name = db_machine.machine_name
    data = machine.model_dump(exclude_unset=True)
    data['ip_address'] = str(data['ip_address'])
    for key, value in data.items():
        setattr(db_machine, key, value)
    db.commit()
    db.refresh(db_machine)
    
    # Log audit event
    user_id = current_user.get("user_id") or current_user.get("id", 1)
    ip_address = request.client.host if request.client else None
    log_audit(db, int(user_id), f"updated RFID machine '{machine_name}'", ip_address)
    
    return db_machine

@router.delete("/rfid/{machine_id}", status_code=200)
def delete_rfid_machine(
    machine_id: int, 
    request_body: DeleteMachineRequest, 
    request: Request,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    # Validate admin password
    if not validate_admin_password(request_body.adminPassword, db):
        raise HTTPException(status_code=403, detail="Invalid admin password")
    
    db_machine = db.query(RFID_Machine).filter(RFID_Machine.id == machine_id).first()
    if not db_machine:
        raise HTTPException(status_code=404, detail="RFID Machine not found")
    machine_name = db_machine.machine_name
    path = db_machine.network_path
    db.delete(db_machine)
    db.commit()
    
    # Log audit event
    user_id = current_user.get("user_id") or current_user.get("id", 1)
    ip_address = request.client.host if request.client else None
    log_audit(db, int(user_id), f"deleted RFID machine '{machine_name}'", ip_address)
    
    return {"message": f"Machine {path} deleted"}

# CRUD Endpoints for IVC Machines
@router.post("/ivc", response_model=IVC_MachineOut)
def create_ivc_machine(
    machine: IVC_MachineCreate, 
    request: Request,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    data = machine.model_dump(exclude_unset=True)
    data['ip_address'] = str(data['ip_address'])
    db_machine = IVC_Machine(**data)
    db.add(db_machine)
    db.commit()
    db.refresh(db_machine)
    
    # Log audit event
    user_id = current_user.get("user_id") or current_user.get("id", 1)
    ip_address = request.client.host if request.client else None
    log_audit(db, int(user_id), f"created IVC machine '{db_machine.machine_name}'", ip_address)
    
    return db_machine

@router.get("/ivc", response_model=List[IVC_MachineOut])
def list_ivc_machines(db: Session = Depends(get_db)):
    return db.query(IVC_Machine).all()

@router.get("/ivc/{machine_id}", response_model=IVC_MachineOut)
def get_ivc_machine(machine_id: int, db: Session = Depends(get_db)):
    machine = db.query(IVC_Machine).filter(IVC_Machine.id == machine_id).first()
    if not machine:
        raise HTTPException(status_code=404, detail="IVC Machine not found")
    return machine

@router.put("/ivc/{machine_id}", response_model=IVC_MachineOut)
def update_ivc_machine(
    machine_id: int, 
    machine: IVC_MachineCreate, 
    request: Request,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    db_machine = db.query(IVC_Machine).filter(IVC_Machine.id == machine_id).first()
    if not db_machine:
        raise HTTPException(status_code=404, detail="IVC Machine not found")
    machine_name = db_machine.machine_name
    data = machine.model_dump(exclude_unset=True)
    data['ip_address'] = str(data['ip_address'])
    for key, value in data.items():
        setattr(db_machine, key, value)
    db.commit()
    db.refresh(db_machine)
    
    # Log audit event
    user_id = current_user.get("user_id") or current_user.get("id", 1)
    ip_address = request.client.host if request.client else None
    log_audit(db, int(user_id), f"updated IVC machine '{machine_name}'", ip_address)
    
    return db_machine

@router.delete("/ivc/{machine_id}", status_code=200)
def delete_ivc_machine(
    machine_id: int, 
    request_body: DeleteMachineRequest, 
    request: Request,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    # Validate admin password
    if not validate_admin_password(request_body.adminPassword, db):
        raise HTTPException(status_code=403, detail="Invalid admin password")
    
    db_machine = db.query(IVC_Machine).filter(IVC_Machine.id == machine_id).first()
    if not db_machine:
        raise HTTPException(status_code=404, detail="IVC Machine not found")
    machine_name = db_machine.machine_name
    path = db_machine.network_path
    db.delete(db_machine)
    db.commit()
    
    # Log audit event
    user_id = current_user.get("user_id") or current_user.get("id", 1)
    ip_address = request.client.host if request.client else None
    log_audit(db, int(user_id), f"deleted IVC machine '{machine_name}'", ip_address)
    
    return {"message": f"Machine {path} deleted"} 