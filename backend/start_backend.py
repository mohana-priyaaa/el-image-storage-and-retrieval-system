#!/usr/bin/env python3
import sys
import os

# Add the current directory to Python path
current_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, current_dir)

# Change to app directory and run as module
os.chdir(os.path.join(current_dir, 'app'))
sys.path.insert(0, os.path.join(current_dir, 'app'))

# Import the main module directly
import main
import uvicorn

if __name__ == "__main__":
    uvicorn.run(main.app, host="0.0.0.0", port=4444)
