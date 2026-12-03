"""ROS 2 <-> Gazebo Harmonic adapter, reference-pose localization (not SLAM)."""
import math,time
import rclpy
from rclpy.node import Node as RosNode
from rclpy.qos import qos_profile_sensor_data
from geometry_msgs.msg import Twist,TransformStamped
from nav_msgs.msg import Odometry
from sensor_msgs.msg import LaserScan,Image
from rosgraph_msgs.msg import Clock
from tf2_ros import TransformBroadcaster,StaticTransformBroadcaster
from gz.transport13 import Node as GzNode
from gz.msgs10.twist_pb2 import Twist as GzTwist
from gz.msgs10.pose_v_pb2 import Pose_V
from gz.msgs10.laserscan_pb2 import LaserScan as GzLaser
from gz.msgs10.image_pb2 import Image as GzImage
from gz.msgs10.clock_pb2 import Clock as GzClock
from gz.msgs10.double_pb2 import Double
from std_msgs.msg import String,Bool
class Transport(RosNode):
 def __init__(self):
  super().__init__('kanmani_transport');self.gz=GzNode();self.tf=TransformBroadcaster(self);self.static=StaticTransformBroadcaster(self)
  self.odom=self.create_publisher(Odometry,'/odom',10);self.scan=self.create_publisher(LaserScan,'/scan',qos_profile_sensor_data);self.image=self.create_publisher(Image,'/kanmani/camera/image_raw',qos_profile_sensor_data);self.clock=self.create_publisher(Clock,'/clock',10)
  self.cmd=self.gz.advertise('/agrosense/cmd_vel',GzTwist);self.last_cmd=time.monotonic();self.last_scan=0.;self.front=0.;self.prev=None;self.last_pose=0.
  self.gz.subscribe(Pose_V,'/model/agro_rover/pose',self.on_pose);self.gz.subscribe(GzLaser,'/agrosense/lidar',self.on_scan);self.gz.subscribe(GzImage,'/kanmani/camera',self.on_image);self.gz.subscribe(GzClock,'/world/agrosense/clock',self.on_clock)
  self.create_subscription(Twist,'/cmd_vel',self.on_cmd,10);self.create_timer(.1,self.watchdog)
  self.arm_pubs={s+'_'+j:self.gz.advertise('/agrosense/arms/'+s+'_'+j,Double) for s in ['left','right'] for j in ['base','shoulder','elbow','wrist']}
  self.create_subscription(String,'/kanmani/arm_phase',self.arm_phase,10)
  transforms=[]
  for parent,child,xyz in [('map','odom',(0,0,0)),('base_link','lidar_link',(-.35,0,1.09)),('base_link','camera_link',(.5,0,1.02))]:
   t=TransformStamped();t.header.frame_id=parent;t.child_frame_id=child;t.transform.rotation.w=1.;t.transform.translation.x,t.transform.translation.y,t.transform.translation.z=map(float,xyz);transforms.append(t)
  self.static.sendTransform(transforms)
 def arm_phase(self,msg):
  poses={'stow':(0,-.9,1.7,0),'reach':(0,-.15,.35,0),'stir':(.1,-.15,.35,.5),'treat':(0,-.4,.55,0)}
  if msg.data not in poses:return
  for side in ['left','right']:
   for joint,v in zip(['base','shoulder','elbow','wrist'],poses[msg.data]):
    m=Double();m.data=v;self.arm_pubs[side+'_'+joint].publish(m)
 def on_clock(self,m):
  c=Clock();c.clock.sec=m.sim.sec;c.clock.nanosec=m.sim.nsec;self.clock.publish(c)
 def on_pose(self,m):
  for p in m.pose:
   if p.name!='agro_rover':continue
   now=self.get_clock().now().to_msg();self.last_pose=time.monotonic();o=Odometry();o.header.stamp=now;o.header.frame_id='odom';o.child_frame_id='base_link';o.pose.pose.position.x=p.position.x;o.pose.pose.position.y=p.position.y;o.pose.pose.position.z=0.
   q=p.orientation;o.pose.pose.orientation.x=q.x;o.pose.pose.orientation.y=q.y;o.pose.pose.orientation.z=q.z;o.pose.pose.orientation.w=q.w
   yaw=math.atan2(2*(q.w*q.z+q.x*q.y),1-2*(q.y*q.y+q.z*q.z));t=time.monotonic()
   if self.prev:
    x,y,a,old=self.prev;dt=t-old
    if dt>0:o.twist.twist.linear.x=((p.position.x-x)*math.cos(yaw)+(p.position.y-y)*math.sin(yaw))/dt;o.twist.twist.angular.z=math.atan2(math.sin(yaw-a),math.cos(yaw-a))/dt
   self.prev=(p.position.x,p.position.y,yaw,t);self.odom.publish(o)
   tf=TransformStamped();tf.header=o.header;tf.child_frame_id='base_link';tf.transform.translation.x=p.position.x;tf.transform.translation.y=p.position.y;tf.transform.rotation=o.pose.pose.orientation;self.tf.sendTransform(tf)
 def on_scan(self,m):
  self.last_scan=time.monotonic();out=LaserScan();out.header.stamp=self.get_clock().now().to_msg();out.header.frame_id='lidar_link';out.angle_min=m.angle_min;out.angle_max=m.angle_max;out.angle_increment=m.angle_step;out.range_min=1.25;out.range_max=m.range_max;out.scan_time=.1
  out.ranges=[float(v) if math.isfinite(v) and v>=1.25 else float('inf') for v in m.ranges];self.front=min([v for i,v in enumerate(out.ranges) if abs(out.angle_min+i*out.angle_increment)<.35],default=15.);self.scan.publish(out)
 def on_image(self,m):
  # The world sensor is explicitly configured R8G8B8.
  out=Image();out.header.stamp=self.get_clock().now().to_msg();out.header.frame_id='camera_link';out.width=m.width;out.height=m.height;out.encoding='rgb8';out.step=m.step;out.data=m.data;self.image.publish(out)
 def on_cmd(self,m):
  self.last_cmd=time.monotonic();v=GzTwist()
  if time.monotonic()-self.last_scan<1.5 and time.monotonic()-self.last_pose<1.5:
   v.linear.x=max(-.25,min(.6,m.linear.x));v.angular.z=max(-.75,min(.75,m.angular.z))
   if self.front<1.45 and v.linear.x>0:v.linear.x=0
  self.cmd.publish(v)
 def watchdog(self):
  if time.monotonic()-self.last_cmd>.5 or time.monotonic()-self.last_scan>1.5 or time.monotonic()-self.last_pose>1.5:self.cmd.publish(GzTwist())
def main():
 rclpy.init();n=Transport()
 try:rclpy.spin(n)
 finally:n.cmd.publish(GzTwist());n.destroy_node();rclpy.shutdown()
