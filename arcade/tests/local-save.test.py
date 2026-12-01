import importlib.util
from pathlib import Path
import tempfile
import sys
from unittest.mock import patch
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location('local_save', Path(__file__).resolve().parents[1] / 'local-save.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
p = dict(version=1, device=None, neutral=[], bindings={k:None for k in m.COMMANDS}, holdMs=None)
p['bindings']['K1'] = dict(type='button', index=0)
with tempfile.TemporaryDirectory() as folder:
    target = Path(folder) / 'arcade-config.js'; target.write_text('OLD')
    m.save_profile(p, target)
    assert target.with_name(target.name+'.bak').read_text() == 'OLD'
    valid = target.read_bytes()
    with patch.object(m.os, 'replace', side_effect=OSError('disk')):
        try: m.save_profile(p, target)
        except OSError: pass
        else: raise AssertionError('Failure expected')
    assert target.read_bytes() == valid
    # Exercise the actual loopback handler, keeping writes inside this temp folder.
    import functools
    import threading
    import urllib.request
    import urllib.error
    import json
    original_save = m.save_profile
    with patch.object(m, 'save_profile', side_effect=lambda data: original_save(data, target)):
        server = m.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(m.Handler, directory=str(m.ROOT)))
        server.token = 'test-token'; thread = threading.Thread(target=server.serve_forever, daemon=True); thread.start()
        base = f'http://127.0.0.1:{server.server_port}'
        try:
            request = urllib.request.Request(base+'/arcade/profile', data=json.dumps(p).encode(), headers={'Sec-Fetch-Site':'same-origin','X-Arcade-Token':'test-token'})
            with urllib.request.urlopen(request) as response: assert response.status == 200
            denied = urllib.request.Request(base+'/arcade/profile', data=b'{}', headers={'Sec-Fetch-Site':'cross-site'})
            try: urllib.request.urlopen(denied)
            except urllib.error.HTTPError as error: assert error.code == 403
            else: raise AssertionError('Unauthorized write accepted')
        finally: server.shutdown(); server.server_close(); thread.join()
    try: m.save_profile(dict(version=99), target)
    except ValueError: pass
    else: raise AssertionError('Invalid accepted')
    assert target.read_bytes() == valid
print('PASS local helper: real temporary-file save, backup, invalid payload, disk failure preserves original; loopback HTTP write and denied cross-site request')
