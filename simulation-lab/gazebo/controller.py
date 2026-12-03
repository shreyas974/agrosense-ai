"""Gazebo physical rover mission. Synthetic diagnosis / inert virtual treatment only."""
import json,math,time,threading,signal,io,base64,os
from urllib.request import Request,urlopen
from PIL import Image as PILImage
from gz.msgs10.image_pb2 import Image as GzImage
from pathlib import Path
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
import numpy as np
from gz.transport13 import Node
from gz.msgs10.twist_pb2 import Twist
from gz.msgs10.pose_v_pb2 import Pose_V
from gz.msgs10.laserscan_pb2 import LaserScan
from gz.msgs10.double_pb2 import Double
from gz.msgs10.model_pb2 import Model
from navigation import plan, blocked
ROOT=Path(__file__).resolve().parent
models=json.loads((ROOT.parent/'src/simulation/models.json').read_text())
state={'phase':'Waiting for Gazebo','x':-9,'y':0,'yaw':0,'target':'T-01','events':[],'result':None,'batch':0,'dose':0,'running':False,'connected':False,'provenance':'Gazebo physics; synthetic disease features; fictional inert formula'}
lock=threading.RLock();last_pose=0.;stop=threading.Event();publisher=None
last_scan=0.;hits={};arm_publishers={};joint_positions={}
camera_frame=None;camera_time=0.;camera_jpeg=b''
CAPTURES=ROOT/'captures';CAPTURES.mkdir(exist_ok=True)
state.update(cameraFrames=0,cameraReady=False,inspectionResults=[],inspectionMode='camera + separately paired real dataset',routeTargets=['T-01','T-02','T-03'])
state.update(lidar=[],scanCount=0,frontClearance=15,plannedPath=[],replans=0,arms="Stowed",joints={},localization="Gazebo reference pose — not SLAM",kanmani={'state':'MISSION_COMPLETE','disease':'[AWAITING_TELEMETRY]','action':'STANDBY_AT_CAMP','cropSpecies':'Tomato'})

def camera_cb(msg):
 global camera_frame,camera_time,camera_jpeg
 try:
  # Sensor is configured RGB8; strip any per-row alignment padding.
  raw=b''.join(msg.data[i*msg.step:i*msg.step+msg.width*3] for i in range(msg.height))
  image=PILImage.frombytes('RGB',(msg.width,msg.height),raw)
  buf=io.BytesIO();image.save(buf,format='JPEG',quality=88)
  with lock:
   camera_frame=image;camera_jpeg=buf.getvalue();camera_time=time.monotonic();state['cameraFrames']+=1;state['cameraReady']=True
 except Exception as exc:state['cameraError']=str(exc)

def api(path,payload=None):
 headers={'Content-Type':'application/json'}
 if os.getenv('INFERENCE_API_TOKEN'):headers['Authorization']='Bearer '+os.environ['INFERENCE_API_TOKEN']
 req=Request('http://127.0.0.1:8000'+path,data=json.dumps(payload).encode() if payload is not None else None,headers=headers)
 with urlopen(req,timeout=20) as r:return json.load(r)

def capture_and_detect(plant,index,catalog):
 guard()
 if time.monotonic()-camera_time>2:raise RuntimeError('No fresh RGB image: inspection aborted')
 with lock:jpeg=bytes(camera_jpeg);pose={'x':state['x'],'y':state['y'],'yaw':state['yaw']}
 path=CAPTURES/(plant+'.jpg');path.write_bytes(jpeg)
 event('CAMERA CAPTURE '+plant+' — evaluating rendered image')
 base={'schemaVersion':'1.0','plantId':plant,'lang':'both','voice':'FEMALE'}
 rendered=api('/v1/predict',{**base,'observationId':plant+'-gazebo','imageBase64':base64.b64encode(jpeg).decode()})
 # Never represent a dataset photograph as pixels captured by the simulated camera.
 sid=catalog[index%len(catalog)]['sampleId']
 paired=api('/v1/predict',{**base,'observationId':plant+'-dataset','sampleId':sid})
 result={'plantId':plant,'pose':pose,'cameraCapture':'/capture/'+plant+'.jpg','cameraPrediction':rendered,'cameraValidity':'unvalidated rendered domain; no treatment authorization','pairedDatasetPrediction':paired,'sampleId':sid,'pairing':'Separate held-out real leaf image, not the Gazebo camera frame'}
 with lock:state['inspectionResults'].append(result)
 (CAPTURES/(plant+'.json')).write_text(json.dumps(result,indent=2,ensure_ascii=False))
 event(plant+' Quantum VQC primary: '+paired['quantum']['predictedClass']+' ('+str(round(paired['quantum']['confidence']*100,1))+'%) | Classical ref: '+paired['classical']['predictedClass'])

