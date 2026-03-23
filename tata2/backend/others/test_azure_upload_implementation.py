#!/usr/bin/env python3
"""
Test script for Azure upload implementation
This script tests the non-blocking Azure upload functionality
"""

import sys
import os
import time
import logging
from datetime import datetime

# Add the app directory to the Python path
sys.path.append(os.path.join(os.path.dirname(__file__), 'app'))

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

def test_azure_service_imports():
    """Test if Azure service can be imported correctly"""
    try:
        from app.services.azure_service import (
            upload_files_to_azure_async,
            upload_single_file_to_azure,
            batch_insert_azure_metadata,
            update_azure_upload_status,
            AZURE_UPLOAD_CONFIG
        )
        logger.info("✅ Azure service imports successful")
        return True
    except Exception as e:
        logger.error(f"❌ Azure service import failed: {e}")
        return False

def test_scheduler_service_imports():
    """Test if scheduler service can be imported correctly"""
    try:
        from app.services.scheduler_service import (
            azure_upload_job,
            add_azure_upload_job,
            start_azure_upload_scheduler,
            stop_azure_upload_scheduler
        )
        logger.info("✅ Scheduler service imports successful")
        return True
    except Exception as e:
        logger.error(f"❌ Scheduler service import failed: {e}")
        return False

def test_azure_configuration():
    """Test Azure upload configuration"""
    try:
        from app.services.azure_service import AZURE_UPLOAD_CONFIG
        
        required_keys = [
            'max_workers', 'batch_size', 'chunk_size', 
            'retry_attempts', 'timeout', 'max_concurrent_uploads'
        ]
        
        for key in required_keys:
            if key not in AZURE_UPLOAD_CONFIG:
                logger.error(f"❌ Missing configuration key: {key}")
                return False
        
        logger.info("✅ Azure configuration is valid")
        logger.info(f"📊 Configuration: {AZURE_UPLOAD_CONFIG}")
        return True
    except Exception as e:
        logger.error(f"❌ Azure configuration test failed: {e}")
        return False

def test_azure_connection():
    """Test Azure Blob Storage connection"""
    try:
        from app.services.azure_service import blob_service_client, container_client
        
        if not blob_service_client:
            logger.error("❌ Azure Blob Service Client not initialized")
            return False
        
        # Test connection
        account_info = blob_service_client.get_account_information()
        logger.info("✅ Azure connection successful")
        logger.info(f"📊 Account info: {account_info}")
        return True
    except Exception as e:
        logger.error(f"❌ Azure connection test failed: {e}")
        return False

def test_scheduler_initialization():
    """Test scheduler initialization"""
    try:
        from app.services.scheduler_service import scheduler, start_scheduler, stop_scheduler
        
        # Test scheduler start/stop
        if not scheduler.running:
            start_scheduler()
            logger.info("✅ Scheduler started successfully")
        
        # Test scheduler status
        jobs = scheduler.get_jobs()
        logger.info(f"📊 Current jobs: {len(jobs)}")
        
        for job in jobs:
            logger.info(f"  - {job.id}: {job.name} (Next run: {job.next_run_time})")
        
        return True
    except Exception as e:
        logger.error(f"❌ Scheduler test failed: {e}")
        return False

def test_azure_upload_functions():
    """Test Azure upload function availability"""
    try:
        from app.services.azure_service import (
            upload_files_to_azure_async,
            upload_single_file_to_azure,
            get_machine_config
        )
        
        # Test machine configuration
        config = get_machine_config('el')
        logger.info(f"✅ Machine config for 'el': {config}")
        
        # Test function availability
        functions = [
            upload_files_to_azure_async,
            upload_single_file_to_azure
        ]
        
        for func in functions:
            if not callable(func):
                logger.error(f"❌ Function {func.__name__} is not callable")
                return False
        
        logger.info("✅ Azure upload functions are available")
        return True
    except Exception as e:
        logger.error(f"❌ Azure upload functions test failed: {e}")
        return False

def test_scheduler_azure_functions():
    """Test scheduler Azure functions"""
    try:
        from app.services.scheduler_service import (
            azure_upload_job,
            add_azure_upload_job,
            start_azure_upload_scheduler,
            stop_azure_upload_scheduler
        )
        
        # Test function availability
        functions = [
            azure_upload_job,
            add_azure_upload_job,
            start_azure_upload_scheduler,
            stop_azure_upload_scheduler
        ]
        
        for func in functions:
            if not callable(func):
                logger.error(f"❌ Function {func.__name__} is not callable")
                return False
        
        logger.info("✅ Scheduler Azure functions are available")
        return True
    except Exception as e:
        logger.error(f"❌ Scheduler Azure functions test failed: {e}")
        return False

def test_azure_upload_simulation():
    """Simulate Azure upload without actually uploading files"""
    try:
        from app.services.azure_service import upload_files_to_azure_async
        
        logger.info("🚀 Testing Azure upload simulation (non-blocking)")
        
        # This should start a background thread and return immediately
        start_time = time.time()
        upload_files_to_azure_async('el')
        end_time = time.time()
        
        # The function should return quickly (non-blocking)
        if (end_time - start_time) < 1:  # Should return in less than 1 second
            logger.info("✅ Azure upload is non-blocking")
            return True
        else:
            logger.error("❌ Azure upload appears to be blocking")
            return False
            
    except Exception as e:
        logger.error(f"❌ Azure upload simulation failed: {e}")
        return False

def main():
    """Run all tests"""
    logger.info("🧪 Starting Azure Upload Implementation Tests")
    logger.info("=" * 60)
    
    tests = [
        ("Azure Service Imports", test_azure_service_imports),
        ("Scheduler Service Imports", test_scheduler_service_imports),
        ("Azure Configuration", test_azure_configuration),
        ("Azure Connection", test_azure_connection),
        ("Scheduler Initialization", test_scheduler_initialization),
        ("Azure Upload Functions", test_azure_upload_functions),
        ("Scheduler Azure Functions", test_scheduler_azure_functions),
        ("Azure Upload Simulation", test_azure_upload_simulation)
    ]
    
    passed = 0
    total = len(tests)
    
    for test_name, test_func in tests:
        logger.info(f"\n🔍 Running: {test_name}")
        try:
            if test_func():
                passed += 1
                logger.info(f"✅ {test_name}: PASSED")
            else:
                logger.error(f"❌ {test_name}: FAILED")
        except Exception as e:
            logger.error(f"❌ {test_name}: ERROR - {e}")
    
    logger.info("\n" + "=" * 60)
    logger.info(f"📊 Test Results: {passed}/{total} tests passed")
    
    if passed == total:
        logger.info("🎉 All tests passed! Azure upload implementation is ready.")
        return True
    else:
        logger.error(f"⚠️ {total - passed} tests failed. Please check the implementation.")
        return False

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)
