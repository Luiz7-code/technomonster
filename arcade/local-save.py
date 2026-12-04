"""Optional offline fallback: python3 arcade/local-save.py. Standard library only."""
import functools
import hashlib
import json
import os
from pathlib import Path
import secrets
import socket
import sys
import time
import urllib.request
import urllib.error
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import tempfile
import threading
from contextlib import contextmanager
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
TARGET = ROOT / 'arcade' / 'arcade-config.js'
SCORES_DIR = ROOT / 'data'
CONTROL_FILE = SCORES_DIR / '.local-server.json'
SERVER_PORT = 8765
COMMANDS = ('K1', 'K2', 'K3', 'K4', 'L1', 'UP', 'DOWN', 'LEFT', 'RIGHT')
SCORE_VERSION = 1
MAX_SCORES = 5
MAX_REQUEST = 65536
PROJECT_ID = hashlib.sha256(str(ROOT).encode('utf-8')).hexdigest()[:16]
_scores_thread_lock = threading.RLock()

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

class ScoreStoreError(Exception):
    pass

def validate_score_entry(entry, require_run_id=False):
    if not isinstance(entry, dict):
        raise ValueError('Registro de pontuação inválido')
    name = entry.get('name')
    score = entry.get('score')
    run_id = entry.get('runId')
    if not isinstance(name, str) or not name.strip() or len(name) > 64:
        raise ValueError('Nickname inválido')
    try:
        name.encode('utf-8')
    except UnicodeEncodeError as error:
        raise ValueError('Nickname contém caracteres inválidos') from error
    if type(score) is not int or score < 0 or score > 9007199254740991:
        raise ValueError('Pontuação inválida')
    if require_run_id and (not isinstance(run_id, str) or not run_id or len(run_id) > 128):
        raise ValueError('Identificador da corrida inválido')
    if run_id is not None and (not isinstance(run_id, str) or not run_id or len(run_id) > 128):
        raise ValueError('Identificador da corrida inválido')
    result = {'name': name, 'score': score}
    if run_id is not None:
        result['runId'] = run_id
    return result

def validate_score_document(value):
    if not isinstance(value, dict) or type(value.get('version')) is not int or value['version'] != SCORE_VERSION:
        raise ValueError('Versão do arquivo de pontuações inválida')
    scores = value.get('scores')
    if not isinstance(scores, list) or len(scores) > MAX_SCORES:
        raise ValueError('Lista de pontuações inválida')
    clean = [validate_score_entry(entry) for entry in scores]
    run_ids = [entry['runId'] for entry in clean if 'runId' in entry]
    if len(run_ids) != len(set(run_ids)):
        raise ValueError('Identificador de corrida duplicado no arquivo')
    processed_runs = value.get('processedRuns', [])
    if not isinstance(processed_runs, list) or any(
        not isinstance(run_id, str) or not run_id or len(run_id) > 128
        for run_id in processed_runs
    ) or len(processed_runs) != len(set(processed_runs)):
        raise ValueError('Registro de corridas processadas inválido')
    clean.sort(key=lambda entry: -entry['score'])
    return {'version': SCORE_VERSION, 'scores': clean, 'processedRuns': processed_runs}

def score_json(document):
    clean = validate_score_document(document)
    return (json.dumps(clean, ensure_ascii=False, allow_nan=False, indent=2) + '\n').encode('utf-8')

def atomic_score_write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temporary = tempfile.mkstemp(prefix='.scores-', suffix='.tmp', dir=str(path.parent))
    try:
        with os.fdopen(fd, 'wb') as file:
            file.write(data)
            file.flush()
            os.fsync(file.fileno())
        os.replace(temporary, path)
        _directory_fsync(path.parent)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)

