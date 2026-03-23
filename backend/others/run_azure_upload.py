#!/usr/bin/env python3
"""
Direct Azure upload script
This script can be run directly to test Azure uploads
"""

import os
import sys
import logging
from datetime import datetime

# Add the backend directory to Python path
backend_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, backend_dir)

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def run_azure_upload():
    """Run Azure upload directly"""
    
    print("🚀 Running Azure Upload")
    print("=" * 30)
    
    try:
        # Import and run Azure upload
        from app.services.azure_service import upload_files_to_azure
        
        print("Starting Azure upload for 'rfid' machine type...")
        result = upload_files_to_azure("rfid")
        
        if result["success"]:
            print("✅ Azure upload completed successfully!")
            # print(f"📊 Upload Statistics:")
            # print(f"   - Uploaded: {result['uploaded_count']} files")
            # print(f"   - Skipped: {result['skipped_count']} files")
            # print(f"   - Errors: {result['error_count']} files")
            # print(f"   - Machine Type: {result['machine_type']}")
        else:
            print("❌ Azure upload failed!")
            print(f"Error: {result.get('error', 'Unknown error')}")
            
    except Exception as e:
        print(f"❌ Error: {e}")
        return False
    
    return True

if __name__ == "__main__":
    print("Direct Azure Upload Script")
    print("This script runs Azure upload directly")
    print()
    
    success = run_azure_upload()
    
    if success:
        print("\n🎉 Azure upload completed!")
    else:
        print("\n❌ Azure upload failed.")
        sys.exit(1)
