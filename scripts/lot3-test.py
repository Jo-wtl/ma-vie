"""Lance une copie de Ma Vie en mémoire, réservée au projet Supabase de test."""
import argparse
import getpass
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
PROD = "https://bsytqcwylyxkmginvvju.supabase.co"
HOST = "127.0.0.1"
PORT = 8053
ADDRESS = f"{HOST}:{PORT}"
FILES = ("index.html app.css ui.js cloud.js today.js meals.js cook.js sw.js "
         "recettes.json manifest.webmanifest icon-192.png icon-512.png apple-touch-icon.png").split()
MIME = {".html": "text/html; charset=utf-8", ".css": "text/css",
        ".js": "text/javascript", ".json": "application/json",
        ".png": "image/png", ".webmanifest": "application/manifest+json"}


def prepare(url, key, deletion=False):
    url = url.strip().rstrip("/")
    if url == PROD or not re.fullmatch(r"https://[a-z0-9]{20}\.supabase\.co", url):
        raise ValueError("URL refusée. Utilise la Project URL de Ma Vie - TEST.")
    if not re.fullmatch(r"sb_publishable_[a-zA-Z0-9_-]{16,}", key):
        raise ValueError("Seule une clé sb_publishable_ de TEST est acceptée.")
    assets = {name: (ROOT / name).read_bytes() for name in FILES}
    html = assets["index.html"].decode()
    cloud = assets["cloud.js"].decode()
    match = re.search(r"^const KEY='(sb_publishable_[a-zA-Z0-9_-]+)';$", cloud, re.M)
    if not match or key == match[1] or cloud.count(PROD) != 1 or html.count(PROD) != 1:
        raise ValueError("Clé de production ou configuration inattendue. Arrêt.")
    cloud = cloud.replace(PROD, url).replace(match[1], key)
    html = html.replace(PROD, url).replace("<title>Ma Vie</title>", "<title>Ma Vie – TEST</title>")
    html = html.replace("<body>", '<body><div class="test-env">Ma Vie · TEST</div>')
    if not deletion:
        html = html.replace('id="delete-panel"', 'id="delete-panel" hidden')
        cloud = cloud.replace("'/functions/v1/delete-account'", "'/test-deletion-disabled'")
    assets["cloud.js"] = cloud.encode()
    assets["index.html"] = html.encode()
    assets["app.css"] += b"""
.test-env{position:sticky;top:0;z-index:9999;background:#f5e27a;color:#181818;text-align:center;font-size:14px;font-weight:700;padding:5px;pointer-events:none}
"""
    assets["sw.js"] = assets["sw.js"].replace(b"ma-vie-305-consentement-1",
        ("ma-vie-test-" + urlsplit(url).hostname.split(".")[0] + ("-b" if deletion else "-a")).encode())
    if any(PROD.encode() in data or match[1].encode() in data for data in assets.values()):
        raise ValueError("Référence de production détectée. Arrêt.")
    return assets


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # Ne pas journaliser les codes de récupération.

    def do_GET(self):
        if self.headers.get("Host") != ADDRESS:
            return self.send_error(403)
        path = urlsplit(self.path).path
        name = "index.html" if path == "/" else path[1:]
        data = self.server.assets.get(name)
        if data is None:
            return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type", MIME[Path(name).suffix])
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--avec-suppression", action="store_true", help="Après déploiement sur TEST uniquement")
    args = parser.parse_args()
    url = input("Project URL de Ma Vie - TEST > ").strip()
    if url.rstrip("/") == PROD:
        raise ValueError("Projet principal refusé.")
    key = getpass.getpass("Clé sb_publishable_ de Ma Vie - TEST (saisie masquée) > ").strip()
    assets = prepare(url, key, args.avec_suppression)
    with ThreadingHTTPServer((HOST, PORT), Handler) as server:
        server.assets = assets
        print(f"Ma Vie · TEST prête sur http://{ADDRESS}/#reglages — Ctrl+C pour arrêter.", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError) as exc:
        raise SystemExit(str(exc))
    except (EOFError, KeyboardInterrupt):
        print("Arrêt.")
