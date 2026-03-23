from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Dict, Any
from ..db.session import get_db
from ..models.machine_status import MachineCopyStatus
from ..models.copy_all_state import CopyAllState # Import CopyAllState
from ..schemas.machine_status import MachineCopyStatusSchema
from ..routers.machineconfigure import EL_Machine, RFID_Machine, IVC_Machine
from ..models.user import User
from ..models.role import Role
from ..core.security import verify_password
import socket
from datetime import datetime
import pytz
import logging

# Configure logging
logger = logging.getLogger(__name__)

# IST timezone
IST = pytz.timezone('Asia/Kolkata')

def get_ist_now():
    """Get current time in IST"""
    return datetime.now(IST)
from ..utils.copy_utils import connect_and_copy_machine, BASE_COPY_DIRECTORY
import os
from pydantic import BaseModel
from ..services.scheduler_service import add_periodic_copy_job, remove_periodic_copy_job, get_scheduler_status
from ..services.minio_service import upload_files_to_minio

router = APIRouter(prefix="/api/machinestatus", tags=["Machine Status"])

# Helper to get model by type
MACHINE_MODEL_MAP = {
    'el': EL_Machine,
    'rfid': RFID_Machine,
    'ivc': IVC_Machine
}

# Schema for delete request
class DeleteLogsRequest(BaseModel):
    admin_password: str

def validate_admin_password(admin_password: str, db: Session) -> bool:
    """Validate admin password against superadmin user"""
    try:
        superadmin = db.query(User).join(Role).filter(
            Role.name == "superadmin",
            User.username == "superadmin"
        ).first()
        
        if not superadmin:
            return False
        
        return verify_password(admin_password, superadmin.password)
    except Exception as e:
        return False

# 1. Fetch all machines by type
@router.get("/{machine_type}")
def get_machines_by_type(machine_type: str, db: Session = Depends(get_db)):
    model = MACHINE_MODEL_MAP.get(machine_type.lower())
    if not model:
        raise HTTPException(status_code=400, detail="Invalid machine type")
    machines = db.query(model).all()
    # Return all fields including id and password
    return [m.__dict__ for m in machines]

# 2. Check connection for each machine (ping or socket connect)
@router.get("/check-connection/{machine_type}")
def check_connection(machine_type: str, db: Session = Depends(get_db)):
    model = MACHINE_MODEL_MAP.get(machine_type.lower())
    if not model:
        raise HTTPException(status_code=400, detail="Invalid machine type")
    machines = db.query(model).all()
    results = []
    for m in machines:
        ip = m.ip_address
        status = "failed"
        try:
            # Try to open a socket connection to port 445 (SMB)
            sock = socket.create_connection((ip, 445), timeout=2)
            sock.close()
            status = "connected"
        except Exception:
            status = "failed"
        results.append({
            "id": m.id,
            "machine_name": m.machine_name,
            "ip_address": ip,
            "status": status
        })
    return results

