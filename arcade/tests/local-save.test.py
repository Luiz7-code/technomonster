import importlib.util
from pathlib import Path
import tempfile
import sys
from unittest.mock import patch
from concurrent.futures import ThreadPoolExecutor
import subprocess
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
        server.token = 'test-token'
        server.scores_dir = Path(folder) / 'data'
        thread = threading.Thread(target=server.serve_forever, daemon=True); thread.start()
        base = f'http://127.0.0.1:{server.server_port}'
        try:
            request = urllib.request.Request(base+'/arcade/profile', data=json.dumps(p).encode(), headers={'Sec-Fetch-Site':'same-origin','X-Arcade-Token':'test-token'})
            with urllib.request.urlopen(request) as response: assert response.status == 200
            capability = urllib.request.Request(base+'/arcade/local-capability', headers={'Sec-Fetch-Site':'same-origin'})
            with urllib.request.urlopen(capability) as response: assert json.load(response)['token'] == 'test-token'
            fallback_capability = urllib.request.Request(base+'/arcade/local-capability', headers={'Referer':base+'/index.html'})
            with urllib.request.urlopen(fallback_capability) as response: assert json.load(response)['token'] == 'test-token'
            get_scores = urllib.request.Request(base+'/arcade/scores', headers={'Sec-Fetch-Site':'same-origin','X-Arcade-Token':'test-token'})
            with urllib.request.urlopen(get_scores) as response:
                initial = json.load(response)
                assert initial['version'] == 1 and initial['scores'] == []
            run = {'name':'ANA','score':120,'runId':'run-1'}
            post = urllib.request.Request(base+'/arcade/scores', data=json.dumps(run).encode(), headers={'Sec-Fetch-Site':'same-origin','X-Arcade-Token':'test-token','Content-Type':'application/json'})
            with urllib.request.urlopen(post) as response: assert json.load(response)['scores'][0] == run
            with urllib.request.urlopen(post) as response: assert len(json.load(response)['scores']) == 1
            referer_retry = urllib.request.Request(
                base+'/arcade/scores',
                data=json.dumps(run).encode(),
                headers={'Referer':base+'/index.html','X-Arcade-Token':'test-token','Content-Type':'application/json'}
            )
            with urllib.request.urlopen(referer_retry) as response:
                assert json.load(response)['processedRuns'] == ['run-1']
            invalid = urllib.request.Request(base+'/arcade/scores', data=json.dumps({'name':'ANA','score':True,'runId':'bad'}).encode(), headers={'Sec-Fetch-Site':'same-origin','X-Arcade-Token':'test-token'})
            try: urllib.request.urlopen(invalid)
            except urllib.error.HTTPError as error: assert error.code == 400
            else: raise AssertionError('Invalid score accepted')
            hidden = urllib.request.Request(base+'/data/scores.json')
            try: urllib.request.urlopen(hidden)
            except urllib.error.HTTPError as error: assert error.code == 403
            else: raise AssertionError('Score file served as static content')
            denied = urllib.request.Request(base+'/arcade/profile', data=b'{}', headers={'Sec-Fetch-Site':'cross-site'})
            try: urllib.request.urlopen(denied)
            except urllib.error.HTTPError as error: assert error.code == 403
            else: raise AssertionError('Unauthorized write accepted')
        finally: server.shutdown(); server.server_close(); thread.join()
    server = m.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(m.Handler, directory=str(m.ROOT)))
    server.token = 'restarted-token'
    server.scores_dir = Path(folder) / 'data'
    thread = threading.Thread(target=server.serve_forever, daemon=True); thread.start()
    try:
        get_scores = urllib.request.Request(
            f'http://127.0.0.1:{server.server_port}/arcade/scores',
            headers={'Sec-Fetch-Site':'same-origin','X-Arcade-Token':'restarted-token'}
        )
        with urllib.request.urlopen(get_scores) as response:
            restored_http = json.load(response)
            assert restored_http['scores'][0]['runId'] == 'run-1'
            assert restored_http['processedRuns'] == ['run-1']
    finally: server.shutdown(); server.server_close(); thread.join()
    try: m.save_profile(dict(version=99), target)
    except ValueError: pass
    else: raise AssertionError('Invalid accepted')
    assert target.read_bytes() == valid

