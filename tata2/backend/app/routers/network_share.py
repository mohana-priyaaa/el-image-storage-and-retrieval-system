from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from typing import List, Dict, Any
from pydantic import BaseModel
from ..db.session import get_db
from ..models.metadata import ElImage
from ..models.user_activity import DownloadHistory
from ..services.network_share_service import SimpleNetworkShareService
from ..core.security import get_current_user
from ..models.user import User
import logging
import os

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/network-share", tags=["Network Share Downloads"])

class NetworkShareRequest(BaseModel):
    file_ids: List[str]
    search_type: str = "el"

class DeleteNetworkShareRequest(BaseModel):
    download_id: int

@router.post("/download")
async def download_to_network_share(
    request: NetworkShareRequest,
    background_tasks: BackgroundTasks = None,
    db: Session = Depends(get_db)
):
    """Download files to network shared folder"""
    try:
        # Get file records from database
        records = db.query(ElImage).filter(
            ElImage.file_name.in_(request.file_ids)
        ).all()
        
        # Deduplicate by file_name - prioritize minio_path over azure_path
        # First, process records with minio_path, then records with only azure_path
        file_records_dict = {}
        
        # Process records with minio_path first
        for record in records:
            if record.minio_path and record.file_name not in file_records_dict:
                file_records_dict[record.file_name] = {
                    'file_name': record.file_name,
                    'storage_path': record.minio_path
                }
        
        # Then process records with only azure_path (if not already added)
        for record in records:
            if record.file_name not in file_records_dict and record.azure_path:
                file_records_dict[record.file_name] = {
                    'file_name': record.file_name,
                    'storage_path': record.azure_path
                }
        
        file_records = list(file_records_dict.values())
        
        if not file_records:
            raise HTTPException(status_code=404, detail="No files found")
        
        # Initialize network share service
        network_service = SimpleNetworkShareService()
        
        # Download files to network share
        result = network_service.download_files_to_network_share(
            file_records=file_records,
            search_type=request.search_type,
            user_name="system_user"  # Default user name since no auth required
        )
        
        return result
        
    except Exception as e:
        logger.error(f"Network share download failed: {e}")
        raise HTTPException(status_code=500, detail=f"Network share download failed: {str(e)}")

@router.delete("/delete")
async def delete_network_share_folder(
    request: DeleteNetworkShareRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a folder from network share and remove download history"""
    try:
        # Get download history record
        download_record = db.query(DownloadHistory).filter(
            DownloadHistory.id == request.download_id
        ).first()
        
        if not download_record:
            logger.error(f"Download record {request.download_id} not found")
            raise HTTPException(status_code=404, detail="Download record not found")
        
        # Check if user has permission (own record or admin)
        current_user_id = current_user.get('user_id') if isinstance(current_user, dict) else current_user.id
        current_user_role = current_user.get('role_id') if isinstance(current_user, dict) else current_user.role_id
        
        if download_record.user_id != current_user_id and current_user_role != 1:
            logger.warning(f"User {current_user_id} attempted to delete download {request.download_id} belonging to user {download_record.user_id}")
            raise HTTPException(status_code=403, detail="Access denied. You can only delete your own network share downloads.")
        
        # Check if this is a network share download
        if download_record.search_type != 'Network Share':
            logger.warning(f"Attempted to delete non-network-share download {request.download_id} (type: {download_record.search_type})")
            raise HTTPException(status_code=400, detail="This is not a network share download. Only network share downloads can be deleted.")
        
        # Extract folder path from download_url
        # The download_url should contain the network folder path
        # Format might be: "network_folder:el_user_20240101_120000" or just the folder name
        folder_path = download_record.download_url
        
        # Remove "network_folder:" prefix if present
        if folder_path and folder_path.startswith('network_folder:'):
            folder_path = folder_path.replace('network_folder:', '')
        
        # If not found in download_url, try to extract from file_name
        if not folder_path or folder_path == '/api/network-share/download':
            folder_path = download_record.file_name
            # If file_name is a zip file, try to extract folder name
            if folder_path and folder_path.endswith('.zip'):
                # Zip files are named like "download_20240101_120000.zip"
                # The folder would be like "el_user_20240101_120000"
                # We need to reconstruct from timestamp and user_name
                folder_path = None  # Will reconstruct below
        
        # Initialize network share service (we'll use it for folder checking and deletion)
        network_service = SimpleNetworkShareService()
        
        # If we still don't have a valid path, try to reconstruct from timestamp and user_name
        if not folder_path or folder_path == 'Network Share Download':
            # Folder format: {search_type}_{user_name}_{timestamp}
            # We need to find the original search_type from extracted_ids or try common types
            timestamp_str = download_record.timestamp.strftime("%Y%m%d_%H%M%S")
            user_name = download_record.user_name
            
            # Try to find the folder by searching for folders matching the pattern
            # We'll try common search types: el, rfid, ivc
            possible_search_types = ['el', 'rfid', 'ivc']
            found_folder = None
            
            for search_type in possible_search_types:
                folder_name = f"{search_type}_{user_name}_{timestamp_str}"
                # Try to check if this folder exists
                try:
                    # Map drive and check if folder exists
                    drive_letter = network_service._map_network_drive()
                    network_folder = os.path.join(f"{drive_letter}:\\", folder_name)
                    
                    if os.path.exists(network_folder):
                        found_folder = folder_name
                        network_service._unmap_network_drive(drive_letter)
                        break
                    network_service._unmap_network_drive(drive_letter)
                except Exception as e:
                    logger.warning(f"Error checking folder {folder_name}: {e}")
                    try:
                        network_service._unmap_network_drive(drive_letter)
                    except:
                        pass
            
            if found_folder:
                folder_path = found_folder
                logger.info(f"Reconstructed folder path: {folder_path}")
            else:
                # If we can't find it, provide a helpful error message
                logger.error(f"Could not find network folder for download {request.download_id}")
                raise HTTPException(
                    status_code=400, 
                    detail=f"Network folder path not found. Expected format: {{search_type}}_{user_name}_{timestamp_str}. Please ensure the folder exists on the network share."
                )
        
        # Delete folder from network share
        logger.info(f"Attempting to delete network share folder: {folder_path}")
        delete_result = network_service.delete_network_share_folder(folder_path)
        
        if not delete_result.get("success"):
            error_msg = delete_result.get("error", "Failed to delete folder from network share")
            logger.error(f"Failed to delete folder {folder_path}: {error_msg}")
            raise HTTPException(status_code=500, detail=error_msg)
        
        # Note: We keep the download history record in the database for audit purposes
        # Only the network share folder is deleted
        
        logger.info(f"Successfully deleted network share folder: {folder_path}")
        return {
            "success": True,
            "message": f"Network share folder '{folder_path}' deleted successfully",
            "deleted_folder": folder_path
        }
        
    except HTTPException as he:
        # Re-raise HTTP exceptions as-is (they already have proper error messages)
        raise
    except Exception as e:
        db.rollback()
        error_msg = f"An unexpected error occurred while deleting network share folder: {str(e)}"
        logger.error(f"Unexpected error deleting network share folder: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=error_msg)