# 3. Copy status for each machine
@router.post("/copy-status/{machine_type}", response_model=MachineCopyStatusSchema)
def copy_status(machine_type: str, machine_id: int = Query(...), db: Session = Depends(get_db)):
    model = MACHINE_MODEL_MAP.get(machine_type.lower())
    if not model:
        raise HTTPException(status_code=400, detail="Invalid machine type")
    
    machine = db.query(model).filter(model.id == machine_id).first()
    if not machine:
        raise HTTPException(status_code=404, detail="Machine not found")
    
    # Check if machine is active
    if not getattr(machine, 'is_active', True):
        raise HTTPException(status_code=400, detail="Machine is not active")
    
    # Create base directory if it doesn't exist
    os.makedirs(BASE_COPY_DIRECTORY, exist_ok=True)
    
    start_time = datetime.now()
    
    try:
        # Use appropriate mode for each machine type
        if machine_type.lower() == 'el':
            connected, copy_success, copy_stats = connect_and_copy_machine(machine, el_mode=True)
        elif machine_type.lower() == 'rfid':
            connected, copy_success, copy_stats = connect_and_copy_machine(machine, rfid_mode=True)
        elif machine_type.lower() == 'ivc':
            connected, copy_success, copy_stats = connect_and_copy_machine(machine, ivc_mode=True)
        else:
            connected, copy_success, copy_stats = connect_and_copy_machine(machine)
        
        if not connected:
            status = 'connection_failed'
            error_message = copy_stats.get('connection_error', 'Failed to connect to network share')
        elif copy_success:
            status = 'copied'
            error_message = None
            # Update last_copied_on timestamp if present
            if hasattr(machine, 'last_copied_on'):
                machine.last_copied_on = datetime.now()
                db.commit()
        else:
            status = 'copy_failed'
            error_message = copy_stats.get('error', 'Copy operation failed')
            
    except Exception as e:
        status = 'error'
        error_message = str(e)
        copy_stats = {'success': False, 'error': str(e)}
    
    end_time = datetime.now()
    
    # Insert status row with enhanced ID tracking
    valid_ids_copied = copy_stats.get('file_count', 0)
    total_ids_found = copy_stats.get('total_ids_found', 0)
    total_files_in_source = copy_stats.get('total_files_in_source', 0)
    total_unique_ids = copy_stats.get('total_unique_ids', 0)
    already_copied_ids = copy_stats.get('already_copied_ids', 0)
    new_ids_to_copy = copy_stats.get('new_ids_to_copy', 0)
    newly_copied_ids = copy_stats.get('newly_copied_ids', 0)
    
    print(f"[API DEBUG] Individual Machine Copy - {machine.machine_name}")
    print(f"[API DEBUG] - valid_ids_copied (file_count): {valid_ids_copied}")
    print(f"[API DEBUG] - total_ids_found (valid files): {total_ids_found}")
    print(f"[API DEBUG] - total_files_in_source (new files, excluding already copied): {total_files_in_source}")
    print(f"[API DEBUG] - total_unique_ids: {total_unique_ids}")
    print(f"[API DEBUG] - already_copied_ids: {already_copied_ids}")
    print(f"[API DEBUG] - new_ids_to_copy: {new_ids_to_copy}")
    print(f"[API DEBUG] - newly_copied_ids: {newly_copied_ids}")
    print(f"[API DEBUG] - failed_count: {len(copy_stats.get('failed_files', [])) if 'failed_files' in copy_stats else 0}")
    
    copy_status_record = MachineCopyStatus(
        machine_id=machine.id,
        machine_type=machine_type.lower(),
        machine_name=machine.machine_name,
        cycle_start_time=start_time,
        cycle_end_time=end_time,
        status=status,
        error_message=error_message,
        valid_ids_copied=valid_ids_copied,
        bytes_copied=copy_stats.get('copied_size', 0),
        failed_count=len(copy_stats.get('failed_files', [])) if 'failed_files' in copy_stats else 0,
        total_ids_found=total_ids_found,
        total_files_in_source=total_files_in_source,
        total_unique_ids=total_unique_ids,
        already_copied_ids=already_copied_ids,
        new_ids_to_copy=new_ids_to_copy,
        newly_copied_ids=newly_copied_ids,
        copy_duration_seconds=(end_time - start_time).total_seconds()
    )
    
    db.add(copy_status_record)
    db.commit()
    db.refresh(copy_status_record)
    
    return copy_status_record

# 4. Summary endpoint
@router.get("/copy-status/{machine_type}", response_model=List[MachineCopyStatusSchema])
def get_copy_status(machine_type: str, machine_id: int = Query(None), db: Session = Depends(get_db)):
    query = db.query(MachineCopyStatus).filter(MachineCopyStatus.machine_type == machine_type.lower())
    if machine_id is not None:
        query = query.filter(MachineCopyStatus.machine_id == machine_id)
    statuses = query.order_by(MachineCopyStatus.cycle_end_time.desc()).all()
    return statuses

