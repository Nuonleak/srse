from http.server import BaseHTTPRequestHandler
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'backend'))

class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header('Content-type', 'application/json')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        
        categories = [
            {"id": 1, "name": "Greetings", "description": "Hello, goodbye, please, thank you"},
            {"id": 2, "name": "Emotions", "description": "Happy, sad, angry, love"},
            {"id": 3, "name": "Food", "description": "Eat, drink, rice, water"},
            {"id": 4, "name": "Family", "description": "Mother, father, brother, sister"}
        ]
        self.wfile.write(json.dumps(categories).encode())
    
    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()