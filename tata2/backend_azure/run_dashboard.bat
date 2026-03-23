@echo off
echo Azure Upload Dashboard Server
echo =============================
echo Starting HTTP server for the dashboard...
echo.
echo The dashboard will be available at: http://localhost:3333
echo Press Ctrl+C to stop the server
echo.

python server.py --port 3333

pause
