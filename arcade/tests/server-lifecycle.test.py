"""Isolated helper lifecycle: never stop an existing user server."""
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
import urllib.error

ROOT = Path(__file__).resolve().parents[2]
OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))

def free_port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]

def health(port):
    with OPENER.open('http://127.0.0.1:{}/arcade/health'.format(port), timeout=.5) as response:
        return json.load(response)

def wait_health(port):
    for _ in range(60):
        try: return health(port)
        except (OSError, ValueError): time.sleep(.05)
    raise AssertionError('Helper did not start')

with tempfile.TemporaryDirectory(prefix='tm lifecycle ') as folder:
    base = Path(folder)
    for name in ('one', 'other'):
        target = base / name / 'arcade'
        target.mkdir(parents=True)
        shutil.copy2(ROOT / 'arcade/local-save.py', target / 'local-save.py')
    port = free_port()
    runner = ("import importlib.util,sys; sys.dont_write_bytecode=True; "
              "s=importlib.util.spec_from_file_location('helper',sys.argv[1]); "
              "m=importlib.util.module_from_spec(s); s.loader.exec_module(m); "
              "m.SERVER_PORT=int(sys.argv[2]); "
              "sys.exit(m.stop_local_server() if sys.argv[3]=='stop' else m.start_local_server())")
    def command(copy='one', action='start'):
        return [sys.executable, '-c', runner, str(base/copy/'arcade/local-save.py'), str(port), action]
    log = (base/'helper.log').open('w', encoding='utf-8')
    server = subprocess.Popen(command(), stdout=log, stderr=log)
    try:
        first = wait_health(port)
        control_file = base/'one/data/.local-server.json'
        control = json.loads(control_file.read_text())
        assert control['instance'] == first['instance']
        if os.name != 'nt': assert control_file.stat().st_mode & 0o077 == 0
        assert subprocess.run(command(), capture_output=True, timeout=8).returncode == 0
        assert health(port)['instance'] == first['instance']
        assert subprocess.run(command('other'), capture_output=True, timeout=8).returncode != 0
        assert subprocess.run(command('other', 'stop'), capture_output=True, timeout=8).returncode != 0
        assert health(port)['instance'] == first['instance']
        # Neither an arbitrary HTTP client nor the browser capability can stop the helper.
        for token in ('', 'invalid'):
            request = urllib.request.Request('http://127.0.0.1:{}/arcade/shutdown'.format(port), data=b'', headers={'X-Technomonster-Control':token,'X-Technomonster-Project':first['project']})
            try: OPENER.open(request)
            except urllib.error.HTTPError as error: assert error.code == 403
            else: raise AssertionError('Unauthorized stop accepted')
        stale = dict(control, instance='old-instance')
        control_file.write_text(json.dumps(stale))
        assert subprocess.run(command(action='stop'), capture_output=True, timeout=8).returncode != 0
        assert health(port)['instance'] == first['instance']
        control_file.write_text(json.dumps(control))
        scores = (base/'one/data/scores.json').read_bytes()
        assert subprocess.run(command(action='stop'), capture_output=True, timeout=8).returncode == 0
        assert server.wait(timeout=8) == 0
        assert not control_file.exists()
        assert (base/'one/data/scores.json').read_bytes() == scores
        # A non-TechnoMonster listener is never replaced or terminated.
        with socket.socket() as foreign:
            foreign.bind(('127.0.0.1',port));foreign.listen()
            assert subprocess.run(command(), capture_output=True, timeout=8).returncode != 0
            assert subprocess.run(command(action='stop'), capture_output=True, timeout=8).returncode != 0
            assert foreign.fileno() >= 0
    finally:
        if server.poll() is None:
            # Only the exact child created by this test; never a port/PID search.
            server.terminate();server.wait(timeout=8)
        log.close()
print('PASS start, same-copy reuse, foreign-copy rejection, authorized stop, stale token refusal, foreign service preserved, scores preserved')
