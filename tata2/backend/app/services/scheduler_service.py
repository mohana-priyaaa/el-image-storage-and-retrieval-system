from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger
from apscheduler.triggers.date import DateTrigger
from apscheduler.triggers.cron import CronTrigger
from apscheduler.jobstores.sqlalchemy import SQLAlchemyJobStore
from apscheduler.executors.pool import ThreadPoolExecutor
from sqlalchemy.orm import Session
from ..db.session import SessionLocal
from ..models.copy_all_state import CopyAllState
from ..routers.machineconfigure import EL_Machine, RFID_Machine, IVC_Machine
import logging
from datetime import datetime, timedelta
import atexit
import pytz

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# IST timezone
IST = pytz.timezone('Asia/Kolkata')

def get_ist_now():
    """Get current time in IST"""
    return datetime.now(IST)

# Job stores and executors configuration
jobstores = {
    'default': SQLAlchemyJobStore(url='sqlite:///jobs.sqlite')
}

executors = {
    'default': ThreadPoolExecutor(20),
}

job_defaults = {
    'coalesce': False,
    'max_instances': 3
}

# Initialize scheduler
scheduler = BackgroundScheduler(
    jobstores=jobstores,
    executors=executors,
    job_defaults=job_defaults,
    timezone='UTC'
)

# Machine type mapping
MACHINE_MODEL_MAP = {
    'el': EL_Machine,
    'rfid': RFID_Machine,
    'ivc': IVC_Machine
}

def get_db_session():
    """Get database session for scheduler jobs"""
    db = SessionLocal()
    try:
        return db
    except Exception as e:
        logger.error(f"Error creating database session: {e}")
        return None

def calculate_next_run_time(last_triggered):
    """
    Calculate the next run time based on last execution
    Maintains 1-hour intervals regardless of restarts
    """
    if not last_triggered:
        # First time - start in 1 minute to allow system to stabilize
        return get_ist_now() + timedelta(minutes=1)
    
    # Ensure last_triggered is timezone-aware (IST)
    if last_triggered.tzinfo is None:
        last_triggered = IST.localize(last_triggered)
    
    # Calculate next run (1 hour after last execution)
    next_run = last_triggered + timedelta(hours=1)
    
    # If next run is in the past, calculate next hour boundary
    current_time = get_ist_now()
    if next_run <= current_time:
        # Find the next hour boundary after the last execution
        last_hour = last_triggered.replace(minute=0, second=0, microsecond=0)
        
        # Keep adding hours until we find a future time
        while next_run <= current_time:
            next_run = last_hour + timedelta(hours=1)
            last_hour = next_run
        
        logger.info(f"Last execution was {last_triggered}, calculated next run: {next_run}")
    
    return next_run

def add_recurring_job(machine_type: str):
    """
    Add the recurring job after the first run
    This ensures proper 1-hour intervals
    """
    job_id = f"periodic_copy_{machine_type}"
    recurring_job_id = f"periodic_copy_{machine_type}_recurring"
    
    # Remove the setup job
    if scheduler.get_job(recurring_job_id):
        scheduler.remove_job(recurring_job_id)
    
    # Add the recurring job
    scheduler.add_job(
        func=periodic_copy_job,
        trigger=IntervalTrigger(hours=1),
        args=[machine_type],
        id=job_id,
        name=f"Periodic Copy - {machine_type.upper()}",
        replace_existing=True
    )
    
    logger.info(f"Added recurring job for {machine_type} (every 1 hour)")

