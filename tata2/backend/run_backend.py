#!/usr/bin/env python3
import sys
import os
import importlib.util

# Set up paths
backend_dir = os.path.dirname(__file__)
app_dir = os.path.join(backend_dir, 'app')
sys.path.insert(0, backend_dir)
sys.path.insert(0, app_dir)

# Change to app directory
os.chdir(app_dir)

# Load main module directly
spec = importlib.util.spec_from_file_location("main", "main.py")
main = importlib.util.module_from_spec(spec)

# Mock the relative imports before loading
sys.modules['app'] = type(sys)('app')
sys.modules['app.db'] = type(sys)('app.db')
sys.modules['app.db.session'] = type(sys)('app.db.session')
sys.modules['app.models'] = type(sys)('app.models')
sys.modules['app.routers'] = type(sys)('app.routers')
sys.modules['app.core'] = type(sys)('app.core')
sys.modules['app.core.config'] = type(sys)('app.core.config')
sys.modules['app.services'] = type(sys)('app.services')
sys.modules['app.services.scheduler_service'] = type(sys)('app.services.scheduler_service')

# Execute the module
spec.loader.exec_module(main)

# Start the server
import uvicorn
if __name__ == "__main__":
    uvicorn.run(main.app, host="0.0.0.0", port=4444)
