# APScheduler Implementation for Periodic Copy Operations and Azure Uploads

This document describes the implementation of APScheduler for automatic periodic copy operations and Azure cloud uploads in the TATA UI system.

## Overview

The system now uses APScheduler to automatically trigger:
1. **Copy operations every hour** when the "Start Periodic Copy" button is active
2. **Azure cloud uploads every 2 hours** for data backup and cloud storage

This replaces the previous frontend-based interval approach with a more robust backend scheduler.

## Components

### 1. Scheduler Service (`app/services/scheduler_service.py`)

The core scheduler service that manages periodic copy jobs:

- **BackgroundScheduler**: Runs in the background and manages scheduled jobs
- **SQLAlchemyJobStore**: Persists job information to SQLite database
- **ThreadPoolExecutor**: Handles job execution in separate threads
- **IntervalTrigger**: Triggers jobs every minute (3600 seconds)

#### Key Functions:

- `start_scheduler()`: Initialize and start the scheduler
- `stop_scheduler()`: Stop the scheduler gracefully
- `add_periodic_copy_job(machine_type)`: Add a 1-hour interval job for a machine type
- `remove_periodic_copy_job(machine_type)`: Remove the job for a machine type
- `periodic_copy_job(machine_type)`: The actual job function that performs the copy
- `add_azure_upload_job(machine_type)`: Add a 2-hour interval Azure upload job
- `azure_upload_job(machine_type)`: The actual Azure upload job function
- `start_azure_upload_scheduler(machine_type)`: Manually start Azure upload scheduler
- `stop_azure_upload_scheduler(machine_type)`: Manually stop Azure upload scheduler
- `get_scheduler_status()`: Get current scheduler and job status
- `initialize_scheduler_from_db()`: Initialize scheduler with active states on startup

### 2. Updated Routers

#### Machine Status Router (`app/routers/machinestatus.py`)
New endpoints for copy scheduler control:

- `POST /api/machinestatus/scheduler/start/{machine_type}`: Start periodic copy (every 1 hour)
- `POST /api/machinestatus/scheduler/stop/{machine_type}`: Stop periodic copy
- `GET /api/machinestatus/scheduler/status`: Get overall scheduler status
- `GET /api/machinestatus/scheduler/status/{machine_type}`: Get status for specific machine type

#### Azure Router (`app/routers/azure.py`)
New endpoints for Azure upload scheduler control:

- `POST /api/azure/schedule/{machine_type}`: Add Azure upload schedule (every 2 hours)
- `DELETE /api/azure/schedule/{machine_type}`: Remove Azure upload schedule
- `POST /api/azure/start-scheduler/{machine_type}`: Start Azure upload scheduler
- `POST /api/azure/stop-scheduler/{machine_type}`: Stop Azure upload scheduler
- `POST /api/azure/upload`: Manual Azure upload trigger
- `GET /api/azure/upload-history`: Get Azure upload history

### 3. Updated Main Application (`app/main.py`)

- **Startup**: Initialize scheduler with active copy-all states from database and Azure upload jobs
- **Shutdown**: Gracefully stop scheduler when application shuts down

### 4. Updated Frontend Store (`frontend2/src/stores/machinstatusstore.js`)

- Updated to use new scheduler endpoints instead of frontend intervals
- Removed client-side periodic copy logic
- Simplified state management

## How It Works

### 1. Starting Periodic Copy

1. User clicks "Start Periodic Copy" button in the frontend
2. Frontend calls `POST /api/machinestatus/scheduler/start/{machine_type}`
3. Backend:
   - Updates `CopyAllState` in database to `is_active = true`
   - Adds a new scheduler job with 1-hour interval
   - Triggers immediate copy operation
4. Scheduler begins running the job every hour

### 2. Azure Cloud Uploads (Every 2 Hours)

1. Azure upload scheduler runs automatically every 2 hours
2. Uploads files from local storage to Azure Blob Storage
3. Updates database with upload status and metadata
4. Can be controlled via API endpoints:
   - `POST /api/azure/start-scheduler/{machine_type}`: Start Azure uploads
   - `POST /api/azure/stop-scheduler/{machine_type}`: Stop Azure uploads
   - `POST /api/azure/upload`: Manual upload trigger

### 3. Periodic Execution

1. Every hour, the scheduler calls `periodic_copy_job(machine_type)`
2. The job function:
   - Checks if copy-all state is still active
   - Gets all machines of the specified type
   - Performs copy operations directly (avoids circular imports)
   - Updates the `last_triggered` timestamp
3. Results are logged to the database as usual

### 4. Azure Upload Execution

1. Every 2 hours, the scheduler calls `azure_upload_job(machine_type)`
2. The job function:
   - Uploads files from local storage to Azure Blob Storage
   - Updates database with upload status and metadata
   - Logs upload statistics (uploaded, skipped, errors)
3. Upload status is tracked in the `UploadStatus` table

### 5. Stopping Periodic Copy

1. User clicks "Stop Periodic Copy" button
2. Frontend calls `POST /api/machinestatus/scheduler/stop/{machine_type}`
3. Backend:
   - Updates `CopyAllState` to `is_active = false`
   - Removes the scheduler job
