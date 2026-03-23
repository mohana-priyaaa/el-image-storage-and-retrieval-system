from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..db.session import get_db
from ..models.user import User
from ..models.role import Role
from ..routers.machineconfigure import EL_Machine, RFID_Machine, IVC_Machine
from ..routers.usermanagement import AuditLog
import os
import socket
from datetime import datetime, timedelta
from concurrent.futures import ThreadPoolExecutor, as_completed
import threading
import time

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])

# Storage cache to avoid repeated calculations
_storage_cache = {}
_storage_cache_timeout = 60  # Cache storage for 60 seconds

def get_directory_size(path):
    """Calculate total size of directory in bytes with caching"""
    current_time = time.time()
    
    # Check cache first
    if path in _storage_cache:
        cached_size, cached_time = _storage_cache[path]
        if current_time - cached_time < _storage_cache_timeout:
            return cached_size
    
    total_size = 0
    try:
        if os.path.exists(path):
            # Use os.scandir for better performance
            with os.scandir(path) as entries:
                for entry in entries:
                    try:
                        if entry.is_file(follow_symlinks=False):
                            total_size += entry.stat().st_size
                        elif entry.is_dir(follow_symlinks=False):
                            total_size += get_directory_size_recursive(entry.path)
                    except (OSError, IOError):
                        continue
    except Exception:
        pass
    
    # Cache the result
    _storage_cache[path] = (total_size, current_time)
    return total_size

def get_directory_size_recursive(path):
    """Recursive helper for directory size calculation"""
    total_size = 0
    try:
        with os.scandir(path) as entries:
            for entry in entries:
                try:
                    if entry.is_file(follow_symlinks=False):
                        total_size += entry.stat().st_size
                    elif entry.is_dir(follow_symlinks=False):
                        total_size += get_directory_size_recursive(entry.path)
                except (OSError, IOError):
                    continue
    except Exception:
        pass
    return total_size

def bytes_to_gb(bytes_size):
    """Convert bytes to GB"""
    return round(bytes_size / (1024**3), 2)

# Connection cache to avoid repeated checks
_connection_cache = {}
_cache_lock = threading.Lock()
_cache_timeout = 30  # Cache results for 30 seconds

def check_machine_connection(ip_address, timeout=0.3):
    """Check if machine is reachable with caching"""
    current_time = time.time()
    
    # Check cache first
    with _cache_lock:
        if ip_address in _connection_cache:
            cached_result, cached_time = _connection_cache[ip_address]
            if current_time - cached_time < _cache_timeout:
                return cached_result
    
    # Perform actual check with reduced timeout
    try:
        sock = socket.create_connection((ip_address, 445), timeout=timeout)
        sock.close()
        result = True
    except Exception:
        result = False
    
    # Cache the result
    with _cache_lock:
        _connection_cache[ip_address] = (result, current_time)
    
    return result

def check_multiple_connections(machines, timeout=0.3, max_workers=10):
    """Check multiple machine connections in parallel"""
    if not machines:
        return []
    
    def check_single_machine(machine):
        is_connected = check_machine_connection(machine.ip_address, timeout)
        return machine, is_connected
    
    results = []
    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        # Submit all connection checks
        future_to_machine = {
            executor.submit(check_single_machine, machine): machine 
            for machine in machines
        }
        
        # Collect results as they complete
        for future in as_completed(future_to_machine, timeout=5):  # 5 second max wait
            try:
                machine, is_connected = future.result()
                results.append((machine, is_connected))
            except Exception as e:
                # If a connection check fails, assume disconnected
                machine = future_to_machine[future]
                results.append((machine, False))
    
    return results

