from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func, and_, distinct
from datetime import datetime, date, timedelta
from typing import Optional, List
from ..db.session import get_db
from ..models.machine_status import MachineCopyStatus
from ..models.production_report import ProductionReport
from ..schemas.production_report import (
    ProductionSummaryRequest, 
    ProductionSummaryResponse, 
    ProductionReportResponse,
    ProductionChartResponse,
    ChartDataPoint
)
from ..routers.machineconfigure import EL_Machine, RFID_Machine, IVC_Machine

router = APIRouter(prefix="/api/reports", tags=["Reports"])

def get_machine_name_by_id_and_type(db: Session, machine_id: int, machine_type: str):
    """Get machine name by ID and type"""
    if machine_type.lower() == 'el':
        machine = db.query(EL_Machine).filter(EL_Machine.id == machine_id).first()
    elif machine_type.lower() == 'rfid':
        machine = db.query(RFID_Machine).filter(RFID_Machine.id == machine_id).first()
    elif machine_type.lower() == 'ivc':
        machine = db.query(IVC_Machine).filter(IVC_Machine.id == machine_id).first()
    else:
        return f"Unknown_{machine_id}"
    
    return machine.machine_name if machine else f"{machine_type.upper()}_{machine_id}"

@router.get("/production-summary")
def get_production_summary(
    start_date: date = Query(..., description="Start date for report"),
    end_date: date = Query(..., description="End date for report"),
    machine_type: Optional[str] = Query(None, description="Filter by machine type (el, rfid, ivc)"),
    production_line: Optional[str] = Query(None, description="Filter by production line"),
    db: Session = Depends(get_db)
):
    """Get production summary for specified date range and filters"""
    
    # Convert dates to datetime for comparison
    start_datetime = datetime.combine(start_date, datetime.min.time())
    end_datetime = datetime.combine(end_date, datetime.max.time())
    
    # Get machine model based on type
    machine_model_map = {
        'el': EL_Machine,
        'rfid': RFID_Machine,
        'ivc': IVC_Machine
    }
    
    # Build query with proper joins to ensure only existing machines are included
    if machine_type:
        machine_model = machine_model_map.get(machine_type.lower())
        if not machine_model:
            return ProductionSummaryResponse(
                total_images_processed=0,
                total_valid_ids=0,
                total_failed_count=0,
                total_bytes_processed=0.0,
                success_rate=0.0,
                daily_reports=[],
                summary={
                    'total_days': 0,
                    'total_machines': 0,
                    'average_daily_processing': 0.0,
                    'average_success_rate': 0.0
                }
            )
        
        query = db.query(MachineCopyStatus).join(
            machine_model, MachineCopyStatus.machine_name == machine_model.machine_name
        ).filter(
            and_(
                MachineCopyStatus.cycle_start_time >= start_datetime,
                MachineCopyStatus.cycle_start_time <= end_datetime
            )
        )
        
        query = query.filter(MachineCopyStatus.machine_type == machine_type.lower())
        
        if production_line:
            query = query.filter(MachineCopyStatus.machine_name == production_line)
        
        records = query.all()
    else:
        # For all machine types, we need to handle each type separately
        all_records = []
        
        for mt, model in machine_model_map.items():
            mt_query = db.query(MachineCopyStatus).join(
                model, MachineCopyStatus.machine_name == model.machine_name
            ).filter(
                and_(
                    MachineCopyStatus.cycle_start_time >= start_datetime,
                    MachineCopyStatus.cycle_start_time <= end_datetime
                )
            )
            
            mt_query = mt_query.filter(MachineCopyStatus.machine_type == mt)
            
            if production_line:
                mt_query = mt_query.filter(MachineCopyStatus.machine_name == production_line)
            
            all_records.extend(mt_query.all())
        
        records = all_records
    
    # Calculate totals
    total_images_processed = sum(r.valid_ids_copied or 0 for r in records)
    total_valid_ids = sum(r.valid_ids_copied or 0 for r in records)
    total_failed_count = sum(r.failed_count or 0 for r in records)
    total_bytes_processed = sum(r.bytes_copied or 0 for r in records)
    
    # Calculate success rate
    success_rate = (total_valid_ids / total_images_processed * 100) if total_images_processed > 0 else 0
    
    # Group by date and machine for detailed breakdown
    daily_reports = {}
    for record in records:
        if not record.cycle_start_time:
            continue
            
        report_date = record.cycle_start_time.date()
        key = f"{report_date}_{record.machine_type}_{record.machine_name}"
        
        if key not in daily_reports:
            daily_reports[key] = {
                'report_date': record.cycle_start_time,
                'machine_type': record.machine_type,
                'production_line': record.machine_name,
                'total_images_processed': 0,
                'total_valid_ids': 0,
                'total_failed_count': 0,
                'total_bytes_processed': 0.0,
                'processing_times': []
            }
        
        daily_reports[key]['total_images_processed'] += record.valid_ids_copied or 0
        daily_reports[key]['total_valid_ids'] += record.valid_ids_copied or 0
        daily_reports[key]['total_failed_count'] += record.failed_count or 0
        daily_reports[key]['total_bytes_processed'] += record.bytes_copied or 0
        
        if record.copy_duration_seconds:
            daily_reports[key]['processing_times'].append(record.copy_duration_seconds)
    
    # Convert to response format
    report_responses = []
    for key, data in daily_reports.items():
        avg_time = sum(data['processing_times']) / len(data['processing_times']) if data['processing_times'] else 0
        
        report_responses.append(ProductionReportResponse(
            id=hash(key) % 1000000,  # Generate a pseudo ID
            report_date=data['report_date'],
            machine_type=data['machine_type'],
            production_line=data['production_line'],
            total_images_processed=data['total_images_processed'],
            total_valid_ids=data['total_valid_ids'],
            total_failed_count=data['total_failed_count'],
            total_bytes_processed=data['total_bytes_processed'],
            average_processing_time=avg_time,
            created_at=datetime.now(),
            updated_at=datetime.now()
        ))
    
    return ProductionSummaryResponse(
        total_images_processed=total_images_processed,
        total_valid_ids=total_valid_ids,
        total_failed_count=total_failed_count,
        total_bytes_processed=total_bytes_processed,
        success_rate=round(success_rate, 2),
        reports=report_responses
    )

