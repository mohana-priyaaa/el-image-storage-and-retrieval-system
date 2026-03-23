#!/usr/bin/env python3
"""
Azure Upload Scheduler Script
This script runs Azure uploads every 2 hours using cron job scheduling
"""

import os
import sys
import logging
from datetime import datetime
import signal
import time

# Add the backend_azure directory to Python path
backend_azure_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, backend_azure_dir)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler('azure_upload_scheduler.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

# Global variables for graceful shutdown
scheduler_running = True

def signal_handler(signum, frame):
    """Handle shutdown signals gracefully"""
    global scheduler_running
    logger.info(f"Received signal {signum}, shutting down gracefully...")
    scheduler_running = False

def run_azure_upload_scheduler():
    """Run Azure upload scheduler with cron job functionality"""
    
    logger.info("Starting Azure Upload Scheduler")
    logger.info("=" * 50)
    
    try:
        # Import Azure service
        from app.services.azure_service import (
            start_azure_scheduler,
            stop_azure_scheduler,
            get_azure_scheduler_status,
            upload_files_to_azure
        )
        
        logger.info("Successfully imported Azure service")
        
        # Start the scheduler
        result = start_azure_scheduler()
        
        if result["success"]:
            logger.info(" Azure upload scheduler started successfully")
            logger.info(" Uploads will run immediately, then every 2 hours for all machine types")
            
            # Show initial status
            status = get_azure_scheduler_status()
            logger.info(f" Scheduler Status: {'Running' if status['scheduler_running'] else 'Stopped'}")
            
            for machine_info in status.get('machine_types', []):
                logger.info(f"   - {machine_info['machine_type'].upper()}: Next upload at {machine_info.get('next_scheduled_upload', 'Not scheduled')}")
            
            # Keep the scheduler running
            logger.info(" Scheduler is running in background...")
            logger.info("Press Ctrl+C to stop the scheduler")
            
            # Main loop to keep the script running
            while scheduler_running:
                time.sleep(60)  # Check every minute
                
                # Log status every hour
                if datetime.now().minute == 0:
                    status = get_azure_scheduler_status()
                    logger.info(f" Hourly Status Check - Scheduler: {'Running' if status['scheduler_running'] else 'Stopped'}")
                    
                    for machine_info in status.get('machine_types', []):
                        logger.info(f"   - {machine_info['machine_type'].upper()}: Last upload: {machine_info.get('last_upload_time', 'Never')}, Status: {machine_info.get('last_upload_status', 'Unknown')}")
            
        else:
            logger.error("[ERROR] Failed to start Azure upload scheduler")
            logger.error(f"Error: {result.get('message', 'Unknown error')}")
            return False
            
    except KeyboardInterrupt:
        logger.info("[STOP] Received keyboard interrupt, shutting down...")
    except Exception as e:
        logger.error(f"[ERROR] Error in Azure upload scheduler: {e}")
        return False
    finally:
        # Stop the scheduler gracefully
        try:
            stop_result = stop_azure_scheduler()
            if stop_result["success"]:
                logger.info("[SUCCESS] Azure upload scheduler stopped successfully")
            else:
                logger.error(f"[ERROR] Error stopping scheduler: {stop_result.get('message', 'Unknown error')}")
        except Exception as e:
            logger.error(f"[ERROR] Error during shutdown: {e}")
    
    return True

def run_single_upload(machine_type: str = "el"):
    """Run a single Azure upload for testing"""
    
    logger.info(f"[TEST] Running single Azure upload for {machine_type}")
    logger.info("=" * 50)
    
    try:
        from app.services.azure_service import upload_files_to_azure
        
        result = upload_files_to_azure(machine_type)
        
        if result["success"]:
            logger.info("[SUCCESS] Azure upload completed successfully!")
            logger.info(f"[STATS] Upload Statistics:")
            logger.info(f"   - Uploaded: {result['uploaded_count']} files")
            logger.info(f"   - Skipped: {result['skipped_count']} files")
            logger.info(f"   - Errors: {result['error_count']} files")
            logger.info(f"   - Machine Type: {result['machine_type']}")
            if result.get('next_upload_time'):
                logger.info(f"   - Next Upload: {result['next_upload_time']}")
        else:
            logger.error("[ERROR] Azure upload failed!")
            logger.error(f"Error: {result.get('error', 'Unknown error')}")
            
    except Exception as e:
        logger.error(f"[ERROR] Error: {e}")
        return False
    
    return True

def show_status():
    """Show current Azure upload status"""
    
    logger.info("[STATUS] Azure Upload Status")
    logger.info("=" * 50)
    
    try:
        from app.services.azure_service import get_azure_scheduler_status
        
        status = get_azure_scheduler_status()
        
        logger.info(f"Scheduler Status: {'Running' if status['scheduler_running'] else 'Stopped'}")
        logger.info(f"Machine Types: {len(status.get('machine_types', []))}")
        
        for machine_info in status.get('machine_types', []):
            logger.info(f"\n{machine_info['machine_type'].upper()} Machine:")
            logger.info(f"  - Last Upload: {machine_info.get('last_upload_time', 'Never')}")
            logger.info(f"  - Status: {machine_info.get('last_upload_status', 'Unknown')}")
            logger.info(f"  - Files Uploaded: {machine_info.get('last_upload_count', 0)}")
            logger.info(f"  - Files Skipped: {machine_info.get('last_upload_skipped', 0)}")
            logger.info(f"  - Errors: {machine_info.get('last_upload_errors', 0)}")
            logger.info(f"  - Next Upload: {machine_info.get('next_scheduled_upload', 'Not scheduled')}")
            if machine_info.get('last_error_message'):
                logger.info(f"  - Last Error: {machine_info['last_error_message']}")
        
    except Exception as e:
        logger.error(f"[ERROR] Error getting status: {e}")
        return False
    
    return True

def main():
    """Main function with command line argument handling"""
    
    # Set up signal handlers for graceful shutdown
    signal.signal(signal.SIGINT, signal_handler)
    signal.signal(signal.SIGTERM, signal_handler)
    
    if len(sys.argv) > 1:
        command = sys.argv[1].lower()
        
        if command == "start":
            logger.info("[START] Starting Azure Upload Scheduler")
            success = run_azure_upload_scheduler()
        elif command == "upload":
            machine_type = sys.argv[2] if len(sys.argv) > 2 else "el"
            logger.info(f"[TEST] Running single Azure upload for {machine_type}")
            success = run_single_upload(machine_type)
        elif command == "status":
            logger.info("[STATUS] Showing Azure Upload Status")
            success = show_status()
        elif command == "help":
            print("Azure Upload Scheduler")
            print("Usage:")
            print("  python azure_upload_scheduler.py start     - Start scheduler (immediate + every 2 hours)")
            print("  python azure_upload_scheduler.py upload [machine_type] - Run single upload")
            print("  python azure_upload_scheduler.py status    - Show current status")
            print("  python azure_upload_scheduler.py help     - Show this help")
            print("\nMachine types: el, rfid, ivc")
            success = True
        else:
            logger.error(f"Unknown command: {command}")
            logger.info("Use 'help' to see available commands")
            success = False
    else:
        # Default: start the scheduler
        logger.info("[START] Starting Azure Upload Scheduler (default)")
        success = run_azure_upload_scheduler()
    
    if success:
        logger.info("\n[SUCCESS] Operation completed successfully!")
    else:
        logger.error("\n[ERROR] Operation failed.")
        sys.exit(1)

if __name__ == "__main__":
    print("Azure Upload Scheduler")
    print("This script manages Azure uploads with cron job scheduling")
    print("Data will be pushed immediately, then automatically every 2 hours")
    print()
    
    main()