@contextmanager
def score_lock(directory):
    directory.mkdir(parents=True, exist_ok=True)
    with _scores_thread_lock:
        lock_path = directory / '.scores.lock'
        with lock_path.open('a+b') as lock_file:
            if os.name == 'nt':
                import msvcrt
                lock_file.seek(0, os.SEEK_END)
                if lock_file.tell() == 0:
                    lock_file.write(b'\0')
                    lock_file.flush()
                lock_file.seek(0)
                msvcrt.locking(lock_file.fileno(), msvcrt.LK_LOCK, 1)
            else:
                import fcntl
                fcntl.flock(lock_file.fileno(), fcntl.LOCK_EX)
            try:
                yield
            finally:
                if os.name == 'nt':
                    lock_file.seek(0)
                    msvcrt.locking(lock_file.fileno(), msvcrt.LK_UNLCK, 1)
                else:
                    fcntl.flock(lock_file.fileno(), fcntl.LOCK_UN)

def _read_score_candidate(path):
    try:
        raw = path.read_bytes()
    except FileNotFoundError:
        return None, None, None
    try:
        document = validate_score_document(json.loads(raw.decode('utf-8')))
        return raw, document, None
    except (UnicodeDecodeError, json.JSONDecodeError, ValueError) as error:
        return raw, None, error

def read_score_store(directory=SCORES_DIR):
    directory.mkdir(parents=True, exist_ok=True)
    main_path = directory / 'scores.json'
    backup_path = directory / 'scores.json.bak'
    main_raw, main_document, main_error = _read_score_candidate(main_path)
    if main_document is not None:
        return main_document, False

    backup_raw, backup_document, backup_error = _read_score_candidate(backup_path)
    if backup_document is not None:
        atomic_score_write(main_path, backup_raw)
        return backup_document, True

    if main_raw is None and backup_raw is None:
        empty = {'version': SCORE_VERSION, 'scores': [], 'processedRuns': []}
        atomic_score_write(main_path, score_json(empty))
        return empty, False

    errors = []
    if main_error is not None:
        errors.append('scores.json: ' + str(main_error))
    if backup_error is not None:
        errors.append('scores.json.bak: ' + str(backup_error))
    raise ScoreStoreError('Nenhuma cópia válida; arquivos preservados. ' + '; '.join(errors))

def record_score(entry, directory=SCORES_DIR):
    run = validate_score_entry(entry, require_run_id=True)
    with score_lock(directory):
        current, recovered = read_score_store(directory)
        if run['runId'] in current['processedRuns']:
            _directory_fsync(directory)
            return current, recovered
        updated_scores = current['scores'] + [run]
        updated_scores.sort(key=lambda item: -item['score'])
        updated = {
            'version': SCORE_VERSION,
            'scores': updated_scores[:MAX_SCORES],
            'processedRuns': current['processedRuns'] + [run['runId']]
        }
        atomic_score_write(directory / 'scores.json.bak', score_json(current))
        atomic_score_write(directory / 'scores.json', score_json(updated))
        verified, recovered_after_write = read_score_store(directory)
        if verified != updated:
            raise ScoreStoreError('A verificação após gravação não corresponde aos dados enviados')
        recovered = recovered or recovered_after_write
        return verified, recovered

def _directory_fsync(path):
    if os.name == 'nt':
        return
    fd = os.open(str(path), os.O_RDONLY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)

def _send_json(handler, status, value):
    data = json.dumps(value, ensure_ascii=False, allow_nan=False).encode('utf-8')
    handler.send_response(status)
    handler.send_header('Content-Type', 'application/json; charset=utf-8')
    handler.send_header('Content-Length', str(len(data)))
    handler.end_headers()
    handler.wfile.write(data)

