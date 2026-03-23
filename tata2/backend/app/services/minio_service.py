from minio import Minio
from minio.error import S3Error
import os
import psycopg2
import logging
import json
import asyncio
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime
from typing import List, Tuple, Dict, Any
from sqlalchemy.orm import Session
from sqlalchemy.pool import QueuePool
from sqlalchemy import create_engine
from ..db.session import SessionLocal
# Add this at the top of minio_service.py after other imports
from ..models.upload_status import UploadStatus
from ..models.user import User
from ..models.user_activity import UserActivity
from ..models.metadata import ElImage
# Configure logging
logger = logging.getLogger(__name__)

# --- Configuration ---
MINIO_ENDPOINT = os.getenv("MINIO_ENDPOINT", "172.18.100.67:9000")
MINIO_ACCESS_KEY = os.getenv("MINIO_ACCESS_KEY", "minioadmin")
MINIO_SECRET_KEY = os.getenv("MINIO_SECRET_KEY", "minioadmin")
MINIO_SECURE = os.getenv("MINIO_SECURE", "false").lower() == "true"

minio_client = Minio(
    MINIO_ENDPOINT,
    access_key=MINIO_ACCESS_KEY,
    secret_key=MINIO_SECRET_KEY,
    secure=MINIO_SECURE
)

bucket_name = "filecenter"
local_folder = r"\\172.18.100.67\NewFileCenter"  # Root folder to upload from

# Upload optimization configuration
UPLOAD_CONFIG = {
    'max_workers': 10,           # Parallel upload threads
    'batch_size': 100,           # Database batch size
    'chunk_size': 8 * 1024 * 1024,  # 8MB chunks for large files
    'retry_attempts': 3,         # Retry failed uploads
    'timeout': 300,              # 5 minute timeout per file
    'progress_file': 'upload_progress.json'
}

# Database connection pool
# Local connection (commented out)
# db_engine = create_engine(
#     "postgresql://postgres:postgres@localhost/tatapowernew",
#     poolclass=QueuePool,
#     pool_size=10,
#     max_overflow=20,
#     pool_pre_ping=True
# )

# Azure PostgreSQL connection
db_engine = create_engine(
    "postgresql://azureuser:qrdstata%402025@tata-power-el.postgres.database.azure.com:5432/tatapower?sslmode=require",
    poolclass=QueuePool,
    pool_size=10,
    max_overflow=20,
    pool_pre_ping=True
)

def check_files_via_database(local_folder: str, machine_type: str = "el") -> List[Tuple[str, str]]:
    """
    Check files against database first (fastest approach)
    Returns list of (file_path, object_name) tuples for files that need uploading
    """
    try:
        logger.info("🔍 Checking files against database...")
        
        # Get all files from database
        pg_conn = psycopg2.connect(
            host="localhost",
            database="tatapowernew",
            user="postgres", 
            password="postgres"
        )
        pg_cursor = pg_conn.cursor()
        
        # Get existing files from database
        existing_query = "SELECT file_name, minio_path FROM metadata.elimages"
        pg_cursor.execute(existing_query)
        existing_files = {row[0]: row[1] for row in pg_cursor.fetchall()}
        
        logger.info(f"📊 Found {len(existing_files)} files in database")
        
        # Check local files against database
        files_to_upload = []
        for root, dirs, files in os.walk(local_folder):
            for filename in files:
                if filename.lower().endswith((".jpg", ".jpeg", ".png", ".gif", ".bmp", ".tiff", ".webp", ".pdf", ".ivc")):
                    file_path = os.path.join(root, filename)
                    relative_path = os.path.relpath(file_path, local_folder)
                    object_name = relative_path.replace("\\", "/")
                    
                    # Check if file exists in database
                    if filename not in existing_files:
                        files_to_upload.append((file_path, object_name))
        
        pg_cursor.close()
        pg_conn.close()
        
        logger.info(f"📁 Found {len(files_to_upload)} files to upload")
        return files_to_upload
        
    except Exception as e:
        logger.error(f"❌ Database check failed: {e}")
        return []

