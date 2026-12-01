"""Lance les tests JavaScript dans Microsoft Edge sans interface.

Usage : python tools/run_tests.py [filtre]
Code de sortie 0 seulement si tous les tests passent (et qu'au moins un a tourné).
"""
import http.server
import json
import shutil
import subprocess
import sys
import tempfile
import threading
from pathlib import Path
from urllib.parse import quote

sys.path.insert(0, str(Path(__file__).resolve().parent))
from serve import ROOT, Handler, make_handler  # noqa: E402

EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
TIMEOUT_S = 60


class ResultHandler(Handler):
    result = None
    received = threading.Event()

    def do_POST(self):
        if self.path != '/__results':
            self.send_error(404)
            return
        length = int(self.headers.get('Content-Length', 0))
        type(self).result = json.loads(self.rfile.read(length).decode('utf-8'))
        self.send_response(204)
        self.end_headers()
        type(self).received.set()

    def log_message(self, *args):
        pass


def check_assets():
    """Every file of app/ must be precached by sw.js, and both version numbers must match."""
    import re
    app = ROOT / 'app'
    sw = app / 'sw.js'
    if not sw.exists():
        return []
    text = sw.read_text(encoding='utf-8')
    problems = []
    block = re.search(r'const ASSETS = \[(.*?)\];', text, re.S)
    listed = set(re.findall(r"'([^']+)'", block.group(1))) if block else set()
    files = {p.relative_to(app).as_posix() for p in app.rglob('*') if p.is_file() and p.name != 'sw.js'}
    for missing in sorted(files - listed):
        problems.append(f'{missing} absent de ASSETS dans sw.js')
    for extra in sorted(listed - files - {'./'}):
        problems.append(f'{extra} listé dans sw.js mais introuvable')
    # Precache must bypass the HTTP cache, or a new version can store the previous files.
    if "cache: 'reload'" not in text:
        problems.append("sw.js doit précacher avec { cache: 'reload' } (sinon une mise à jour peut garder l'ancien code)")
    sw_version = re.search(r"const VERSION = '([^']+)'", text)
    app_version = re.search(r"APP_VERSION = '([^']+)'", (app / 'js' / 'version.js').read_text(encoding='utf-8'))
    if not sw_version or not app_version or sw_version.group(1) != app_version.group(1):
        problems.append('VERSION de sw.js différente de APP_VERSION')
    return problems


def run_page(page, timeout=TIMEOUT_S):
    """Serve the project, open `page` in headless Edge, return the POSTed JSON or None."""
    ResultHandler.result = None
    ResultHandler.received.clear()
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), make_handler(ResultHandler))
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    profile = tempfile.mkdtemp(prefix='mf-edge-')
    url = f'http://127.0.0.1:{port}/{page}'
    proc = subprocess.Popen(
        [EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
         f'--user-data-dir={profile}', url],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        ResultHandler.received.wait(timeout)
    finally:
        subprocess.run(['taskkill', '/F', '/T', '/PID', str(proc.pid)],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        proc.wait(timeout=10)
        server.shutdown()
        shutil.rmtree(profile, ignore_errors=True)
    return ResultHandler.result


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    grep = sys.argv[1] if len(sys.argv) > 1 else ''
    problems = check_assets()
    for p in problems:
        print(f'✗ vérification statique : {p}')
    result = run_page(f'tests/index.html?report=1&grep={quote(grep)}')
    if result is None:
        print(f'ÉCHEC : aucun résultat reçu en {TIMEOUT_S} s')
        print('PASS 0 FAIL 1')
        return 1
    for f in result.get('failures', []):
        print(f"✗ {f['name']}\n    {f['error']}")
    failed = result['failed'] + len(problems)
    print(f"PASS {result['passed']} FAIL {failed}")
    return 0 if failed == 0 and result['passed'] > 0 else 1


if __name__ == '__main__':
    sys.exit(main())
