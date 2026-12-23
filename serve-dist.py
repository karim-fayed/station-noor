#!/usr/bin/env python3
import http.server
import socketserver
import os
import webbrowser
from pathlib import Path

# Configuration
PORT = 4173
DIST_DIR = "dist"

class SPAHandler(http.server.SimpleHTTPRequestHandler):
    """Handler for Single Page Application routing"""
    
    def do_GET(self):
        # Get the requested path
        path = self.path.split('?')[0]  # Remove query parameters
        
        # Check if it's a file request (has extension)
        if '.' in os.path.basename(path):
            # It's a file request, serve normally
            super().do_GET()
        else:
            # It's a route request, serve index.html
            self.path = '/index.html'
            super().do_GET()

def main():
    # Change to dist directory
    if not os.path.exists(DIST_DIR):
        print(f"❌ Error: {DIST_DIR} directory not found!")
        print("Please run 'npm run build' first to create the dist directory.")
        return
    
    os.chdir(DIST_DIR)
    
    # Create server
    with socketserver.TCPServer(("", PORT), SPAHandler) as httpd:
        print(f"🚀 Server running at http://localhost:{PORT}")
        print(f"📁 Serving files from: {os.path.abspath('.')}")
        print("🔗 Opening browser...")
        print("Press Ctrl+C to stop the server")
        
        # Open browser
        webbrowser.open(f"http://localhost:{PORT}")
        
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n👋 Server stopped")

if __name__ == "__main__":
    main()
