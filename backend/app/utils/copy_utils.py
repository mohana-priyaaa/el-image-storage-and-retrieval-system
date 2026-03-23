try:
    import win32net
    import win32netcon
    import win32wnet
    import pywintypes
    import win32api
    WINDOWS_NETWORK_AVAILABLE = True
except Exception:
    WINDOWS_NETWORK_AVAILABLE = False
import os
import shutil
import time
from datetime import datetime
from ..routers.machineconfigure import EL_Machine, RFID_Machine, IVC_Machine

# Configuration
# Allow overriding base directory via environment, so Docker can mount a host path
BASE_COPY_DIRECTORY = os.getenv('BASE_COPY_DIRECTORY', r"\\172.18.100.67\NewFileCenter")

# Files and folders to exclude during copy
EXCLUDE_FILES = {
    'thumbs.db', 'thumbs.db:encryptable', '.ds_store', 'desktop.ini', 
    'folder.jpg', 'albumartsmall.jpg', 'albumart_{guid}_large.jpg', '.txt'
    'albumart_{guid}_small.jpg', '.tmp', '.temp', '~$', '.lock'
}

EXCLUDE_FOLDERS = {
    '$recycle.bin', 'system volume information', '.thumbnails', 
    '.tmp', 'temp', 'temporary internet files', '.cache'
}

def should_exclude_file(file_path):
    file_name = os.path.basename(file_path).lower()
    if file_name in EXCLUDE_FILES:
        return True
    for exclude_pattern in EXCLUDE_FILES:
        if file_name.endswith(exclude_pattern.lower()):
            return True
        if exclude_pattern.startswith('~$') and file_name.startswith('~$'):
            return True
    return False

def should_exclude_folder(folder_path):
    folder_name = os.path.basename(folder_path).lower()
    return folder_name in EXCLUDE_FOLDERS

def get_base_filename_without_timestamp(filename):
    """Extract the base filename without timestamp for duplicate comparison"""
    import re
    base, ext = os.path.splitext(filename)
    # Remove timestamp pattern (_TYPE_DDMMYY_HHMMSS or _DDMMYY_HHMMSS)
    timestamp_pattern = r'_[A-Z]*_\d{6}_\d{6}$|_\d{6}_\d{6}$'
    base_clean = re.sub(timestamp_pattern, '', base)
    return base_clean, ext

def get_folder_size_filtered(path):
    total_size = 0
    for dirpath, dirnames, filenames in os.walk(path):
        dirnames[:] = [d for d in dirnames if not should_exclude_folder(os.path.join(dirpath, d))]
        for f in filenames:
            fp = os.path.join(dirpath, f)
            if not should_exclude_file(fp):
                try:
                    total_size += os.path.getsize(fp)
                except Exception:
                    pass
    return total_size

def count_total_files(src):
    total = 0
    excluded_count = 0
    print(f"[DEBUG] Counting files in: {src}")
    for root, dirs, files in os.walk(src):
        dirs[:] = [d for d in dirs if not should_exclude_folder(os.path.join(root, d))]
        for file in files:
            src_file = os.path.join(root, file)
            if not should_exclude_file(src_file):
                total += 1
            else:
                excluded_count += 1
    print(f"[DEBUG] Total files found: {total}, Excluded files: {excluded_count}")
    return total

def count_all_files_in_source(src, dst=None):
    """Count ALL files in source, including system files, excluding already copied files"""
    total = 0
    already_copied = 0
    print(f"[DEBUG] Counting ALL files in: {src}")
    if dst:
        print(f"[DEBUG] Excluding files already in destination: {dst}")
    
    for root, dirs, files in os.walk(src):
        for file in files:
            src_file = os.path.join(root, file)
            total += 1  # Count everything in source
            
            # Check if file already exists in destination
            if dst:
                rel_path = os.path.relpath(src_file, src)
                dst_file = os.path.join(dst, rel_path)
                if os.path.exists(dst_file):
                    already_copied += 1
    
    new_files = total - already_copied
    print(f"[DEBUG] Total files in source: {total}, Already copied: {already_copied}, New files: {new_files}")
    return new_files  # Return count of new files only