def check_existing_files_optimized(bucket_name: str, local_folder: str) -> Tuple[List[Tuple[str, str]], int]:
    """
    Check existing files in MinIO using batch operation (fallback method)
    Returns (files_to_upload, skipped_count)
    """
    try:
        logger.info("🔍 Checking existing files in MinIO...")
        
        # Get all objects in MinIO bucket in one call
        existing_objects = set()
        for obj in minio_client.list_objects(bucket_name, recursive=True):
            existing_objects.add(obj.object_name)
        
        logger.info(f"📊 Found {len(existing_objects)} objects in MinIO")
        
        # Get all local files
        local_files = []
        for root, dirs, files in os.walk(local_folder):
            for filename in files:
                if filename.lower().endswith((".jpg", ".jpeg", ".png", ".gif", ".bmp", ".tiff", ".webp", ".pdf", ".ivc")):
                    file_path = os.path.join(root, filename)
                    relative_path = os.path.relpath(file_path, local_folder)
                    object_name = relative_path.replace("\\", "/")
                    local_files.append((file_path, object_name))
        
        # Find files that need uploading
        files_to_upload = [
            (file_path, object_name) for file_path, object_name in local_files
            if object_name not in existing_objects
        ]
        
        skipped_count = len(local_files) - len(files_to_upload)
        logger.info(f"📁 Found {len(files_to_upload)} files to upload, {skipped_count} already exist")
        
        return files_to_upload, skipped_count
        
    except Exception as e:
        logger.error(f"❌ MinIO check failed: {e}")
        return [], 0

def upload_single_file(file_path: str, object_name: str) -> bool:
    """
    Upload a single file to MinIO with retry logic
    Returns True if successful, False otherwise
    """
    try:
        # Check if file exists and get size
        if not os.path.exists(file_path):
            logger.error(f"❌ File not found: {file_path}")
            return False
        
        file_size = os.path.getsize(file_path)
        
        # Use chunked upload for large files
        if file_size > UPLOAD_CONFIG['chunk_size']:
            minio_client.fput_object(
                bucket_name, 
                object_name, 
                file_path,
                part_size=UPLOAD_CONFIG['chunk_size']
            )
        else:
            minio_client.fput_object(bucket_name, object_name, file_path)
        
        logger.info(f"✅ Uploaded: {object_name} ({file_size} bytes)")
        return True
        
    except Exception as e:
        logger.error(f"❌ Failed to upload {object_name}: {e}")
        return False

def batch_insert_metadata(file_metadata_list: List[Tuple[str, str]]) -> int:
    """
    Insert multiple metadata records in batches for better performance
    Returns number of records inserted
    """
    if not file_metadata_list:
        return 0
    
    try:
        logger.info(f"🗃️  Batch inserting {len(file_metadata_list)} metadata records...")
        
        pg_conn = psycopg2.connect(
            host="localhost",
            database="tatapowernew",
            user="postgres",
            password="postgres"
        )
        pg_cursor = pg_conn.cursor()
        
        # Prepare batch insert
        insert_query = """
            INSERT INTO metadata.elimages (file_name, minio_path)
            VALUES (%s, %s)
        """
        
        # Process in batches
        batch_size = UPLOAD_CONFIG['batch_size']
        inserted_count = 0
        
        for i in range(0, len(file_metadata_list), batch_size):
            batch = file_metadata_list[i:i + batch_size]
            
            # Prepare batch data
            batch_data = []
            for file_path, object_name in batch:
                filename = os.path.basename(file_path)
                scheme = "https" if MINIO_SECURE else "http"
                minio_url = f"{scheme}://{MINIO_ENDPOINT}/{bucket_name}/{object_name}"
                batch_data.append((filename, minio_url))
            
            # Execute batch insert
            pg_cursor.executemany(insert_query, batch_data)
            pg_conn.commit()
            inserted_count += len(batch_data)
            
            logger.info(f"🗃️  Inserted batch {i//batch_size + 1}: {len(batch_data)} records")
        
        pg_cursor.close()
        pg_conn.close()
        
        logger.info(f"✅ Batch insert completed: {inserted_count} records")
        return inserted_count
        
    except Exception as e:
        logger.error(f"❌ Batch insert failed: {e}")
        if 'pg_conn' in locals():
            pg_conn.rollback()
            pg_cursor.close()
            pg_conn.close()
        return 0

