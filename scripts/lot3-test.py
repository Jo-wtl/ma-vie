"""Lance une copie de Ma Vie en mémoire, réservée au projet Supabase de test."""
import argparse
import getpass
import re
import subprocess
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


def value(text, name):
    text = re.sub(r"^(?:export\s+)?(?:NEXT_PUBLIC_)?SUPABASE_" + name + r"\s*=\s*", "", text.strip())
    if len(text) >= 2 and text[0] == text[-1] and text[0] in ("'", '"'):
        text = text[1:-1]
    return text.strip()


def project_url(text):
    url = value(text, "URL").rstrip("/").lower()
    if url == PROD:
        raise ValueError("Projet principal refusé. Sélectionne Ma Vie - TEST.")
    if not re.fullmatch(r"https://[a-z0-9]{20}\.supabase\.co", url):
        raise ValueError("Format d’URL incorrect. Copie les deux lignes du bloc .env.local de TEST.")
    return url


def parse_config(text):
    fields = {}
    for line in text.splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        match = re.fullmatch(r"(?:export\s+)?(?:NEXT_PUBLIC_)?SUPABASE_(URL|PUBLISHABLE_KEY)\s*=.*", line.strip())
        if not match or match[1] in fields:
            raise ValueError("Copie uniquement les deux lignes URL et PUBLISHABLE_KEY de Ma Vie - TEST.")
        fields[match[1]] = value(line, match[1])
    if len(fields) != 2:
        raise ValueError("Bloc incomplet. Copie les deux lignes du bloc .env.local ensemble.")
    return project_url(fields["URL"]), fields["PUBLISHABLE_KEY"]


def prepare(url, key, deletion=False):
    url = project_url(url)
    key = value(key, "PUBLISHABLE_KEY")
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
    parser.add_argument("--presse-papiers", action="store_true", help="Lire les deux lignes .env.local sur Mac")
    args = parser.parse_args()
    if args.presse_papiers:
        while True:
            input("Copie les deux lignes .env.local de Ma Vie - TEST, puis reviens ici et appuie sur Entrée > ")
            try:
                url, key = parse_config(subprocess.check_output(["/usr/bin/pbpaste"], text=True))
                assets = prepare(url, key, args.avec_suppression)
                break
            except ValueError as exc:
                print(exc)
    else:
        url = project_url(input("Project URL de Ma Vie - TEST > "))
        key = getpass.getpass("Clé sb_publishable_ de Ma Vie - TEST (saisie masquée) > ")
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
