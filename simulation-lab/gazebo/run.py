"""Launch one local Gazebo world with inference and an operations dashboard."""
import fcntl, os, subprocess, sys, time, webbrowser
from pathlib import Path
from urllib.request import urlopen
root = Path(__file__).resolve().parent
repo = root.parents[1]
lockfile = open(root / '.launcher.lock', 'w')
try:
    fcntl.flock(lockfile, fcntl.LOCK_EX | fcntl.LOCK_NB)
except BlockingIOError:
    sys.exit('Kanmani launcher is already running. Open http://localhost:8765')
try:
    with urlopen('http://127.0.0.1:8765/status', timeout=2):
        sys.exit('A controller already owns port 8765. Stop its launcher before restarting.')
except OSError:
    pass
for entry in Path('/proc').glob('[0-9]*/cmdline'):
    try:
        args = entry.read_bytes().split(b'\0')
        if str(root/'farmland.sdf').encode() in args and b'-s' in args:
            sys.exit('A Gazebo server for this world is already running (PID '+entry.parent.name+'). Stop it before restarting.')
    except (OSError, PermissionError):
        continue
env = dict(os.environ, GZ_IP='127.0.0.1', GZ_PARTITION='agrosense_local', OMP_NUM_THREADS='1', MKL_NUM_THREADS='1')
subprocess.run([sys.executable, str(root/'upgrade_world.py')], check=True)
children = []
try:
    try:
        with urlopen('http://127.0.0.1:8000/health', timeout=2): pass
    except OSError:
        python = repo/'.venv/bin/python'
        if not python.exists(): sys.exit('Missing .venv: install services/inference/requirements.txt first.')
        children.append(subprocess.Popen([str(python), '-m', 'uvicorn', 'app.main:app', '--app-dir', str(repo/'services/inference'), '--host', '127.0.0.1', '--port', '8000'], env=env))
    children.append(subprocess.Popen(['gz','sim','-s','-r',str(root/'farmland.sdf')],env=env))
    children.append(subprocess.Popen([sys.executable,str(root/'controller.py')],env=env))
    gui = subprocess.Popen(['gz','sim','-g'],env=env)
    children.append(gui)
    time.sleep(3)
    webbrowser.open('http://localhost:8765')
    print('Use Inspect 3 plants for real-model comparisons; treatment demo is synthetic. Ctrl+C stops owned processes.')
    while all(p.poll() is None for p in children if p is not gui): time.sleep(.5)
except KeyboardInterrupt:
    pass
finally:
    for p in reversed(children):
        if p.poll() is None: p.terminate()
    for p in children:
        try: p.wait(timeout=5)
        except subprocess.TimeoutExpired: p.kill()
