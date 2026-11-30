"""Run Tiny PHL locally while you change the look.

    python3 src/serve.py            (then open http://localhost:8000/3d/?replay)

It serves the repository on port 8000 and rebuilds index.html and 3d/index.html whenever a file in
src/ has changed since the last build, so after saving a change you only need to reload the page.
Uses only the Python standard library. Pass another port as the first argument if 8000 is taken.
"""
import http.server, socketserver, subprocess, sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
built = 0.0

def rebuild_if_changed():
    global built
    newest = max(p.stat().st_mtime for p in (root / "src").iterdir() if p.is_file())
    if newest > built:
        r = subprocess.run([sys.executable, str(root / "src" / "build.py")], capture_output=True, text=True)
        print(r.stdout.strip() or r.stderr.strip())
        if r.returncode == 0:
            built = newest

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(root), **k)
    def do_GET(self):
        path = self.path.split("?")[0]
        if path.endswith("/") or path.endswith(".html"):
            rebuild_if_changed()
        super().do_GET()
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

rebuild_if_changed()
socketserver.TCPServer.allow_reuse_address = True
with socketserver.ThreadingTCPServer(("localhost", port), Handler) as s:
    print(f"Tiny PHL at http://localhost:{port}/  (3D: http://localhost:{port}/3d/?replay). Ctrl+C to stop.")
    s.serve_forever()