class Handler(SimpleHTTPRequestHandler):
    def safe(self):
        return self.headers.get('Host') in (f'127.0.0.1:{self.server.server_port}', f'localhost:{self.server.server_port}')
    def same_origin(self):
        fetch_site = self.headers.get('Sec-Fetch-Site')
        if fetch_site is not None:
            return fetch_site == 'same-origin'
        host = self.headers.get('Host', '')
        origin = self.headers.get('Origin')
        if origin is not None:
            return origin == f'http://{host}'
        try:
            referer = urlsplit(self.headers.get('Referer', ''))
            return referer.scheme == 'http' and referer.netloc == host
        except ValueError:
            return False
    def authorized(self):
        return (self.safe() and self.same_origin() and
                secrets.compare_digest(self.headers.get('X-Arcade-Token', ''), self.server.token))
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        super().end_headers()
    def do_GET(self):
        if not self.safe(): self.send_error(403); return
        if self.path == '/arcade/health':
            _send_json(self, 200, {'service': 'technomonster-local', 'project': PROJECT_ID, 'instance': getattr(self.server, 'instance', None)})
            return
        if self.path == '/arcade/local-capability':
            if not self.same_origin(): self.send_error(403); return
            _send_json(self, 200, {'token': self.server.token})
            return
        if self.path == '/arcade/scores':
            if not self.authorized(): self.send_error(403); return
            directory = getattr(self.server, 'scores_dir', SCORES_DIR)
            try:
                with score_lock(directory):
                    document, recovered = read_score_store(directory)
                _send_json(self, 200, {**document, 'recovered': recovered})
            except (OSError, ScoreStoreError) as error:
                _send_json(self, 500, {'error': str(error)})
            return
        path = Path(self.translate_path(self.path)).resolve()
        try:
            relative = path.relative_to(ROOT)
        except ValueError:
            self.send_error(403); return
        if not relative.parts or relative.parts[0] == 'data' or any(x.startswith('.') for x in relative.parts) or path.suffix in ('.py', '.bak') or path.is_dir():
            self.send_error(403); return
        super().do_GET()
    def do_POST(self):
        if self.path == '/arcade/shutdown':
            # Separate capability: browser score/profile tokens cannot stop the service.
            token = getattr(self.server, 'control_token', None)
            if (not self.safe() or not token or
                    self.headers.get('X-Technomonster-Project') != PROJECT_ID or
                    not secrets.compare_digest(self.headers.get('X-Technomonster-Control', ''), token)):
                self.send_error(403)
                return
            _send_json(self, 200, {'stopping': True, 'project': PROJECT_ID})
            threading.Thread(target=self.server.shutdown, daemon=True).start()
            return
        if not self.safe() or self.path not in ('/arcade/profile', '/arcade/scores') or not self.same_origin() or not secrets.compare_digest(self.headers.get('X-Arcade-Token',''), self.server.token):
            # Drain a bounded request so Windows can deliver the error before closing.
            try: length = int(self.headers.get('Content-Length', '0'))
            except ValueError: length = 0
            if 0 < length <= MAX_REQUEST: self.rfile.read(length)
            self.send_error(403); return
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 0 < length <= MAX_REQUEST: raise ValueError('Tamanho inválido')
            payload = json.loads(self.rfile.read(length).decode('utf-8'))
            if self.path == '/arcade/profile':
                try:
                    save_profile(payload)
                except (ValueError, OSError) as error:
                    _send_json(self, 400, {'error': str(error)})
                    return
                self.send_response(200); self.end_headers(); self.wfile.write(b'OK')
                return
            run = validate_score_entry(payload, require_run_id=True)
        except (UnicodeDecodeError, json.JSONDecodeError, ValueError) as error:
            _send_json(self, 400, {'error': str(error)})
            return
        directory = getattr(self.server, 'scores_dir', SCORES_DIR)
        try:
            document, recovered = record_score(run, directory)
            _send_json(self, 200, {**document, 'recovered': recovered})
        except (OSError, ScoreStoreError) as error:
            _send_json(self, 500, {'error': str(error)})

def running_server():
    # No proxies: control traffic belongs exclusively to the local loopback.
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open('http://127.0.0.1:{}/arcade/health'.format(SERVER_PORT), timeout=1) as response:
        value = json.load(response)
        if not isinstance(value, dict):
            raise ValueError('Identificação inválida do serviço local.')
        return value