@router.post("/copy-all/{machine_type}", response_model=List[MachineCopyStatusSchema])
def copy_all_machines(machine_type: str, db: Session = Depends(get_db)):
    model = MACHINE_MODEL_MAP.get(machine_type.lower())
    if not model:
        raise HTTPException(status_code=400, detail="Invalid machine type")
    machines = db.query(model).all()
    results = []
    for machine in machines:
        if not getattr(machine, 'is_active', True):
            # Inactive machines should be recorded as failed, not skipped
            result = MachineCopyStatus(
                machine_id=machine.id,
                machine_type=machine_type.lower(),
                machine_name=machine.machine_name,
                cycle_start_time=None,
                cycle_end_time=None,
                status='failed',
                error_message='Machine is not active',
                valid_ids_copied=0,
                bytes_copied=0,
                failed_count=0,
                total_ids_found=0,
                total_files_in_source=0,
                copy_duration_seconds=0
            )
            db.add(result)
            db.commit()
            db.refresh(result)
            results.append(result)
            continue
        os.makedirs(BASE_COPY_DIRECTORY, exist_ok=True)
        start_time = datetime.now()
        try:
            if machine_type.lower() == 'el':
                connected, copy_success, copy_stats = connect_and_copy_machine(machine, el_mode=True)
            elif machine_type.lower() == 'rfid':
                connected, copy_success, copy_stats = connect_and_copy_machine(machine, rfid_mode=True)
            elif machine_type.lower() == 'ivc':
                connected, copy_success, copy_stats = connect_and_copy_machine(machine, ivc_mode=True)
            else:
                connected, copy_success, copy_stats = connect_and_copy_machine(machine)
            if not connected:
                status = 'connection_failed'
                error_message = copy_stats.get('connection_error', 'Failed to connect to network share')
            elif copy_success:
                status = 'copied'
                error_message = None
                if hasattr(machine, 'last_copied_on'):
                    machine.last_copied_on = datetime.now()
                    db.commit()
            else:
                status = 'copy_failed'
                error_message = copy_stats.get('error', 'Copy operation failed')
        except Exception as e:
            status = 'error'
            error_message = str(e)
            copy_stats = {'success': False, 'error': str(e)}
        end_time = datetime.now()
        
        # Debug logging for copy-all with enhanced ID tracking
        valid_ids_copied = copy_stats.get('file_count', 0)
        total_ids_found = copy_stats.get('total_ids_found', 0)
        total_files_in_source = copy_stats.get('total_files_in_source', 0)
        total_unique_ids = copy_stats.get('total_unique_ids', 0)
        already_copied_ids = copy_stats.get('already_copied_ids', 0)
        new_ids_to_copy = copy_stats.get('new_ids_to_copy', 0)
        newly_copied_ids = copy_stats.get('newly_copied_ids', 0)
        
        print(f"[COPY-ALL DEBUG] Machine: {machine.machine_name}")
        print(f"[COPY-ALL DEBUG] - valid_ids_copied (file_count): {valid_ids_copied}")
        print(f"[COPY-ALL DEBUG] - total_ids_found (valid files): {total_ids_found}")
        print(f"[COPY-ALL DEBUG] - total_files_in_source (new files, excluding already copied): {total_files_in_source}")
        print(f"[COPY-ALL DEBUG] - total_unique_ids: {total_unique_ids}")
        print(f"[COPY-ALL DEBUG] - already_copied_ids: {already_copied_ids}")
        print(f"[COPY-ALL DEBUG] - new_ids_to_copy: {new_ids_to_copy}")
        print(f"[COPY-ALL DEBUG] - newly_copied_ids: {newly_copied_ids}")
        print(f"[COPY-ALL DEBUG] - failed_count: {len(copy_stats.get('failed_files', [])) if 'failed_files' in copy_stats else 0}")
        
        copy_status_record = MachineCopyStatus(
            machine_id=machine.id,
            machine_type=machine_type.lower(),
            machine_name=machine.machine_name,
            cycle_start_time=start_time,
            cycle_end_time=end_time,
            status=status,
            error_message=error_message,
            valid_ids_copied=valid_ids_copied,
            bytes_copied=copy_stats.get('copied_size', 0),
            failed_count=len(copy_stats.get('failed_files', [])) if 'failed_files' in copy_stats else 0,
            total_ids_found=total_ids_found,
            total_files_in_source=total_files_in_source,
            total_unique_ids=total_unique_ids,
            already_copied_ids=already_copied_ids,
            new_ids_to_copy=new_ids_to_copy,
            newly_copied_ids=newly_copied_ids,
            copy_duration_seconds=(end_time - start_time).total_seconds()
        )
        db.add(copy_status_record)
        db.commit()
        db.refresh(copy_status_record)
        results.append(copy_status_record)

    # After copying, update the last_triggered timestamp
    state = db.query(CopyAllState).filter_by(machine_type=machine_type.lower()).first()
    if state:
        state.last_triggered = datetime.now()
        db.commit()
        
    return results