def count_unique_ids_in_source(src, dst=None, el_mode=False):
    """Count unique IDs (base filenames) in source, excluding already copied files"""
    unique_ids = set()
    already_copied_ids = set()
    print(f"[DEBUG] Counting unique IDs in: {src}")
    
    if dst:
        print(f"[DEBUG] Excluding IDs already in destination: {dst}")
    
    # First, collect all unique IDs from source
    for root, dirs, files in os.walk(src):
        dirs[:] = [d for d in dirs if not should_exclude_folder(os.path.join(root, d))]
        for file in files:
            src_file = os.path.join(root, file)
            if not should_exclude_file(src_file):
                # Extract base ID (filename without extension)
                base_id = os.path.splitext(file)[0]
                
                # For EL mode, use only first 7 digits for ID comparison
                if el_mode:
                    base_id = base_id[:7] if len(base_id) >= 7 else base_id
                
                unique_ids.add(base_id)
    
    # Then, check which IDs already exist in destination
    if dst and os.path.exists(dst):
        for root, dirs, files in os.walk(dst):
            for file in files:
                dst_file = os.path.join(root, file)
                if not should_exclude_file(dst_file):
                    base_id = os.path.splitext(file)[0]
                    
                    # For EL mode, use only first 7 digits for ID comparison
                    if el_mode:
                        base_id = base_id[:7] if len(base_id) >= 7 else base_id
                    
                    already_copied_ids.add(base_id)
    
    new_ids = unique_ids - already_copied_ids
    print(f"[DEBUG] Unique IDs in source: {len(unique_ids)}")
    print(f"[DEBUG] Already copied IDs: {len(already_copied_ids)}")
    print(f"[DEBUG] New IDs to copy: {len(new_ids)}")
    
    return len(unique_ids), len(already_copied_ids), len(new_ids)

def count_newly_copied_ids(src, dst):
    """Count how many unique IDs were newly copied to destination in this session"""
    newly_copied_ids = set()
    
    # Get current time to identify files copied in this session
    current_time = time.time()
    session_threshold = current_time - 300  # Files copied within last 5 minutes
    
    for root, dirs, files in os.walk(dst):
        for file in files:
            dst_file = os.path.join(root, file)
            if not should_exclude_file(dst_file):
                try:
                    dst_stat = os.stat(dst_file)
                    
                    # Check if file was created/modified recently (within session threshold)
                    if dst_stat.st_mtime > session_threshold or dst_stat.st_ctime > session_threshold:
                        base_id = os.path.splitext(file)[0]
                        newly_copied_ids.add(base_id)
                        print(f"[DEBUG] Found newly copied ID: {base_id} (mtime: {dst_stat.st_mtime}, ctime: {dst_stat.st_ctime})")
                        
                except Exception as e:
                    print(f"[WARNING] Could not check file {dst_file}: {e}")
                    continue
    
    print(f"[DEBUG] Total newly copied IDs found: {len(newly_copied_ids)}")
    return len(newly_copied_ids)