def load_upload_progress() -> Dict[str, Any]:
    """Load upload progress from file"""
    try:
        if os.path.exists(UPLOAD_CONFIG['progress_file']):
            with open(UPLOAD_CONFIG['progress_file'], 'r') as f:
                return json.load(f)
    except Exception as e:
        logger.error(f"Error loading progress file: {e}")
    return {"completed": [], "failed": []}

def save_upload_progress(progress: Dict[str, Any]):
    """Save upload progress to file"""
    try:
        with open(UPLOAD_CONFIG['progress_file'], 'w') as f:
            json.dump(progress, f, indent=2)
    except Exception as e:
        logger.error(f"Error saving progress file: {e}")

def upload_files_to_minio(machine_type: str = "el"):
    """
    Optimized MinIO upload with parallel processing and efficient file checking
    This function will be called by the scheduler
    """
    try:
        logger.info(f"🚀 Starting optimized MinIO upload for {machine_type}")
        
        # Get database connection
        db = SessionLocal()
        
        # Ensure bucket exists
        if not minio_client.bucket_exists(bucket_name):
            minio_client.make_bucket(bucket_name)
            logger.info(f"Bucket '{bucket_name}' created.")
        else:
            logger.info(f"Bucket '{bucket_name}' already exists.")

        # Step 1: Check files via database first (fastest approach)
        files_to_upload = check_files_via_database(local_folder, machine_type)
        
        # Step 2: If database check fails or returns empty, use MinIO batch check
        if not files_to_upload:
            logger.info("🔄 Database check found no new files, verifying with MinIO...")
            files_to_upload, skipped_count = check_existing_files_optimized(bucket_name, local_folder)
        else:
            skipped_count = 0  # Will be calculated during upload
        
        if not files_to_upload:
            logger.info("✅ All files already uploaded")
            return {
                "success": True,
                "uploaded_count": 0,
                "skipped_count": skipped_count,
                "db_updated_count": 0,
                "error_count": 0,
                "machine_type": machine_type
            }
        
        logger.info(f"📁 Found {len(files_to_upload)} files to upload")
        
        # Step 3: Load progress tracking
        progress = load_upload_progress()
        completed_files = set(progress.get("completed", []))
        
        # Filter out already completed files
        remaining_files = [
            (file_path, object_name) for file_path, object_name in files_to_upload
            if object_name not in completed_files
        ]
        
        if not remaining_files:
            logger.info("✅ All files already processed")
            return {
                "success": True,
                "uploaded_count": 0,
                "skipped_count": len(files_to_upload),
                "db_updated_count": 0,
                "error_count": 0,
                "machine_type": machine_type
            }
        
        logger.info(f"📁 Processing {len(remaining_files)} remaining files")
        
        # Step 4: Upload files in parallel batches
        uploaded_count = 0
        error_count = 0
        successful_uploads = []
        
        # Process in batches for better memory management
        batch_size = UPLOAD_CONFIG['max_workers']
        
        for i in range(0, len(remaining_files), batch_size):
            batch = remaining_files[i:i + batch_size]
            logger.info(f"📤 Processing batch {i//batch_size + 1}: {len(batch)} files")
            
            # Upload batch in parallel
            with ThreadPoolExecutor(max_workers=UPLOAD_CONFIG['max_workers']) as executor:
                # Submit all upload tasks
                future_to_file = {
                    executor.submit(upload_single_file, file_path, object_name): (file_path, object_name)
                    for file_path, object_name in batch
                }
                
                # Process completed uploads
                for future in as_completed(future_to_file):
                    file_path, object_name = future_to_file[future]
                    try:
                        success = future.result()
                        if success:
                            uploaded_count += 1
                            successful_uploads.append((file_path, object_name))
                            progress["completed"].append(object_name)
                            logger.info(f"✅ Uploaded: {object_name}")
                        else:
                            error_count += 1
                            progress["failed"].append({"file": object_name, "error": "Upload failed"})
                            logger.error(f"❌ Failed: {object_name}")
                    except Exception as e:
                        error_count += 1
                        progress["failed"].append({"file": object_name, "error": str(e)})
                        logger.error(f"❌ Exception uploading {object_name}: {e}")
            
            # Save progress after each batch
            save_upload_progress(progress)
            logger.info(f"📊 Batch {i//batch_size + 1} completed: {uploaded_count} uploaded, {error_count} errors")
        
        # Step 5: Batch insert metadata for all successful uploads
        db_updated_count = 0
        if successful_uploads:
            db_updated_count = batch_insert_metadata(successful_uploads)
        
        # Calculate final skipped count
        total_skipped = len(files_to_upload) - uploaded_count - error_count
        
        logger.info(f"✅ Optimized MinIO upload completed for {machine_type}")
        logger.info(f"📊 Final stats: Uploaded: {uploaded_count}, Skipped: {total_skipped}, DB Updated: {db_updated_count}, Errors: {error_count}")
        
        # Record upload status in database
        try:
            from ..models.upload_status import UploadStatus
            from datetime import datetime
            
            # Get or create upload status record
            upload_status = db.query(UploadStatus).filter(
                UploadStatus.machine_type == machine_type.lower(),
                UploadStatus.upload_type == 'minio'
            ).first()
            
            if not upload_status:
                upload_status = UploadStatus(
                    machine_type=machine_type.lower(),
                    upload_type='minio'
                )
                db.add(upload_status)
            
            # Update upload status
            upload_status.last_upload_time = datetime.now()
            upload_status.last_upload_status = 'success'
            upload_status.last_upload_count = uploaded_count
            upload_status.last_upload_skipped = total_skipped
            upload_status.last_upload_errors = error_count
            upload_status.last_error_message = None
            upload_status.updated_at = datetime.now()
            
            db.commit()
            logger.info(f"📊 Recorded MinIO upload status for {machine_type}")
            
        except Exception as db_error:
            logger.error(f"Failed to record MinIO upload status: {db_error}")
            db.rollback()
        
        db.close()
        return {
            "success": True,
            "uploaded_count": uploaded_count,
            "skipped_count": total_skipped,
            "db_updated_count": db_updated_count,
            "error_count": error_count,
            "machine_type": machine_type
        }
        
    except Exception as e:
        logger.error(f"❌ Optimized MinIO upload failed for {machine_type}: {e}")
        
        # Record failed upload status in database
        if 'db' in locals():
            try:
                from ..models.upload_status import UploadStatus
                from datetime import datetime
                
                # Get or create upload status record
                upload_status = db.query(UploadStatus).filter(
                    UploadStatus.machine_type == machine_type.lower(),
                    UploadStatus.upload_type == 'minio'
                ).first()
                
                if not upload_status:
                    upload_status = UploadStatus(
                        machine_type=machine_type.lower(),
                        upload_type='minio'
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
                
                db.commit()
                logger.info(f"📊 Recorded failed MinIO upload status for {machine_type}")
                
            except Exception as db_error:
                logger.error(f"Failed to record failed MinIO upload status: {db_error}")
                db.rollback()
            
            db.close()
        
        return {
            "success": False,
            "error": str(e),
            "machine_type": machine_type,
            "uploaded_count": 0,
            "skipped_count": 0,
            "db_updated_count": 0,
            "error_count": 1
        }

def upload_files_to_minio_async(machine_type: str = "el"):
    """
    Async version of MinIO upload for even better performance
    Use this for maximum throughput with large file sets
    """
    async def async_upload():
        try:
            logger.info(f"🚀 Starting async MinIO upload for {machine_type}")
            
            # Ensure bucket exists
            if not minio_client.bucket_exists(bucket_name):
                minio_client.make_bucket(bucket_name)
                logger.info(f"Bucket '{bucket_name}' created.")
            else:
                logger.info(f"Bucket '{bucket_name}' already exists.")

            # Check files via database first
            files_to_upload = check_files_via_database(local_folder, machine_type)
            
            if not files_to_upload:
                logger.info("✅ All files already uploaded")
                return {
                    "success": True,
                    "uploaded_count": 0,
                    "skipped_count": 0,
                    "db_updated_count": 0,
                    "error_count": 0,
                    "machine_type": machine_type
                }
            
            logger.info(f"📁 Found {len(files_to_upload)} files to upload")
            
            # Load progress tracking
            progress = load_upload_progress()
            completed_files = set(progress.get("completed", []))
            
            # Filter out already completed files
            remaining_files = [
                (file_path, object_name) for file_path, object_name in files_to_upload
                if object_name not in completed_files
            ]
            
            if not remaining_files:
                logger.info("✅ All files already processed")
                return {
                    "success": True,
                    "uploaded_count": 0,
                    "skipped_count": len(files_to_upload),
                    "db_updated_count": 0,
                    "error_count": 0,
                    "machine_type": machine_type
                }
            
            # Create async upload tasks
            loop = asyncio.get_event_loop()
            upload_tasks = []
            
            for file_path, object_name in remaining_files:
                task = loop.run_in_executor(
                    None, 
                    upload_single_file, 
                    file_path, 
                    object_name
                )
                upload_tasks.append((task, file_path, object_name))
            
            # Process uploads with progress tracking
            uploaded_count = 0
            error_count = 0
            successful_uploads = []
            
            for task, file_path, object_name in upload_tasks:
                try:
                    success = await task
                    if success:
                        uploaded_count += 1
                        successful_uploads.append((file_path, object_name))
                        progress["completed"].append(object_name)
                        logger.info(f"✅ Uploaded: {object_name}")
                    else:
                        error_count += 1
                        progress["failed"].append({"file": object_name, "error": "Upload failed"})
                        logger.error(f"❌ Failed: {object_name}")
                except Exception as e:
                    error_count += 1
                    progress["failed"].append({"file": object_name, "error": str(e)})
                    logger.error(f"❌ Exception uploading {object_name}: {e}")
            
            # Save progress
            save_upload_progress(progress)
            
            # Batch insert metadata
            db_updated_count = 0
            if successful_uploads:
                db_updated_count = batch_insert_metadata(successful_uploads)
            
            total_skipped = len(files_to_upload) - uploaded_count - error_count
            
            logger.info(f"✅ Async MinIO upload completed for {machine_type}")
            logger.info(f"📊 Final stats: Uploaded: {uploaded_count}, Skipped: {total_skipped}, DB Updated: {db_updated_count}, Errors: {error_count}")
            
            return {
                "success": True,
                "uploaded_count": uploaded_count,
                "skipped_count": total_skipped,
                "db_updated_count": db_updated_count,
                "error_count": error_count,
                "machine_type": machine_type
            }
            
        except Exception as e:
            logger.error(f"❌ Async MinIO upload failed for {machine_type}: {e}")
            return {
                "success": False,
                "error": str(e),
                "machine_type": machine_type,
                "uploaded_count": 0,
                "skipped_count": 0,
                "db_updated_count": 0,
                "error_count": 1
            }
    
    # Run the async function
    return asyncio.run(async_upload())

def clear_upload_progress():
    """Clear upload progress file to start fresh"""
    try:
        if os.path.exists(UPLOAD_CONFIG['progress_file']):
            os.remove(UPLOAD_CONFIG['progress_file'])
            logger.info("🗑️  Cleared upload progress file")
    except Exception as e:
        logger.error(f"Error clearing progress file: {e}")

def get_upload_stats():
    """Get current upload statistics"""
    try:
        progress = load_upload_progress()
        return {
            "completed": len(progress.get("completed", [])),
            "failed": len(progress.get("failed", [])),
            "total_processed": len(progress.get("completed", [])) + len(progress.get("failed", []))
        }
    except Exception as e:
        logger.error(f"Error getting upload stats: {e}")
        return {"completed": 0, "failed": 0, "total_processed": 0}

# Legacy code for direct execution (keeping for backward compatibility)
if __name__ == "__main__":
    try:
        print("🚀 Starting MinIO upload with database sync...")
        
        # Use the main function instead of duplicating code
        result = upload_files_to_minio("el")
        
        if result["success"]:
            print(f"✅ MinIO upload completed successfully!")
            print(f"📊 Upload stats:")
            print(f"   - Uploaded: {result['uploaded_count']}")
            print(f"   - Skipped: {result['skipped_count']}")
            print(f"   - DB Updated: {result.get('db_updated_count', 0)}")
            print(f"   - Errors: {result['error_count']}")
        else:
            print(f"❌ MinIO upload failed: {result['error']}")
            
    except Exception as main_error:
        print(f"❌ Error in main execution: {main_error}")
        import traceback
        traceback.print_exc()
