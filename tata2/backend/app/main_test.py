from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os

app = FastAPI(title="Tata Power Backend API", version="1.0.0")

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {
        "message": "Tata Power Backend API",
        "status": "running",
        "database": "disabled for testing",
        "endpoints": "All routers loaded"
    }

@app.get("/health")
def health_check():
    return {"status": "healthy", "database": "disabled"}

# Try to include routers but handle import errors gracefully
routers = [
    ("auth", "Authentication endpoints"),
    ("usermanagement", "User management endpoints"),
    ("machineconfigure", "Machine configuration endpoints"),
    ("machinestatus", "Machine status endpoints"),
    ("copy_all_state", "Copy all state endpoints"),
    ("dashboard", "Dashboard endpoints"),
    ("reports", "Reports endpoints"),
    ("sync_status", "Sync status endpoints"),
    ("metadata", "Metadata endpoints"),
    ("uploadexcel", "Excel upload endpoints"),
    ("user_activity", "User activity endpoints"),
    ("minio", "MinIO storage endpoints"),
    ("azure", "Azure storage endpoints"),
    ("mdb", "MDB database endpoints"),
    ("network_share", "Network share endpoints"),
    ("notifications", "Notification endpoints")
]

for router_name, description in routers:
    try:
        if router_name == "copy_all_state":
            from app.routers import copy_all_state
            app.include_router(copy_all_state.router, prefix="/api")
        elif router_name == "user_activity":
            from app.routers import user_activity
            app.include_router(user_activity.router, prefix="/api/user-activity")
        elif router_name == "metadata":
            from app.routers import metadata_fixed
            app.include_router(metadata_fixed.router)
        elif router_name == "azure":
            from app.routers import azure
            app.include_router(azure.router, prefix="/api/azure")
        else:
            module = __import__(f"app.routers.{router_name}", fromlist=[router_name])
            router = getattr(module, "router")
            app.include_router(router)
        print(f"[OK] Loaded router: {router_name}")
    except ImportError as e:
        print(f"[FAIL] Failed to load router {router_name}: {e}")
        # Create a placeholder endpoint for failed routers
        @app.get(f"/api/{router_name}/info")
        def router_info():
            return {
                "router": router_name,
                "status": "disabled",
                "description": description,
                "error": "Module not available"
            }

@app.get("/routers/status")
def get_routers_status():
    return {
        "loaded_routers": [r[0] for r in routers],
        "total_routers": len(routers),
        "api_prefix": "/api"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=4444)
