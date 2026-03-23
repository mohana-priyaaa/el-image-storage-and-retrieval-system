from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .db.session import engine
from .models import user, role
from .routers import auth
from .routers import usermanagement
from .routers import machineconfigure
from .routers import machinestatus
from .routers import copy_all_state
from .routers import dashboard
from .routers import reports
from .routers import sync_status
from .routers import metadata
from .routers import uploadexcel
from .routers import user_activity
from .routers import minio
from .routers import azure
from .routers import mdb
from .routers import network_share
from .routers import notifications
from .core.config import ensure_roles_and_superadmin
from .services.scheduler_service import initialize_scheduler_from_db, stop_scheduler
import os

app = FastAPI()

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
    "http://172.18.7.24",
    "http://172.18.7.24:70",
    "http://172.18.7.24:3001",  # Add this line for frontend
    "http://localhost",
    "http://localhost:70",
    "http://localhost:3001",    # Add this line for localhost frontend
    "http://127.0.0.1",
    "http://127.0.0.1:3001",    # Add this line for localhost frontend
],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    ensure_roles_and_superadmin()
    # Optionally disable scheduler in container (Windows-only jobs)
    if os.getenv('DISABLE_SCHEDULER', 'false').lower() != 'true':
        initialize_scheduler_from_db()

@app.on_event("shutdown")
async def shutdown_event():
    # Stop scheduler on application shutdown
    try:
        stop_scheduler()
    except Exception:
        pass

app.include_router(auth.router)
app.include_router(usermanagement.router)
app.include_router(machineconfigure.router)
app.include_router(machinestatus.router)
app.include_router(copy_all_state.router, prefix="/api")
app.include_router(dashboard.router)
app.include_router(reports.router) 
app.include_router(sync_status.router)
app.include_router(metadata.router)
app.include_router(uploadexcel.router)
app.include_router(user_activity.router, prefix="/api/user-activity")
app.include_router(minio.router, prefix="/api/minio")
app.include_router(azure.router, prefix="/api/azure")
app.include_router(mdb.router)
app.include_router(network_share.router)
app.include_router(notifications.router)