def inspect_field():
 try:
  with lock:state.update(inspectionResults=[],events=[],result=None,provenance='Gazebo RGB frames and separately paired held-out PlantVillage photos; no treatment authorization')
  health=api('/health')
  if health.get('modelMode')!='trained-plantvillage':raise RuntimeError('Trained leaf models unavailable')
  catalog=api('/v1/samples')['samples']
  if not catalog:raise RuntimeError('Held-out image catalog unavailable')
  for index,x in enumerate([-3,-1,1]):
   plant='T-'+str(index+1).zfill(2);state['target']=plant
   update_kanmani('STAGE_1_FIELD_SCAN','NAVIGATE_TO_CAMERA_POSE')
   event('INSPECTION ROUTE '+plant+' — aisle stop, face canopy')
   drive([(x,-6.5)]);turn_to(math.pi/2);hold(1.5)
   update_kanmani('STAGE_2_DISEASE_DETECTION','CAPTURE_AND_COMPARE')
   capture_and_detect(plant,index,catalog)
  update_kanmani('STAGE_3_RETURN_TO_CAMP','RETURN_TO_CAMP')
  event('INSPECTION COMPLETE — returning to camp');drive([(-9,0)]);turn_to(0)
  update_kanmani('MISSION_COMPLETE','PARKED_AT_CAMP')
  event('INSPECTION COMPLETE — three camera captures and model comparisons saved')
 except Exception as exc:
  update_kanmani('EMERGENCY_STOP','INSPECTION_REQUIRES_REVIEW');event(str(exc))
 finally:velocity();state['running']=False;(ROOT/'last-run.json').write_text(json.dumps(state,indent=2))

def update_kanmani(stage,action,disease=None):
 with lock:
  d=disease if disease is not None else state['kanmani'].get('disease','[AWAITING_TELEMETRY]')
  state['kanmani']={'state':stage,'disease':d,'action':action,'cropSpecies':'Tomato'}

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

def scan_cb(msg):
 global last_scan
 with lock:
  x,y,yaw=state['x'],state['y'],state['yaw'];origin=(x-.35*math.cos(yaw),y-.35*math.sin(yaw));points=[];front=[]
  for i,d in enumerate(msg.ranges):
   a=msg.angle_min+i*msg.angle_step
   if not math.isfinite(d) or d<1.25 or d>14.8:continue
   px,py=origin[0]+d*math.cos(yaw+a),origin[1]+d*math.sin(yaw+a)
   points.append([round(px,2),round(py,2)])
   hits[(round(px/.25),round(py/.25))]=time.monotonic()
   if abs(a)<.35:front.append(d)
  last_scan=time.monotonic();state.update(lidar=points[::2],scanCount=state['scanCount']+1,frontClearance=min(front,default=15))

def joint_cb(msg):
 with lock:
  for j in msg.joint:
   if j.name.startswith(('left_base','left_shoulder','left_elbow','left_wrist','right_base','right_shoulder','right_elbow','right_wrist')):
    joint_positions[j.name]=j.axis1.position
  state['joints']=dict(joint_positions)

def arm_pose(base=0,shoulder=-.9,elbow=1.7,wrist=0):
 for side in ['left','right']:
  for name,value in [('base',base if side=='left' else -base),('shoulder',shoulder),('elbow',elbow),('wrist',wrist)]:
   m=Double();m.data=value;arm_publishers[side+'_'+name].publish(m)

def turn_to(yaw):
 deadline=time.monotonic()+30
 while time.monotonic()<deadline:
  guard();e=math.atan2(math.sin(yaw-state['yaw']),math.cos(yaw-state['yaw']))
  if abs(e)<.06:velocity();return
  velocity(0,max(-.65,min(.65,e*1.8)));time.sleep(.05)
 raise RuntimeError('Dock heading not reached; treatment interlock active')

