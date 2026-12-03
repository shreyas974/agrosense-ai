"""Action-driven five-stage mission. Real dataset photos are explicitly paired,
not misrepresented as imagery rendered by the simulated camera."""
import json,math,time,uuid,os,threading,subprocess,shutil
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import Request,urlopen
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
import rclpy
from rclpy.node import Node
from rclpy.action import ActionClient
from rclpy.qos import qos_profile_sensor_data
from nav2_msgs.action import NavigateToPose
from nav_msgs.msg import Odometry
from sensor_msgs.msg import Image
from std_msgs.msg import String,Bool
from .policy import treatment
class Mission(Node):
 def __init__(self):
  super().__init__('kanmani_mission')
  for k,v in [('inference_url','http://127.0.0.1:8000'),('sample_id',''),('voice','FEMALE'),('allow_virtual_treatment',False),('output_dir','/tmp/kanmani-mission')]:self.declare_parameter(k,v)
  self.nav=ActionClient(self,NavigateToPose,'navigate_to_pose');self.pool=ThreadPoolExecutor(2);self.future=None;self.next_task=None;self.goal=None;self.frame=None;self.pose=None;self.active=False;self.deadline=0;self.sample='';self.pred=None;self.formula=None;self.stage='IDLE';self.events=[];self.pending_start=False;self.pending_stop=False
  self.out=Path(self.get_parameter('output_dir').value);self.out.mkdir(parents=True,exist_ok=True)
  self.pubs={k:self.create_publisher(String,'/kanmani/'+k,10) for k in ['sensor_data','diagnosis','mission_state','voice_report','arm_phase']};self.spray=self.create_publisher(Bool,'/kanmani/sprayer',10)
  self.create_subscription(Image,'/kanmani/camera/image_raw',lambda m:setattr(self,'frame',(m,time.monotonic())),qos_profile_sensor_data);self.create_subscription(Odometry,'/odom',lambda m:setattr(self,'pose',(m,time.monotonic())),10)
  self.create_subscription(Bool,'/kanmani/start',lambda m:setattr(self,'pending_start',m.data),10);self.create_subscription(Bool,'/kanmani/stop',lambda m:setattr(self,'pending_stop',m.data),10)
  self.create_timer(.2,self.tick);self.create_timer(1.,self.telemetry)
  owner=self
  class HTTP(BaseHTTPRequestHandler):
   def log_message(self,*a):pass
   def do_GET(self):
    if self.path!='/status':self.send_error(404);return
    self.send_response(200);self.send_header('Content-Type','application/json');self.end_headers();self.wfile.write(json.dumps(owner.snapshot()).encode())
  self.http=ThreadingHTTPServer(('127.0.0.1',8766),HTTP);threading.Thread(target=self.http.serve_forever,daemon=True).start()
 def snapshot(self):
  pos=self.pose[0].pose.pose.position if self.pose else None
  return {'schemaVersion':'1.0','connected':bool(self.pose and time.monotonic()-self.pose[1]<2),'phase':self.stage,'x':pos.x if pos else None,'y':pos.y if pos else None,'target':'T-01','running':self.active,'events':list(self.events),'diagnosis':self.pred,'formula':self.formula,'kanmani':{'state':self.stage,'disease':(self.pred or {}).get('predictedClass'),'action':self.stage},'provenance':'Gazebo camera capture paired with held-out real PlantVillage image; reference-pose localization'}
 def publish(self,topic,data):
  m=String();m.data=data if isinstance(data,str) else json.dumps(data,ensure_ascii=False);self.pubs[topic].publish(m)
 def telemetry(self):self.publish('mission_state',self.snapshot())
 def state(self,stage):self.stage=stage;self.events.append({'time':time.strftime('%H:%M:%S'),'message':stage});self.get_logger().info(stage);self.telemetry()
 def request(self,path,data=None):
  headers={'Content-Type':'application/json'};token=os.getenv('INFERENCE_API_TOKEN')
  if token:headers['Authorization']='Bearer '+token
  req=Request(self.get_parameter('inference_url').value+path,data=None if data is None else json.dumps(data).encode(),headers=headers)
  with urlopen(req,timeout=20) as r:return json.load(r)
 def submit(self,fn,done):self.future=self.pool.submit(fn);self.next_task=done;self.deadline=time.monotonic()+30
 def fail(self,message):
  self.active=False;self.timed=None;self.future=None;self.spray.publish(Bool(data=False));self.publish('arm_phase','stow');self.state('EMERGENCY_STOP: '+message)
  if self.goal:self.goal.cancel_goal_async()
  (self.out/'mission.json').write_text(json.dumps(self.snapshot(),indent=2,ensure_ascii=False))
 def navigate(self,x,y,yaw,done):
  if not self.nav.server_is_ready():self.fail('Nav2 action server unavailable');return
  g=NavigateToPose.Goal();g.pose.header.frame_id='map';g.pose.header.stamp=self.get_clock().now().to_msg();g.pose.pose.position.x=float(x);g.pose.pose.position.y=float(y);g.pose.pose.orientation.z=math.sin(yaw/2);g.pose.pose.orientation.w=math.cos(yaw/2);self.deadline=time.monotonic()+180
  def accepted(f):
   if not self.active:return
   try:
    self.goal=f.result()
    if not self.goal.accepted:self.fail('Nav2 rejected goal');return
    def arrived(r):
     if not self.active:return
     if r.result().status!=4:self.fail('Nav2 did not reach requested pose');return
     self.goal=None;done()
    self.goal.get_result_async().add_done_callback(arrived)
   except Exception as e:self.fail(str(e))
  self.nav.send_goal_async(g).add_done_callback(accepted)
 def start(self):
  if self.active:return
  if not self.pose or time.monotonic()-self.pose[1]>2:self.fail('No fresh robot pose');return
  if not self.frame or time.monotonic()-self.frame[1]>2:self.fail('No fresh RGB camera');return
  self.active=True;self.pred=None;self.formula=None;self.events=[];self.timed=None;self.future=None;self.publish('arm_phase','stow');self.state('STAGE_1_FIELD_SCAN');self.navigate(-3,-6.5,math.pi/2,self.capture)
 def capture(self):
  if not self.frame or time.monotonic()-self.frame[1]>2:self.fail('Camera capture stale');return
  m=self.frame[0];path=self.out/'gazebo_camera.ppm'
  if m.encoding!='rgb8':self.fail('Unexpected RGB encoding');return
  pixels=b''.join(bytes(m.data[r*m.step:r*m.step+m.width*3]) for r in range(m.height));path.write_bytes(f'P6\n{m.width} {m.height}\n255\n'.encode()+pixels)
  def inference():
   requested=self.get_parameter('sample_id').value
   samples=self.request('/v1/samples')['samples']
   sid=requested or samples[0]['sampleId']
   if sid not in {s['sampleId'] for s in samples}:raise ValueError('Unknown held-out sampleId')
   self.sample=sid
   return self.request('/v1/predict',{'schemaVersion':'1.0','observationId':str(uuid.uuid4()),'plantId':'T-01','sampleId':sid,'lang':'both','voice':self.get_parameter('voice').value})
  self.publish('sensor_data',{'plantId':'T-01','cameraCapture':str(path),'cameraStampSec':m.header.stamp.sec,'datasetPairing':'Independent real PlantVillage sample, not generated camera pixels','coordinates':[-3,-6.5]});self.state('STAGE_2_DISEASE_DETECTION');self.submit(inference,self.diagnosed)
 def diagnosed(self,result):
  self.pred=result;self.publish('diagnosis',result);self.publish('sensor_data',{'plantId':'T-01','sampleId':self.sample,'provenance':'held-out PlantVillage image paired with Gazebo observation'});self.state('STAGE_3_RETURN_TO_CAMP');self.navigate(-9,0,0,self.at_camp)
 def at_camp(self):
  self.formula=treatment(self.pred,self.get_parameter('allow_virtual_treatment').value)
  def reports():
   reports=[]
   for lang in ['en','kn']:
    body={'stage':'STAGE_3_RETURN_TO_CAMP','lang':lang,'voice':self.get_parameter('voice').value,'plantId':'T-01','sampleId':self.sample,'predictedClass':self.pred['predictedClass'],'confirmationGranted':self.formula is not None,'coordinates':{'x':-9.,'y':0.},'agreement':self.pred['agreement']}
    for kind in ['classical','quantum']:
     for key,source in [('Class','predictedClass'),('Confidence','confidence'),('LatencyMs','latencyMs')]:body[kind+key]=self.pred[kind][source]
    report=self.request('/v1/kanmani/report',body)
    try:
     payload={'text':report['spokenText'],'lang':lang,'voice':self.get_parameter('voice').value};headers={'Content-Type':'application/json'}
     if os.getenv('INFERENCE_API_TOKEN'):headers['Authorization']='Bearer '+os.environ['INFERENCE_API_TOKEN']
     req=Request(self.get_parameter('inference_url').value+'/v1/kanmani/audio',data=json.dumps(payload).encode(),headers=headers)
     with urlopen(req,timeout=10) as response:audio=response.read()
     audio_path=self.out/('report-'+lang+'.mp3');audio_path.write_bytes(audio);report['audioPath']=str(audio_path)
     if shutil.which('ffplay'):subprocess.run(['ffplay','-nodisp','-autoexit','-loglevel','error',str(audio_path)],timeout=20,check=True)
    except Exception as exc:report['audioUnavailable']=type(exc).__name__;report['fallback']='Visible bilingual transcript; audio not verified'
    reports.append(report)
   return reports
  self.submit(reports,self.reported);self.deadline=time.monotonic()+90
 def reported(self,reports):
  # Speech transcripts are delivered even if a neural audio provider is offline.
  for report in reports:self.publish('voice_report',report)
  if not self.formula:self.finish();return
  self.state('STAGE_4_MEDICINE_PREPARATION');self.publish('arm_phase','reach');self.wait_until=time.monotonic()+4;self.timed=self.mix
 def mix(self):self.publish('arm_phase','stir');self.wait_until=time.monotonic()+5;self.timed=self.redeploy
 def redeploy(self):self.publish('arm_phase','stow');self.state('STAGE_5_DEPLOY_TO_TARGET');self.navigate(-3,-6.5,math.pi/2,self.dispense)
 def dispense(self):self.publish('arm_phase','treat');self.spray.publish(Bool(data=True));self.wait_until=time.monotonic()+5;self.timed=self.finish
 def finish(self):
  self.spray.publish(Bool(data=False));self.publish('arm_phase','stow');self.active=False;self.state('MISSION_COMPLETE');(self.out/'mission.json').write_text(json.dumps(self.snapshot(),indent=2,ensure_ascii=False))
 def tick(self):
  if self.pending_stop:self.pending_stop=False;self.fail('Operator stop');return
  if self.pending_start:self.pending_start=False;self.start()
  if not self.active:return
  try:
   if self.future and self.future.done():
    f,done=self.future,self.next_task;self.future=None;done(f.result())
   if getattr(self,'timed',None) and time.monotonic()>=self.wait_until:fn=self.timed;self.timed=None;fn()
   if self.goal and time.monotonic()>self.deadline:self.fail('Navigation deadline exceeded')
   if self.future and time.monotonic()>self.deadline:self.fail('Inference/report deadline exceeded')
  except Exception as e:self.fail(str(e))
def main():
 rclpy.init();n=Mission()
 try:rclpy.spin(n)
 finally:n.spray.publish(Bool(data=False));n.http.shutdown();n.pool.shutdown(wait=False,cancel_futures=True);n.destroy_node();rclpy.shutdown()
