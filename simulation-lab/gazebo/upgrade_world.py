"""Detailed farm, twin articulated manipulators and rendered LiDAR/camera sensors."""
import runpy,math,random
from pathlib import Path
from xml.etree import ElementTree as E
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parent
runpy.run_path(str(ROOT/'generate_world.py'))
tree=E.parse(ROOT/'farmland.sdf');world=tree.getroot().find('world');assets=ROOT/'assets';assets.mkdir(exist_ok=True)
def sub(p,t,text=None,**attrs):
 e=E.SubElement(p,t,attrs)
 if text is not None:e.text=str(text)
 return e
def boxgeom(parent,size):sub(sub(parent,'geometry'),'box').append(E.fromstring('<size>'+size+'</size>'))
def material(v,color):
 m=sub(v,'material');sub(m,'ambient',color+' 1');sub(m,'diffuse',color+' 1');sub(m,'specular','.15 .15 .15 1');return m
def vis(link,name,size,color,pose='0 0 0 0 0 0'):
 v=sub(link,'visual',name=name);sub(v,'pose',pose);boxgeom(v,size);material(v,color);return v
def staticbox(name,pose,size,color):
 m=sub(world,'model',name=name);sub(m,'static','true');sub(m,'pose',pose);l=sub(m,'link',name='body');vis(l,'surface',size,color);c=sub(l,'collision',name='solid');boxgeom(c,size);return m
# Deterministic, original soil texture; packed local, no online Fuel dependency.
r=random.Random(42);im=Image.new('RGB',(512,512));pix=im.load()
for y in range(512):
 for x in range(512):
  n=r.randrange(-18,19);ridge=int(9*math.sin(y*.20));pix[x,y]=(max(0,100+n+ridge),max(0,82+n+ridge),max(0,57+n+ridge))
im.save(assets/'soil.png')
for name in ['ground']+[f'crop_bed_{i}' for i in range(4)]:
 v=world.find(f"model[@name='{name}']/link/visual");m=v.find('material');pbr=sub(m,'pbr');metal=sub(pbr,'metal');sub(metal,'albedo_map','assets/soil.png');sub(metal,'roughness',.95);sub(metal,'metalness',0)
# Replace spheres with original curved leaf meshes, branching stems and fruit.
verts=[(0,0,0)];N=12
for i in range(1,N):
 t=i/N;w=.34*math.sin(math.pi*t)*(1+.12*math.sin(i*2));verts.extend([(t,-w,.10*math.sin(t*math.pi)),(t,w,.10*math.sin(t*math.pi))])
verts.append((1,0,0));faces=[]
for i in range(1,len(verts)-2,2):
 if i==1:faces.append((1,2,3))
 if i+3<len(verts):faces.extend([(i+1,i+3,i+2),(i+2,i+3,i+4)])
faces.append((len(verts)-2,len(verts),len(verts)-1))
(assets/'leaf.mtl').write_text('newmtl leaf_green\nKa 0.12 0.32 0.08\nKd 0.12 0.32 0.08\nKs 0.02 0.02 0.02\nd 1.0\nillum 2\n')
(assets/'leaf.obj').write_text('\n'.join(['mtllib leaf.mtl','o tomato_leaf','usemtl leaf_green']+[f'v {x} {y} {z}' for x,y,z in verts]+[f'f {a} {b} {c}' for a,b,c in faces]))
for n in range(1,25):
 m=world.find(f"model[@name='tomato_T{n:02}']");l=m.find('link');l.clear();l.set('name','leaves')
 for i in range(10):
  a=i*2.4;v=sub(l,'visual',name=f'leaf_{i}');sub(v,'pose',f'0 0 {i*.065-.2} 0 -.35 {a}');g=sub(sub(v,'geometry'),'mesh');sub(g,'uri','assets/leaf.obj');sub(g,'scale',f'{.4+i%3*.05} .8 1');material(v,'.30 .42 .12' if n%4==1 and i%3==0 else '.12 .32 .08')
 for i in range(3):
  v=sub(l,'visual',name=f'fruit_{i}');sub(v,'pose',f'{.16*math.cos(i*2)} {.16*math.sin(i*2)} {i*.15} 0 0 0');sub(sub(v,'geometry'),'sphere').append(E.fromstring('<radius>.075</radius>'));material(v,'.65 .10 .035')