def periodic_copy_job(machine_type: str):
    """
    Job function to perform periodic copy for a specific machine type
    This function will be called by the scheduler every hour
    """
    logger.info(f"🚀 SCHEDULER TRIGGERED: Starting periodic copy job for {machine_type} machines at {get_ist_now()}")
    
    db = get_db_session()
    if not db:
        logger.error(f"Failed to get database session for {machine_type} copy job")
        return
    
    try:
        # Check if the copy-all state is still active
        copy_state = db.query(CopyAllState).filter(
            CopyAllState.machine_type == machine_type
        ).first()
        
        if not copy_state or not copy_state.is_active:
            logger.info(f"Copy-all state is not active for {machine_type}, skipping job")
            return
        
        # Update execution status to 'running'
        copy_state.last_execution_time = get_ist_now()
        copy_state.last_execution_status = 'running'
        db.commit()
        
        # Get all machines of this type
        model = MACHINE_MODEL_MAP.get(machine_type.lower())
        if not model:
            logger.error(f"Invalid machine type: {machine_type}")
            return
        
        machines = db.query(model).all()
        if not machines:
            logger.info(f"No {machine_type} machines found")
            return
        
        logger.info(f"Found {len(machines)} {machine_type} machines to copy")
        
        # Import copy utilities here to avoid circular import
        from ..utils.copy_utils import connect_and_copy_machine, BASE_COPY_DIRECTORY
        from ..models.machine_status import MachineCopyStatus
        import os
        
        # Perform copy operations for each machine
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
            copy_status_record = MachineCopyStatus(
                machine_id=machine.id,
                machine_type=machine_type.lower(),
                machine_name=machine.machine_name,
                cycle_start_time=start_time,
                cycle_end_time=end_time,
                status=status,
                error_message=error_message,
                valid_ids_copied=copy_stats.get('file_count', 0),
                bytes_copied=copy_stats.get('copied_size', 0),
                failed_count=len(copy_stats.get('failed_files', [])) if 'failed_files' in copy_stats else 0,
                total_ids_found=copy_stats.get('total_ids_found', 0),
                total_files_in_source=copy_stats.get('total_files_in_source', 0),
                total_unique_ids=copy_stats.get('total_unique_ids', 0),
                already_copied_ids=copy_stats.get('already_copied_ids', 0),
                new_ids_to_copy=copy_stats.get('new_ids_to_copy', 0),
                newly_copied_ids=copy_stats.get('newly_copied_ids', 0),
                copy_duration_seconds=(end_time - start_time).total_seconds()
            )
            db.add(copy_status_record)
            db.commit()
            db.refresh(copy_status_record)
            results.append(copy_status_record)
        
        # Update the last_triggered timestamp and execution status
        copy_state.last_triggered = get_ist_now()
        copy_state.last_execution_time = get_ist_now()
        copy_state.last_execution_status = 'success'
        
        # Calculate next scheduled time (1 hour from now)
        from datetime import timedelta
        copy_state.next_scheduled_time = get_ist_now() + timedelta(hours=1)
        
        db.commit()
        
        logger.info(f"✅ Successfully completed periodic copy for {machine_type} machines - {len(results)} operations performed")
        logger.info(f"📅 Next scheduled run: {copy_state.next_scheduled_time}")
        
        # Schedule MinIO upload job to run 5 minutes after copy completion
        minio_job_id = f"minio_upload_{machine_type}"
        minio_run_time = get_ist_now() + timedelta(minutes=5)
        
        try:
            # Remove any existing MinIO job for this machine type
            if scheduler.get_job(minio_job_id):
                scheduler.remove_job(minio_job_id)
                logger.info(f"Removed existing MinIO job for {machine_type}")
            
            # Schedule new MinIO upload job
            scheduler.add_job(
                minio_upload_job,
                trigger=DateTrigger(run_date=minio_run_time),
                args=[machine_type],
                id=minio_job_id,
                name=f"MinIO Upload for {machine_type}",
                replace_existing=True
            )
            logger.info(f"📤 Scheduled MinIO upload for {machine_type} at {minio_run_time}")
            
        except Exception as e:
            logger.error(f"Failed to schedule MinIO upload for {machine_type}: {e}")
        
        # Schedule Azure upload job to run 10 minutes after copy completion
        # COMMENTED OUT: Azure uploads are currently disabled
        # azure_job_id = f"azure_upload_{machine_type}"
        # azure_run_time = get_ist_now() + timedelta(minutes=10)
        
        # try:
        #     # Remove any existing Azure job for this machine type
        #     if scheduler.get_job(azure_job_id):
        #         scheduler.remove_job(azure_job_id)
        #         logger.info(f"Removed existing Azure job for {machine_type}")
            
        #     # Schedule new Azure upload job
        #     scheduler.add_job(
        #         azure_upload_job,
        #         trigger=DateTrigger(run_date=azure_run_time),
        #         args=[machine_type],
        #         id=azure_job_id,
        #         name=f"Azure Upload for {machine_type}",
        #         replace_existing=True
        #     )
        #     logger.info(f"☁️ Scheduled Azure upload for {machine_type} at {azure_run_time}")
            
        # except Exception as e:
        #     logger.error(f"Failed to schedule Azure upload for {machine_type}: {e}")
        
        # Set up recurring job if this was the first run
        job_id = f"periodic_copy_{machine_type}"
        current_job = scheduler.get_job(job_id)
        if current_job and isinstance(current_job.trigger, DateTrigger):
            # This was the first run, set up recurring job
            add_recurring_job(machine_type)
            logger.info(f"Set up recurring job for {machine_type}")
        
    except Exception as e:
        logger.error(f"Error in periodic copy job for {machine_type}: {str(e)}")
        
        # Update execution status to 'failed' on error
        if 'copy_state' in locals():
            copy_state.last_execution_time = get_ist_now()
            copy_state.last_execution_status = 'failed'
            db.commit()
    finally:
        db.close()

