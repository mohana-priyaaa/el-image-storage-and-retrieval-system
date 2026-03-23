from azure.storage.blob import BlobServiceClient, BlobClient, ContainerClient
import os
import logging
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from sqlalchemy.orm import Session
from ..db.session import SessionLocal
from datetime import datetime, timedelta
import schedule
import time as time_module
from threading import Event

# Configure logging
logger = logging.getLogger(__name__)

# --- Configuration ---
connect_str = "DefaultEndpointsProtocol=https;AccountName=qdrsystem;AccountKey=DefaultEndpointsProtocol=https;AccountName=qdrsystem;AccountKey=Qw/fMQCI7FXN8qRiheaVHy6kRTo1Ftkz0JSadx9ShE/CJKpECjhebM52jyBGWi5EYBeMY4Cex0wP+ASt7BU8bA==;EndpointSuffix=core.windows.net;EndpointSuffix=core.windows.net"
container_name = "newfilecenter"

# Upload configuration for non-blocking uploads
AZURE_UPLOAD_CONFIG = {
    'max_workers': 5,              # Reduced workers to avoid overwhelming server
    'batch_size': 50,              # Smaller batches for better memory management
    'chunk_size': 4 * 1024 * 1024, # 4MB chunks for large files
    'retry_attempts': 3,           # Retry failed uploads
    'timeout': 300,                # 5 minute timeout per file
    'progress_file': 'azure_upload_progress.json',
    'max_concurrent_uploads': 3    # Limit concurrent uploads to prevent server lag
}

def get_machine_config(machine_type):
    """Get configuration for different machine types"""
    configs = {
        'el': {
            'file_extensions': ('.jpg', '.jpeg', '.png', '.gif', '.bmp', '.tiff', '.webp'),
            'source_folder': r'\\172.18.100.67\NewFileCenter\EL-images',
            'db_table': 'metadata.elimages',
            'description': 'EL machine images'
        },
        'rfid': {
            'file_extensions': ('.rfid', '.txt', '.csv', '.dat', '.log', '.pdf'),
            'source_folder': r'\\172.18.100.67\NewFileCenter\RFID',
            'db_table': 'metadata.elimages',
            'description': 'RFID machine data files'
        },
        'ivc': {
            'file_extensions': ('.ivc', '.dat', '.txt', '.log'),
            'source_folder': r'\\172.18.100.67\NewFileCenter\IVC',
            'db_table': 'metadata.elimages',
            'description': 'IVC machine data files'
        }
    }
    return configs.get(machine_type.lower(), configs['el'])

# --- Initialize Azure Blob Service Client ---
blob_service_client = BlobServiceClient.from_connection_string(connect_str)
container_client = blob_service_client.get_container_client(container_name)

# Global scheduler control
scheduler_running = Event()
scheduler_thread = None

