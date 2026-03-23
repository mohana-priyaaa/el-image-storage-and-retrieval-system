from fastapi import APIRouter, HTTPException, status, Depends
from azure.storage.blob import BlobServiceClient
from azure.core.exceptions import AzureError, ResourceNotFoundError
from sqlalchemy.orm import Session
import logging
from typing import Dict, Any
from datetime import datetime
from ..db.session import get_db

logger = logging.getLogger(__name__)

router = APIRouter(
    tags=["Azure Blob Storage"],
    responses={404: {"description": "Not found"}},
)

# Azure configuration (from azure_service.py)
connect_str = "DefaultEndpointsProtocol=https;AccountName=qdrsystem;AccountKey=Qw/fMQCI7FXN8qRiheaVHy6kRTo1Ftkz0JSadx9ShE/CJKpECjhebM52jyBGWi5EYBeMY4Cex0wP+ASt7BU8bA==;EndpointSuffix=core.windows.net"
container_name = "newfilecenter"

# Initialize Azure Blob Service Client
blob_service_client = BlobServiceClient.from_connection_string(connect_str)
container_client = blob_service_client.get_container_client(container_name)

async def check_azure_connection() -> Dict[str, Any]:
    """Check Azure connection status"""
    try:
        # Test connection by getting account properties
        account_info = blob_service_client.get_account_information()
        
        # Also test container access
        try:
            container_properties = container_client.get_container_properties()
            container_exists = True
            container_message = f"Container '{container_name}' exists and is accessible"
        except Exception as container_error:
            container_exists = False
            container_message = f"Container '{container_name}' not accessible: {str(container_error)}"
        
        return {
            "status": "connected",
            "account_name": account_info.get('account_name', 'qdrsystem'),
            "sku_name": account_info.get('sku_name', 'unknown'),
            "container_exists": container_exists,
            "container_message": container_message,
            "message": "Successfully connected to Azure Blob Storage"
        }
    except Exception as e:
        return {
            "status": "error",
            "error": str(e),
            "account_name": "qdrsystem",
            "container_exists": False,
            "container_message": f"Failed to connect: {str(e)}",
            "message": "Failed to connect to Azure Blob Storage"
        }

async def get_container_info() -> Dict[str, Any]:
    """Get container information"""
    try:
        container_properties = container_client.get_container_properties()
        return {
            "container_name": container_name,
            "last_modified": container_properties.get('last_modified'),
            "etag": container_properties.get('etag'),
            "lease_status": container_properties.get('lease_status'),
            "public_access": container_properties.get('public_access'),
            "has_immutability_policy": container_properties.get('has_immutability_policy', False),
            "has_legal_hold": container_properties.get('has_legal_hold', False)
        }
    except Exception as e:
        return {
            "container_name": container_name,
            "error": str(e),
            "message": "Failed to get container information"
        }

async def get_storage_usage() -> Dict[str, Any]:
    """Get storage usage information"""
    try:
        # Count blobs in container
        blob_count = 0
        total_size = 0
        
        # List all blobs and calculate total size
        for blob in container_client.list_blobs():
            blob_count += 1
            total_size += blob.size or 0
        
        return {
            "blob_count": blob_count,
            "total_size_bytes": total_size,
            "total_size_mb": round(total_size / (1024 * 1024), 2),
            "total_size_gb": round(total_size / (1024 * 1024 * 1024), 2),
            "container_name": container_name,
            "status": "success"
        }
    except Exception as e:
        return {
            "blob_count": 0,
            "total_size_bytes": 0,
            "total_size_mb": 0,
            "total_size_gb": 0,
            "container_name": container_name,
            "error": str(e),
            "status": "error",
            "message": "Failed to get storage usage"
        }

async def get_azure_upload_history() -> Dict[str, Any]:
    """Get Azure upload history (simplified version)"""
    try:
        # This is a simplified version - you might want to implement proper history tracking
        return {
            "last_upload": "Not tracked",
            "total_uploads": "Not tracked",
            "message": "Upload history tracking not implemented"
        }
    except Exception as e:
        return {
            "error": str(e),
            "message": "Failed to get upload history"
        }

@router.get("/health", summary="Azure Health Check", description="Check Azure Blob Storage connection health")
async def azure_health_check() -> Dict[str, Any]:
    """Simple health check endpoint"""
    try:
        connection_result = await check_azure_connection()
        
        # Determine overall health status
        is_healthy = (
            connection_result.get("status") == "connected" and 
            connection_result.get("container_exists", False)
        )
        
        return {
            "status": "healthy" if is_healthy else "unhealthy",
            "connection": connection_result,
            "overall_status": "healthy" if is_healthy else "unhealthy",
            "timestamp": datetime.now().isoformat()
        }
    except Exception as e:
        return {
            "status": "unhealthy",
            "overall_status": "unhealthy",
            "error": str(e),
            "timestamp": datetime.now().isoformat()
        }