def minio_upload_job(machine_type: str):
    """
    Job function to perform MinIO upload for a specific machine type
    This function will be called 5 minutes after the copy job completes
    """
    logger.info(f"📤 MINIO UPLOAD TRIGGERED: Starting MinIO upload for {machine_type} machines at {get_ist_now()}")
    
    try:
        # Import MinIO service here to avoid circular import
        from ..services.minio_service import upload_files_to_minio
        
        # Call the MinIO upload function
        result = upload_files_to_minio(machine_type.lower())
        
        if result["success"]:
            logger.info(f"✅ MinIO upload completed successfully for {machine_type}")
            logger.info(f"📊 Upload stats - Uploaded: {result['uploaded_count']}, Skipped: {result['skipped_count']}, DB Updated: {result.get('db_updated_count', 0)}, Errors: {result['error_count']}")
        else:
            logger.error(f"❌ MinIO upload failed for {machine_type}: {result['error']}")
            
    except Exception as e:
        logger.error(f"❌ Error in MinIO upload job for {machine_type}: {str(e)}")

# # def azure_upload_job(machine_type: str):
#     """
#     Job function to perform Azure upload for a specific machine type
#     This function will be called every 2 hours
#     """
#     logger.info(f"☁️ AZURE UPLOAD TRIGGERED: Starting Azure upload for {machine_type} machines at {get_ist_now()}")
    
#     try:
#         # Import Azure service here to avoid circular import
#         from ..services.azure_service import upload_files_to_azure_async
        
#         # Call the non-blocking Azure upload function
#         upload_files_to_azure_async(machine_type.lower())
#         logger.info(f"✅ Azure upload job started in background for {machine_type}")
            
#     except Exception as e:
#         logger.error(f"❌ Error in Azure upload job for {machine_type}: {str(e)}")

def start_scheduler():
    """Start the scheduler"""
    if not scheduler.running:
        scheduler.start()
        logger.info("Scheduler started successfully")
        
        # Register shutdown handler with proper check
        atexit.register(lambda: stop_scheduler())
    else:
        logger.info("Scheduler is already running")

def stop_scheduler():
    """Stop the scheduler"""
    if scheduler.running:
        scheduler.shutdown()
        logger.info("Scheduler stopped successfully")
    else:
        logger.info("Scheduler is already stopped")

