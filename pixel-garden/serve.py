"""Pixel Garden local server.

Serves the garden at http://localhost:8642 and fetches your Schoology calendar
feed for it. Browsers block a web page from reading Schoology's feed directly,
so the page asks this server to fetch it instead. Nothing leaves your computer
except the request to Schoology itself.

Run:  python serve.py
"""
import http.server
import os
import socketserver
import sys
import urllib.parse
import urllib.request
import webbrowser

PORT = int(os.environ.get("PIXEL_GARDEN_PORT", "8642"))
ROOT = os.path.dirname(os.path.abspath(__file__))
MAX_BYTES = 10 * 1024 * 1024


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/proxy":
            return self.proxy(urllib.parse.parse_qs(parsed.query).get("url", [""])[0])
        return super().do_GET()

    def proxy(self, url):
        url = url.strip()
        if url.lower().startswith("webcal://"):
            url = "https://" + url[len("webcal://"):]
        if urllib.parse.urlparse(url).scheme not in ("http", "https"):
            return self.send_error(400, "Only http(s) calendar links are allowed")
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "PixelGarden/1.0"})
            with urllib.request.urlopen(req, timeout=20) as r:
                body = r.read(MAX_BYTES + 1)
        except Exception as e:  # noqa: BLE001
            return self.send_error(502, f"Could not fetch the calendar: {e}")
        if len(body) > MAX_BYTES or b"BEGIN:VCALENDAR" not in body[:4096]:
            return self.send_error(502, "That link did not return a calendar")
        self.send_response(200)
        self.send_header("Content-Type", "text/calendar; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):
        if "/proxy" not in (args[0] if args else ""):
            sys.stderr.write("%s\n" % (fmt % args))


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    with Server(("127.0.0.1", PORT), Handler) as httpd:
        url = f"http://localhost:{PORT}/"
        print(f"Pixel Garden is growing at {url}  (Ctrl+C to stop)")
        if "--no-browser" not in sys.argv:
            webbrowser.open(url)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass
