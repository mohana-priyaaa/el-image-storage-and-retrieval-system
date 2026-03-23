#!/usr/bin/env python3
"""
Simple HTTP Server for Azure Upload Dashboard
Serves the index.html dashboard and provides API endpoints for status and logs
"""

import os
import sys
import json
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
import logging

# Add the backend_azure directory to Python path
backend_azure_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, backend_azure_dir)

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class DashboardHandler(BaseHTTPRequestHandler):
    """HTTP Request Handler for the dashboard"""
    
    def do_GET(self):
        """Handle GET requests"""
        parsed_path = urlparse(self.path)
        path = parsed_path.path
        
        # Serve index.html
        if path == '/' or path == '/index.html':
            self.serve_index()
        
        # API endpoints
        elif path == '/api/status':
            self.serve_status()
        
        elif path == '/api/logs':
            self.serve_logs(parsed_path)
        
        else:
            self.send_error(404, "Not Found")
    
    def serve_index(self):
        """Serve the index.html file"""
        try:
            index_path = os.path.join(backend_azure_dir, 'index.html')
            with open(index_path, 'r', encoding='utf-8') as f:
                content = f.read()
            
            self.send_response(200)
            self.send_header('Content-type', 'text/html')
            self.end_headers()
            self.wfile.write(content.encode('utf-8'))
        except FileNotFoundError:
            self.send_error(404, "index.html not found")
        except Exception as e:
            logger.error(f"Error serving index.html: {e}")
            self.send_error(500, f"Internal Server Error: {e}")
    
    def serve_status(self):
        """Serve Azure upload status via API"""
        try:
            from app.services.azure_service import get_azure_scheduler_status
            
            status = get_azure_scheduler_status()
            
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps(status, indent=2).encode('utf-8'))
        except Exception as e:
            logger.error(f"Error getting status: {e}")
            self.send_response(500)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            error_response = {"error": str(e)}
            self.wfile.write(json.dumps(error_response).encode('utf-8'))
    
    def serve_logs(self, parsed_path):
        """Serve recent log entries via API"""
        try:
            query_params = parse_qs(parsed_path.query)
            lines = int(query_params.get('lines', [50])[0])
            
            log_file_path = os.path.join(backend_azure_dir, 'azure_upload_scheduler.log')
            
            if not os.path.exists(log_file_path):
                self.send_response(404)
                self.send_header('Content-type', 'application/json')
                self.end_headers()
                error_response = {"error": "Log file not found", "logs": []}
                self.wfile.write(json.dumps(error_response).encode('utf-8'))
                return
            
            # Read last N lines from log file
            log_lines = []
            try:
                with open(log_file_path, 'r', encoding='utf-8', errors='ignore') as f:
                    # Read all lines and get last N lines
                    all_lines = f.readlines()
                    log_lines = all_lines[-lines:] if len(all_lines) > lines else all_lines
                    
                    # Remove trailing newlines
                    log_lines = [line.rstrip('\n\r') for line in log_lines]
            except Exception as e:
                logger.error(f"Error reading log file: {e}")
                log_lines = [f"Error reading log file: {e}"]
            
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            response = {"logs": log_lines, "count": len(log_lines)}
            self.wfile.write(json.dumps(response).encode('utf-8'))
        
        except Exception as e:
            logger.error(f"Error serving logs: {e}")
            self.send_response(500)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            error_response = {"error": str(e), "logs": []}
            self.wfile.write(json.dumps(error_response).encode('utf-8'))
    
    def log_message(self, format, *args):
        """Override to use our logger instead of stderr"""
        logger.info(f"{self.address_string()} - {format % args}")


def run_server(port=8080):
    """Run the HTTP server"""
    server_address = ('', port)
    httpd = HTTPServer(server_address, DashboardHandler)
    
    logger.info(f"Azure Upload Dashboard Server")
    logger.info(f"Server running on http://localhost:{port}")
    logger.info(f"Access the dashboard at http://localhost:{port}/")
    logger.info(f"Press Ctrl+C to stop the server")
    
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        logger.info("\nServer stopped by user")
        httpd.shutdown()


if __name__ == "__main__":
    import argparse
    
    parser = argparse.ArgumentParser(description='Azure Upload Dashboard Server')
    parser.add_argument('--port', type=int, default=3333, help='Port to run the server on (default: 3333)')
    
    args = parser.parse_args()
    
    run_server(args.port)
