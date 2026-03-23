from fastapi import APIRouter, HTTPException, status
from minio import Minio
from minio.error import S3Error
import logging
from typing import Dict, Any
from datetime import datetime
import os

# Configure logging
logger = logging.getLogger(__name__)

router = APIRouter(
    tags=["MinIO Storage"],
    responses={404: {"description": "Not found"}},
)

# MinIO client configuration (from environment)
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

@router.get("/health", 
           summary="Check MinIO Connection",
           description="Verify if MinIO server is accessible and connected")
async def check_minio_connection() -> Dict[str, Any]:
    """
    Check if MinIO is connected and accessible
    
    Returns:
    - status: "connected" or "disconnected"
    - message: Connection status message
    - endpoint: MinIO server endpoint
    - buckets_count: Number of available buckets
    """
    try:
        # Try to list buckets to test connection
        buckets = minio_client.list_buckets()
        logger.info("MinIO connection successful")
        
        return {
            "status": "connected",
            "message": "MinIO is accessible",
            "endpoint": MINIO_ENDPOINT,
            "buckets_count": len(buckets)
        }
    except Exception as e:
        logger.error(f"MinIO connection failed: {str(e)}")
        return {
            "status": "disconnected",
            "message": f"MinIO connection failed: {str(e)}",
            "endpoint": MINIO_ENDPOINT,
            "error": str(e)
        }

@router.get("/bucket-info",
           summary="Get Bucket Information", 
           description="Retrieve information about the configured MinIO bucket")
async def get_bucket_info() -> Dict[str, Any]:
    """
    Get information about the configured bucket
    
    Returns:
    - bucket_name: Name of the bucket
    - exists: Whether the bucket exists
    - object_count: Number of objects in the bucket
    - endpoint: MinIO server endpoint
    """
    try:
        # Check if bucket exists
        bucket_exists = minio_client.bucket_exists(bucket_name)
        
        if not bucket_exists:
            return {
                "bucket_name": bucket_name,
                "exists": False,
                "message": f"Bucket '{bucket_name}' does not exist"
            }
        
        # Get bucket information
        bucket_info = {
            "bucket_name": bucket_name,
            "exists": True,
            "endpoint": MINIO_ENDPOINT
        }
        
        # Try to get some basic stats
        try:
            objects = minio_client.list_objects(bucket_name, recursive=True)
            object_count = sum(1 for _ in objects)
            bucket_info["object_count"] = object_count
        except Exception as e:
            bucket_info["object_count"] = "unknown"
            bucket_info["object_count_error"] = str(e)
        
        return bucket_info
        
    except Exception as e:
        logger.error(f"Error getting bucket info: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get bucket information: {str(e)}"
        )

@router.get("/storage-usage",
           summary="Get Storage Usage",
           description="Calculate and return storage usage statistics for the MinIO bucket")
async def get_storage_usage() -> Dict[str, Any]:
    """
    Get storage usage information for the bucket
    
    Returns:
    - bucket_name: Name of the bucket
    - exists: Whether the bucket exists
    - total_size_bytes: Total storage used in bytes
    - total_size_mb: Total storage used in megabytes
    - total_size_gb: Total storage used in gigabytes
    - object_count: Number of objects in the bucket
    """
    try:
        # Check if bucket exists first
        if not minio_client.bucket_exists(bucket_name):
            return {
                "bucket_name": bucket_name,
                "exists": False,
                "message": f"Bucket '{bucket_name}' does not exist",
                "total_size_bytes": 0,
                "total_size_mb": 0,
                "total_size_gb": 0,
                "object_count": 0
            }
        
        total_size_bytes = 0
        object_count = 0
        
        # Iterate through all objects in the bucket
        try:
            objects = minio_client.list_objects(bucket_name, recursive=True)
            for obj in objects:
                try:
                    # Get object stats
                    stat = minio_client.stat_object(bucket_name, obj.object_name)
                    total_size_bytes += stat.size
                    object_count += 1
                except Exception as e:
                    logger.warning(f"Could not get stats for object {obj.object_name}: {e}")
                    continue
        except Exception as e:
            logger.error(f"Error listing objects: {e}")
            return {
                "bucket_name": bucket_name,
                "exists": True,
                "error": f"Failed to list objects: {str(e)}",
                "total_size_bytes": 0,
                "total_size_mb": 0,
                "total_size_gb": 0,
                "object_count": 0
            }
        
        # Convert bytes to MB and GB
        total_size_mb = round(total_size_bytes / (1024 * 1024), 2)
        total_size_gb = round(total_size_bytes / (1024 * 1024 * 1024), 2)
        
        return {
            "bucket_name": bucket_name,
            "exists": True,
            "total_size_bytes": total_size_bytes,
            "total_size_mb": total_size_mb,
            "total_size_gb": total_size_gb,
            "object_count": object_count,
            "endpoint": MINIO_ENDPOINT
        }
        
    except Exception as e:
        logger.error(f"Error getting storage usage: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get storage usage: {str(e)}"
        )

