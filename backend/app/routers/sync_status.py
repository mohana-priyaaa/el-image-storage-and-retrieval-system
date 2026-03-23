from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..db.session import get_db
from sqlalchemy import text
from ..routers.machineconfigure import EL_Machine, RFID_Machine, IVC_Machine

router = APIRouter()

@router.get("/machine-sync-status/{machine_type}/")
def get_latest_machine_status(machine_type: str, db: Session = Depends(get_db)):
    # Get machine model based on type
    machine_model_map = {
        'el': EL_Machine,
        'rfid': RFID_Machine,
        'ivc': IVC_Machine
    }
    
    machine_model = machine_model_map.get(machine_type.lower())
    if not machine_model:
        raise HTTPException(status_code=400, detail="Invalid machine type")
    
    # Get all unique machine names that have copy status records AND still exist in machine table
    sql_query0 = text(f"""
        SELECT DISTINCT mcs.machine_name 
        FROM machines.machine_copy_status mcs
        JOIN machines.{machine_model.__tablename__} m ON mcs.machine_name = m.machine_name
        WHERE mcs.machine_type = :machine_type;
    """)
    
    all_machine_names = db.execute(
        sql_query0, {"machine_type": machine_type}
    ).scalars().all()
    
    result = []
    # Get the latest status for each machine (regardless of success/failure)
    sql_query = text("""
        SELECT machine_name, cycle_end_time, status, error_message, 
               valid_ids_copied, total_ids_found, total_files_in_source,
               total_unique_ids, already_copied_ids, new_ids_to_copy, 
               newly_copied_ids, failed_count
        FROM machines.machine_copy_status
        WHERE machine_name = :name
          AND machine_type = :type
        ORDER BY cycle_end_time DESC
        LIMIT 1;
    """)
    
    for name in all_machine_names:
        row = db.execute(sql_query, {"name": name, "type": machine_type}).first()
        if row:
            result.append({
                "machine_name": row._mapping["machine_name"],
                "cycle_end_time": row._mapping["cycle_end_time"],
                "status": row._mapping["status"],
                "error_message": row._mapping["error_message"],
                "valid_ids_copied": row._mapping["valid_ids_copied"],
                "total_ids_found": row._mapping["total_ids_found"],
                "total_files_in_source": row._mapping["total_files_in_source"],
                "total_unique_ids": row._mapping["total_unique_ids"],
                "already_copied_ids": row._mapping["already_copied_ids"],
                "new_ids_to_copy": row._mapping["new_ids_to_copy"],
                "newly_copied_ids": row._mapping["newly_copied_ids"],
                "failed_count": row._mapping["failed_count"]
            })
    
    if not result:
        raise HTTPException(status_code=404, detail="No copy status found for this machine type.")
    
    return result
