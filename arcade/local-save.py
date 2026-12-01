"""Optional offline fallback: python3 arcade/local-save.py. Standard library only."""
import functools
import json
import os
from pathlib import Path
import secrets
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import tempfile

ROOT = Path(__file__).resolve().parent.parent
TARGET = ROOT / 'arcade' / 'arcade-config.js'
COMMANDS = ('K1', 'K2', 'K3', 'K4', 'L1', 'UP', 'DOWN', 'LEFT', 'RIGHT')

def validate(p):
    import math
    def number(n): return type(n) in (int, float) and math.isfinite(n)
    def index(n): return type(n) is int and 0 <= n <= 255
    if not isinstance(p, dict) or p.get('version') != 1: raise ValueError('Versão inválida')
    d = p.get('device')
    if d is not None and (not isinstance(d, dict) or not isinstance(d.get('id'), str) or any(type(d.get(k)) is not int or not 0 <= d[k] <= 256 for k in ('buttons', 'axes'))): raise ValueError('Dispositivo inválido')
    neutral = p.get('neutral')
    if not isinstance(neutral, list) or len(neutral) > 256 or not all(map(number, neutral)): raise ValueError('Repouso inválido')
    hold = p.get('holdMs')
    if hold is not None and (not number(hold) or not 100 <= hold <= 60000): raise ValueError('Duração inválida')
    bindings = p.get('bindings')
    if not isinstance(bindings, dict): raise ValueError('Vínculos inválidos')
    clean = {}; seen = set()
    for k in COMMANDS:
        b = bindings.get(k)
        if b is None: clean[k] = None; continue
        if not isinstance(b, dict) or not index(b.get('index')): raise ValueError('Índice inválido')
        t = b.get('type'); n = {'type': t, 'index': b['index']}
        if t == 'axis':
            if not number(b.get('neutral')) or b.get('sign') not in (-1, 1): raise ValueError('Eixo inválido')
            n.update(neutral=b['neutral'], sign=b['sign'])
        elif t == 'hat':
            v = b.get('values')
            if not number(b.get('neutral')) or not isinstance(v, list) or not 1 <= len(v) <= 8 or not all(number(x) and abs(x-b['neutral']) > .1 for x in v): raise ValueError('POV inválido')
            n.update(neutral=b['neutral'], values=sorted(set(v)))
        elif t != 'button': raise ValueError('Tipo inválido')
        if d and b['index'] >= d['buttons' if t == 'button' else 'axes']: raise ValueError('Índice fora do dispositivo')
        signature = json.dumps(n, sort_keys=True)
        if signature in seen: raise ValueError('Vínculo duplicado')
        seen.add(signature); clean[k] = n
    return dict(version=1, device=d, neutral=neutral, bindings=clean, holdMs=hold)

def atomic_write(path, data):
    fd, temporary = tempfile.mkstemp(prefix='.arcade-', dir=path.parent)
    try:
        with os.fdopen(fd, 'wb') as file:
            file.write(data); file.flush(); os.fsync(file.fileno())
        os.replace(temporary, path)
    finally:
        if os.path.exists(temporary): os.unlink(temporary)

def save_profile(p, target=TARGET):
    profile = validate(p)
    data = ('window.TECHNOMONSTER_ARCADE_CONFIG = '+json.dumps(profile, ensure_ascii=True, allow_nan=False, indent=2)+';\n').encode()
    atomic_write(target.with_name(target.name+'.bak'), target.read_bytes())
    atomic_write(target, data)

class Handler(SimpleHTTPRequestHandler):
    def safe(self):
        return self.headers.get('Host') in (f'127.0.0.1:{self.server.server_port}', f'localhost:{self.server.server_port}')
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        super().end_headers()
    def do_GET(self):
        if not self.safe(): self.send_error(403); return
        if self.path == '/arcade/local-capability':
            if self.headers.get('Sec-Fetch-Site') != 'same-origin': self.send_error(403); return
            self.send_response(200); self.send_header('Content-Type', 'application/json'); self.end_headers()
            self.wfile.write(json.dumps({'token': self.server.token}).encode()); return
        path = Path(self.translate_path(self.path)).resolve()
        if not path.is_relative_to(ROOT) or any(x.startswith('.') for x in path.relative_to(ROOT).parts) or path.suffix in ('.py', '.bak') or path.is_dir(): self.send_error(403); return
        super().do_GET()
    def do_POST(self):
        if not self.safe() or self.path != '/arcade/profile' or self.headers.get('Sec-Fetch-Site') != 'same-origin' or not secrets.compare_digest(self.headers.get('X-Arcade-Token',''), self.server.token):
            # Drain a bounded request so Windows can deliver the error before closing.
            try: length = int(self.headers.get('Content-Length', '0'))
            except ValueError: length = 0
            if 0 < length <= 65536: self.rfile.read(length)
            self.send_error(403); return
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 0 < length <= 65536: raise ValueError('Tamanho inválido')
            save_profile(json.loads(self.rfile.read(length)))
            self.send_response(200); self.end_headers(); self.wfile.write(b'OK')
        except (ValueError, OSError) as error:
            self.send_response(400); self.end_headers(); self.wfile.write(str(error).encode())

if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', 8765), functools.partial(Handler, directory=str(ROOT)))
    server.token = secrets.token_urlsafe(32)
    print('TechnoMonster local: http://127.0.0.1:8765/index.html#arcade-config', flush=True)
    print('Somente este jogo. Ctrl+C encerra. Python 3.9+ necessário.', flush=True)
    try: server.serve_forever()
    except KeyboardInterrupt: server.server_close()