def copy_with_progress(src, dst, machine_name, machine_type=None, el_mode=False, rfid_mode=False, ivc_mode=False):
    try:
        print(f"[DEBUG] Creating/copying to dst: {dst}")
        os.makedirs(dst, exist_ok=True)
        total_size = get_folder_size_filtered(src)
        copied_size = 0
        file_count = 0
        failed_files = []
        excluded_files = []
        duplicate_files = []
        newly_copied_ids = set()  # Track IDs that were actually copied in this session
        print(f"    [COPY START] Total size to copy: {total_size / (1024**3):.4f} GB")
        print(f"    [DEBUG] Starting copy process from {src} to {dst}")
        for root, dirs, files in os.walk(src):
            dirs[:] = [d for d in dirs if not should_exclude_folder(os.path.join(root, d))]
            for file in files:
                src_file = os.path.join(root, file)
                if should_exclude_file(src_file):
                    excluded_files.append(src_file)
                    continue
                rel_path = os.path.relpath(src_file, src)
                # EL image renaming logic (now supports NG/Normal at any depth)
                if el_mode:
                    parts = rel_path.split(os.sep)
                    lower_parts = [p.lower() for p in parts]
                    folder_type = None
                    if 'ng' in lower_parts:
                        folder_type = 'ng'
                    elif 'normal' in lower_parts:
                        folder_type = 'normal'
                    if folder_type:
                        base, ext = os.path.splitext(file)
                        
                        # Check if file already has a timestamp pattern (DDMMYY_HHMMSS)
                        import re
                        timestamp_pattern = r'_\d{6}_\d{6}$'  # Matches _DDMMYY_HHMMSS at end
                        has_timestamp = re.search(timestamp_pattern, base)
                        
                        if has_timestamp:
                            # File already has timestamp, keep original name
                            new_file = file
                            print(f"File {file} already has timestamp, keeping original name")
                        else:
                            # File doesn't have timestamp, add one using SOURCE FILE'S creation time
                            src_file_stat = os.stat(src_file)
                            src_creation_time = datetime.fromtimestamp(src_file_stat.st_ctime)
                            now_str = src_creation_time.strftime('%d%m%y_%H%M%S')
                            
                            if folder_type == 'ng':
                                new_file = f"{base}_Z_{now_str}{ext}"
                            elif folder_type == 'normal' and machine_type:
                                new_file = f"{base}_{machine_type}_{now_str}{ext}"
                            else:
                                new_file = file
                            print(f"Adding timestamp to {file} -> {new_file} in {folder_type} (using source creation time: {src_creation_time})")
                        
                        rel_path = os.path.join(*parts[:-1], new_file)
                        
                        # --- Duplicate check: skip if file with same first 7 digits exists ---
                        base7 = base[:7]  # Original base without timestamp
                        dst_dir_for_check = os.path.join(dst, *parts[:-1])
                        duplicate_found = False
                        if os.path.exists(dst_dir_for_check):
                            print(f"[DEBUG] Checking for duplicates of {file} (base7: {base7}) in {dst_dir_for_check}")
                            for existing in os.listdir(dst_dir_for_check):
                                existing_base_clean, existing_ext = get_base_filename_without_timestamp(existing)
                                print(f"[DEBUG] Comparing: '{existing_base_clean[:7]}' == '{base7}' and '{existing_ext.lower()}' == '{ext.lower()}'")
                                if existing_base_clean[:7] == base7 and existing_ext.lower() == ext.lower():
                                    print(f"[SKIP] Duplicate found for base7 {base7} in {dst_dir_for_check}, skipping {file}")
                                    excluded_files.append(src_file)
                                    duplicate_found = True
                                    break
                        if duplicate_found:
                            duplicate_files.append(src_file)
                            print(f"[SKIP] Added to duplicate_files: {src_file}")
                            continue  # skip this file in the main file loop
                
                # RFID and IVC date-based folder structure logic (no filename suffixes)
                elif rfid_mode or ivc_mode:
                    # For RFID and IVC, create date-based folder structure based on file date
                    # Get file creation/modification date
                    src_file_stat = os.stat(src_file)
                    src_creation_time = datetime.fromtimestamp(src_file_stat.st_ctime)
                    src_modification_time = datetime.fromtimestamp(src_file_stat.st_mtime)
                    
                    # Use the more recent date
                    file_date = src_creation_time if src_creation_time > src_modification_time else src_modification_time
                    
                    # Create date-based folder structure: YYYY/MM/DD
                    year = file_date.strftime('%Y')
                    month = file_date.strftime('%m')
                    day = file_date.strftime('%d')
                    
                    # Create new relative path with date-based structure
                    rel_path = os.path.join(year, month, day, file)
                    
                    print(f"[DEBUG] Processing {file} for {'RFID' if rfid_mode else 'IVC'} mode - date: {file_date.strftime('%Y-%m-%d')} -> {rel_path}")
                    
                    # Check if file already exists in the date-based folder
                    dst_file_check = os.path.join(dst, rel_path)
                    if os.path.exists(dst_file_check):
                        # Check if it's the same file (by size and modification time)
                        try:
                            dst_stat = os.stat(dst_file_check)
                            if (src_file_stat.st_size == dst_stat.st_size and 
                                int(src_file_stat.st_mtime) == int(dst_stat.st_mtime)):
                                print(f"[SKIP] File already exists and is identical: {file}")
                                excluded_files.append(src_file)
                                continue
                            else:
                                print(f"[INFO] File exists but differs, will overwrite: {file}")
                        except Exception as e:
                            print(f"[WARNING] Could not check existing file {dst_file_check}: {e}")
                
                dst_file = os.path.join(dst, rel_path)
                dst_dir = os.path.dirname(dst_file)
                os.makedirs(dst_dir, exist_ok=True)
                
                # Skip if file exists and is identical (by size and mtime) - only for non-RFID/IVC files
                if not (rfid_mode or ivc_mode) and os.path.exists(dst_file):
                    src_stat = os.stat(src_file)
                    dst_stat = os.stat(dst_file)
                    if src_stat.st_size == dst_stat.st_size and int(src_stat.st_mtime) == int(dst_stat.st_mtime):
                        print(f"[SKIP] Identical file exists, skipping: {file}")
                        continue  # Skip identical file
                try:
                    shutil.copy2(src_file, dst_file)
                    file_size = os.path.getsize(src_file)
                    copied_size += file_size
                    file_count += 1
                    
                    # Track the ID of the file that was just copied
                    base_id = os.path.splitext(file)[0]
                    
                    # For EL mode, use only first 7 digits for ID tracking
                    if el_mode:
                        base_id = base_id[:7] if len(base_id) >= 7 else base_id
                    
                    newly_copied_ids.add(base_id)
                    print(f"[DEBUG] Copied file: {file} -> ID: {base_id}")
                    
                    if file_count % 100 == 0:
                        progress = (copied_size / total_size) * 100 if total_size > 0 else 0
                        print(f"    [PROGRESS] {file_count} files copied, {progress:.1f}% complete")
                except Exception as e:
                    failed_files.append(f"{src_file}: {str(e)}")
                    continue
        if excluded_files:
            print(f"    [INFO] Excluded {len(excluded_files)} system/thumbnail files")
        
        # Summary of all file processing
        print(f"    [COPY SUMMARY]")
        print(f"    [COPY SUMMARY] Files actually copied: {file_count}")
        print(f"    [COPY SUMMARY] System files excluded: {len(excluded_files)}")
        print(f"    [COPY SUMMARY] Duplicate files skipped: {len(duplicate_files)}")
        print(f"    [COPY SUMMARY] Failed files: {len(failed_files)}")
        print(f"    [COPY SUMMARY] Newly copied IDs: {len(newly_copied_ids)}")
        print(f"    [COPY SUMMARY] Total files processed: {file_count + len(excluded_files) + len(duplicate_files) + len(failed_files)}")
        
        return True, file_count, copied_size, failed_files, newly_copied_ids
    except Exception as e:
        return False, 0, 0, [f"Copy operation failed: {str(e)}"], set()