with tempfile.TemporaryDirectory() as folder:
    directory = Path(folder) / 'data'
    empty, recovered = m.read_score_store(directory)
    assert empty == {'version': 1, 'scores': [], 'processedRuns': []} and not recovered
    assert (directory / 'scores.json').is_file()
    for index, score in enumerate((10, 40, 30, 50, 20, 60, 5)):
        m.record_score({'name':'P'+str(index % 2), 'score':score, 'runId':'race-'+str(index)}, directory)
    document, recovered = m.read_score_store(directory)
    assert [entry['score'] for entry in document['scores']] == [60, 50, 40, 30, 20]
    assert len(document['processedRuns']) == 7
    same, _ = m.record_score({'name':'P0', 'score':10, 'runId':'race-0'}, directory)
    assert [entry['score'] for entry in same['scores']] == [60, 50, 40, 30, 20]
    conflicting, _ = m.record_score({'name':'OTHER', 'score':999, 'runId':'race-0'}, directory)
    assert conflicting == same and len(conflicting['processedRuns']) == 7
    (directory / 'scores.json').write_text('{corrupt')
    restored, recovered = m.read_score_store(directory)
    assert recovered and restored['scores'][0]['score'] == 60 and len(restored['processedRuns']) == 6
    (directory / 'scores.json').write_text('')
    (directory / 'scores.json.bak').write_text('{also corrupt')
    before = ((directory / 'scores.json').read_bytes(), (directory / 'scores.json.bak').read_bytes())
    try: m.read_score_store(directory)
    except m.ScoreStoreError: pass
    else: raise AssertionError('Corrupt files were silently replaced')
    assert before == ((directory / 'scores.json').read_bytes(), (directory / 'scores.json.bak').read_bytes())

with tempfile.TemporaryDirectory() as folder:
    directory = Path(folder) / 'data'
    m.read_score_store(directory)
    original = m.atomic_score_write
    before = (directory / 'scores.json').read_bytes()
    def fail_main(path, data):
        if path.name == 'scores.json':
            raise OSError('disk unavailable')
        original(path, data)
    with patch.object(m, 'atomic_score_write', side_effect=fail_main):
        try: m.record_score({'name':'RETRY','score':77,'runId':'retry-run'}, directory)
        except OSError: pass
        else: raise AssertionError('Failed score write was acknowledged')
    assert (directory / 'scores.json').read_bytes() == before
    saved, _ = m.record_score({'name':'RETRY','score':77,'runId':'retry-run'}, directory)
    assert saved['scores'][0]['score'] == 77 and saved['processedRuns'] == ['retry-run']

with tempfile.TemporaryDirectory() as folder:
    directory = Path(folder) / 'data'
    with ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(lambda index: m.record_score({'name':'J'+str(index), 'score':index, 'runId':'parallel-'+str(index)}, directory), range(30)))
    document, _ = m.read_score_store(directory)
    assert [entry['score'] for entry in document['scores']] == [29, 28, 27, 26, 25]
with tempfile.TemporaryDirectory() as folder:
    directory = Path(folder) / 'data'
    module_path = Path(m.__file__).resolve()
    code = (
        "import importlib.util,sys; sys.dont_write_bytecode=True; from pathlib import Path; "
        "spec=importlib.util.spec_from_file_location('score_helper',sys.argv[1]); "
        "module=importlib.util.module_from_spec(spec); spec.loader.exec_module(module); "
        "i=int(sys.argv[3]); module.record_score({'name':'C'+str(i),'score':i,"
        "'runId':'process-'+str(i)},Path(sys.argv[2]))"
    )
    processes = [
        subprocess.Popen([sys.executable, '-c', code, str(module_path), str(directory), str(index)])
        for index in range(12)
    ]
    assert [process.wait() for process in processes] == [0] * len(processes)
    document, _ = m.read_score_store(directory)
    assert [entry['score'] for entry in document['scores']] == [11, 10, 9, 8, 7]
    assert len(document['processedRuns']) == 12
print('PASS local helper: real temporary-file save, backup, invalid payload, disk failure preserves original; loopback HTTP write and denied cross-site request')
print('PASS score store: creation, ranking, duplicate protection, backup recovery, corruption preservation, threaded/process locks, helper restart')
