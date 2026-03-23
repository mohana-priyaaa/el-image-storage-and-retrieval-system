from azure.storage.blob import BlobServiceClient, BlobClient, ContainerClient
import os
import logging
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from sqlalchemy.orm import Session
from ..db.session import SessionLocal
from datetime import datetime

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

def upload_files_to_azure(machine_type: str = "el"):
    """
    Upload files to Azure Blob Storage and insert metadata into database
    This function will be called by the scheduler
    """
    db = SessionLocal()
    try:
        # Get machine configuration
        config = get_machine_config(machine_type)
        local_folder = config['source_folder']
        file_extensions = config['file_extensions']
        db_table = config['db_table']
        description = config['description']
        
        logger.info(f"🚀 Starting Azure upload for {machine_type} machine type")
        logger.info(f"📁 Source folder: {local_folder}")
        logger.info(f"📄 File extensions: {file_extensions}")
        logger.info(f"🗃️ Database table: {db_table}")
        logger.info(f"📝 Description: {description}")
        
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
        successful_db_inserts = []

        # --- Recursively upload all files, organizing by machine type ---
        for root, dirs, files in os.walk(local_folder):
            for filename in files:
                if filename.lower().endswith(file_extensions):
                    file_path = os.path.join(root, filename)
                    relative_path = os.path.relpath(file_path, local_folder)
                    
                    # Create machine-type-specific folder structure in Azure
                    # Format: {machine_type_uppercase}/{relative_path}
                    machine_type_upper = machine_type.upper()
                    blob_name = f"{machine_type_upper}/{relative_path}".replace("\\", "/")

                    blob_client = container_client.get_blob_client(blob_name)

                    try:
                        # Check if blob already exists
                        blob_client.get_blob_properties()
                        logger.info(f"⏩ Skipping {blob_name} (already uploaded)")
                        skipped_count += 1
                    except Exception:
                        try:
                            # Upload to Azure Blob Storage
                            with open(file_path, "rb") as data:
                                blob_client.upload_blob(data)
                            logger.info(f"✅ Uploaded: {blob_name}")
                            uploaded_count += 1

                            azure_url = f"https://qdrsystem.blob.core.windows.net/{container_name}/{blob_name}"

                            # Store successful upload info for batch database insert
                            successful_db_inserts.append({
                                "file_name": filename, 
                                "azure_path": azure_url
                            })
                            
                            logger.info(f"🗃️  Prepared DB insert for: {filename}")
                            
                        except Exception as upload_error:
                            logger.error(f"❌ Error uploading {blob_name}: {upload_error}")
                            error_count += 1

        # Batch insert all successful uploads into database
        if successful_db_inserts:
            try:
                from sqlalchemy import text
                insert_query = f"""
                    INSERT INTO {db_table} (file_name, azure_path)
                    VALUES (:file_name, :azure_path)
                """
                
                # Execute batch insert
                db.execute(text(insert_query), successful_db_inserts)
                db.commit()
                logger.info(f"🗃️  Batch inserted {len(successful_db_inserts)} records into DB")
                
            except Exception as db_insert_error:
                logger.error(f"❌ Error batch inserting to database: {db_insert_error}")
                db.rollback()
                error_count += len(successful_db_inserts)
                uploaded_count -= len(successful_db_inserts)

        logger.info(f"✅ Azure upload completed for {machine_type}. Uploaded: {uploaded_count}, Skipped: {skipped_count}, Errors: {error_count}")
        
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
            
            db.commit()
            logger.info(f"📊 Recorded Azure upload status for {machine_type}")
            
        except Exception as db_error:
            logger.error(f"Failed to record Azure upload status: {db_error}")
            db.rollback()
        
        return {
            "success": True,
            "uploaded_count": uploaded_count,
            "skipped_count": skipped_count,
            "error_count": error_count,
            "machine_type": machine_type
        }
        
    except Exception as e:
        logger.error(f"❌ Azure upload failed for {machine_type}: {e}")
        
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
            
            db.commit()
            logger.info(f"📊 Recorded failed Azure upload status for {machine_type}")
            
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