@router.get("/production-chart")
def get_production_chart_data(
    start_date: date = Query(..., description="Start date for chart"),
    end_date: date = Query(..., description="End date for chart"),
    machine_type: Optional[str] = Query(None, description="Filter by machine type"),
    db: Session = Depends(get_db)
):
    """Get production data formatted for charts"""
    
    start_datetime = datetime.combine(start_date, datetime.min.time())
    end_datetime = datetime.combine(end_date, datetime.max.time())
    
    # Build query
    query = db.query(MachineCopyStatus).filter(
        and_(
            MachineCopyStatus.cycle_start_time >= start_datetime,
            MachineCopyStatus.cycle_start_time <= end_datetime
        )
    )
    
    if machine_type:
        query = query.filter(MachineCopyStatus.machine_type == machine_type.lower())
    
    records = query.all()
    
    # Group by date and machine type
    chart_data = {}
    for record in records:
        if not record.cycle_start_time:
            continue
            
        date_str = record.cycle_start_time.strftime("%Y-%m-%d")
        machine_type_key = record.machine_type
        
        key = f"{date_str}_{machine_type_key}"
        
        if key not in chart_data:
            chart_data[key] = {
                'date': date_str,
                'machine_type': machine_type_key,
                'total_images': 0
            }
        
        chart_data[key]['total_images'] += record.valid_ids_copied or 0
    
    # Convert to chart format
    chart_points = []
    for data in chart_data.values():
        chart_points.append(ChartDataPoint(
            date=data['date'],
            value=data['total_images'],
            machine_type=data['machine_type']
        ))
    
    # Sort by date
    chart_points.sort(key=lambda x: x.date)
    
    # Calculate summary
    total_images = sum(point.value for point in chart_points)
    machine_types = list(set(point.machine_type for point in chart_points))
    
    summary = {
        'total_images_processed': total_images,
        'date_range': f"{start_date} to {end_date}",
        'machine_types_included': machine_types,
        'total_data_points': len(chart_points)
    }
    
    return ProductionChartResponse(
        chart_data=chart_points,
        summary=summary
    )

