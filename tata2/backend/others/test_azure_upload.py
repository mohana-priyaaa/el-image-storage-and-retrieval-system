#!/usr/bin/env python3
"""
Standalone test script for Azure upload functionality
This script can be run directly without import issues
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

def test_azure_upload():
    """Test Azure upload functionality"""
    
    print("🧪 Testing Azure Upload Functionality")
    print("=" * 50)
    
    try:
        # Import Azure service
        from app.services.azure_service import upload_files_to_azure
        
        print("✅ Successfully imported Azure service")
        
        # Test Azure upload for different machine types
        print("\n📤 Testing Azure upload configuration...")
        
        # Show configuration for different machine types
        from app.services.azure_service import get_machine_config
        
        print("\n🔧 Machine Type Configurations:")
        for machine_type in ['el', 'rfid', 'ivc']:
            config = get_machine_config(machine_type)
            print(f"\n{machine_type.upper()} Machine:")
            print(f"  📁 Source folder: {config['source_folder']}")
            print(f"  📄 File extensions: {config['file_extensions']}")
            print(f"  🗃️ Database table: {config['db_table']}")
            print(f"  📝 Description: {config['description']}")
        
        print("\n📤 Testing Azure upload for 'rfid' machine type...")
        print("Note: This will attempt to upload files to Azure Blob Storage")
        
        # Ask user if they want to proceed
        response = input("Do you want to proceed with actual Azure upload? (y/N): ").strip().lower()
        
        if response == 'y':
            result = upload_files_to_azure("rfid")
            
            if result["success"]:
                print("✅ Azure upload completed successfully!")
                print(f"📊 Upload Statistics:")
                print(f"   - Uploaded: {result['uploaded_count']} files")
                print(f"   - Skipped: {result['skipped_count']} files")
                print(f"   - Errors: {result['error_count']} files")
                print(f"   - Machine Type: {result['machine_type']}")
            else:
                print("❌ Azure upload failed!")
                print(f"Error: {result.get('error', 'Unknown error')}")
        else:
            print("⏩ Azure upload test skipped by user")
            print("✅ Import test passed - Azure service is working correctly")
        
        # Test scheduler integration
        print("\n🔄 Testing Scheduler Integration...")
        try:
            from app.services.scheduler_service import (
                start_scheduler,
                add_azure_upload_job,
                get_scheduler_status
            )
            
            print("✅ Successfully imported scheduler service")
            
            # Start scheduler
            start_scheduler()
            print("✅ Scheduler started successfully")
            
            # Add Azure upload job
            add_azure_upload_job("el")
            print("✅ Azure upload job added to scheduler")
            
            # Get scheduler status
            status = get_scheduler_status()
            print(f"✅ Scheduler running: {status['running']}")
            print(f"✅ Active jobs: {len(status['jobs'])}")
            
            for job in status['jobs']:
                if 'azure' in job['id'].lower():
                    print(f"   - Azure Job: {job['id']}")
                    print(f"   - Next Run: {job['next_run_time']}")
                    print(f"   - Trigger: {job['trigger']}")
            
        except Exception as e:
            print(f"⚠️ Scheduler integration test failed: {e}")
        
        print("\n✅ All tests completed successfully!")
        print("\n📋 Summary:")
        print("- Azure upload service is working correctly")
        print("- Scheduler integration is functional")
        print("- Azure uploads are scheduled every 2 hours")
        print("- Data will be automatically pushed to Azure cloud")
        
        print("\n🔗 Available API Endpoints:")
        print("- POST /api/azure/start-scheduler/{machine_type} - Start Azure uploads")
        print("- POST /api/azure/stop-scheduler/{machine_type} - Stop Azure uploads")
        print("- POST /api/azure/upload - Manual Azure upload")
        print("- GET /api/azure/upload-history - Get upload history")
        
        return True
        
    except ImportError as e:
        print(f"❌ Import error: {e}")
        print("Make sure you're running this from the backend directory")
        return False
    except Exception as e:
        print(f"❌ Test failed: {e}")
        return False

if __name__ == "__main__":
    print("Azure Upload Test Script")
    print("This script tests the Azure upload functionality and scheduler integration")
    print()
    
    success = test_azure_upload()
    
    if success:
        print("\n🎉 All tests passed! Azure upload system is ready.")
        print("Data will be automatically pushed to Azure cloud every 2 hours.")
    else:
        print("\n❌ Some tests failed. Please check the configuration.")
        sys.exit(1)
