#!/usr/bin/env python3
"""
Batch script to reorganize multiple RFID and IVC folders at once
This script will process all machine folders in the RFID and IVC directories

Usage:
    python reorganize_batch.py [--backup] [--dry-run]
"""

import os
import sys
from pathlib import Path
import logging
from reorganize_rfid_ivc_data import DataReorganizer

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

def main():
    import argparse
    
    parser = argparse.ArgumentParser(
        description="Batch reorganize all RFID and IVC machine folders",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
This script will process all machine folders in:
- D:/NewFileCenter/RFID/
- D:/NewFileCenter/IVC/

Examples:
  python reorganize_batch.py
  python reorganize_batch.py --backup
  python reorganize_batch.py --dry-run
        """
    )
    
    parser.add_argument(
        '--backup',
        action='store_true',
        help='Create backups before reorganization'
    )
    
    parser.add_argument(
        '--dry-run',
        action='store_true',
        help='Show what would be done without actually moving files'
    )
    
    args = parser.parse_args()
    
    # Base directories
    base_dir = Path("D:/NewFileCenter")
    rfid_dir = base_dir / "RFID"
    ivc_dir = base_dir / "IVC"
    
    total_folders = 0
    processed_folders = 0
    errors = 0
    
    logger.info("Starting batch reorganization of RFID and IVC data")
    logger.info(f"Base directory: {base_dir}")
    logger.info(f"Backup mode: {args.backup}")
    logger.info(f"Dry run mode: {args.dry_run}")
    
    # Process RFID folders
    if rfid_dir.exists():
        logger.info(f"\n📁 Processing RFID folders in: {rfid_dir}")
        for machine_folder in rfid_dir.iterdir():
            if machine_folder.is_dir():
                total_folders += 1
                logger.info(f"\n🔄 Processing RFID machine: {machine_folder.name}")
                try:
                    reorganizer = DataReorganizer(
                        input_folder=machine_folder,
                        backup=args.backup,
                        dry_run=args.dry_run
                    )
                    reorganizer.organize_files()
                    processed_folders += 1
                except Exception as e:
                    logger.error(f"Error processing {machine_folder}: {e}")
                    errors += 1
    else:
        logger.warning(f"RFID directory not found: {rfid_dir}")
    
    # Process IVC folders
    if ivc_dir.exists():
        logger.info(f"\n📁 Processing IVC folders in: {ivc_dir}")
        for machine_folder in ivc_dir.iterdir():
            if machine_folder.is_dir():
                total_folders += 1
                logger.info(f"\n🔄 Processing IVC machine: {machine_folder.name}")
                try:
                    reorganizer = DataReorganizer(
                        input_folder=machine_folder,
                        backup=args.backup,
                        dry_run=args.dry_run
                    )
                    reorganizer.organize_files()
                    processed_folders += 1
                except Exception as e:
                    logger.error(f"Error processing {machine_folder}: {e}")
                    errors += 1
    else:
        logger.warning(f"IVC directory not found: {ivc_dir}")
    
    # Print final summary
    logger.info("\n" + "="*60)
    logger.info("BATCH REORGANIZATION SUMMARY")
    logger.info("="*60)
    logger.info(f"Total folders found: {total_folders}")
    logger.info(f"Folders processed successfully: {processed_folders}")
    logger.info(f"Errors encountered: {errors}")
    
    if args.dry_run:
        logger.info("\n⚠️  This was a DRY RUN - no files were actually moved")
        logger.info("Run without --dry-run to perform the actual reorganization")
    
    if errors > 0:
        logger.warning(f"\n⚠️  {errors} folders had errors during processing")
        logger.info("Check the log above for details")
    
    logger.info("\n✅ Batch reorganization completed!")

if __name__ == "__main__":
    main()