def add_periodic_copy_job(machine_type: str):
    """
    Add a periodic copy job for a specific machine type
    Job will run every hour, respecting the last execution time
    """
    job_id = f"periodic_copy_{machine_type}"
    
    # Remove existing job if it exists
    if scheduler.get_job(job_id):
        scheduler.remove_job(job_id)
        logger.info(f"Removed existing job for {machine_type}")
    
    # Get database session to check last execution time
    db = get_db_session()
    if not db:
        logger.error(f"Failed to get database session for {machine_type}")
        return
    
    try:
        # Get the copy state to check last execution time
        copy_state = db.query(CopyAllState).filter(
            CopyAllState.machine_type == machine_type
        ).first()
        
        # Calculate next run time based on last execution
        next_run_time = calculate_next_run_time(copy_state.last_triggered if copy_state else None)
        
        logger.info(f"Last execution for {machine_type}: {copy_state.last_triggered if copy_state else 'Never'}")
        logger.info(f"Calculated next run time for {machine_type}: {next_run_time}")
        
        # Add job with calculated start time
        scheduler.add_job(
            func=periodic_copy_job,
            trigger=DateTrigger(run_date=next_run_time),
            args=[machine_type],
            id=job_id,
            name=f"Periodic Copy - {machine_type.upper()}",
            replace_existing=True
        )
        
        # Add recurring job that starts after the first run
        recurring_job_id = f"periodic_copy_{machine_type}_recurring"
        scheduler.add_job(
            func=add_recurring_job,
            trigger=DateTrigger(run_date=next_run_time),
            args=[machine_type],
            id=recurring_job_id,
            name=f"Recurring Setup - {machine_type.upper()}",
            replace_existing=True
        )
        
        logger.info(f"Added periodic copy job for {machine_type} machines")
        logger.info(f"Next run scheduled for: {next_run_time}")
        
        # Update next_scheduled_time in database
        if copy_state:
            copy_state.next_scheduled_time = next_run_time
            copy_state.last_execution_status = 'pending'
            db.commit()
            logger.info(f"Updated next_scheduled_time for {machine_type}: {next_run_time}")
            
    except Exception as e:
        logger.error(f"Error adding job for {machine_type}: {str(e)}")
    finally:
        db.close()

# # def add_azure_upload_job(machine_type: str):
#     """
#     Add a recurring Azure upload job for a specific machine type
#     Job will run every 2 hours
#     """
#     job_id = f"azure_upload_recurring_{machine_type}"
    
#     # Remove existing job if it exists
#     if scheduler.get_job(job_id):
#         scheduler.remove_job(job_id)
#         logger.info(f"Removed existing Azure upload job for {machine_type}")
    
#     # Add recurring Azure upload job (every 2 hours)
#     job = scheduler.add_job(
#         func=azure_upload_job,
#         trigger=IntervalTrigger(hours=2),
#         args=[machine_type],
#         id=job_id,
#         name=f"Azure Upload - {machine_type.upper()} (Every 2 hours)",
#         replace_existing=True
#     )
    
#     # Update upload status to mark as scheduled
#     try:
#         from ..models.upload_status import UploadStatus
#         from datetime import datetime
        
#         db = get_db_session()
#         if db:
#             upload_status = db.query(UploadStatus).filter(
#                 UploadStatus.machine_type == machine_type.lower(),
#                 UploadStatus.upload_type == 'azure'
#             ).first()
            
#             if not upload_status:
#                 upload_status = UploadStatus(
#                     machine_type=machine_type.lower(),
#                     upload_type='azure'
#                 )
#                 db.add(upload_status)
            
#             upload_status.is_scheduled = True
#             upload_status.next_scheduled_upload = job.next_run_time
#             upload_status.updated_at = datetime.now()
            
#             db.commit()
#             db.close()
#             logger.info(f"📅 Updated Azure upload schedule status for {machine_type}")
            
#     except Exception as e:
#         logger.error(f"Failed to update Azure upload schedule status: {e}")
#         if 'db' in locals():
#             db.close()
    
#     logger.info(f"Added recurring Azure upload job for {machine_type} (every 2 hours)")

# def start_azure_upload_scheduler(machine_type: str):
#     """
#     Start Azure upload scheduler for a specific machine type
#     This can be called manually to enable Azure uploads
#     """
#     try:
#         add_azure_upload_job(machine_type)
#         logger.info(f"✅ Started Azure upload scheduler for {machine_type} (every 2 hours)")
#         return {"success": True, "message": f"Azure upload scheduler started for {machine_type}"}
#     except Exception as e:
#         logger.error(f"Failed to start Azure upload scheduler for {machine_type}: {e}")
#         return {"success": False, "error": str(e)}