@router.get("/summary/{machine_type}")
def get_summary(machine_type: str, db: Session = Depends(get_db)):
    model = MACHINE_MODEL_MAP.get(machine_type.lower())
    if not model:
        raise HTTPException(status_code=400, detail="Invalid machine type")
    total = db.query(model).count()
    connected = 0
    failed = 0
    # Check connection for each machine
    machines = db.query(model).all()
    for m in machines:
        ip = m.ip_address
        try:
            sock = socket.create_connection((ip, 445), timeout=2)
            sock.close()
            connected += 1
        except Exception:
            failed += 1
    # Copy status summary
    statuses = db.query(MachineCopyStatus).filter(MachineCopyStatus.machine_type == machine_type.lower()).all()
    copied = sum(1 for s in statuses if s.status == 'copied')
    not_copied = sum(1 for s in statuses if s.status != 'copied')
    last_copy = max((s.cycle_end_time for s in statuses if s.cycle_end_time), default=None)
    return {
        "total_machines": total,
        "connected": connected,
        "failed": failed,
        "copied": copied,
        "not_copied": not_copied,
        "last_copy_time": last_copy
    } 

@router.delete("/copy-status/{machine_type}")
def delete_copy_status(machine_type: str, request: DeleteLogsRequest, db: Session = Depends(get_db)):
    # Validate superadmin password
    if not validate_admin_password(request.admin_password, db):
        raise HTTPException(status_code=403, detail="Invalid admin password")
    
    deleted = db.query(MachineCopyStatus).filter(MachineCopyStatus.machine_type == machine_type.lower()).delete()
    db.commit()
    return {"deleted": deleted, "message": f"Successfully deleted {deleted} log records"}

# Scheduler control endpoints
@router.post("/scheduler/start/{machine_type}")
def start_periodic_copy(machine_type: str, db: Session = Depends(get_db)):
    """Start periodic copy for a specific machine type"""
    model = MACHINE_MODEL_MAP.get(machine_type.lower())
    if not model:
        raise HTTPException(status_code=400, detail="Invalid machine type")
    
    # Update or create copy-all state
    copy_state = db.query(CopyAllState).filter(
        CopyAllState.machine_type == machine_type.lower()
    ).first()
    
    if not copy_state:
        copy_state = CopyAllState(
            machine_type=machine_type.lower(),
            is_active=True,
            last_triggered=get_ist_now()
        )
        db.add(copy_state)
    else:
        copy_state.is_active = True
        copy_state.last_triggered = get_ist_now()
    
    db.commit()
    
    # Add scheduler job
    add_periodic_copy_job(machine_type.lower())
    
    return {
        "message": f"Periodic copy started for {machine_type} machines",
        "machine_type": machine_type.lower(),
        "is_active": True,
        "interval": "1 hour"
    }

