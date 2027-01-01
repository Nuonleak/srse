from http.server import BaseHTTPRequestHandler
import json
import os
import sys
import urllib.parse
from datetime import datetime, timezone

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'backend'))

DATA_FILE = os.path.join(os.path.dirname(__file__), '..', 'data', 'edits.json')


def load_data():
    try:
        with open(DATA_FILE, 'r', encoding='utf-8') as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return {"signs": {}, "pendingEdits": [], "editHistory": [], "admin": {}, "meta": {}}


def save_data(data):
    try:
        with open(DATA_FILE, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2, ensure_ascii=False)
    except Exception:
        pass


def send_json(handler_obj, status_code, data):
    handler_obj.send_response(status_code)
    handler_obj.send_header('Content-type', 'application/json')
    handler_obj.send_header('Access-Control-Allow-Origin', '*')
    handler_obj.send_header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
    handler_obj.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
    handler_obj.end_headers()
    handler_obj.wfile.write(json.dumps(data, ensure_ascii=False).encode())


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        data = load_data()

        if path == '/api/edits/pending' or path == '/api/edits/pending/':
            pending = [e for e in data.get('pendingEdits', []) if e.get('status') == 'pending']
            send_json(self, 200, {
                "success": True,
                "pendingEdits": pending,
                "total": len(pending)
            })
            return

        if path == '/api/edits/history' or path == '/api/edits/history/':
            history = data.get('editHistory', [])
            send_json(self, 200, {
                "success": True,
                "history": history,
                "total": len(history)
            })
            return

        send_json(self, 404, {"success": False, "error": "Not found"})

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        content_length = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(content_length) if content_length > 0 else b''
        try:
            payload = json.loads(body.decode('utf-8')) if body else {}
        except (json.JSONDecodeError, UnicodeDecodeError):
            payload = {}

        data = load_data()
        now = datetime.now(timezone.utc).isoformat()

        # POST /api/edits/approve?id=XXX - approve a pending edit
        if path == '/api/edits/approve' or path == '/api/edits/approve/':
            query = urllib.parse.parse_qs(parsed.query)
            edit_id = query.get('id', [None])[0]
            reviewed_by = payload.get('reviewedBy', 'admin')
            admin_notes = payload.get('adminNotes', None)

            edit_request = None
            for e in data.get('pendingEdits', []):
                if e.get('id') == edit_id:
                    edit_request = e
                    break

            if not edit_request:
                send_json(self, 404, {"success": False, "error": "Edit request not found"})
                return

            edit_request['status'] = 'approved'
            edit_request['reviewedBy'] = reviewed_by
            edit_request['reviewedAt'] = now
            edit_request['adminNotes'] = admin_notes

            sign_id = edit_request.get('signId')
            changes = edit_request.get('changes', {})
            sign = data.get('signs', {}).get(sign_id, {})
            sign.update(changes)
            sign['updatedAt'] = now
            data['signs'][sign_id] = sign

            data.setdefault('editHistory', []).append(dict(edit_request))
            data['meta']['lastUpdated'] = now
            save_data(data)

            send_json(self, 200, {
                "success": True,
                "message": "Edit approved and published",
                "editRequest": edit_request
            })
            return

        # POST /api/edits/reject?id=XXX - reject a pending edit
        if path == '/api/edits/reject' or path == '/api/edits/reject/':
            query = urllib.parse.parse_qs(parsed.query)
            edit_id = query.get('id', [None])[0]
            reviewed_by = payload.get('reviewedBy', 'admin')
            admin_notes = payload.get('adminNotes', None)

            edit_request = None
            for e in data.get('pendingEdits', []):
                if e.get('id') == edit_id:
                    edit_request = e
                    break

            if not edit_request:
                send_json(self, 404, {"success": False, "error": "Edit request not found"})
                return

            edit_request['status'] = 'rejected'
            edit_request['reviewedBy'] = reviewed_by
            edit_request['reviewedAt'] = now
            edit_request['adminNotes'] = admin_notes

            data.setdefault('editHistory', []).append(dict(edit_request))
            data['meta']['lastUpdated'] = now
            save_data(data)

            send_json(self, 200, {
                "success": True,
                "message": "Edit rejected",
                "editRequest": edit_request
            })
            return

        send_json(self, 404, {"success": False, "error": "Not found"})

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
        self.end_headers()