# Farm surroundings and usable camp docking workbench.
for name in ['mixing_bench']+[f'inert_formula_tank_{i}' for i in range(3)]:world.remove(world.find(f"model[@name='{name}']"))
staticbox('mixing_worktop','-7.55 0 .85 0 0 0','.8 1.7 .10','.65 .69 .69')
for y in [-.7,.7]:staticbox(f'table_leg_{y}',f'-7.55 {y} .4 0 0 0','.09 .09 .8','.28 .32 .33')
for i in range(3):staticbox(f'inert_reservoir_{i}',f'-7.55 {-.5+i*.5} 1.02 0 0 0','.20 .20 .24',['.3 .65 .65','.7 .60 .3','.5 .65 .35'][i])
for row in range(4):
 y=-5+row*3.2
 staticbox(f'irrigation_line_{row}',f'2 {y+.45} .08 0 0 0','13 .035 .035','.12 .13 .12')
for x in range(-14,15,2):
 for y in [-9,9]:staticbox(f'fence_{x}_{y}',f'{x} {y} .6 0 0 0','.08 .08 1.2','.48 .39 .26')
for y in [-9,9]:staticbox(f'fence_rail_{y}',f'0 {y} .8 0 0 0','28 .05 .06','.5 .43 .3')
# An unlisted obstacle lies on the otherwise open access lane: LiDAR must detect it.
staticbox('unexpected_field_crate','-6 -3.0 .65 0 0 .2','.65 .65 1.3','.52 .35 .17')
rover=world.find("model[@name='agro_rover']");chassis=rover.find("link[@name='chassis']")
for x in [-.42,.42]:
 for y in [-.38,.38]:vis(chassis,f'guard_{x}_{y}','.42 .05 .18','.23 .28 .25',f'{x} {y} .15 0 0 0')
vis(chassis,'electronics','.35 .45 .10','.15 .20 .22','-.25 0 .22 0 0 0')
vis(chassis,'front_bumper','.08 .85 .10','.16 .19 .18','.6 0 -.05 0 0 0')
for side in ['left','right']:
 for end in ['front','rear']:
  l=rover.find(f"link[@name='{side}_{end}']")
  for i in range(16):
   a=i*math.pi/8;vis(l,f'tread_{i}','.07 .045 .19','.08 .09 .09',f'{.26*math.cos(a)} {.26*math.sin(a)} 0 0 0 {a}')
# LiDAR in chassis coordinates, 1.04 m above ground; rotating sweep is sensor data.
v=sub(chassis,'visual',name='lidar_housing');sub(v,'pose','-.35 0 .55 0 0 0');sub(sub(v,'geometry'),'cylinder').extend([E.fromstring('<radius>.12</radius>'),E.fromstring('<length>.10</length>')]);material(v,'.15 .18 .2')
sensor=sub(chassis,'sensor',name='lidar360',type='gpu_lidar');sub(sensor,'pose','-.35 0 .60 0 0 0');sub(sensor,'topic','/agrosense/lidar');sub(sensor,'update_rate',10);sub(sensor,'always_on','true');sub(sensor,'visualize','true')
lidar=sub(sensor,'lidar');h=sub(sub(lidar,'scan'),'horizontal')
for k,v in [('samples',360),('resolution',1),('min_angle',-math.pi),('max_angle',math.pi)]:sub(h,k,v)
rg=sub(lidar,'range')
for k,v in [('min',.15),('max',15),('resolution',.01)]:sub(rg,k,v)
noise=sub(lidar,'noise');sub(noise,'type','gaussian');sub(noise,'mean',0);sub(noise,'stddev',.008)
camera=sub(chassis,'sensor',name='inspection_rgb',type='camera');sub(camera,'pose','.5 0 .53 0 0 0');sub(camera,'topic','/kanmani/camera');sub(camera,'update_rate',5);sub(camera,'always_on','true')
cam=sub(camera,'camera');sub(cam,'horizontal_fov',1.1);image=sub(cam,'image');sub(image,'width',320);sub(image,'height',240);sub(image,'format','R8G8B8');clip=sub(cam,'clip');sub(clip,'near',.05);sub(clip,'far',30)
sys=sub(world,'plugin',filename='gz-sim-sensors-system',name='gz::sim::systems::Sensors');sub(sys,'render_engine','ogre2')
# Two independently controlled 4-DOF manipulators, each with a fixed twin-finger tool.
for side,y in [('left',.3),('right',-.3)]:
 chain=[('base','chassis',(.15,y,.65),'0 0 1',.0),('shoulder',f'{side}_base',(.15,y,.71),'0 1 0',-.9),('elbow',f'{side}_shoulder',(.60,y,.71),'0 1 0',1.7),('wrist',f'{side}_elbow',(1.05,y,.71),'1 0 0',0)]
 for name,parent,xyz,axis,initial in chain:
  child=f'{side}_{name}';l=sub(rover,'link',name=child);sub(l,'pose',' '.join(map(str,xyz))+' 0 0 0');inert=sub(l,'inertial');sub(inert,'mass',.18);sub(inert,'pose','.18 0 0 0 0 0');it=sub(inert,'inertia')
  for k in ['ixx','iyy','izz']:sub(it,k,.008)
  length=.45 if name in ['shoulder','elbow'] else .12
  vis(l,'link_body',f'{length} .065 .065','.76 .77 .73',f'{length/2} 0 0 0 0 0')
  col=sub(l,'collision',name='link_collision');sub(col,'pose',f'{length/2} 0 0 0 0 0');boxgeom(col,f'{length} .065 .065')
  vv=sub(l,'visual',name='joint_motor');sub(sub(vv,'geometry'),'sphere').append(E.fromstring('<radius>.075</radius>'));material(vv,'.19 .28 .26')
  if name=='wrist':
   for sign in [-1,1]:vis(l,f'gripper_{sign}','.16 .025 .055','.22 .25 .24',f'.16 {sign*.055} 0 0 0 0')
  j=sub(rover,'joint',name=child+'_joint',type='revolute');sub(j,'parent',parent);sub(j,'child',child);a=sub(j,'axis');sub(a,'xyz',axis);lim=sub(a,'limit')
  for k,v in [('lower',-2.8),('upper',2.8),('effort',15),('velocity',1)]:sub(lim,k,v)
  dyn=sub(a,'dynamics');sub(dyn,'damping',.2)
  c=sub(rover,'plugin',filename='gz-sim-joint-position-controller-system',name='gz::sim::systems::JointPositionController');sub(c,'joint_name',child+'_joint');sub(c,'topic','/agrosense/arms/'+child);sub(c,'p_gain',45);sub(c,'d_gain',4);sub(c,'cmd_max',15);sub(c,'cmd_min',-15);sub(c,'initial_position',initial)