4. No more automatic copies are triggered

### 6. Application Restart

1. On application startup, `initialize_scheduler_from_db()` is called
2. The function queries the database for active copy-all states
3. For each active state, a scheduler job is recreated
4. Azure upload jobs are also initialized for all machine types
5. This ensures both periodic copying and Azure uploads continue after application restarts

## Database Schema

### Copy All State Table
The existing `CopyAllState` table is used:

```sql
CREATE TABLE machines.copy_all_state (
    id SERIAL PRIMARY KEY,
    machine_type VARCHAR(16) UNIQUE NOT NULL,
    is_active BOOLEAN DEFAULT FALSE NOT NULL,
    last_triggered TIMESTAMP DEFAULT NOW()
);
```

### Upload Status Table
The `UploadStatus` table tracks Azure upload status:

```sql
CREATE TABLE machines.upload_status (
    id SERIAL PRIMARY KEY,
    machine_type VARCHAR(16) NOT NULL,
    upload_type VARCHAR(16) NOT NULL,
    is_scheduled BOOLEAN DEFAULT FALSE,
    last_upload_time TIMESTAMP,
    last_upload_status VARCHAR(16),
    last_upload_count INTEGER DEFAULT 0,
    last_upload_skipped INTEGER DEFAULT 0,
    last_upload_errors INTEGER DEFAULT 0,
    last_error_message TEXT,
    next_scheduled_upload TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);
```

## Job Persistence

- Jobs are persisted in SQLite database (`jobs.sqlite`)
- Jobs survive application restarts
- Job information includes: ID, name, next run time, trigger details

## Error Handling

- Database connection errors are handled gracefully
- Job execution errors are logged but don't stop the scheduler
- Invalid machine types are validated before job creation
- Scheduler shutdown is handled on application exit

## Testing

### Azure Scheduler Test

Use the provided test script:

```bash
cd backend
python test_azure_scheduler.py
```

This will test:
- Scheduler startup/shutdown
- Azure upload job addition/removal
- Status checking
- Manual start/stop functions
- Basic Azure upload functionality

### Copy Scheduler Test

Use the existing test script:

```bash
cd backend
python test_scheduler.py
```

This will test:
- Scheduler startup/shutdown
- Job addition/removal
- Status checking
- Basic functionality

## Configuration

### Job Settings

- **Copy Interval**: 1 hour (3600 seconds)
- **Azure Upload Interval**: 2 hours (7200 seconds)
- **Max Instances**: 3 (prevents overlapping jobs)
- **Coalesce**: False (don't skip missed executions)
- **Thread Pool**: 20 threads

### Database

- **Job Store**: SQLite (`jobs.sqlite`)
- **Connection**: Uses existing PostgreSQL for application data

## Monitoring

### Scheduler Status

Check scheduler status via API:

```bash
curl http://172.18.7.24:8989/api/machinestatus/scheduler/status
```

### Machine Type Status

Check specific machine type:

```bash
curl http://172.18.7.24:8989/api/machinestatus/scheduler/status/el
```

### Azure Upload Status

Check Azure upload status:

```bash
curl http://172.18.7.24:8989/api/azure/upload-history
```

### Azure Scheduler Control

Start Azure upload scheduler:

```bash
curl -X POST http://172.18.7.24:8989/api/azure/start-scheduler/el
```

Stop Azure upload scheduler:

```bash
curl -X POST http://172.18.7.24:8989/api/azure/stop-scheduler/el
```

### Logs

- Scheduler logs are written to console
- Copy operation logs are stored in `MachineCopyStatus` table
- Use existing log viewing functionality in the frontend

## Benefits

1. **Reliability**: Backend scheduler is more reliable than frontend intervals
2. **Persistence**: Jobs survive application restarts
3. **Scalability**: Can handle multiple machine types independently
4. **Monitoring**: Better visibility into scheduled operations
5. **Error Handling**: Robust error handling and logging
6. **Resource Management**: Proper thread pool management
7. **Cloud Backup**: Automatic Azure cloud uploads every 2 hours
8. **Data Safety**: Ensures data is backed up to cloud storage regularly

## Migration Notes

- No database migration required
- Existing `CopyAllState` table is used
- Frontend changes are backward compatible
- Old frontend interval logic is removed but doesn't break existing functionality

## Troubleshooting

### Common Issues

1. **Jobs not running**: Check if scheduler is running and jobs are added
2. **Database errors**: Verify database connection and permissions
3. **Permission errors**: Ensure proper file permissions for SQLite job store
4. **Memory issues**: Monitor thread pool usage and job execution

### Debug Commands

```bash
# Check scheduler status
curl http://172.18.7.24:8989/api/machinestatus/scheduler/status

# Check specific machine type
curl http://172.18.7.24:8989/api/machinestatus/scheduler/status/el

# View application logs
tail -f logs/app.log
```

## Future Enhancements

1. **Configurable Intervals**: Allow different intervals per machine type
2. **Job History**: Track job execution history
3. **Web UI**: Add scheduler management interface
4. **Notifications**: Add email/SMS notifications for failed jobs
5. **Metrics**: Add performance metrics and monitoring