def connect_and_copy_machine(machine, el_mode=False, rfid_mode=False, ivc_mode=False):
    from ..routers.machineconfigure import EL_Machine, RFID_Machine, IVC_Machine  # local import to avoid circular import
    if not WINDOWS_NETWORK_AVAILABLE:
        # Windows network APIs are not available in Linux containers
        return False, False, { 'success': False, 'error': 'Windows network APIs not available in Docker image' }
    unc_path = machine.network_path.replace('/', '\\')
    # Determine subdirectory based on machine class
    if isinstance(machine, EL_Machine):
        subdir = 'EL-images'
    elif isinstance(machine, RFID_Machine):
        subdir = 'RFID'
    elif isinstance(machine, IVC_Machine):
        subdir = 'IVC'
    else:
        subdir = ''
    if subdir:
        local_path = os.path.join(BASE_COPY_DIRECTORY, subdir, machine.machine_name)
    else:
        local_path = os.path.join(BASE_COPY_DIRECTORY, machine.machine_name)
    print(f"[DEBUG] Using subdir '{subdir}' for machine: {machine.machine_name}")
    print(f"[DEBUG] local_path for copy: {local_path}")
    net_resource = win32wnet.NETRESOURCE()
    net_resource.lpRemoteName = unc_path
    net_resource.dwType = 1
    net_resource.lpLocalName = ''
    net_resource.lpProvider = None
    connection_success = False
    copy_success = False
    copy_stats = {}
    total_ids_found = 0
    total_files_in_source = 0
    try:
        win32wnet.WNetAddConnection2(net_resource, machine.password, machine.login_name, 0)
        connection_success = True
        print(f"[CONNECTED] {machine.machine_name} -> {unc_path}")
        try:
            start_time = time.time()
            
            # Enhanced ID tracking
            total_unique_ids, already_copied_ids, new_ids_to_copy = count_unique_ids_in_source(unc_path, local_path, el_mode)
            total_files_in_source = count_all_files_in_source(unc_path, local_path)
            total_ids_found = count_total_files(unc_path)
            
            print(f"[DEBUG] ID TRACKING SUMMARY:")
            print(f"[DEBUG] - Total unique IDs in source: {total_unique_ids}")
            print(f"[DEBUG] - Already copied IDs: {already_copied_ids}")
            print(f"[DEBUG] - New IDs to copy: {new_ids_to_copy}")
            print(f"[DEBUG] - Total files in source: {total_files_in_source}")
            print(f"[DEBUG] - Valid files in source: {total_ids_found}")
            
            # Handle different machine types with appropriate modes
            if el_mode:
                success, file_count, copied_size, failed_files, newly_copied_ids = copy_with_progress(unc_path, local_path, machine.machine_name, machine_type=machine.machine_type, el_mode=True)
            elif rfid_mode:
                success, file_count, copied_size, failed_files, newly_copied_ids = copy_with_progress(unc_path, local_path, machine.machine_name, rfid_mode=True)
            elif ivc_mode:
                success, file_count, copied_size, failed_files, newly_copied_ids = copy_with_progress(unc_path, local_path, machine.machine_name, ivc_mode=True)
            else:
                success, file_count, copied_size, failed_files, newly_copied_ids = copy_with_progress(unc_path, local_path, machine.machine_name)
            
            # Use the actual count of newly copied IDs from the copy operation
            newly_copied_ids_count = len(newly_copied_ids)
            
            print(f"[DEBUG] FINAL ID TRACKING RESULTS:")
            print(f"[DEBUG] - New IDs present in source: {new_ids_to_copy}")
            print(f"[DEBUG] - New IDs copied to destination: {newly_copied_ids_count}")
            print(f"[DEBUG] - Files actually copied: {file_count}")
            print(f"[DEBUG] DISCREPANCY ANALYSIS:")
            print(f"[DEBUG] - New files in source (excluding already copied): {total_files_in_source}")
            print(f"[DEBUG] - Valid files in source: {total_ids_found}")
            print(f"[DEBUG] - Difference (valid - copied): {total_ids_found - file_count}")
            end_time = time.time()
            copy_stats = {
                'success': success,
                'file_count': file_count,
                'copied_size': copied_size,
                'failed_files': failed_files,
                'duration': end_time - start_time,
                'total_ids_found': total_ids_found,
                'total_files_in_source': total_files_in_source,
                'total_unique_ids': total_unique_ids,
                'already_copied_ids': already_copied_ids,
                'new_ids_to_copy': new_ids_to_copy,
                'newly_copied_ids': newly_copied_ids_count
            }
            if success:
                copy_success = True
                print(f"    [COPY SUCCESS] {file_count} files copied in {copy_stats['duration']:.2f} seconds")
                print(f"    [COPY SUCCESS] {copied_size / (1024**3):.4f} GB copied to {local_path}")
                print(f"    [ID SUCCESS] {newly_copied_ids_count} new IDs copied out of {new_ids_to_copy} available")
                if failed_files:
                    print(f"    [WARNING] {len(failed_files)} files failed to copy")
            else:
                print(f"    [COPY FAILED] Copy operation failed")
        except Exception as e:
            print(f"    [COPY ERROR] Could not copy files: {e}")
            copy_stats = {
                'success': False, 
                'error': str(e), 
                'total_ids_found': total_ids_found, 
                'total_files_in_source': total_files_in_source,
                'total_unique_ids': total_unique_ids,
                'already_copied_ids': already_copied_ids,
                'new_ids_to_copy': new_ids_to_copy,
                'newly_copied_ids': 0
            }
            copy_success = False
    except Exception as e:
        print(f"[FAILED    ] {machine.machine_name} -> {unc_path} | Reason: {e}")
        copy_stats = {
            'success': False, 
            'connection_error': str(e), 
            'total_ids_found': 0, 
            'total_files_in_source': 0,
            'total_unique_ids': 0,
            'already_copied_ids': 0,
            'new_ids_to_copy': 0,
            'newly_copied_ids': 0
        }
        copy_success = False
    finally:
        try:
            if connection_success:
                win32wnet.WNetCancelConnection2(unc_path, 0, True)
        except Exception:
            pass
    return connection_success, copy_success, copy_stats 