# def stop_azure_upload_scheduler(machine_type: str):
#     """
#     Stop Azure upload scheduler for a specific machine type
#     """
#     job_id = f"azure_upload_recurring_{machine_type}"
#     
#     try:
#         if scheduler.get_job(job_id):
#             scheduler.remove_job(job_id)
#             logger.info(f"✅ Stopped Azure upload scheduler for {machine_type}")
#             return {"success": True, "message": f"Azure upload scheduler stopped for {machine_type}"}
#         else:
#             logger.info(f"No Azure upload scheduler found for {machine_type}")
#             return {"success": True, "message": f"No Azure upload scheduler found for {machine_type}"}
#     except Exception as e:
#         logger.error(f"Failed to stop Azure upload scheduler for {machine_type}: {e}")
#         return {"success": False, "error": str(e)}

def remove_periodic_copy_job(machine_type: str):
    """
    Remove the periodic copy job for a specific machine type
    """
    job_id = f"periodic_copy_{machine_type}"
    recurring_job_id = f"periodic_copy_{machine_type}_recurring"
    azure_job_id = f"azure_upload_recurring_{machine_type}"
    
    # Remove main job
    if scheduler.get_job(job_id):
        scheduler.remove_job(job_id)
        logger.info(f"Removed periodic copy job for {machine_type}")
    else:
        logger.info(f"No main job found for {machine_type}")
    
    # Remove recurring setup job
    if scheduler.get_job(recurring_job_id):
        scheduler.remove_job(recurring_job_id)
        logger.info(f"Removed recurring setup job for {machine_type}")
    else:
        logger.info(f"No recurring setup job found for {machine_type}")
    
    # Remove Azure upload job
    # if scheduler.get_job(azure_job_id):
    #     scheduler.remove_job(azure_job_id)
    #     logger.info(f"Removed Azure upload job for {machine_type}")
    # else:
    #     logger.info(f"No Azure upload job found for {machine_type}")

def get_scheduler_status():
    """
    Get the current status of the scheduler and all jobs
    """
    jobs = []
    for job in scheduler.get_jobs():
        # Skip recurring setup jobs from status display
        if not job.id.endswith('_recurring'):
            jobs.append({
                'id': job.id,
                'name': job.name,
                'next_run_time': job.next_run_time.isoformat() if job.next_run_time else None,
                'trigger': str(job.trigger)
            })
    
    return {
        'running': scheduler.running,
        'jobs': jobs
    }

# def add_azure_upload_state_job(machine_type: str):
    """
    Add Azure upload state job for a specific machine type
    Job will run every 2 hours when active
    """
    job_id = f"azure_upload_state_{machine_type}"
    
    # Remove existing job if it exists
    if scheduler.get_job(job_id):
        scheduler.remove_job(job_id)
        logger.info(f"Removed existing Azure upload job for {machine_type}")
    
    # Get database session to check last execution time
    db = get_db_session()
    if not db:
        logger.error(f"Failed to get database session for {machine_type}")
        return
    
    try:
        # Get the copy state to check last execution time
        copy_state = db.query(CopyAllState).filter(
            CopyAllState.machine_type == machine_type
        ).first()
        
        # For Azure upload, run immediately when started (like the copy job)
        # This ensures immediate execution when button is clicked
        immediate_run_time = get_ist_now()
        
        logger.info(f"Last Azure execution for {machine_type}: {copy_state.last_triggered if copy_state else 'Never'}")
        logger.info(f"Starting Azure upload immediately for {machine_type}: {immediate_run_time}")
        
        # Add job to run immediately
        scheduler.add_job(
            func=azure_upload_state_job,
            trigger=DateTrigger(run_date=immediate_run_time),
            args=[machine_type],
            id=job_id,
            name=f"Azure Upload State - {machine_type.upper()}",
            replace_existing=True
        )
        
        # Add recurring job that starts after the first run
        recurring_job_id = f"azure_upload_state_{machine_type}_recurring"
        scheduler.add_job(
            func=add_azure_upload_recurring_job,
            trigger=DateTrigger(run_date=immediate_run_time),
            args=[machine_type],
            id=recurring_job_id,
            name=f"Azure Upload Recurring Setup - {machine_type.upper()}",
            replace_existing=True
        )
        
        logger.info(f"Added Azure upload state job for {machine_type} machines")
        logger.info(f"Azure upload will run immediately at: {immediate_run_time}")
        
        # Update next_scheduled_time in database (2 hours from now)
        if copy_state:
            from datetime import timedelta
            copy_state.next_scheduled_time = get_ist_now() + timedelta(hours=2)
            copy_state.last_execution_status = 'pending'
            db.commit()
            logger.info(f"Updated next_scheduled_time for {machine_type}: {copy_state.next_scheduled_time}")
            
    except Exception as e:
        logger.error(f"Error adding Azure job for {machine_type}: {str(e)}")
    finally:
        db.close()

