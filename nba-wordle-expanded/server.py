import argparse
import json
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse
from tools.fetch_rosters import fetch_rosters, write_snapshot

ROOT = Path(__file__).resolve().parent
refresh_lock = threading.Lock()
last_refresh = 0


class Handler(SimpleHTTPRequestHandler):
    def send_json(self, status, data):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if urlparse(self.path).path == "/api/roster":
            try:
                data = json.loads((ROOT / "data/roster.json").read_text(encoding="utf-8"))
                self.send_json(200, data)
            except (OSError, ValueError):
                self.send_json(503, dict(error="Saved roster is missing. Use Refresh roster."))
            return
        super().do_GET()

    def do_POST(self):
        global last_refresh
        if self.path != "/api/refresh":
            self.send_json(404, dict(error="Not found"))
            return
        # A different website should not be able to trigger local API requests.
        origin = self.headers.get("Origin")
        if origin and urlparse(origin).netloc != self.headers.get("Host"):
            self.send_json(403, dict(error="Open the game from this server first."))
            return
        if not refresh_lock.acquire(blocking=False):
            self.send_json(409, dict(error="A roster refresh is already running."))
            return
        try:
            if time.monotonic() - last_refresh < 60:
                self.send_json(429, dict(error="Please wait a minute before refreshing again."))
                return
            last_refresh = time.monotonic()
            snapshot = fetch_rosters()
            write_snapshot(snapshot)
            self.send_json(200, snapshot)
        except Exception as error:
            print("Roster refresh failed:", error)
            self.send_json(502, dict(error="ESPN could not supply all 30 rosters. Your saved roster is still available."))
        finally:
            refresh_lock.release()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--strictPort", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()
    handler = partial(Handler, directory=str(ROOT))
    server = ThreadingHTTPServer((args.host, args.port), handler)
    print("Open http://localhost:" + str(args.port) + ". Press Ctrl+C to stop.", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
    finally:
        server.server_close()