def upload_files_to_azure(machine_type: str = "el"):
    """
    Upload files to Azure Blob Storage and insert metadata into database
    This function will be called by the scheduler every 2 hours
    """
    db = SessionLocal()
    try:
        # Get machine configuration
        config = get_machine_config(machine_type)
        local_folder = config['source_folder']
        file_extensions = config['file_extensions']
        db_table = config['db_table']
        description = config['description']
        
        logger.info(f" Starting Azure upload for {machine_type} machine type")
        logger.info(f" Source folder: {local_folder}")
        logger.info(f" File extensions: {file_extensions}")
        logger.info(f" Database table: {db_table}")
        logger.info(f" Description: {description}")
        
        # Ensure container exists
        try:
            container_client.get_container_properties()
            logger.info(f"Container '{container_name}' already exists.")
        except Exception:
            blob_service_client.create_container(container_name)
            logger.info(f"Container '{container_name}' created.")

        uploaded_count = 0
        skipped_count = 0
        error_count = 0

        # Step 1: Check database for existing files (filter by azure_path to find only uploaded files)
        logger.info("🔍 Checking database for already uploaded files...")
        try:
            from sqlalchemy import text
            existing_query = f"""
                SELECT file_name, azure_path FROM {db_table}
            """
            existing_files = db.execute(text(existing_query))
            existing_files_dict = {row[0]: row[1] for row in existing_files}
            logger.info(f"📊 Found {len(existing_files_dict)} files in database")
        except Exception as db_check_error:
            logger.warning(f"Database check failed: {db_check_error}")
            existing_files_dict = {}

        # Step 2: Process files - only upload if not in database or azure_path is NULL
        for root, dirs, files in os.walk(local_folder):
            for filename in files:
                if filename.lower().endswith(file_extensions):
                    file_path = os.path.join(root, filename)
                    relative_path = os.path.relpath(file_path, local_folder)
                    
                    # Create machine-type-specific folder structure in Azure
                    machine_type_upper = machine_type.upper()
                    blob_name = f"{machine_type_upper}/{relative_path}".replace("\\", "/")
                    azure_url = f"https://qdrsystem.blob.core.windows.net/{container_name}/{blob_name}"

                    # Check if file exists in database
                    file_in_db = filename in existing_files_dict
                    
                    if file_in_db:
                        # File exists in DB - check if it has azure_path
                        existing_azure_path = existing_files_dict[filename]
                        
                        if existing_azure_path and existing_azure_path != "":
                            # File already uploaded to Azure
                            logger.debug(f" Skipping {blob_name} (already in database with azure_path)")
                            skipped_count += 1
                            continue
                        else:
                            # File in DB but azure_path is NULL - needs upload
                            logger.info(f" File {filename} has NULL azure_path, will upload")
                    
                    # Upload to Azure Blob Storage
                    blob_client = container_client.get_blob_client(blob_name)
                    try:
                        with open(file_path, "rb") as data:
                            blob_client.upload_blob(data)
                        logger.info(f" Uploaded: {blob_name}")
                        uploaded_count += 1

                        # Immediately upload to database after successful Azure upload
                        try:
                            if file_in_db:
                                # File exists but had NULL azure_path - update it immediately
                                from sqlalchemy import text
                                update_query = f"""
                                    UPDATE {db_table} 
                                    SET azure_path = :azure_path
                                    WHERE file_name = :file_name
                                """
                                db.execute(text(update_query), {
                                    "file_name": filename,
                                    "azure_path": azure_url
                                })
                                db.commit()
                                logger.info(f"  ✅ Immediately updated DB for: {filename}")
                            else:
                                # New file - insert it immediately
                                from sqlalchemy import text
                                insert_query = f"""
                                    INSERT INTO {db_table} (file_name, azure_path)
                                    VALUES (:file_name, :azure_path)
                                """
                                db.execute(text(insert_query), {
                                    "file_name": filename, 
                                    "azure_path": azure_url
                                })
                                db.commit()
                                logger.info(f"  ✅ Immediately inserted into DB: {filename}")
                                
                        except Exception as db_error:
                            logger.error(f"  ❌ Database operation failed for {filename}: {db_error}")
                            db.rollback()
                            # Don't increment error_count for DB failures since Azure upload succeeded
                            
                    except Exception as upload_error:
                        logger.error(f" Error uploading {blob_name}: {upload_error}")
                        error_count += 1

        # Database operations are now handled immediately after each successful Azure upload
        # No batch operations needed since we're doing immediate DB updates

        logger.info(f"Azure upload completed for {machine_type}. Uploaded: {uploaded_count}, Skipped: {skipped_count}, Errors: {error_count}")
        
        # Record upload status in database
        try:
            from ..models.upload_status import UploadStatus
            from datetime import datetime
            
            # Get or create upload status record
            upload_status = db.query(UploadStatus).filter(
                UploadStatus.machine_type == machine_type.lower(),
                UploadStatus.upload_type == 'azure'
            ).first()
            
            if not upload_status:
                upload_status = UploadStatus(
                    machine_type=machine_type.lower(),
                    upload_type='azure'
                )
                db.add(upload_status)
            
            # Update upload status
            upload_status.last_upload_time = datetime.now()
            upload_status.last_upload_status = 'success' if error_count == 0 else 'partial_success'
            upload_status.last_upload_count = uploaded_count
            upload_status.last_upload_skipped = skipped_count
            upload_status.last_upload_errors = error_count
            upload_status.last_error_message = None
            upload_status.updated_at = datetime.now()
            
            # Calculate next upload time (2 hours from now, matching the actual schedule)
            upload_status.next_scheduled_upload = datetime.now() + timedelta(hours=2)
            
            db.commit()
            logger.info(f" Recorded Azure upload status for {machine_type}")
            logger.info(f" Next scheduled upload: {upload_status.next_scheduled_upload}")
        
        except Exception as db_error:
            logger.error(f"Failed to record Azure upload status: {db_error}")
            db.rollback()
        
        return {
            "success": True,
            "uploaded_count": uploaded_count,
            "skipped_count": skipped_count,
            "error_count": error_count,
            "machine_type": machine_type,
            "next_upload_time": upload_status.next_scheduled_upload.isoformat() if 'upload_status' in locals() else None
        }
        
    except Exception as e:
        logger.error(f" Azure upload failed for {machine_type}: {e}")
        
        # Record failed upload status in database
        try:
            from ..models.upload_status import UploadStatus
            from datetime import datetime
            
            # Get or create upload status record
            upload_status = db.query(UploadStatus).filter(
                UploadStatus.machine_type == machine_type.lower(),
                UploadStatus.upload_type == 'azure'
            ).first()
            
            if not upload_status:
                upload_status = UploadStatus(
                    machine_type=machine_type.lower(),
                    upload_type='azure'
                )
                db.add(upload_status)
            
            # Update upload status with failure
            upload_status.last_upload_time = datetime.now()
            upload_status.last_upload_status = 'failed'
            upload_status.last_upload_count = 0
            upload_status.last_upload_skipped = 0
            upload_status.last_upload_errors = 1
            upload_status.last_error_message = str(e)
            upload_status.updated_at = datetime.now()
            
            # Calculate next upload time (2 hours from now, matching the actual schedule)
            upload_status.next_scheduled_upload = datetime.now() + timedelta(hours=2)
            
            db.commit()
            logger.info(f" Recorded failed Azure upload status for {machine_type}")
            
        except Exception as db_error:
            logger.error(f"Failed to record failed Azure upload status: {db_error}")
            db.rollback()
        
        return {
            "success": False,
            "error": str(e),
            "machine_type": machine_type
        }
    finally:
        # Ensure database session is always closed
        if 'db' in locals():
            db.close()

