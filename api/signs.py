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
        query = urllib.parse.parse_qs(parsed.query)
        data = load_data()

        if path == '/api/signs' or path == '/api/signs/':
            signs = list(data.get('signs', {}).values())
            send_json(self, 200, {
                "success": True,
                "signs": signs,
                "total": len(signs),
                "lastUpdated": data.get('meta', {}).get('lastUpdated')
            })
            return

        if path == '/api/signs/changes':
            since = query.get('since', [None])[0]
            last_updated = data.get('meta', {}).get('lastUpdated', '')
            pending_count = len(data.get('pendingEdits', []))
            send_json(self, 200, {
                "success": True,
                "lastUpdated": last_updated,
                "hasChanges": since is None or since != last_updated,
                "pendingCount": pending_count
            })
            return

        if path.startswith('/api/signs/') and len(path.split('/')) == 4:
            sign_id = path.split('/')[-1]
            sign = data.get('signs', {}).get(sign_id)
            if sign:
                send_json(self, 200, {"success": True, "sign": sign})
            else:
                send_json(self, 404, {"success": False, "error": "Sign not found"})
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

        # POST /api/signs/edit?id=XXX&isAdmin=true - submit an edit
        if path == '/api/signs/edit' or path == '/api/signs/edit/':
            query = urllib.parse.parse_qs(parsed.query)
            sign_id = query.get('id', [None])[0]
            is_admin = payload.get('isAdmin', False)
            edit_type = payload.get('editType', 'update')
            changes = payload.get('changes', {})
            submitted_by = payload.get('submittedBy', 'visitor')
            submitted_at = payload.get('submittedAt', datetime.now(timezone.utc).isoformat())

            edit_request = {
                "id": f"edit-{int(datetime.now(timezone.utc).timestamp() * 1000)}",
                "signId": sign_id,
                "editType": edit_type,
                "changes": changes,
                "submittedBy": submitted_by,
                "submittedAt": submitted_at,
                "status": "approved" if is_admin else "pending",
                "reviewedBy": None,
                "reviewedAt": None,
                "adminNotes": None
            }

            data.setdefault('pendingEdits', []).append(edit_request)

            if is_admin:
                sign = data.get('signs', {}).get(sign_id, {})
                sign.update(changes)
                sign['updatedAt'] = submitted_at
                data['signs'][sign_id] = sign
                data.setdefault('editHistory', []).append({
                    **edit_request,
                    "status": "approved",
                    "reviewedBy": submitted_by,
                    "reviewedAt": submitted_at
                })

            data['meta']['lastUpdated'] = datetime.now(timezone.utc).isoformat()
            save_data(data)

            send_json(self, 200, {
                "success": True,
                "editRequest": edit_request,
                "message": "Edit published immediately" if is_admin else "Edit submitted for review"
            })
            return

        send_json(self, 404, {"success": False, "error": "Not found"})

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
        self.end_headers()