@router.get("/machine-types")
def get_available_machine_types(db: Session = Depends(get_db)):
    """Get list of available machine types for filtering"""
    
    # Get machine types that have both copy status records AND existing machines
    machine_types = []
    
    # Check EL machines
    el_machines_with_status = db.query(distinct(MachineCopyStatus.machine_type)).join(
        EL_Machine, MachineCopyStatus.machine_name == EL_Machine.machine_name
    ).filter(MachineCopyStatus.machine_type == 'el').all()
    if el_machines_with_status:
        machine_types.extend([mt[0] for mt in el_machines_with_status if mt[0]])
    
    # Check RFID machines
    rfid_machines_with_status = db.query(distinct(MachineCopyStatus.machine_type)).join(
        RFID_Machine, MachineCopyStatus.machine_name == RFID_Machine.machine_name
    ).filter(MachineCopyStatus.machine_type == 'rfid').all()
    if rfid_machines_with_status:
        machine_types.extend([mt[0] for mt in rfid_machines_with_status if mt[0]])
    
    # Check IVC machines
    ivc_machines_with_status = db.query(distinct(MachineCopyStatus.machine_type)).join(
        IVC_Machine, MachineCopyStatus.machine_name == IVC_Machine.machine_name
    ).filter(MachineCopyStatus.machine_type == 'ivc').all()
    if ivc_machines_with_status:
        machine_types.extend([mt[0] for mt in ivc_machines_with_status if mt[0]])
    
    return list(set(machine_types))  # Remove duplicates

@router.get("/production-lines")
def get_available_production_lines(
    machine_type: Optional[str] = Query(None, description="Filter by machine type"),
    db: Session = Depends(get_db)
):
    """Get list of available production lines (machine names) for filtering"""
    
    # Get machine model based on type
    machine_model_map = {
        'el': EL_Machine,
        'rfid': RFID_Machine,
        'ivc': IVC_Machine
    }
    
    if machine_type:
        machine_model = machine_model_map.get(machine_type.lower())
        if not machine_model:
            return []
        
        # Join with machine table to ensure only existing machines are returned
        query = db.query(distinct(MachineCopyStatus.machine_name)).join(
            machine_model, MachineCopyStatus.machine_name == machine_model.machine_name
        ).filter(MachineCopyStatus.machine_type == machine_type.lower())
    else:
        # For all machine types, we need to check each type separately
        production_lines = []
        
        for mt, model in machine_model_map.items():
            lines = db.query(distinct(MachineCopyStatus.machine_name)).join(
                model, MachineCopyStatus.machine_name == model.machine_name
            ).filter(MachineCopyStatus.machine_type == mt).all()
            production_lines.extend([pl[0] for pl in lines if pl[0]])
        
        return list(set(production_lines))  # Remove duplicates
    
    production_lines = query.all()
    return [pl[0] for pl in production_lines if pl[0]]