@router.get("/upload-history", summary="Get MinIO Upload History", description="Get upload tracking information for all machine types")
async def get_minio_upload_history() -> Dict[str, Any]:
    """
    Get MinIO upload tracking information
    """
    try:
        from ..models.upload_status import UploadStatus
        from ..db.session import SessionLocal
        
        db = SessionLocal()
        
        # Get all MinIO upload status records
        upload_statuses = db.query(UploadStatus).filter(
            UploadStatus.upload_type == 'minio'
        ).all()
        
        upload_history = []
        for status in upload_statuses:
            upload_history.append({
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
        
        db.close()
        
        return {
            "upload_history": upload_history,
            "total_records": len(upload_history),
            "timestamp": datetime.now().isoformat()
        }
        
    except Exception as e:
        logger.error(f"Error getting MinIO upload history: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get MinIO upload history: {str(e)}"
        )

@router.get("/upload-history/{machine_type}", summary="Get MinIO Upload History for Machine Type", description="Get upload tracking information for a specific machine type")
async def get_minio_upload_history_by_machine(machine_type: str) -> Dict[str, Any]:
    """
    Get MinIO upload tracking information for a specific machine type
    """
    try:
        from ..models.upload_status import UploadStatus
        from ..db.session import SessionLocal
        
        db = SessionLocal()
        
        # Get MinIO upload status for specific machine type
        upload_status = db.query(UploadStatus).filter(
            UploadStatus.upload_type == 'minio',
            UploadStatus.machine_type == machine_type.lower()
        ).first()
        
        db.close()
        
        if not upload_status:
            return {
                "machine_type": machine_type,
                "message": "No upload history found for this machine type",
                "timestamp": datetime.now().isoformat()
            }
        
        return {
            "machine_type": upload_status.machine_type,
            "last_upload_time": upload_status.last_upload_time.isoformat() if upload_status.last_upload_time else None,
            "last_upload_status": upload_status.last_upload_status,
            "last_upload_count": upload_status.last_upload_count,
            "last_upload_skipped": upload_status.last_upload_skipped,
            "last_upload_errors": upload_status.last_upload_errors,
            "last_error_message": upload_status.last_error_message,
            "is_scheduled": upload_status.is_scheduled,
            "next_scheduled_upload": upload_status.next_scheduled_upload.isoformat() if upload_status.next_scheduled_upload else None,
            "created_at": upload_status.created_at.isoformat() if upload_status.created_at else None,
            "updated_at": upload_status.updated_at.isoformat() if upload_status.updated_at else None,
            "timestamp": datetime.now().isoformat()
        }
        
    except Exception as e:
        logger.error(f"Error getting MinIO upload history for {machine_type}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get MinIO upload history: {str(e)}"
        )

@router.get("/status",
           summary="Get Complete MinIO Status",
           description="Get comprehensive MinIO status including connection, bucket info, and storage usage")
async def get_minio_status() -> Dict[str, Any]:
    """
    Get comprehensive MinIO status including connection, bucket info, and storage usage
    
    Returns:
    - connection: MinIO connection status
    - bucket_info: Bucket information
    - storage_usage: Storage usage statistics
    - upload_history: Upload tracking information
    - timestamp: Status check timestamp
    """
    try:
        # Check connection
        connection_status = await check_minio_connection()
        
        if connection_status["status"] != "connected":
            return {
                "connection": connection_status,
                "bucket_info": None,
                "storage_usage": None,
                "upload_history": None
            }
        
        # Get bucket info and storage usage
        bucket_info = await get_bucket_info()
        storage_usage = await get_storage_usage()
        upload_history = await get_minio_upload_history()
        
        return {
            "connection": connection_status,
            "bucket_info": bucket_info,
            "storage_usage": storage_usage,
            "upload_history": upload_history,
            "timestamp": datetime.now().isoformat() + "Z"
        }
        
    except Exception as e:
        logger.error(f"Error getting MinIO status: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get MinIO status: {str(e)}"
        )
