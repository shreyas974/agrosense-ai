from pathlib import Path
from xml.sax.saxutils import escape
parts=['''<?xml version="1.0"?><sdf version="1.9"><world name="agrosense"><physics name="physics" type="ignored"><max_step_size>0.002</max_step_size><real_time_factor>1</real_time_factor></physics><gravity>0 0 -9.81</gravity><plugin filename="gz-sim-physics-system" name="gz::sim::systems::Physics"/><plugin filename="gz-sim-user-commands-system" name="gz::sim::systems::UserCommands"/><plugin filename="gz-sim-scene-broadcaster-system" name="gz::sim::systems::SceneBroadcaster"/><scene><ambient>0.7 0.7 0.7 1</ambient><background>0.76 0.83 0.85 1</background></scene><light name="sun" type="directional"><pose>0 0 15 0 0 0</pose><diffuse>0.9 0.9 0.85 1</diffuse><specular>0.2 0.2 0.2 1</specular><direction>-0.5 0.3 -1</direction><cast_shadows>true</cast_shadows></light>''']
def geom(size):return f'<box><size>{size}</size></box>'
def visual(name,g,color,pose='0 0 0 0 0 0'):
 return f'<visual name="{name}"><pose>{pose}</pose><geometry>{g}</geometry><material><ambient>{color} 1</ambient><diffuse>{color} 1</diffuse></material></visual>'
def box(name,x,y,z,size,color,collision=True):
 g=geom(size);parts.append(f'<model name="{name}"><static>true</static><pose>{x} {y} {z} 0 0 0</pose><link name="body">'+visual('body',g,color)+(f'<collision name="solid"><geometry>{g}</geometry></collision>' if collision else '')+'</link></model>')
box('ground',0,0,-.1,'32 24 .2','.48 .59 .37')
box('access_lane',-6,0,.005,'2 16 .01','.73 .69 .54',False)
box('camp_pad',-10,0,.01,'6 7 .02','.65 .67 .60',False)
box('camp_lab',-11,-2,.9,'3 2 1.8','.86 .89 .83')
box('camp_roof',-11,-2,1.85,'3.5 2.5 .15','.20 .40 .31')
box('mixing_bench',-11,1.7,.6,'2 1 1.2','.69 .75 .74')
for i in range(3):box(f'inert_formula_tank_{i}',-11.6+i*.6,1.7,1.5,'.35 .35 .6',['.32 .65 .63','.75 .65 .29','.49 .65 .31'][i])
for row in range(4):
 y=-5+row*3.2;box(f'crop_bed_{row}',2,y,.04,'13 1.1 .08','.34 .28 .18',False)
 for col in range(6):
  n=row*6+col+1;x=-3+col*2
  box(f'plant_stem_{n}',x,y,.35,'.06 .06 .7','.22 .40 .15')
  parts.append(f'<model name="tomato_T{n:02}"><static>true</static><pose>{x} {y} .65 0 0 0</pose><link name="leaves">'+visual('foliage','<sphere><radius>.32</radius></sphere>','.54 .49 .17' if (n-1)%4==0 else '.16 .43 .19')+'</link></model>')
# Four physical wheels, skid-steer drive. All SDF dimensions are metres.
parts.append('''<model name="agro_rover"><pose>-9 0 .27 0 0 0</pose><link name="chassis"><pose>0 0 .22 0 0 0</pose><inertial><mass>8</mass><inertia><ixx>.5</ixx><iyy>.8</iyy><izz>1</izz></inertia></inertial><collision name="chassis_collision"><geometry><box><size>1.05 .70 .28</size></box></geometry></collision>'''+visual('chassis',geom('1.05 .70 .28'),'.85 .88 .82')+visual('tank',geom('.45 .5 .35'),'.22 .48 .35','-.15 0 .30 0 0 0')+visual('camera_mast',geom('.06 .06 .65'),'.18 .22 .23','.35 0 .47 0 0 0')+visual('camera',geom('.18 .27 .13'),'.78 .63 .24','.35 0 .8 0 0 0')+visual('nozzle','<cylinder><radius>.04</radius><length>.25</length></cylinder>','.3 .6 .7','.6 0 .10 0 1.5708 0')+'</link>')
for side,y in [('left',.46),('right',-.46)]:
 for end,x in [('front',.36),('rear',-.36)]:
  name=f'{side}_{end}';g='<cylinder><radius>.26</radius><length>.18</length></cylinder>'
  parts.append(f'<link name="{name}"><pose>{x} {y} 0 1.570796 0 0</pose><inertial><mass>1</mass><inertia><ixx>.02</ixx><iyy>.02</iyy><izz>.034</izz></inertia></inertial>'+visual('wheel',g,'.12 .15 .16')+f'<collision name="wheel_collision"><geometry>{g}</geometry><surface><friction><ode><mu>.8</mu><mu2>.8</mu2><slip1>.02</slip1><slip2>.02</slip2></ode></friction></surface></collision></link><joint name="{name}_joint" type="revolute"><parent>chassis</parent><child>{name}</child><axis><xyz expressed_in="__model__">0 1 0</xyz><limit><lower>-1e16</lower><upper>1e16</upper><effort>40</effort><velocity>30</velocity></limit></axis></joint>')
parts.append('''<plugin filename="gz-sim-diff-drive-system" name="gz::sim::systems::DiffDrive"><left_joint>left_front_joint</left_joint><left_joint>left_rear_joint</left_joint><right_joint>right_front_joint</right_joint><right_joint>right_rear_joint</right_joint><wheel_separation>.92</wheel_separation><wheel_radius>.26</wheel_radius><topic>/agrosense/cmd_vel</topic><odom_topic>/agrosense/odometry</odom_topic><odom_publish_frequency>30</odom_publish_frequency><max_linear_acceleration>1</max_linear_acceleration><max_angular_acceleration>2</max_angular_acceleration></plugin><plugin filename="gz-sim-pose-publisher-system" name="gz::sim::systems::PosePublisher"><publish_link_pose>false</publish_link_pose><publish_sensor_pose>false</publish_sensor_pose><publish_model_pose>true</publish_model_pose><use_pose_vector_msg>true</use_pose_vector_msg><update_frequency>30</update_frequency></plugin></model></world></sdf>''')
Path(__file__).with_name('farmland.sdf').write_text(''.join(parts))
print('Generated farmland.sdf')