# def add_azure_upload_recurring_job(machine_type: str):
    """
    Add the recurring Azure upload job after the first run
    This ensures proper 2-hour intervals
    """
    job_id = f"azure_upload_state_{machine_type}"
    recurring_job_id = f"azure_upload_state_{machine_type}_recurring"
    
    # Remove the setup job
    if scheduler.get_job(recurring_job_id):
        scheduler.remove_job(recurring_job_id)
    
    # Add the recurring job
    scheduler.add_job(
        func=azure_upload_state_job,
        trigger=IntervalTrigger(hours=2),
        args=[machine_type],
        id=job_id,
        name=f"Azure Upload State - {machine_type.upper()}",
        replace_existing=True
    )
    
    logger.info(f"Added recurring Azure upload job for {machine_type} (every 2 hours)")

# def azure_upload_state_job(machine_type: str):
    """
    Job function to perform Azure upload for a specific machine type
    This function will be called by the scheduler every 2 hours
    """
    logger.info(f"☁️ AZURE UPLOAD TRIGGERED: Starting Azure upload for {machine_type} machines at {get_ist_now()}")
    
    db = get_db_session()
    if not db:
        logger.error(f"Failed to get database session for {machine_type} Azure upload job")
        return
    
    try:
        # Check if the copy-all state is still active for Azure uploads
        copy_state = db.query(CopyAllState).filter(
            CopyAllState.machine_type == machine_type
        ).first()
        
        if not copy_state or not copy_state.is_active:
            logger.info(f"Azure upload state is not active for {machine_type}, skipping job")
            return
        
        # Update execution status to 'running'
        copy_state.last_execution_time = get_ist_now()
        copy_state.last_execution_status = 'running'
        db.commit()
        
        # Import Azure service here to avoid circular import
        from ..services.azure_service import upload_files_to_azure
        
        # Extract base machine type (remove _azure suffix)
        base_machine_type = machine_type.replace('_azure', '').lower()
        
        # Call the synchronous Azure upload function for immediate execution
        try:
            upload_files_to_azure(base_machine_type)
            logger.info(f"✅ Azure upload completed immediately for {base_machine_type} (Azure scheduler: {machine_type})")
            copy_state.last_execution_status = 'success'
        except Exception as upload_error:
            logger.error(f"Azure upload failed for {base_machine_type}: {str(upload_error)}")
            copy_state.last_execution_status = 'failed'
        
        # Update the last_triggered timestamp and execution status
        copy_state.last_triggered = get_ist_now()
        copy_state.last_execution_time = get_ist_now()
        
        # Calculate next scheduled time (2 hours from now)
        from datetime import timedelta
        copy_state.next_scheduled_time = get_ist_now() + timedelta(hours=2)
        
        db.commit()
        
        logger.info(f"✅ Successfully completed Azure upload for {machine_type} machines")
        logger.info(f"📅 Next scheduled Azure run: {copy_state.next_scheduled_time}")
        
        # Set up recurring job if this was the first run
        job_id = f"azure_upload_state_{machine_type}"
        current_job = scheduler.get_job(job_id)
        if current_job and isinstance(current_job.trigger, DateTrigger):
            # This was the first run, set up recurring job
            add_azure_upload_recurring_job(machine_type)
            logger.info(f"Set up recurring Azure upload job for {machine_type}")
        
    except Exception as e:
        logger.error(f"Error in Azure upload job for {machine_type}: {str(e)}")
        
        # Update execution status to 'failed' on error
        if 'copy_state' in locals():
            copy_state.last_execution_time = get_ist_now()
            copy_state.last_execution_status = 'failed'
            db.commit()
    finally:
        db.close()

