from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.db.session import engine
from app.models import user, role
from app.routers import auth
from app.routers import usermanagement
from app.routers import machineconfigure
from app.routers import machinestatus
from app.routers import copy_all_state
from app.routers import dashboard
from app.routers import reports
from app.routers import sync_status
from app.routers import metadata
from app.routers import uploadexcel
from app.routers import user_activity
from app.routers import minio
from app.routers import azure
from app.routers import mdb
from app.routers import network_share
from app.routers import notifications
from app.core.config import ensure_roles_and_superadmin
from app.services.scheduler_service import initialize_scheduler_from_db, stop_scheduler
import os

app = FastAPI()

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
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

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=4444)