def start_azure_scheduler():
    """
    Start the Azure upload scheduler that runs every 2 hours
    """
    global scheduler_running, scheduler_thread
    
    if scheduler_running.is_set():
        logger.info("Azure scheduler is already running")
        return {"success": True, "message": "Azure scheduler is already running"}
    
    # Clear any existing schedules
    schedule.clear()
    
    # Schedule Azure uploads for all machine types every 2 hours
    machine_types = ['el', 'rfid', 'ivc']
    
    for machine_type in machine_types:
        schedule.every(2).hours.do(upload_files_to_azure, machine_type)
        logger.info(f" Scheduled Azure upload for {machine_type} every 2 hours")
    
    # Run immediate upload for all machine types first
    logger.info(" Running immediate upload for all machine types...")
    for machine_type in machine_types:
        logger.info(f" Starting immediate upload for {machine_type}")
        try:
            result = upload_files_to_azure(machine_type)
            if result["success"]:
                logger.info(f" Immediate upload completed for {machine_type}: {result['uploaded_count']} files uploaded")
            else:
                logger.error(f" Immediate upload failed for {machine_type}: {result.get('error', 'Unknown error')}")
        except Exception as e:
            logger.error(f" Error during immediate upload for {machine_type}: {e}")
    
    # Mark scheduler as running
    scheduler_running.set()
    
    # Start scheduler in background thread
    def run_scheduler():
        logger.info(" Starting Azure upload scheduler (every 2 hours)")
        while scheduler_running.is_set():
            schedule.run_pending()
            time_module.sleep(60)  # Check every minute
        logger.info(" Azure upload scheduler stopped")
    
    scheduler_thread = threading.Thread(target=run_scheduler, daemon=True)
    scheduler_thread.start()

    logger.info("Azure upload scheduler started successfully")
    return {"success": True, "message": "Azure upload scheduler started with immediate upload, then every 2 hours"}

def stop_azure_scheduler():
    """
    Stop the Azure upload scheduler
    """
    global scheduler_running, scheduler_thread
    
    if not scheduler_running.is_set():
        logger.info("Azure scheduler is not running")
        return {"success": True, "message": "Azure scheduler is not running"}
    
    # Stop scheduler
    scheduler_running.clear()
    
    # Clear all scheduled jobs
    schedule.clear()
    
    # Wait for scheduler thread to finish
    if scheduler_thread and scheduler_thread.is_alive():
        scheduler_thread.join(timeout=5)
    
    logger.info("Azure upload scheduler stopped")
    return {"success": True, "message": "Azure upload scheduler stopped"}

