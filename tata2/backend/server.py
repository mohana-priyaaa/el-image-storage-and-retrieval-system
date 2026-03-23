#!/usr/bin/env python3
import sys
import os

# Add paths
backend_dir = os.path.dirname(__file__)
app_dir = os.path.join(backend_dir, 'app')
sys.path.insert(0, backend_dir)
sys.path.insert(0, app_dir)

# Change to app directory
os.chdir(app_dir)

# Try to import the test version first
try:
    from main_test import app
    import uvicorn
    
    if __name__ == "__main__":
        uvicorn.run(app, host="0.0.0.0", port=4444)
except ImportError as e:
    print(f"Import error: {e}")
    # Fallback to simple app if imports fail
    from fastapi import FastAPI
    app = FastAPI()
    
    @app.get("/")
    def read_root():
        return {"status": "Backend is running", "port": 4444, "error": "Some modules failed to load"}
    
    @app.get("/health")
    def health_check():
        return {"status": "healthy"}
    
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=4444)
