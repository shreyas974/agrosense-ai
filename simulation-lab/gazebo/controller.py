"""Gazebo physical rover mission. Synthetic diagnosis / inert virtual treatment only."""
import json,math,time,threading,signal
from pathlib import Path
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
import numpy as np
from gz.transport13 import Node
from gz.msgs10.twist_pb2 import Twist
from gz.msgs10.pose_v_pb2 import Pose_V
from gz.msgs10.stringmsg_pb2 import StringMsg
ROOT=Path(__file__).resolve().parent
models=json.loads((ROOT.parent/'src/simulation/models.json').read_text())
state={'phase':'Waiting for Gazebo','x':-9,'y':0,'yaw':0,'target':'T-01','events':[],'result':None,'batch':0,'dose':0,'running':False,'connected':False,'provenance':'Gazebo physics; synthetic disease features; fictional inert formula'}
lock=threading.RLock();last_pose=0.;stop=threading.Event();publisher=None

def event(text):
 with lock:
  state['phase']=text;state['events'].append({'time':time.strftime('%H:%M:%S'),'message':text});state['events']=state['events'][-100:]
 print(text,flush=True)

def pose_cb(msg):
 global last_pose
 for p in msg.pose:
  if p.name=='agro_rover':
   q=p.orientation
   with lock:state.update(x=p.position.x,y=p.position.y,yaw=math.atan2(2*(q.w*q.z+q.x*q.y),1-2*(q.y*q.y+q.z*q.z)),connected=True);last_pose=time.monotonic()

def velocity(v=0,w=0):
 m=Twist();m.linear.x=v;m.angular.z=w;publisher.publish(m)

def guard():
 if stop.is_set():raise RuntimeError('Stopped by operator')
 if time.monotonic()-last_pose>3:raise RuntimeError('Gazebo pose feedback lost; drive disabled')

def drive(points):
 for tx,ty in points:
  deadline=time.monotonic()+90
  while True:
   guard()
   with lock:x,y,yaw=state['x'],state['y'],state['yaw']
   dx,dy=tx-x,ty-y;distance=math.hypot(dx,dy)
   if distance<.18:break
   if time.monotonic()>deadline:raise RuntimeError('Waypoint timeout; inspect rover for obstruction')
   error=math.atan2(math.sin(math.atan2(dy,dx)-yaw),math.cos(math.atan2(dy,dx)-yaw))
   velocity(min(1.0,distance)*max(0,math.cos(error)) if abs(error)<.5 else 0,max(-1.1,min(1.1,2*error)))
   time.sleep(.05)
  velocity()
 velocity()

def hold(seconds,key=None):
 start=time.monotonic()
 while time.monotonic()-start<seconds:
  guard();velocity()
  if key:
   with lock:state[key]=min(100,100*(time.monotonic()-start)/seconds)
  time.sleep(.05)
 if key:state[key]=100

def predict(x,kind):
 p=models[kind]['parameters'];f=np.array(x)
 if kind=='quantum':
  s=np.zeros(16);s[0]=1
  def ry(q,a):
   c,d=math.cos(a/2),math.sin(a/2)
   for i in range(16):
    if i&(1<<q):continue
    j=i|(1<<q);u,v=s[i],s[j];s[i],s[j]=c*u-d*v,d*u+c*v
  for q in range(4):ry(q,x[q]*math.pi)
  for layer in range(2):
   for q in range(4):ry(q,p[layer*4+q])
   for q in range(3):s=s[[i^(1<<(q+1)) if i&(1<<q) else i for i in range(16)]]
  f=np.array([sum(s[i]**2*(-1 if i&(1<<q) else 1) for i in range(16)) for q in range(4)])
 return float(1/(1+np.exp(-(f@np.array(p[-5:-1])+p[-1]))))

def mission():
 try:
  with lock:state.update(batch=0,dose=0,result=None)
  event('DRIVING TO PLANT T-01');drive([(-6,0),(-6,-6.4),(-3,-6.4)])
  event('SCANNING — synthetic optical features');hold(3);features=[.72,.66,.55,.32]
  event('RETURNING SAMPLE TO CAMP');drive([(-6,-6.4),(-6,0),(-9,0)])
  event('ANALYZING — classical vs quantum');hold(3)
  result={k:predict(features,k) for k in ['classical','quantum']}
  with lock:state['result']=result
  if result['classical']<.65:event('TREATMENT WITHHELD — healthy or uncertain prediction');return
  event('MIXING SIM-A — 80 carrier + 20 inert virtual units');hold(5,'batch')
  event('DELIVERING VIRTUAL TREATMENT');drive([(-6,0),(-6,-6.4),(-3,-6.4)])
  event('DISPENSING AT T-01 — simulated actuator');hold(5,'dose')
  event('TREATMENT COMPLETE — returning to camp');drive([(-6,-6.4),(-6,0),(-9,0)])
  event('MISSION COMPLETE — rover parked at camp')
 except Exception as e:event(str(e))
 finally:
  velocity();state['running']=False
  (ROOT/'last-run.json').write_text(json.dumps(state,indent=2))

def start():
 with lock:
  if state['running'] or time.monotonic()-last_pose>3:return False
  if math.hypot(state['x']+9,state['y'])>.6:return False
  state['running']=True;stop.clear();threading.Thread(target=mission,daemon=True).start();return True

class Handler(BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path=='/status':
   with lock:payload=json.dumps({**state,'connected':time.monotonic()-last_pose<3}).encode()
   mime='application/json'
  elif self.path=='/':payload=(ROOT/'dashboard.html').read_bytes();mime='text/html'
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Access-Control-Allow-Origin','http://localhost:3000');self.end_headers();self.wfile.write(payload)
 def do_POST(self):
  # Bind loopback only; reject cross-origin browser requests to control endpoints.
  if self.headers.get('Origin') not in (None,'http://localhost:8765','http://127.0.0.1:8765'):self.send_error(403);return
  if self.path=='/start':ok=start()
  elif self.path=='/stop':stop.set();velocity();ok=True
  else:self.send_error(404);return
  self.send_response(200 if ok else 409);self.end_headers();self.wfile.write(b'OK' if ok else b'Rover must be connected, idle, and at camp.')

node=Node();publisher=node.advertise('/agrosense/cmd_vel',Twist)
node.subscribe(Pose_V,'/model/agro_rover/pose',pose_cb)
def shutdown(*_):stop.set();velocity();raise SystemExit
signal.signal(signal.SIGINT,shutdown);signal.signal(signal.SIGTERM,shutdown)
print('Live Gazebo dashboard: http://localhost:8765',flush=True)
ThreadingHTTPServer(('127.0.0.1',8765),Handler).serve_forever()
