"""Exercise the real POSIX launcher with a harmless browser recorder."""
import json
import os
from pathlib import Path
import shutil
import shlex
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
SHELL = os.environ.get('TEST_SHELL') or shutil.which('sh')
assert SHELL, 'Set TEST_SHELL to a POSIX shell'
with socket.socket() as probe:
    assert probe.connect_ex(('127.0.0.1',8765)) != 0, 'Port 8765 already in use: test refuses to touch existing service'
OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))
def health():
    with OPENER.open('http://127.0.0.1:8765/arcade/health',timeout=1) as response: return json.load(response)
with tempfile.TemporaryDirectory(prefix='tm launcher ') as folder:
    root=Path(folder);(root/'arcade').mkdir();(root/'bin').mkdir()
    shutil.copy2(ROOT/'iniciar-technomonster.sh',root/'iniciar-technomonster.sh')
    shutil.copy2(ROOT/'arcade/local-save.py',root/'arcade/local-save.py')
    recorder=root/'bin/browser-recorder'
    recorder.write_text("#!/bin/sh\nexec \"$PYTHON\" -c 'import json,os,sys; open(os.environ[\"ARG_REPORT\"],\"w\").write(json.dumps(sys.argv[1:]))' \"$@\"\n".replace('\\"','"'),encoding='utf-8',newline='\n')
    recorder.chmod(0o755)
    shutil.copy2(recorder,root/'bin/xdg-open')
    env=dict(os.environ,PYTHON=sys.executable,TECHNOMONSTER_BROWSER=recorder.as_posix(),
             XDG_CACHE_HOME=(root/'cache').as_posix(),ARG_REPORT=str(root/'arguments.json'))
    # Git Bash converts Windows PATH to its POSIX view automatically.
    env['PATH']=str(root/'bin')+os.pathsep+env['PATH']
    def shell_command(args=()):
        return [SHELL,'-c','exec sh '+ ' '.join(shlex.quote(v) for v in [str(root/'iniciar-technomonster.sh').replace(chr(92),'/'),*args])]
    def run(args=(),extra=None):
        merged=dict(env);merged.update(extra or {})
        return subprocess.run(shell_command(args),env=merged,capture_output=True,text=True,timeout=15)
    def recorded():
        for _ in range(60):
            try: return json.loads((root/'arguments.json').read_text())
            except (OSError,ValueError): time.sleep(.05)
        raise AssertionError('Browser invocation missing')
    try:
        args=['--kiosk','--profile','profile with spaces','$(touch unexpected-file)','a;b','*']
        first=run(args);assert first.returncode==0,(first.stdout,first.stderr)
        actual=recorded();assert actual==args+['http://127.0.0.1:8765/index.html'],actual
        initial=health();assert not (root/'unexpected-file').exists()
        (root/'arguments.json').unlink()
        second=run();assert second.returncode==0,(second.stdout,second.stderr)
        assert recorded()==['http://127.0.0.1:8765/index.html'];assert health()['instance']==initial['instance']
        (root/'arguments.json').unlink()
        normal=run(extra={'TECHNOMONSTER_BROWSER':''});assert normal.returncode==0,(normal.stdout,normal.stderr)
        assert recorded()==['http://127.0.0.1:8765/index.html']
        assert run(['--kiosk'],{'TECHNOMONSTER_BROWSER':''}).returncode!=0
        assert run(extra={'TECHNOMONSTER_BROWSER':'nonexistent-tm-browser'}).returncode!=0
        stop=run(['--stop']);assert stop.returncode==0,(stop.stdout,stop.stderr)
        assert not (root/'data/.local-server.json').exists()
        # Two simultaneous launchers must converge on one listener.
        jobs=[subprocess.Popen(shell_command(),env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE) for _ in range(2)]
        for job in jobs:
            out,err=job.communicate(timeout=15);assert job.returncode==0,(out,err)
        assert health()['instance']!=initial['instance']
        log=(root/'cache/technomonster/local-save.log').read_bytes()
        assert log.count(b'TechnoMonster local:')==2,log
        assert run(['--stop']).returncode==0
    finally:
        # Shutdown uses the copy/instance capability, never a generic process kill.
        run(['--stop'])
print('PASS shell arguments/quoting, optional kiosk, default opener, persistent reuse, concurrent start, logs and manual stop')