@router.get("/container-info", summary="Get Container Info", description="Get Azure container information")
async def get_container_info_endpoint() -> Dict[str, Any]:
    """Get container information endpoint"""
    return await get_container_info()

@router.get("/storage-usage", summary="Get Storage Usage", description="Get Azure storage usage statistics")
async def get_storage_usage_endpoint() -> Dict[str, Any]:
    """Get storage usage endpoint"""
    return await get_storage_usage()

@router.get("/status", summary="Get Complete Azure Status", description="Get comprehensive Azure Blob Storage status including connection, container info, and storage usage")
async def get_azure_status() -> Dict[str, Any]:
    """
    Get complete Azure Blob Storage status
    """
    try:
        # Get connection status
        connection_result = await check_azure_connection()
        
        # Get container info
        container_result = await get_container_info()
        
        # Get storage usage
        storage_result = await get_storage_usage()
        
        # Get upload history
        upload_history_result = await get_azure_upload_history()
        
        return {
            "connection": connection_result,
            "container_info": container_result,
            "storage_usage": storage_result,
            "upload_history": upload_history_result,
            "timestamp": datetime.now().isoformat()
        }
        
    except Exception as e:
        logger.error(f"Error getting Azure status: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get Azure status: {str(e)}"
        )

# Azure upload scheduler endpoints
@router.get("/upload-scheduler-status", summary="Get Upload Scheduler Status", description="Get status of Azure upload schedulers for all machine types")
async def get_upload_scheduler_status(db: Session = Depends(get_db)) -> Dict[str, Any]:
    """Get upload scheduler status for all machine types"""
    try:
        from ..models.upload_status import UploadStatus
        
        # Query Azure upload status for all machine types
        azure_uploads = db.query(UploadStatus).filter(
            UploadStatus.upload_type == "azure"
        ).all()
        
        # Create a mapping of machine_type to upload status
        upload_status_map = {upload.machine_type: upload for upload in azure_uploads}
        
        # Build scheduler status for all machine types
        scheduler_status = []
        for machine_type in ["el", "rfid", "ivc"]:
            upload_status = upload_status_map.get(machine_type)
            
            if upload_status:
                scheduler_status.append({
                    "machine_type": machine_type,
                    "is_active": upload_status.is_scheduled,
                    "last_triggered": upload_status.last_upload_time.isoformat() if upload_status.last_upload_time else None,
                    "next_scheduled_time": upload_status.next_scheduled_upload.isoformat() if upload_status.next_scheduled_upload else None,
                    "last_execution_status": upload_status.last_upload_status
                })
            else:
                # No record found for this machine type
                scheduler_status.append({
                    "machine_type": machine_type,
                    "is_active": False,
                    "last_triggered": None,
                    "next_scheduled_time": None,
                    "last_execution_status": None
                })
        
        return {
            "scheduler_status": scheduler_status,
            "message": "Upload scheduler status retrieved successfully"
        }
    except Exception as e:
        logger.error(f"Error getting upload scheduler status: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get upload scheduler status: {str(e)}"
        )

@router.post("/start-upload-scheduler/{machine_type}", summary="Start Upload Scheduler", description="Start Azure upload scheduler for specific machine type")
async def start_upload_scheduler(machine_type: str) -> Dict[str, Any]:
    """Start upload scheduler for specific machine type"""
    try:
        if machine_type not in ["el", "rfid", "ivc"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid machine type. Must be 'el', 'rfid', or 'ivc'"
            )
        
        # This is a placeholder implementation
        # You would typically start a background task or scheduler here
        logger.info(f"Starting Azure upload scheduler for {machine_type}")
        
        return {
            "success": True,
            "message": f"Azure upload scheduler started for {machine_type}",
            "machine_type": machine_type,
            "status": "started"
        }
    except Exception as e:
        logger.error(f"Error starting upload scheduler for {machine_type}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to start upload scheduler: {str(e)}"
        )

@router.post("/stop-upload-scheduler/{machine_type}", summary="Stop Upload Scheduler", description="Stop Azure upload scheduler for specific machine type")
async def stop_upload_scheduler(machine_type: str) -> Dict[str, Any]:
    """Stop upload scheduler for specific machine type"""
    try:
        if machine_type not in ["el", "rfid", "ivc"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid machine type. Must be 'el', 'rfid', or 'ivc'"
            )
        
        # This is a placeholder implementation
        # You would typically stop a background task or scheduler here
        logger.info(f"Stopping Azure upload scheduler for {machine_type}")
        
        return {
            "success": True,
            "message": f"Azure upload scheduler stopped for {machine_type}",
            "machine_type": machine_type,
            "status": "stopped"
        }
    except Exception as e:
        logger.error(f"Error stopping upload scheduler for {machine_type}: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to stop upload scheduler: {str(e)}"
        )