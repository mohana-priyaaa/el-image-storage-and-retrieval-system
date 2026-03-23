@echo off
echo Azure Upload Scheduler
echo =====================
echo Data will be pushed immediately, then every 2 hours
echo.

if "%1"=="start" (
    echo Starting Azure Upload Scheduler...
    python azure_upload_scheduler.py start
) else if "%1"=="upload" (
    if "%2"=="" (
        echo Running single upload for EL machine...
        python azure_upload_scheduler.py upload el
    ) else (
        echo Running single upload for %2 machine...
        python azure_upload_scheduler.py upload %2
    )
) else if "%1"=="status" (
    echo Checking Azure Upload Status...
    python azure_upload_scheduler.py status
) else if "%1"=="help" (
    echo Available commands:
    echo   start     - Start scheduler (immediate + every 2 hours)
    echo   upload [machine_type] - Run single upload
    echo   status    - Check upload status
    echo   help      - Show this help
    echo.
    echo Machine types: el, rfid, ivc
) else (
    echo Starting Azure Upload Scheduler (default)...
    python azure_upload_scheduler.py start
)

pause