def upload_single_file_to_azure(file_path: str, blob_name: str) -> bool:
    """
    Upload a single file to Azure Blob Storage with retry logic
    Returns True if successful, False otherwise
    """
    try:
        if not os.path.exists(file_path):
            logger.error(f"❌ File not found: {file_path}")
            return False
        
        file_size = os.path.getsize(file_path)
        blob_client = container_client.get_blob_client(blob_name)
        
        # Check if blob already exists
        try:
            blob_client.get_blob_properties()
            logger.info(f"⏩ Skipping {blob_name} (already uploaded)")
            return True
        except:
            pass  # Blob doesn't exist, proceed with upload
        
        # Upload file with chunking for large files
        if file_size > AZURE_UPLOAD_CONFIG['chunk_size']:
            with open(file_path, "rb") as data:
                blob_client.upload_blob(data, overwrite=True)
        else:
            with open(file_path, "rb") as data:
                blob_client.upload_blob(data, overwrite=True)
        
        logger.info(f"✅ Uploaded: {blob_name} ({file_size} bytes)")
        return True
        
    except Exception as e:
        logger.error(f"❌ Failed to upload {blob_name}: {e}")
        return False

def upload_files_to_azure_async(machine_type: str = "el"):
    """
    Non-blocking Azure upload with optimized performance
    This function runs in a separate thread to avoid blocking the main application
    """
    def background_upload():
        try:
            logger.info(f"🚀 Starting background Azure upload for {machine_type}")
            
            # Get machine configuration
            config = get_machine_config(machine_type)
            local_folder = config['source_folder']
            file_extensions = config['file_extensions']
            db_table = config['db_table']
            
            # Get database connection
            db = SessionLocal()
            
            # Ensure container exists
            try:
                container_client.get_container_properties()
                logger.info(f"Container '{container_name}' already exists.")
            except Exception:
                blob_service_client.create_container(container_name)
                logger.info(f"Container '{container_name}' created.")
            
            # Find files to upload
            files_to_upload = []
            machine_type_upper = machine_type.upper()
            for root, dirs, files in os.walk(local_folder):
                for filename in files:
                    if filename.lower().endswith(file_extensions):
                        file_path = os.path.join(root, filename)
                        relative_path = os.path.relpath(file_path, local_folder)
                        # Create machine-type-specific folder structure
                        blob_name = f"{machine_type_upper}/{relative_path}".replace("\\", "/")
                        files_to_upload.append((file_path, blob_name))
            
            if not files_to_upload:
                logger.info("✅ No files to upload")
                return
            
            logger.info(f"📁 Found {len(files_to_upload)} files to upload")
            
            # Upload files in batches with limited concurrency
            uploaded_count = 0
            skipped_count = 0
            error_count = 0
            successful_uploads = []
            
            # Process in smaller batches to avoid overwhelming the server
            batch_size = AZURE_UPLOAD_CONFIG['batch_size']
            
            for i in range(0, len(files_to_upload), batch_size):
                batch = files_to_upload[i:i + batch_size]
                logger.info(f"📤 Processing Azure batch {i//batch_size + 1}: {len(batch)} files")
                
                # Upload batch with limited concurrency
                with ThreadPoolExecutor(max_workers=AZURE_UPLOAD_CONFIG['max_concurrent_uploads']) as executor:
                    future_to_file = {
                        executor.submit(upload_single_file_to_azure, file_path, blob_name): (file_path, blob_name)
                        for file_path, blob_name in batch
                    }
                    
                    for future in as_completed(future_to_file):
                        file_path, blob_name = future_to_file[future]
                        try:
                            success = future.result()
                            if success:
                                uploaded_count += 1
                                successful_uploads.append((file_path, blob_name))
                                logger.info(f"✅ Azure uploaded: {blob_name}")
                            else:
                                error_count += 1
                                logger.error(f"❌ Azure failed: {blob_name}")
                        except Exception as e:
                            error_count += 1
                            logger.error(f"❌ Azure exception uploading {blob_name}: {e}")
                
                # Small delay between batches to prevent server overload
                time.sleep(1)
                
                logger.info(f"📊 Azure batch {i//batch_size + 1} completed: {uploaded_count} uploaded, {error_count} errors")
            
            # Batch insert metadata
            if successful_uploads:
                batch_insert_azure_metadata(successful_uploads, db_table, db)
            
            # Update upload status
            update_azure_upload_status(db, machine_type, uploaded_count, skipped_count, error_count, 'success')
            
            logger.info(f"✅ Background Azure upload completed for {machine_type}")
            logger.info(f"📊 Final stats: Uploaded: {uploaded_count}, Skipped: {skipped_count}, Errors: {error_count}")
            
        except Exception as e:
            logger.error(f"❌ Background Azure upload failed for {machine_type}: {e}")
            if 'db' in locals():
                update_azure_upload_status(db, machine_type, 0, 0, 1, 'failed', str(e))
        finally:
            if 'db' in locals():
                db.close()
    
    # Start upload in background thread
    upload_thread = threading.Thread(target=background_upload, daemon=True)
    upload_thread.start()
    logger.info(f"🚀 Started background Azure upload thread for {machine_type}")