def get_azure_scheduler_status():
    """
    Get the current status of the Azure upload scheduler
    """
    db = SessionLocal()
    try:
        from ..models.upload_status import UploadStatus
        
        # Get all Azure upload status records
        upload_statuses = db.query(UploadStatus).filter(
            UploadStatus.upload_type == 'azure'
        ).all()
        
        status_info = {
            "scheduler_running": scheduler_running.is_set(),
            "machine_types": []
        }
        
        for status in upload_statuses:
            status_info["machine_types"].append({
                "machine_type": status.machine_type,
                "last_upload_time": status.last_upload_time.isoformat() if status.last_upload_time else None,
                "last_upload_status": status.last_upload_status,
                "last_upload_count": status.last_upload_count,
                "last_upload_skipped": status.last_upload_skipped,
                "last_upload_errors": status.last_upload_errors,
                "last_error_message": status.last_error_message,
                "is_scheduled": status.is_scheduled,
                "next_scheduled_upload": status.next_scheduled_upload.isoformat() if status.next_scheduled_upload else None,
                "created_at": status.created_at.isoformat() if status.created_at else None,
                "updated_at": status.updated_at.isoformat() if status.updated_at else None
            })
        
        return status_info
        
    except Exception as e:
        logger.error(f"Error getting Azure scheduler status: {e}")
        return {"error": str(e)}
    finally:
        db.close()

def manual_azure_upload(machine_type: str = "el"):
    """
    Manually trigger Azure upload for a specific machine type
    """
    logger.info(f" Manual Azure upload triggered for {machine_type}")
    return upload_files_to_azure(machine_type)

# Legacy code for direct execution (keeping for backward compatibility)
if __name__ == "__main__":
    try:
        # --- Setup database connection ---
        from sqlalchemy import text
        db = SessionLocal()
        
        # Get machine configuration (default to 'el' for legacy code)
        config = get_machine_config("el")
        local_folder = config['source_folder']
        file_extensions = config['file_extensions']
        db_table = config['db_table']
        
        print(f"Using configuration for EL machine type")
        print(f"Source folder: {local_folder}")
        print(f"File extensions: {file_extensions}")
        print(f"Database table: {db_table}")
        
        # --- Ensure container exists ---
        try:
            container_client.get_container_properties()
            print(f"Container '{container_name}' already exists.")
        except Exception:
            blob_service_client.create_container(container_name)
            print(f"Container '{container_name}' created.")

        # --- Recursively upload all files, organizing by machine type ---
        machine_type_upper = machine_type.upper()
        for root, dirs, files in os.walk(local_folder):
            for filename in files:
                if filename.lower().endswith(file_extensions):
                    file_path = os.path.join(root, filename)
                    relative_path = os.path.relpath(file_path, local_folder)
                    # Create machine-type-specific folder structure
                    blob_name = f"{machine_type_upper}/{relative_path}".replace("\\", "/")

                    blob_client = container_client.get_blob_client(blob_name)

                    try:
                        # Check if blob already exists
                        blob_client.get_blob_properties()
                        print(f" Skipping {blob_name} (already uploaded)")
                    except Exception:
                        # Upload to Azure Blob Storage
                        with open(file_path, "rb") as data:
                            blob_client.upload_blob(data)
                        print(f"✅ Uploaded: {blob_name}")

                        azure_url = f"https://qdrsystem.blob.core.windows.net/{container_name}/{blob_name}"

                        # Immediately insert record into PostgreSQL using SQLAlchemy
                        try:
                            insert_query = f"""
                                INSERT INTO {db_table} (file_name, azure_path)
                                VALUES (:file_name, :azure_path)
                            """
                            db.execute(text(insert_query), {
                                "file_name": filename, 
                                "azure_path": azure_url
                            })
                            db.commit()
                            print(f"🗃️  ✅ Immediately inserted into DB: {filename}")
                        except Exception as db_error:
                            print(f"🗃️  ❌ Database insert failed for {filename}: {db_error}")
                            db.rollback()

        # --- Cleanup ---
        try:
            db.close()
            print("✅ All uploads and immediate database inserts completed.")
        except Exception as cleanup_error:
            print(f" Error during cleanup: {cleanup_error}")
            
    except Exception as main_error:
        print(f" Error in main execution: {main_error}")
        # Try to cleanup if connection was established
        try:
            if 'db' in locals():
                db.close()
        except:
            pass