@router.post("/scheduler/stop/{machine_type}")
def stop_periodic_copy(machine_type: str, db: Session = Depends(get_db)):
    """Stop periodic copy for a specific machine type"""
    model = MACHINE_MODEL_MAP.get(machine_type.lower())
    if not model:
        raise HTTPException(status_code=400, detail="Invalid machine type")
    
    # Update copy-all state
    copy_state = db.query(CopyAllState).filter(
        CopyAllState.machine_type == machine_type.lower()
    ).first()
    
    if copy_state:
        copy_state.is_active = False
        db.commit()
    
    # Remove scheduler job
    remove_periodic_copy_job(machine_type.lower())
    
    return {
        "message": f"Periodic copy stopped for {machine_type} machines",
        "machine_type": machine_type.lower(),
        "is_active": False
    }

@router.get("/scheduler/status")
def get_scheduler_status_endpoint():
    """Get the current status of the scheduler"""
    status = get_scheduler_status()
    
    # Add more detailed information
    detailed_status = {
        **status,
        "timestamp": datetime.now().isoformat(),
        "detailed_jobs": []
    }
    
    for job in status.get('jobs', []):
        detailed_job = {
            **job,
            "next_run_in_seconds": None
        }
        
        if job.get('next_run_time'):
            next_run = datetime.fromisoformat(job['next_run_time'].replace('Z', '+00:00'))
            now = datetime.now(next_run.tzinfo)
            detailed_job['next_run_in_seconds'] = int((next_run - now).total_seconds())
        
        detailed_status['detailed_jobs'].append(detailed_job)
    
    return detailed_status

@router.get("/scheduler/status/{machine_type}")
def get_machine_type_scheduler_status(machine_type: str, db: Session = Depends(get_db)):
    """Get scheduler status for a specific machine type"""
    model = MACHINE_MODEL_MAP.get(machine_type.lower())
    if not model:
        raise HTTPException(status_code=400, detail="Invalid machine type")
    
    # Get copy-all state
    copy_state = db.query(CopyAllState).filter(
        CopyAllState.machine_type == machine_type.lower()
    ).first()
    
    # Get scheduler status
    scheduler_status = get_scheduler_status()
    job_id = f"periodic_copy_{machine_type.lower()}"
    
    job_info = None
    for job in scheduler_status.get('jobs', []):
        if job['id'] == job_id:
            job_info = job
            break
    
    return {
        "machine_type": machine_type.lower(),
        "is_active": copy_state.is_active if copy_state else False,
        "last_triggered": copy_state.last_triggered if copy_state else None,
        "scheduler_running": scheduler_status.get('running', False),
        "job_info": job_info
    }

@router.post("/scheduler/test/{machine_type}")
def test_scheduler_job(machine_type: str):
    """Test endpoint to manually trigger the scheduler job"""
    from ..services.scheduler_service import periodic_copy_job
    
    try:
        # Manually call the periodic copy job function
        periodic_copy_job(machine_type.lower())
        return {
            "message": f"Manually triggered periodic copy job for {machine_type}",
            "success": True
        }
    except Exception as e:
        return {
            "message": f"Error triggering job: {str(e)}",
            "success": False
        }

@router.post("/upload-minio/{machine_type}")
def upload_to_minio(machine_type: str):
    """
    Endpoint to manually trigger MinIO upload for a specific machine type
    This will upload files from the local folder to MinIO and insert metadata
    """
    try:
        logger.info(f"🚀 Manual MinIO upload triggered for {machine_type}")
        
        # Call the MinIO upload function
        result = upload_files_to_minio(machine_type.lower())
        
        if result["success"]:
            return {
                "message": f"MinIO upload completed successfully for {machine_type}",
                "success": True,
                "uploaded_count": result["uploaded_count"],
                "skipped_count": result["skipped_count"],
                "error_count": result["error_count"],
                "machine_type": result["machine_type"]
            }
        else:
            return {
                "message": f"MinIO upload failed for {machine_type}: {result['error']}",
                "success": False,
                "error": result["error"],
                "machine_type": result["machine_type"]
            }
            
    except Exception as e:
        logger.error(f"❌ MinIO upload endpoint error for {machine_type}: {e}")
        return {
            "message": f"Error in MinIO upload endpoint: {str(e)}",
            "success": False,
            "error": str(e),
            "machine_type": machine_type
        } 