def drive(points):
 arm_pose();state['arms']='Stowed for travel'
 for goal in points:
  deadline=time.monotonic()+150;path=[];replan_at=0
  while math.hypot(goal[0]-state['x'],goal[1]-state['y'])>.18:
   guard()
   if time.monotonic()-last_scan>2:velocity();raise RuntimeError('LiDAR stale — motion stopped')
   if time.monotonic()>deadline:raise RuntimeError('Navigation timeout — drive disabled')
   with lock:
    x,y,yaw=state['x'],state['y'],state['yaw'];observed=[(a*.25,b*.25) for (a,b),t in hits.items() if time.monotonic()-t<12]
   if not path or (time.monotonic()>replan_at and any(blocked(p,observed) for p in path[:12])):
    velocity();path=plan((x,y),goal,observed);state['plannedPath']=path;state['replans']+=1;replan_at=time.monotonic()+1
   while len(path)>1 and math.dist((x,y),path[0])<.25:path.pop(0)
   if not path:continue
   tx,ty=path[min(2,len(path)-1)];dx,dy=tx-x,ty-y
   error=math.atan2(math.sin(math.atan2(dy,dx)-yaw),math.cos(math.atan2(dy,dx)-yaw))
   clearance=state['frontClearance']
   linear=min(.65,math.hypot(goal[0]-x,goal[1]-y))*max(0,math.cos(error)) if abs(error)<.45 else 0
   if clearance<1.45 and abs(error)<.5:linear=0;replan_at=min(replan_at,time.monotonic()+.6)
   velocity(linear,max(-.75,min(.75,2*error)));time.sleep(.05)
  velocity()
 state['plannedPath']=[]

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
  update_kanmani('STAGE_1_FIELD_SCAN','CAPTURE_LEAF_SAMPLE','[AWAITING_TELEMETRY]')
  event('LIDAR NAVIGATION TO PLANT T-01');drive([(-3,-6.5)]);turn_to(math.pi/2)
  event('SCANNING — synthetic optical features');hold(3);features=[.72,.66,.55,.32]
  update_kanmani('STAGE_3_RETURN_TO_CAMP','RETURN_TO_CAMP','[AWAITING_TELEMETRY]')
  event('RETURNING SAMPLE TO CAMP');drive([(-9,0)]);turn_to(0)
  update_kanmani('STAGE_2_DISEASE_DETECTION','AWAIT_INFERENCE','[AWAITING_TELEMETRY]')
  event('ANALYZING — Primary 4-qubit Quantum VQC vs Classical ref');hold(3)
  result={k:predict(features,k) for k in ['quantum','classical']}
  with lock:state['result']=result
  if result['quantum']<.65:
   update_kanmani('STAGE_3_RETURN_TO_CAMP','WITHHOLD_TREATMENT_OPERATOR_REVIEW','synthetic_healthy_or_uncertain')
   event('TREATMENT WITHHELD — healthy or uncertain quantum prediction');return
  update_kanmani('STAGE_4_MEDICINE_PREPARATION','MIX_SIMULATED_FORMULA','synthetic_disease_like')
  event('DUAL ARMS — reaching inert formula workstation');state['arms']='Reach workstation';arm_pose(0,-.15,.35,0);hold(4)
  event('DUAL ARMS — metering and stirring virtual SIM-A');state['arms']='Stirring';
  for i in range(6):
   arm_pose(.12*math.sin(i),-.15,.35,.5*math.sin(i));hold(.8);state['batch']=(i+1)/6*100
  arm_pose();state['arms']='Retracting';hold(3)
  update_kanmani('STAGE_5_DEPLOY_TO_TARGET','DEPLOY_TO_TARGET','synthetic_disease_like')
  event('DELIVERING VIRTUAL TREATMENT');drive([(-3,-6.5)]);turn_to(math.pi/2)
  event('ARM POSITIONING — virtual dispenser at T-01');arm_pose(0,-.4,.55,0);state['arms']='Plant treatment pose';hold(3)
  event('DISPENSING AT T-01 — inert virtual material');hold(5,'dose');arm_pose();hold(3)
  update_kanmani('STAGE_3_RETURN_TO_CAMP','RETURN_TO_CAMP','synthetic_disease_like')
  event('TREATMENT COMPLETE — returning to camp');drive([(-9,0)]);turn_to(0)
  update_kanmani('MISSION_COMPLETE','PARKED_AT_CAMP','synthetic_disease_like')
  event('MISSION COMPLETE — rover parked at camp')
 except Exception as e:
  update_kanmani('EMERGENCY_STOP','HALT_AND_RESET_REQUIRED')
  event(str(e))
 finally:
  velocity();state['running']=False
  (ROOT/'last-run.json').write_text(json.dumps(state,indent=2))