# def remove_azure_upload_state_job(machine_type: str):
    """
    Remove the Azure upload state job for a specific machine type
    """
    job_id = f"azure_upload_state_{machine_type}"
    recurring_job_id = f"azure_upload_state_{machine_type}_recurring"
    
    # Remove main job
    if scheduler.get_job(job_id):
        scheduler.remove_job(job_id)
        logger.info(f"Removed Azure upload state job for {machine_type}")
    else:
        logger.info(f"No main Azure job found for {machine_type}")
    
    # Remove recurring setup job
    if scheduler.get_job(recurring_job_id):
        scheduler.remove_job(recurring_job_id)
        logger.info(f"Removed Azure recurring setup job for {machine_type}")
    else:
        logger.info(f"No Azure recurring setup job found for {machine_type}")

# def start_azure_upload_scheduler(machine_type: str):
#     """
#     Start Azure upload scheduler for a specific machine type
#     This can be called manually to enable Azure uploads
#     """
#     try:
#         add_azure_upload_state_job(machine_type)
#         logger.info(f"✅ Started Azure upload scheduler for {machine_type} (every 2 hours)")
#         return {"success": True, "message": f"Azure upload scheduler started for {machine_type}"}
#     except Exception as e:
#         logger.error(f"Failed to start Azure upload scheduler for {machine_type}: {e}")
#         return {"success": False, "error": str(e)}

# def stop_azure_upload_scheduler(machine_type: str):
#     """
#     Stop Azure upload scheduler for a specific machine type
#     """
#     job_id = f"azure_upload_state_{machine_type}"
#     
#     try:
#         if scheduler.get_job(job_id):
#             scheduler.remove_job(job_id)
#             logger.info(f"✅ Stopped Azure upload scheduler for {machine_type}")
#             return {"success": True, "message": f"Azure upload scheduler stopped for {machine_type}"}
#         else:
#             logger.info(f"No Azure upload scheduler found for {machine_type}")
#             return {"success": True, "message": f"No Azure upload scheduler found for {machine_type}"}
#     except Exception as e:
#         logger.error(f"Failed to stop Azure upload scheduler for {machine_type}: {e}")
#         return {"success": False, "error": str(e)}