@router.get("/latest-logs-per-machine")
def get_latest_logs_per_machine(
    start_date: Optional[date] = Query(None, description="Start date for filtering logs"),
    end_date: Optional[date] = Query(None, description="End date for filtering logs"),
    machine_type: Optional[str] = Query(None, description="Filter by machine type"),
    db: Session = Depends(get_db)
):
    """Get the latest log entry for each machine within the specified date range"""
    
    # Get machine model based on type
    machine_model_map = {
        'el': EL_Machine,
        'rfid': RFID_Machine,
        'ivc': IVC_Machine
    }
    
    # Build base query with date filters if provided, and join with machine table
    if machine_type:
        machine_model = machine_model_map.get(machine_type.lower())
        if not machine_model:
            return []
        
        base_query = db.query(MachineCopyStatus).join(
            machine_model, MachineCopyStatus.machine_name == machine_model.machine_name
        )
        
        if start_date and end_date:
            start_datetime = datetime.combine(start_date, datetime.min.time())
            end_datetime = datetime.combine(end_date, datetime.max.time())
            base_query = base_query.filter(
                and_(
                    MachineCopyStatus.cycle_start_time >= start_datetime,
                    MachineCopyStatus.cycle_start_time <= end_datetime
                )
            )
        
        base_query = base_query.filter(MachineCopyStatus.machine_type == machine_type.lower())
        
        # Get the latest cycle_end_time for each machine within the filtered data
        subquery = base_query.with_entities(
            MachineCopyStatus.machine_name,
            MachineCopyStatus.machine_type,
            func.max(MachineCopyStatus.cycle_end_time).label('latest_time')
        ).group_by(
            MachineCopyStatus.machine_name,
            MachineCopyStatus.machine_type
        ).subquery()
        
        # Join with main table to get full records
        query = db.query(MachineCopyStatus).join(
            subquery,
            and_(
                MachineCopyStatus.machine_name == subquery.c.machine_name,
                MachineCopyStatus.machine_type == subquery.c.machine_type,
                MachineCopyStatus.cycle_end_time == subquery.c.latest_time
            )
        )
        
        records = query.all()
    else:
        # For all machine types, we need to handle each type separately
        all_records = []
        
        for mt, model in machine_model_map.items():
            mt_query = db.query(MachineCopyStatus).join(
                model, MachineCopyStatus.machine_name == model.machine_name
            )
            
            if start_date and end_date:
                start_datetime = datetime.combine(start_date, datetime.min.time())
                end_datetime = datetime.combine(end_date, datetime.max.time())
                mt_query = mt_query.filter(
                    and_(
                        MachineCopyStatus.cycle_start_time >= start_datetime,
                        MachineCopyStatus.cycle_start_time <= end_datetime
                    )
                )
            
            mt_query = mt_query.filter(MachineCopyStatus.machine_type == mt)
            
            # Get the latest cycle_end_time for each machine within the filtered data
            subquery = mt_query.with_entities(
                MachineCopyStatus.machine_name,
                MachineCopyStatus.machine_type,
                func.max(MachineCopyStatus.cycle_end_time).label('latest_time')
            ).group_by(
                MachineCopyStatus.machine_name,
                MachineCopyStatus.machine_type
            ).subquery()
            
            # Join with main table to get full records
            query = db.query(MachineCopyStatus).join(
                subquery,
                and_(
                    MachineCopyStatus.machine_name == subquery.c.machine_name,
                    MachineCopyStatus.machine_type == subquery.c.machine_type,
                    MachineCopyStatus.cycle_end_time == subquery.c.latest_time
                )
            )
            
            all_records.extend(query.all())
        
        records = all_records
    
    # Convert to response format
    latest_logs = []
    for record in records:
        latest_logs.append({
            'id': record.id,
            'machine_name': record.machine_name,
            'machine_type': record.machine_type,
            'cycle_start_time': record.cycle_start_time,
            'cycle_end_time': record.cycle_end_time,
            'status': record.status,
            'valid_ids_copied': record.valid_ids_copied or 0,
            'failed_count': record.failed_count or 0,
            'total_ids_found': record.total_ids_found or 0,
            'bytes_copied': record.bytes_copied or 0,
            'copy_duration_seconds': record.copy_duration_seconds,
            'error_message': record.error_message
        })
    
    return latest_logs

@router.get("/daily-summary")
def get_daily_production_summary(
    report_date: date = Query(..., description="Date for daily summary"),
    db: Session = Depends(get_db)
):
    """Get detailed daily production summary"""
    
    start_datetime = datetime.combine(report_date, datetime.min.time())
    end_datetime = datetime.combine(report_date, datetime.max.time())
    
    # Get all records for the day
    records = db.query(MachineCopyStatus).filter(
        and_(
            MachineCopyStatus.cycle_start_time >= start_datetime,
            MachineCopyStatus.cycle_start_time <= end_datetime
        )
    ).all()
    
    # Group by machine type
    summary_by_type = {}
    for record in records:
        machine_type = record.machine_type
        
        if machine_type not in summary_by_type:
            summary_by_type[machine_type] = {
                'machine_type': machine_type,
                'total_images': 0,
                'total_valid': 0,
                'total_failed': 0,
                'total_bytes': 0,
                'machines': set(),
                'cycles': 0
            }
        
        summary_by_type[machine_type]['total_images'] += record.valid_ids_copied or 0
        summary_by_type[machine_type]['total_valid'] += record.valid_ids_copied or 0
        summary_by_type[machine_type]['total_failed'] += record.failed_count or 0
        summary_by_type[machine_type]['total_bytes'] += record.bytes_copied or 0
        summary_by_type[machine_type]['machines'].add(record.machine_name)
        summary_by_type[machine_type]['cycles'] += 1
    
    # Convert sets to lists for JSON serialization
    for summary in summary_by_type.values():
        summary['machines'] = list(summary['machines'])
        summary['success_rate'] = (
            summary['total_valid'] / summary['total_images'] * 100 
            if summary['total_images'] > 0 else 0
        )
    
    return {
        'date': report_date.isoformat(),
        'summary_by_type': list(summary_by_type.values()),
        'total_machines_active': sum(len(s['machines']) for s in summary_by_type.values()),
        'total_cycles': sum(s['cycles'] for s in summary_by_type.values()),
        'overall_total_images': sum(s['total_images'] for s in summary_by_type.values())
    }

