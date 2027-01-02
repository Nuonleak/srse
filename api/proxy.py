from http.server import BaseHTTPRequestHandler
import json
import urllib.request
import urllib.parse

# Your Google Apps Script Web App URL
SHEETS_URL = 'https://script.google.com/macros/s/AKfycbxG2Lz9sh7UzNZoeiSfphyp8PHsikhzf7VJ3D-6HT5uO6HOhH1jQ7VyxH7k3RFl3Ptl/exec'


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        self._proxy('GET', None)

    def do_POST(self):
        content_length = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(content_length)
        self._proxy('POST', body)

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def _proxy(self, method, body):
        try:
            target_url = SHEETS_URL
            forward_body = body

            # Support GET-style proxying: /api/proxy?url=<target>
            if '?' in self.path:
                query = urllib.parse.parse_qs(self.path.split('?', 1)[1])
                if 'url' in query:
                    target_url = query['url'][0]
                else:
                    target_url = target_url + '?' + self.path.split('?', 1)[1]

            # Support POST-style proxying: body is JSON {url, method, body}
            if body:
                try:
                    parsed = json.loads(body)
                    if isinstance(parsed, dict) and 'url' in parsed:
                        target_url = parsed['url']
                        method = parsed.get('method', method)
                        inner_body = parsed.get('body')
                        if inner_body is not None:
                            if isinstance(inner_body, (dict, list)):
                                forward_body = json.dumps(inner_body).encode()
                            elif isinstance(inner_body, str):
                                forward_body = inner_body.encode()
                            else:
                                forward_body = inner_body
                        else:
                            forward_body = None
                except Exception:
                    pass

            req = urllib.request.Request(target_url, data=forward_body, method=method)
            req.add_header('Content-Type', self.headers.get('Content-Type', 'application/json'))
            req.add_header('User-Agent', 'CSL-Dictionary-Proxy')

            with urllib.request.urlopen(req) as response:
                response_body = response.read()
                self.send_response(response.status)
                self.send_header('Content-Type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
                self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                self.end_headers()
                self.wfile.write(response_body)
        except Exception as e:
            self.send_response(500)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps({'success': False, 'error': str(e)}).encode())
