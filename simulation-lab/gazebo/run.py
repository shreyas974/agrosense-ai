"""Launch the local Gazebo server, desktop viewer and operations dashboard."""
import os,subprocess,sys,time,webbrowser
from pathlib import Path
root=Path(__file__).resolve().parent
env=os.environ.copy();env.update(GZ_IP='127.0.0.1',GZ_PARTITION='agrosense_local')
subprocess.run([sys.executable,str(root/'generate_world.py')],check=True)
children=[]
try:
 children.append(subprocess.Popen(['gz','sim','-s','-r',str(root/'farmland.sdf')],env=env))
 children.append(subprocess.Popen(['gz','sim','-g'],env=env))
 children.append(subprocess.Popen([sys.executable,str(root/'controller.py')],env=env))
 time.sleep(3);webbrowser.open('http://localhost:8765')
 print('Gazebo and live dashboard ready. Start the mission in the dashboard. Ctrl+C stops this launcher.')
 while all(p.poll() is None for p in children):time.sleep(.5)
finally:
 for p in reversed(children):
  if p.poll() is None:p.terminate()
 for p in children:
  try:p.wait(timeout=5)
  except subprocess.TimeoutExpired:p.kill()