@router.get("/summary")
def get_dashboard_summary(db: Session = Depends(get_db)):
    """Get comprehensive dashboard summary data"""
    
    # Total Users
    total_users = db.query(User).count()
    active_users = db.query(User).filter(User.is_active == True).count()
    
    # Total Machines (all types)
    el_machines = db.query(EL_Machine).all()
    rfid_machines = db.query(RFID_Machine).all()
    ivc_machines = db.query(IVC_Machine).all()
    
    all_machines = el_machines + rfid_machines + ivc_machines
    total_machines = len(all_machines)
    
    # Check machine connectivity in parallel
    connection_results = check_multiple_connections(all_machines)
    connected_machines = sum(1 for _, is_connected in connection_results if is_connected)
    failed_machines = total_machines - connected_machines
    
    # Storage calculation
    from ..utils.copy_utils import BASE_COPY_DIRECTORY
    storage_bytes = get_directory_size(BASE_COPY_DIRECTORY)
    storage_gb = bytes_to_gb(storage_bytes)
    
    # System Health calculation (based on machine connectivity and user activity)
    machine_health = (connected_machines / total_machines * 100) if total_machines > 0 else 100
    user_health = (active_users / total_users * 100) if total_users > 0 else 100
    
    # Simple system health average
    system_health = round((machine_health + user_health) / 2, 1)
    
    # Recent activity (users who logged in recently)
    recent_threshold = datetime.now() - timedelta(days=7)
    recent_active_users = db.query(User).filter(
        User.last_login >= recent_threshold,
        User.is_active == True
    ).count() if hasattr(User, 'last_login') else 0
    
    # Get recent audit logs (top 3 most recent)
    recent_audit_logs = db.query(AuditLog, User.username).join(
        User, AuditLog.user_id == User.id
    ).order_by(AuditLog.timestamp.desc()).limit(3).all()
    
    return {
        "users": {
            "total": total_users,
            "active": active_users,
            "recent_active": recent_active_users
        },
        "machines": {
            "total": total_machines,
            "connected": connected_machines,
            "failed": failed_machines,
            "by_type": {
                "el": len(el_machines),
                "rfid": len(rfid_machines),
                "ivc": len(ivc_machines)
            }
        },
        "storage": {
            "total_gb": storage_gb,
            "path": BASE_COPY_DIRECTORY
        },
        "system_health": {
            "overall": system_health,
            "machine_connectivity": round(machine_health, 1),
            "user_activity": round(user_health, 1)
        },
        "recent_activities": [
            {
                "id": audit_log.id,
                "user": username,
                "action": audit_log.action,
                "timestamp": audit_log.timestamp.isoformat(),
                "ip_address": audit_log.ip_address
            }
            for audit_log, username in recent_audit_logs
        ]
    }

@router.get("/machine-status")
def get_machine_status_summary(db: Session = Depends(get_db)):
    """Get detailed machine status for dashboard charts"""
    
    el_machines = db.query(EL_Machine).all()
    rfid_machines = db.query(RFID_Machine).all() 
    ivc_machines = db.query(IVC_Machine).all()
    
    all_machines = el_machines + rfid_machines + ivc_machines
    
    # Check all connections in parallel
    connection_results = check_multiple_connections(all_machines)
    
    # Create a mapping for quick lookup
    connection_status = {machine.ip_address: is_connected for machine, is_connected in connection_results}
    
    machine_status = []
    current_time = datetime.now().isoformat()
    
    # Build machine status list
    for machine_type, machines in [("EL", el_machines), ("RFID", rfid_machines), ("IVC", ivc_machines)]:
        for machine in machines:
            is_connected = connection_status.get(machine.ip_address, False)
            machine_status.append({
                "id": f"{machine_type}_{machine.id}",
                "name": machine.machine_name,
                "type": machine_type,
                "ip_address": machine.ip_address,
                "status": "active" if is_connected else "inactive",
                "last_checked": current_time
            })
    
    return machine_status

@router.get("/connectivity-trends")
def get_connectivity_trends(db: Session = Depends(get_db)):
    """Get machine connectivity trends for line chart"""
    
    # Get machines for trend calculation
    el_machines = db.query(EL_Machine).all()
    rfid_machines = db.query(RFID_Machine).all() 
    ivc_machines = db.query(IVC_Machine).all()
    
    all_machines = el_machines + rfid_machines + ivc_machines
    total_machines = len(all_machines)
    
    if total_machines == 0:
        return {
            "labels": [],
            "datasets": []
        }
    
    # Check current connectivity
    connection_results = check_multiple_connections(all_machines)
    current_connected = sum(1 for _, is_connected in connection_results if is_connected)
    current_connectivity = round((current_connected / total_machines) * 100, 1)
    
    # Generate mock historical data for demonstration
    # In a real implementation, you'd store historical connectivity data
    from datetime import datetime, timedelta
    
    # Generate last 7 days of data
    labels = []
    connectivity_data = []
    
    for i in range(7, 0, -1):
        date = datetime.now() - timedelta(days=i)
        labels.append(date.strftime("%m/%d"))
        
        # Simulate historical connectivity (in real app, fetch from database)
        # Add some variation around current connectivity
        import random
        variation = random.randint(-10, 10)
        historical_connectivity = max(0, min(100, current_connectivity + variation))
        connectivity_data.append(historical_connectivity)
    
    # Add today's data
    labels.append("Today")
    connectivity_data.append(current_connectivity)
    
    return {
        "labels": labels,
        "datasets": [
            {
                "label": "Machine Connectivity %",
                "data": connectivity_data,
                "borderColor": "#1890ff",
                "backgroundColor": "rgba(24, 144, 255, 0.1)",
                "tension": 0.4,
                "fill": True
            }
        ],
        "current_connectivity": current_connectivity,
        "total_machines": total_machines,
        "connected_machines": current_connected
    }

@router.post("/clear-cache")
def clear_dashboard_cache():
    """Clear all dashboard caches for fresh data"""
    global _connection_cache, _storage_cache
    
    with _cache_lock:
        _connection_cache.clear()
    
    _storage_cache.clear()
    
    return {"message": "Dashboard cache cleared successfully"}