def return_to_camp():
 try:
  update_kanmani('STAGE_3_RETURN_TO_CAMP','RETURN_TO_CAMP')
  event('RETURNING TO BASE CAMP (-9, 0)')
  drive([(-9,0)]);turn_to(0)
  update_kanmani('MISSION_COMPLETE','PARKED_AT_CAMP')
  event('PARKED AT BASE CAMP — ready for next mission')
 except Exception as exc:
  update_kanmani('EMERGENCY_STOP','HALT_AND_RESET_REQUIRED');event(str(exc))
 finally:
  velocity();state['running']=False
  (ROOT/'last-run.json').write_text(json.dumps(state,indent=2))

def start(inspection=False,return_camp=False):
 with lock:
  if state['running'] or time.monotonic()-last_pose>3 or time.monotonic()-last_scan>2:return False
  target_fn=return_to_camp if return_camp else (inspect_field if inspection else mission)
  state['running']=True;stop.clear();threading.Thread(target=target_fn,daemon=True).start();return True

class Handler(BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path=='/status':
   with lock:payload=json.dumps({**state,'connected':time.monotonic()-last_pose<3,'cameraReady':bool(camera_jpeg) and time.monotonic()-camera_time<2}).encode()
   mime='application/json'
  elif self.path.split('?')[0]=='/camera.jpg':
   with lock:payload=bytes(camera_jpeg)
   mime='image/jpeg'
  elif self.path.startswith('/capture/') and self.path.split('/')[-1] in ['T-01.jpg','T-02.jpg','T-03.jpg']:
   file=CAPTURES/self.path.split('/')[-1]
   if not file.exists():self.send_error(404);return
   payload=file.read_bytes();mime='image/jpeg'
  elif self.path=='/':payload=(ROOT/'dashboard.html').read_bytes();mime='text/html'
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Cache-Control','no-store');self.send_header('Content-Type',mime);self.send_header('Access-Control-Allow-Origin','http://localhost:3000');self.end_headers();self.wfile.write(payload)
 def do_POST(self):
  # Bind loopback only; reject cross-origin browser requests to control endpoints.
  if self.headers.get('Origin') not in (None,'http://localhost:8765','http://127.0.0.1:8765'):self.send_error(403);return
  if self.path=='/inspect':ok=start(inspection=True)
  elif self.path=='/start':ok=start()
  elif self.path=='/return-camp':ok=start(return_camp=True)
  elif self.path=='/stop':stop.set();velocity();ok=True
  else:self.send_error(404);return
  self.send_response(200 if ok else 409);self.end_headers();self.wfile.write(b'OK' if ok else b'Rover must be connected and idle.')

node=Node();publisher=node.advertise('/agrosense/cmd_vel',Twist)
node.subscribe(Pose_V,'/model/agro_rover/pose',pose_cb)
node.subscribe(LaserScan,'/agrosense/lidar',scan_cb)
node.subscribe(Model,'/agrosense/joint_states',joint_cb)
node.subscribe(GzImage,'/kanmani/camera',camera_cb)
for side in ['left','right']:
 for name in ['base','shoulder','elbow','wrist']:
  arm_publishers[side+'_'+name]=node.advertise('/agrosense/arms/'+side+'_'+name,Double)
def shutdown(*_):stop.set();velocity();raise SystemExit
signal.signal(signal.SIGINT,shutdown);signal.signal(signal.SIGTERM,shutdown)
print('Live Gazebo dashboard: http://localhost:8765',flush=True)
ThreadingHTTPServer(('127.0.0.1',8765),Handler).serve_forever()
