import os
import shutil
import zipfile
import logging
from pathlib import Path
from typing import List, Dict, Any, Optional, Tuple
from datetime import datetime
import requests
from concurrent.futures import ThreadPoolExecutor, as_completed
import subprocess
import tempfile
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

logger = logging.getLogger(__name__)

class SimpleNetworkShareService:
    def __init__(self):
        # Read directly from environment variables
        self.network_path = os.getenv('NETWORK_SHARE_PATH', r'\\server\shared\downloads')
        self.username = os.getenv('NETWORK_SHARE_USER', '')
        self.password = os.getenv('NETWORK_SHARE_PASS', '')
        self.domain = os.getenv('NETWORK_SHARE_DOMAIN', '')
        
        # Local temp path for downloads
        self.temp_path = r'D:\temp\downloads'
        os.makedirs(self.temp_path, exist_ok=True)
        
        logger.info(f"Network Share Service initialized")
        logger.info(f"Target path: {self.network_path}")
        logger.info(f"Username: {self.username}")
        logger.info(f"Domain: {self.domain}")
    
    def download_files_to_network_share(
        self, 
        file_records: List[Dict], 
        search_type: str,
        user_name: str
    ) -> Dict[str, Any]:
        """Download files to network shared folder"""
        try:
            logger.info(f"Starting network share download for {len(file_records)} files")
            
            # Create timestamped folder name
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            folder_name = f"{search_type}_{user_name}_{timestamp}"
            
            # Create local temp folder
            temp_folder = os.path.join(self.temp_path, folder_name)
            os.makedirs(temp_folder, exist_ok=True)
            
            # Download files to temp folder
            downloaded_files = []
            failed_files = []
            
            logger.info(f"Downloading {len(file_records)} files to temp folder...")
            
            with ThreadPoolExecutor(max_workers=5) as executor:
                future_to_file = {
                    executor.submit(self._download_single_file, record, temp_folder): record
                    for record in file_records
                }
                
                for future in as_completed(future_to_file):
                    record = future_to_file[future]
                    try:
                        success, file_path = future.result()
                        if success:
                            downloaded_files.append(file_path)
                        else:
                            failed_files.append(record['file_name'])
                    except Exception as e:
                        logger.error(f"Exception downloading {record['file_name']}: {e}")
                        failed_files.append(record['file_name'])
            
            # Copy files to network share
            logger.info(f"Copying {len(downloaded_files)} files to network share...")
            network_folder = self._copy_to_network_share(downloaded_files, folder_name)
            
            # Create zip if more than 50 files
            zip_path = None
            if len(downloaded_files) > 50:
                zip_path = self._create_zip_file(downloaded_files, network_folder)
            
            # Clean up temp folder
            shutil.rmtree(temp_folder, ignore_errors=True)
            
            return {
                "success": True,
                "network_folder": network_folder,
                "downloaded_count": len(downloaded_files),
                "failed_count": len(failed_files),
                "zip_path": zip_path,
                "failed_files": failed_files
            }
            
        except Exception as e:
            logger.error(f"Network share download failed: {e}")
            return {
                "success": False,
                "error": str(e),
                "downloaded_count": 0,
                "failed_count": len(file_records)
            }
    
    def _download_single_file(self, record: Dict, temp_folder: str) -> Tuple[bool, Optional[str]]:
        """Download a single file to temp folder"""
        try:
            response = requests.get(record['storage_path'], stream=True, timeout=300)
            response.raise_for_status()
            
            file_path = os.path.join(temp_folder, record['file_name'])
            
            with open(file_path, 'wb') as f:
                for chunk in response.iter_content(chunk_size=8192):
                    if chunk:
                        f.write(chunk)
            
            logger.info(f"Downloaded: {record['file_name']}")
            return True, file_path
            
        except Exception as e:
            logger.error(f"Failed to download {record['file_name']}: {e}")
            return False, None
    
    def _copy_to_network_share(self, file_paths: List[str], folder_name: str) -> str:
        """Copy files to network share using mapped drive"""
        try:
            # Map network drive temporarily
            drive_letter = self._map_network_drive()
            
            # Create folder on network share
            network_folder = os.path.join(f"{drive_letter}:\\", folder_name)
            os.makedirs(network_folder, exist_ok=True)
            
            # Copy files
            for file_path in file_paths:
                filename = os.path.basename(file_path)
                dest_path = os.path.join(network_folder, filename)
                shutil.copy2(file_path, dest_path)
                logger.info(f"Copied: {filename}")
            
            # Unmap drive
            self._unmap_network_drive(drive_letter)
            
            return network_folder
            
        except Exception as e:
            logger.error(f"Failed to copy to network share: {e}")
            raise
    
    def _map_network_drive(self) -> str:
        """Map network drive and return drive letter"""
        try:
            # Find available drive letter
            drive_letter = None
            for letter in 'ZYXWVUTSRQPONMLKJIHGFEDCBA':
                drive_path = f"{letter}:\\"
                if not os.path.exists(drive_path):
                    drive_letter = letter
                    break
            
            if not drive_letter:
                raise Exception("No available drive letters")
            
            # Create batch file to map drive
            temp_bat = tempfile.NamedTemporaryFile(mode='w', suffix='.bat', delete=False)
            
            if self.domain:
                batch_content = f"""@echo off
net use {drive_letter}: "{self.network_path}" /user:{self.domain}\\{self.username} {self.password} /persistent:no
"""
            else:
                batch_content = f"""@echo off
net use {drive_letter}: "{self.network_path}" /user:{self.username} {self.password} /persistent:no
"""
            
            temp_bat.write(batch_content)
            temp_bat.close()
            
            # Execute batch file
            result = subprocess.run([temp_bat.name], capture_output=True, text=True, shell=True)
            
            if result.returncode == 0:
                logger.info(f"Mapped drive {drive_letter}: to {self.network_path}")
                return drive_letter
            else:
                raise Exception(f"Failed to map drive: {result.stderr}")
            
        except Exception as e:
            logger.error(f"Error mapping network drive: {e}")
            raise
        finally:
            # Clean up temp file
            if 'temp_bat' in locals():
                os.unlink(temp_bat.name)
    
    def _unmap_network_drive(self, drive_letter: str):
        """Unmap network drive"""
        try:
            result = subprocess.run(f"net use {drive_letter}: /delete", capture_output=True, text=True, shell=True)
            if result.returncode == 0:
                logger.info(f"Unmapped drive {drive_letter}:")
            else:
                logger.warning(f"Failed to unmap drive {drive_letter}: {result.stderr}")
        except Exception as e:
            logger.error(f"Error unmapping drive: {e}")
    
    def _create_zip_file(self, file_paths: List[str], network_folder: str) -> Optional[str]:
        """Create zip file for large collections"""
        try:
            zip_filename = f"download_{datetime.now().strftime('%Y%m%d_%H%M%S')}.zip"
            zip_path = os.path.join(network_folder, zip_filename)
            
            with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as zipf:
                for file_path in file_paths:
                    arcname = os.path.basename(file_path)
                    zipf.write(file_path, arcname)
            
            logger.info(f"Created zip file: {zip_path}")
            return zip_path
            
        except Exception as e:
            logger.error(f"Failed to create zip file: {e}")
            return None
    
    def delete_network_share_folder(self, folder_path: str) -> Dict[str, Any]:
        """Delete a folder from network share"""
        try:
            logger.info(f"Deleting network share folder: {folder_path}")
            
            # Extract folder name from path (format: search_type_user_timestamp)
            # The folder_path might be a full path like "Z:\el_user_20240101_120000" or just "el_user_20240101_120000"
            folder_name = os.path.basename(folder_path) if os.path.dirname(folder_path) else folder_path
            
            if not folder_name:
                return {
                    "success": False,
                    "error": "Invalid folder path provided"
                }
            
            # Map network drive temporarily
            try:
                drive_letter = self._map_network_drive()
            except Exception as e:
                logger.error(f"Failed to map network drive: {e}")
                return {
                    "success": False,
                    "error": f"Failed to connect to network share: {str(e)}"
                }
            
            # Construct full path
            network_folder = os.path.join(f"{drive_letter}:\\", folder_name)
            
            # Check if folder exists
            if not os.path.exists(network_folder):
                self._unmap_network_drive(drive_letter)
                return {
                    "success": False,
                    "error": f"Folder '{folder_name}' not found on network share. It may have already been deleted."
                }
            
            # Delete folder and all contents
            try:
                shutil.rmtree(network_folder, ignore_errors=False)
                logger.info(f"Successfully deleted folder: {network_folder}")
            except PermissionError as e:
                logger.error(f"Permission denied while deleting folder: {e}")
                self._unmap_network_drive(drive_letter)
                return {
                    "success": False,
                    "error": f"Permission denied. Unable to delete folder '{folder_name}'. Please check network share permissions."
                }
            except Exception as e:
                logger.error(f"Error deleting folder: {e}")
                self._unmap_network_drive(drive_letter)
                return {
                    "success": False,
                    "error": f"Failed to delete folder '{folder_name}': {str(e)}"
                }
            
            # Unmap drive
            try:
                self._unmap_network_drive(drive_letter)
            except Exception as e:
                logger.warning(f"Failed to unmap network drive: {e}")
                # Don't fail the operation if unmapping fails
            
            return {
                "success": True,
                "message": f"Folder '{folder_name}' deleted successfully"
            }
            
        except Exception as e:
            logger.error(f"Unexpected error deleting network share folder: {e}", exc_info=True)
            return {
                "success": False,
                "error": f"An unexpected error occurred: {str(e)}"
            }