@router.get("/machine-type-distribution")
def get_machine_type_distribution(
    start_date: date = Query(..., description="Start date in YYYY-MM-DD format"),
    end_date: date = Query(..., description="End date in YYYY-MM-DD format"),
    machine_type: Optional[str] = Query(None, description="Filter by specific machine type (el, rfid, ivc)"),
    db: Session = Depends(get_db)
):
    """
    Get machine type distribution by summing valid_ids for each machine type in the given date range.
    """
    try:
        # Convert dates to datetime for comparison
        start_datetime = datetime.combine(start_date, datetime.min.time())
        end_datetime = datetime.combine(end_date, datetime.max.time())
        
        # Build the query to get machine type summary
        query = db.query(
            MachineCopyStatus.machine_type,
            func.sum(MachineCopyStatus.valid_ids_copied).label('total_valid_ids')
        ).filter(
            and_(
                MachineCopyStatus.cycle_end_time >= start_datetime,
                MachineCopyStatus.cycle_end_time <= end_datetime,
                MachineCopyStatus.status == 'copied'
            )
        )
        
        # Add machine type filter if provided
        if machine_type:
            query = query.filter(MachineCopyStatus.machine_type.ilike(f"%{machine_type}%"))
        
        summary_result = query.group_by(MachineCopyStatus.machine_type).order_by(func.sum(MachineCopyStatus.valid_ids_copied).desc()).all()
        
        # Build the query to get individual machine data
        machines_query = db.query(
            MachineCopyStatus.machine_name,
            MachineCopyStatus.machine_type,
            func.sum(MachineCopyStatus.valid_ids_copied).label('total_valid_ids'),
            func.max(MachineCopyStatus.cycle_end_time).label('last_copy_time')
        ).filter(
            and_(
                MachineCopyStatus.cycle_end_time >= start_datetime,
                MachineCopyStatus.cycle_end_time <= end_datetime,
                MachineCopyStatus.status == 'copied'
            )
        )
        
        # Add machine type filter if provided
        if machine_type:
            machines_query = machines_query.filter(MachineCopyStatus.machine_type.ilike(f"%{machine_type}%"))
        
        machines_result = machines_query.group_by(
            MachineCopyStatus.machine_name, 
            MachineCopyStatus.machine_type
        ).order_by(
            MachineCopyStatus.machine_type, 
            func.sum(MachineCopyStatus.valid_ids_copied).desc()
        ).all()
        
        # Format the response
        distribution = []
        total_valid_ids = 0
        
        for row in summary_result:
            machine_type_lower = row.machine_type.lower()
            
            # Get individual machines for this machine type
            machines_for_type = [
                {
                    "machine_name": m.machine_name,
                    "total_valid_ids": m.total_valid_ids or 0,
                    "last_copy_time": m.last_copy_time.isoformat() if m.last_copy_time else None
                }
                for m in machines_result 
                if m.machine_type.lower() == machine_type_lower
            ]
            
            distribution.append({
                "machine_type": machine_type_lower,
                "total_valid_ids": row.total_valid_ids or 0,
                "machines": machines_for_type
            })
            total_valid_ids += row.total_valid_ids or 0
        
        return {
            "success": True,
            "date_range": {
                "start_date": start_date.isoformat(),
                "end_date": end_date.isoformat()
            },
            "total_valid_ids": total_valid_ids,
            "distribution": distribution
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch machine type distribution: {str(e)}")