def stop_local_server():
    try:
        health = running_server()
    except (OSError, ValueError):
        print('Nenhum auxiliar identificável nesta porta; nenhum processo foi encerrado.')
        return 1
    if health.get('service') != 'technomonster-local' or health.get('project') != PROJECT_ID:
        print('A porta pertence a outro serviço ou outra cópia; nenhum processo foi encerrado.')
        return 1
    try:
        control = json.loads(CONTROL_FILE.read_text(encoding='utf-8'))
        if (control.get('project') != PROJECT_ID or not control.get('instance') or
                control['instance'] != health.get('instance') or not control.get('token')):
            raise ValueError('Identidade da instância não corresponde ao arquivo local.')
        request = urllib.request.Request(
            'http://127.0.0.1:{}/arcade/shutdown'.format(SERVER_PORT), data=b'',
            headers={'X-Technomonster-Project': PROJECT_ID,
                     'X-Technomonster-Control': control['token']})
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        with opener.open(request, timeout=2) as response:
            if not json.load(response).get('stopping'):
                raise ValueError('Encerramento não confirmado.')
        for _ in range(40):
            try:
                if running_server().get('instance') != control['instance']:
                    break
            except (OSError, ValueError):
                break
            time.sleep(.05)
        else:
            raise ValueError('O servidor ainda está encerrando; tente novamente mais tarde.')
        print('Auxiliar desta cópia encerrado. Pontuações e calibração preservadas.')
        return 0
    except (OSError, ValueError, KeyError) as error:
        print('Não foi possível encerrar com segurança: {}'.format(error))
        return 1

class LocalHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = os.name != 'nt'

    def server_bind(self):
        if os.name == 'nt':
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()

def start_local_server():
    try:
        health = running_server()
    except (OSError, ValueError):
        health = None
    if health is not None:
        if health.get('service') == 'technomonster-local' and health.get('project') == PROJECT_ID:
            print('Auxiliar desta cópia já está em execução; reutilize a URL local.')
            return 0
        print('Porta ocupada por outro serviço ou cópia; nenhum processo foi alterado.')
        return 1
    # Bind before touching runtime files. A competing start cannot replace the
    # running instance's capability or create a second listener.
    try:
        server = LocalHTTPServer(('127.0.0.1', SERVER_PORT), functools.partial(Handler, directory=str(ROOT)))
    except OSError as error:
        print('Não foi possível iniciar o auxiliar: {}'.format(error))
        return 1
    server.token = secrets.token_urlsafe(32)
    server.control_token = secrets.token_urlsafe(32)
    server.instance = secrets.token_hex(16)
    server.scores_dir = SCORES_DIR
    control = {'project': PROJECT_ID, 'instance': server.instance, 'token': server.control_token}
    try:
        # atomic_score_write creates a private temporary file (0600 on Linux).
        atomic_score_write(CONTROL_FILE, json.dumps(control).encode('utf-8'))
        try:
            with score_lock(SCORES_DIR):
                initial, recovered = read_score_store(SCORES_DIR)
            print('Arquivo de pontuações disponível: {} registro(s){}.'.format(
                len(initial['scores']), ' (backup recuperado)' if recovered else ''), flush=True)
        except (OSError, ScoreStoreError) as error:
            print('ERRO no arquivo de pontuações: {}'.format(error), flush=True)
        print('TechnoMonster local: http://127.0.0.1:{}/index.html#arcade-config'.format(SERVER_PORT), flush=True)
        print('Somente este jogo. --stop encerra esta cópia. Python 3.8+ necessário.', flush=True)
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        try:
            if json.loads(CONTROL_FILE.read_text(encoding='utf-8')).get('instance') == server.instance:
                CONTROL_FILE.unlink()
        except (OSError, ValueError):
            pass
    return 0

if __name__ == '__main__':
    if sys.argv[1:] == ['--stop']:
        sys.exit(stop_local_server())
    if sys.argv[1:]:
        print('Uso: python3 arcade/local-save.py [--stop]')
        sys.exit(1)
    sys.exit(start_local_server())