jp=sub(rover,'plugin',filename='gz-sim-joint-state-publisher-system',name='gz::sim::systems::JointStatePublisher');sub(jp,'topic','/agrosense/joint_states')
# Farm context outside the navigation corridors: trellises, water storage and shelter.
for row in range(4):
 y=-5+row*3.2
 for x in [-4,0,4,8]:
  staticbox(f'trellis_{row}_{x}',f'{x} {y+.5} .85 0 0 0','.045 .045 1.7','.42 .34 .24')
 staticbox(f'trellis_wire_{row}',f'2 {y+.5} 1.3 0 0 0','12 .015 .015','.38 .39 .36')
staticbox('tool_shed','10 5 1.2 0 0 0','4 3 2.4','.48 .40 .29')
staticbox('shed_roof','10 5 2.45 0 .12 0','4.4 3.5 .12','.28 .30 .29')
for x in [9,10,11]:staticbox(f'shed_cladding_{x}',f'{x} 3.48 1.2 0 0 0','.025 .035 2.3','.28 .23 .17')
for y in [2,3]:
 tank=sub(world,'model',name=f'water_tank_{y}');sub(tank,'static','true');sub(tank,'pose',f'-12 {y} .65 0 0 0');link=sub(tank,'link',name='body');v=sub(link,'visual',name='tank');cy=sub(sub(v,'geometry'),'cylinder');sub(cy,'radius',.4);sub(cy,'length',1.3);material(v,'.19 .34 .40')
for i in range(36):
 x=-14+(i%18)*1.6;y=-10.2 if i<18 else 10.2
 vmodel=sub(world,'model',name=f'boundary_shrub_{i}');sub(vmodel,'static','true');sub(vmodel,'pose',f'{x} {y} .45 0 0 0');l=sub(vmodel,'link',name='body');v=sub(l,'visual',name='canopy');e=sub(sub(v,'geometry'),'ellipsoid');sub(e,'radii','.5 .4 .55');material(v,'.20 .32 .12')
# Downward pitched inspection lens frames the canopy from the row aisle.
camera.find('pose').text='.5 0 .53 0 .18 0'
camera.find('camera/image/width').text='640';camera.find('camera/image/height').text='480'

E.indent(tree,space='  ');tree.write(ROOT/'farmland.sdf',encoding='unicode',xml_declaration=True)
print('Upgraded world: detailed plants, soil texture, dual arms, camera-ready mast, 360-degree LiDAR')