def check_password_expiry():
    """
    Scheduled job to check for expired passwords and create notifications for superadmin
    Runs daily at midnight (00:00)
    """
    logger.info(f"🔐 PASSWORD EXPIRY CHECK: Starting password expiry check at {get_ist_now()}")
    
    db = get_db_session()
    if not db:
        logger.error("Failed to get database session for password expiry check")
        return
    
    try:
        from ..models.user import User
        from ..models.role import Role
        from ..models.notification import Notification
        from ..core.config import settings
        
        # Get expiry from config - use minutes if set, otherwise use days
        if settings.PASSWORD_EXPIRY_MINUTES > 0:
            expiry_minutes = settings.PASSWORD_EXPIRY_MINUTES
            expiry_threshold = datetime.now() - timedelta(minutes=expiry_minutes)
            expiry_unit = "minutes"
            expiry_value = expiry_minutes
        else:
            expiry_days = settings.PASSWORD_EXPIRY_DAYS
            expiry_threshold = datetime.now() - timedelta(days=expiry_days)
            expiry_unit = "days"
            expiry_value = expiry_days
        
        # Find users with expired passwords (excluding systemadmin)
        expired_users = db.query(User).join(Role).filter(
            User.password_updated_at < expiry_threshold,
            Role.name != 'systemadmin',  # Exclude systemadmin
            User.is_active == True
        ).all()
        
        logger.info(f"Found {len(expired_users)} users with expired passwords")
        
        # Get superadmin user (user_id = 1 or username = 'superadmin')
        superadmin = db.query(User).join(Role).filter(
            Role.name == 'superadmin',
            User.username == 'superadmin'
        ).first()
        
        if not superadmin:
            logger.warning("Superadmin user not found, cannot create notifications")
            return
        
        # Create notifications for each expired user
        notifications_created = 0
        for user in expired_users:
            # Check if notification already exists for this user (unread)
            existing_notification = db.query(Notification).filter(
                Notification.user_id == superadmin.id,
                Notification.is_read == False,
                Notification.type == 'password_expired',
                Notification.message.like(f"%{user.username}%")
            ).first()
            
            if not existing_notification:
                # Calculate time expired
                time_diff = datetime.now() - user.password_updated_at
                if settings.PASSWORD_EXPIRY_MINUTES > 0:
                    minutes_expired = int(time_diff.total_seconds() / 60)
                    message = f"User '{user.username}' (ID: {user.id}) has an expired password. Password was last updated {minutes_expired} minutes ago (expires after {expiry_value} minutes)."
                else:
                    days_expired = time_diff.days
                    message = f"User '{user.username}' (ID: {user.id}) has an expired password. Password was last updated {days_expired} days ago (expires after {expiry_value} days)."
                
                notification = Notification(
                    user_id=superadmin.id,
                    message=message,
                    is_read=False,
                    type='password_expired',
                    created_at=datetime.now()
                )
                db.add(notification)
                notifications_created += 1
                logger.info(f"Created notification for expired password: {user.username}")
        
        if notifications_created > 0:
            db.commit()
            logger.info(f"✅ Created {notifications_created} password expiry notifications for superadmin")
        else:
            logger.info("No new password expiry notifications needed")
            
    except Exception as e:
        logger.error(f"Error in password expiry check: {str(e)}")
        db.rollback()
    finally:
        db.close()

def add_password_expiry_job():
    """
    Add password expiry check job
    - Always runs daily at midnight (00:00)
    - PASSWORD_EXPIRY_MINUTES only affects the expiry threshold, not the schedule
    """
    from ..core.config import settings
    
    job_id = "password_expiry_check"
    immediate_job_id = "password_expiry_check_immediate"
    
    # Remove existing jobs if they exist
    if scheduler.get_job(job_id):
        scheduler.remove_job(job_id)
        logger.info("Removed existing password expiry check job")
    if scheduler.get_job(immediate_job_id):
        scheduler.remove_job(immediate_job_id)
        logger.info("Removed existing immediate password expiry check job")
    
    # Always run daily at midnight (regardless of PASSWORD_EXPIRY_MINUTES setting)
    scheduler.add_job(
        func=check_password_expiry,
        trigger=CronTrigger(hour=0, minute=0),  # Daily at midnight
        id=job_id,
        name="Password Expiry Check (Daily at Midnight)",
        replace_existing=True
    )
    
    # Log the expiry settings
    if settings.PASSWORD_EXPIRY_MINUTES > 0:
        logger.info(f"Added password expiry check job (daily at midnight, expires after {settings.PASSWORD_EXPIRY_MINUTES} minutes)")
    else:
        logger.info(f"Added password expiry check job (daily at midnight, expires after {settings.PASSWORD_EXPIRY_DAYS} days)")

def initialize_scheduler_from_db():
    """
    Initialize scheduler jobs based on active copy-all states in database
    This should be called on application startup
    """
    db = get_db_session()
    if not db:
        logger.error("Failed to get database session for scheduler initialization")
        return
    
    try:
        # Get all active copy-all states
        active_states = db.query(CopyAllState).filter(
            CopyAllState.is_active == True
        ).all()
        
        logger.info(f"Found {len(active_states)} active copy-all states")
        
        for state in active_states:
            add_periodic_copy_job(state.machine_type)
            # Enable Azure upload jobs for all machine types
            # add_azure_upload_state_job(state.machine_type)
            logger.info(f"Initialized scheduler jobs for {state.machine_type}")
        
        # Add password expiry check job
        add_password_expiry_job()
        logger.info("Initialized password expiry check job")
            
    except Exception as e:
        logger.error(f"Error initializing scheduler from database: {str(e)}")
    finally:
        db.close()

# Start scheduler on module import
start_scheduler()