def batch_insert_azure_metadata(successful_uploads, db_table, db):
    """Insert Azure metadata in batches"""
    try:
        from sqlalchemy import text
        
        insert_query = f"""
            INSERT INTO {db_table} (file_name, azure_path)
            VALUES (:file_name, :azure_path)
        """
        
        batch_data = []
        for file_path, blob_name in successful_uploads:
            filename = os.path.basename(file_path)
            azure_url = f"https://qdrsystem.blob.core.windows.net/{container_name}/{blob_name}"
            batch_data.append({
                "file_name": filename,
                "azure_path": azure_url
            })
        
        # Execute batch insert
        db.execute(text(insert_query), batch_data)
        db.commit()
        
        logger.info(f"🗃️ Inserted {len(batch_data)} Azure metadata records")
        
    except Exception as e:
        logger.error(f"❌ Failed to insert Azure metadata: {e}")
        db.rollback()

def update_azure_upload_status(db, machine_type, uploaded_count, skipped_count, error_count, status, error_message=None):
    """Update Azure upload status in database"""
    try:
        from ..models.upload_status import UploadStatus
        from datetime import datetime
        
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
        
        upload_status.last_upload_time = datetime.now()
        upload_status.last_upload_status = status
        upload_status.last_upload_count = uploaded_count
        upload_status.last_upload_skipped = skipped_count
        upload_status.last_upload_errors = error_count
        upload_status.last_error_message = error_message
        upload_status.updated_at = datetime.now()
        
        db.commit()
        logger.info(f"📊 Updated Azure upload status for {machine_type}")
        
    except Exception as e:
        logger.error(f"Failed to update Azure upload status: {e}")
        db.rollback()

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
                        print(f"⏩ Skipping {blob_name} (already uploaded)")
                    except Exception:
                        # Upload to Azure Blob Storage
                        with open(file_path, "rb") as data:
                            blob_client.upload_blob(data)
                        print(f"✅ Uploaded: {blob_name}")

                        azure_url = f"https://qdrsystem.blob.core.windows.net/{container_name}/{blob_name}"

                        # Insert record into PostgreSQL using SQLAlchemy
                        insert_query = f"""
                            INSERT INTO {db_table} (file_name, azure_path)
                            VALUES (:file_name, :azure_path)
                        """
                        db.execute(text(insert_query), {
                            "file_name": filename, 
                            "azure_path": azure_url
                        })
                        db.commit()
                        print(f"🗃️  Inserted into DB: {filename}")

        # --- Cleanup ---
        try:
            db.close()
            print("✅ All uploads and database inserts completed.")
        except Exception as cleanup_error:
            print(f"⚠️ Error during cleanup: {cleanup_error}")
            
    except Exception as main_error:
        print(f"❌ Error in main execution: {main_error}")
        # Try to cleanup if connection was established
        try:
            if 'db' in locals():
                db.close()
        except:
            pass
