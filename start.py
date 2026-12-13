"""Run the campus demo and its SQLite store on this computer."""
import argparse
import json
import sqlite3
import webbrowser
from contextlib import closing
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
UI = ROOT / "ui"
MAX_BODY = 16 * 1024 * 1024
RECORDS = {"posts", "notes", "messages", "reports", "matchCards", "connections"}
MAPS = {"profiles", "favorites", "follows"}


class Store:
    def __init__(self, folder):
        folder.mkdir(parents=True, exist_ok=True)
        self.path = folder / "campus.sqlite3"
        with closing(self.connect()) as db, db:
            db.execute("CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY, revision INTEGER NOT NULL, payload TEXT)")
            db.execute("INSERT OR IGNORE INTO workspace (id, revision, payload) VALUES (1, 0, NULL)")

    def connect(self):
        return sqlite3.connect(self.path, timeout=5)

    def read(self):
        with closing(self.connect()) as db:
            revision, payload = db.execute("SELECT revision, payload FROM workspace WHERE id = 1").fetchone()
        return {"revision": revision, "state": json.loads(payload) if payload else None}

    def write(self, revision, state):
        payload = json.dumps(state, ensure_ascii=False, separators=(",", ":"))
        with closing(self.connect()) as db, db:
            result = db.execute(
                "UPDATE workspace SET revision = revision + 1, payload = ? WHERE id = 1 AND revision = ?",
                (payload, revision),
            )
            return result.rowcount == 1


class LocalServer(ThreadingHTTPServer):
    def __init__(self, port, store):
        self.store = store
        self.host_header = f"127.0.0.1:{port}"
        super().__init__(("127.0.0.1", port), Handler)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(UI), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'")
        super().end_headers()

    def respond(self, code, data):
        payload = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(payload)

    def local_request(self):
        expected = self.server.host_header
        if self.headers.get("Host") != expected or self.headers.get("Origin") not in (None, f"http://{expected}"):
            self.respond(403, {"error": "local_only"})
            return False
        return True

    def serve_read(self):
        if not self.local_request():
            return
        path = urlsplit(self.path).path
        if path == "/api/info":
            self.respond(200, {"app": "campus-help-local"})
        elif path == "/api/state":
            try:
                self.respond(200, self.server.store.read())
            except (sqlite3.Error, ValueError):
                self.respond(500, {"error": "storage_read_failed"})
        elif path == "/" or Path(self.translate_path(self.path)).is_file():
            super().do_HEAD() if self.command == "HEAD" else super().do_GET()
        else:
            self.send_error(404)

    do_GET = serve_read
    do_HEAD = serve_read

    def do_POST(self):
        if not self.local_request():
            return
        if urlsplit(self.path).path != "/api/state":
            self.respond(404, {"error": "not_found"})
            return
        if self.headers.get_content_type() != "application/json":
            self.respond(415, {"error": "expected_json"})
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= MAX_BODY:
                self.respond(413, {"error": "invalid_size"})
                return
            document = json.loads(self.rfile.read(size))
            revision, state = document["revision"], document["state"]
            if (type(revision) is not int or revision < 0 or not isinstance(state, dict)
                    or not all(isinstance(state.get(key), list) for key in RECORDS)
                    or not all(isinstance(state.get(key), dict) for key in MAPS)):
                raise ValueError("Invalid state")
        except (ValueError, TypeError, KeyError, UnicodeError):
            self.respond(400, {"error": "invalid_state"})
            return
        try:
            if self.server.store.write(revision, state):
                self.respond(200, {"revision": revision + 1})
            else:
                self.respond(409, self.server.store.read())
        except (sqlite3.Error, ValueError):
            self.respond(500, {"error": "storage_write_failed"})


def existing_app(url):
    try:
        with urlopen(url + "api/info", timeout=1.5) as response:
            return json.load(response).get("app") == "campus-help-local"
    except (OSError, ValueError, URLError):
        return False


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--data-dir", type=Path, default=ROOT / "data")
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    url = f"http://127.0.0.1:{args.port}/"
    if existing_app(url):
        print("搭把手已在本机运行。", flush=True)
        if not args.no_browser:
            webbrowser.open(url)
        return
    try:
        store = Store(args.data_dir)
        with LocalServer(args.port, store) as server:
            print(f"搭把手：{url}\n数据：{store.path}\n保持此窗口开启。按 Ctrl+C 可停止本机服务。", flush=True)
            if not args.no_browser:
                webbrowser.open(url)
            server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()

