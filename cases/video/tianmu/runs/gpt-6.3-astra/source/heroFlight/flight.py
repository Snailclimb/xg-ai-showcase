"""Flying red-crowned crane. Blender 5.x, Cycles. Units in metres."""
# Run from the desired output directory. Optional arguments specify frame numbers.
# blender -b --factory-startup -t 7 --python flight.py
# blender -b --factory-startup -t 7 --python flight.py -- 0 12 24 36
import bpy, os, sys, random
from math import *
from mathutils import Vector
import numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True)
rng=random.Random(58305)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.render.resolution_x=960
scene.render.resolution_y=864
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGBA'
scene.render.image_settings.color_depth='8'
scene.render.image_settings.compression=20
scene.render.film_transparent=True
scene.cycles.samples=int(os.getenv("CRANE_SAMPLES","9"))
scene.cycles.max_bounces=2
scene.cycles.transparent_max_bounces=4
scene.cycles.diffuse_bounces=2
scene.cycles.use_denoising=True
scene.render.use_persistent_data=True
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.world=bpy.data.worlds.new('Pearly sky')
scene.world.use_nodes=True
bg=scene.world.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.62,.78,1.,1.)
bg.inputs[1].default_value=.58
def aim(ob,at=(0,0,0)):
 ob.rotation_euler=(Vector(at)-ob.location).to_track_quat('-Z','Y').to_euler()
def light(name,pos,e,size,col):
 bpy.ops.object.light_add(type='AREA',location=pos)
 ob=bpy.context.object; ob.name=name;aim(ob)
 ob.data.energy=e; ob.data.shape='DISK';ob.data.size=size;ob.data.color=col
light('Evening sun',(-.74,4.6,2.18),1130,1.35,(1,.685,.345))
light('Luminous vapour',(2.2,3.5,1.2),390,.85,(1,.72,.42))
light('Sunlit feather edges',(-1.7,3.4,.58),180,.78,(1,.64,.235))
light('Soft skylight',(2.5,-1.,2.6),78,3.5,(.81,.9,1.))
light('Cloud reflections',(.5,-1.,-2.5),36,4.,(1,.86,.71))
bpy.ops.object.camera_add(location=(-3.55,-5.8,2.16))
camera=bpy.context.object
camera.data.type='ORTHO'; camera.data.ortho_scale=2.805
aim(camera,(0,0,.05)); scene.camera=camera
# Continuous lofted surfaces are joined in one mesh, with a linear albedo per vertex.
points=[]; polygons=[]; colours=[]; groups=[]; bars=[]
def colour(c,k=1):return tuple(max(0,v*k) for v in c)
def blend(a,b,f):return tuple(x*(1-f)+y*f for x,y in zip(a,b))
def smooth(a,b,t):
 t=max(0,min(1,(t-a)/(b-a)));return t*t*(3-2*t)
def grid(name,n,m,callback,closed=False,flip=False):
 start=len(points)
 for i in range(n):
  for j in range(m):
   vals=callback(i/(n-1),j/(m if closed else m-1))
   points.append(vals[0]); colours.append((*vals[1],1)); groups.append(name)
   bars.append(vals[2] if len(vals)>2 else 0.)
 for i in range(n-1):
  for j in range(m if closed else m-1):
   a=start+i*m+j;b=start+i*m+(j+1)%m
   face=(a,b,b+m,a+m)
   polygons.append(face[::-1] if flip else face)
ivory=(.831,.851,.87)
gray=(.578,.618,.651)
coal=(.006,.009,.014)
slate=(.022,.031,.042)
# Catmull-Rom interpolation of successive anatomical cross-sections.
def loft(name,sections,c,detail=5,rad=32):
 def evaluate(s,q):
  f=s*(len(sections)-1);n=min(len(sections)-2,int(f));t=f-n
  a,b,d,e=[sections[max(0,min(len(sections)-1,n+j))] for j in [-1,0,1,2]]
  x,y,z,w,h=[B+.5*t*((D-A)+t*((2*A-5*B+4*D-E)+t*(3*(B-D)+E-A))) for A,B,D,E in zip(a,b,d,e)]
  u,v=cos(tau*q),sin(tau*q)
  p=(x,y+w*u,z+h*v)
  return p,c(x,u,v,q) if callable(c) else c
 grid(name,(len(sections)-1)*detail+1,rad,evaluate,True)
def egg(name,x,y,z,a,b,d,c):
 def sphere(t,q):
  w=sin(pi*t);v=cos(pi*t)
  return (x-v*a,y+w*cos(tau*q)*b,z+w*sin(tau*q)*d),c
 grid(name,15,24,sphere,True)
# Trunk, sternum, scapulars
trunk=[(-.538,0,.025,.002,.002),(-.462,0,.032,.056,.042),(-.352,0,.032,.094,.071),(-.2,0,.022,.125,.099),(-.08,0,.005,.142,.131),(.042,0,-.001,.139,.143),(.14,0,.003,.115,.129),(.212,0,.022,.084,.096),(.268,0,.051,.058,.063),(.322,0,.059,.032,.029),(.35,0,.052,.003,.003)]
loft('torso',trunk,lambda x,u,v,q:colour(ivory,.94+.09*v+.033*cos(43*q)),6,64)
# Neck with black velvet throat and a band of white nape plumage
neck=[(.126,0,.034,.072,.085),(.213,0,.064,.072,.076),(.282,0,.069,.062,.066),(.338,0,.057,.047,.054),(.412,0,.048,.038,.044),(.535,0,.045,.032,.037),(.702,0,.053,.026,.032),(.82,0,.07,.025,.028),(.909,0,.083,.027,.028),(.963,0,.092,.031,.033),(1.016,0,.094,.024,.022)]
def neck_col(x,u,v,q):
 edge=.333+.022*v+.006*sin(55*q)+.004*cos(98*q)
 black=smooth(edge-.02,edge+.009,x)*(1-smooth(.53+.041*cos(x*120),.71,v))
 return blend(ivory,colour(coal,1+.16*cos(q*113)),black)
loft('head',neck,neck_col,10,56)
skull=[(.914,0,.085,.021,.021),(.944,0,.092,.033,.035),(.978,0,.096,.039,.044),(1.013,0,.096,.036,.041),(1.045,0,.094,.021,.023),(1.069,0,.095,.005,.01)]
def head_col(x,u,v,q):
 return blend(coal,ivory, smooth(.23,.4,v)*(1-smooth(.947,.998,x)))
loft('head',skull,head_col,6,56)
egg('head',.991,0,.123,.038,.03,.0195,(.51,.006,.004))
for side in [-1,1]:
 egg('head',1.009,.0358*side,.102,.0085,.0035,.0085,(.27,.12,.02))
 egg('head',1.009,.038*side,.102,.0057,.0032,.0057,(.001,.001,.002))
 egg('head',1.009,.0409*side,.105,.0016,.0012,.0015,(.85,.87,.83))
def bill(x,u,v,q):
 c=blend((.098,.089,.056),(.473,.347,.163),smooth(1.035,1.142,x))
 return colour(c,(.88+.33*v)*(1-.64*smooth(.21,.02,abs(v+.09))))
loft('head',[(1.023,0,.094,.017,.016),(1.049,0,.096,.02,.0175),(1.092,0,.096,.014,.013),(1.174,0,.094,.007,.0075),(1.217,0,.092,.0004,.0008)],bill,5,32)
for side in [-1,1]:
 egg('head',1.070,.016*side,.102,.012,.002,.002,(.072,.05,.038))
 # elongated tucked tibia and trailing tarsus with slim toes
 y=.048*side
 loft('legs',[(-1.198,y*.68,-.106,.004,.004),(-1.174,y*.68,-.104,.010,.010),(-1.145,y*.69,-.102,.0075,.0075),(-.869,y*.78,-.096,.008,.008),(-.812,y*.79,-.096,.012,.012),(-.797,y*.8,-.095,.013,.013),(-.772,y*.8,-.094,.009,.009),(-.53,y*.83,-.078,.012,.012),(-.387,y*.94,-.057,.015,.015),(-.316,y,-.051,.017,.017)],lambda x,u,v,q:colour((.016,.02,.021),.89+.13*cos(434*x)),13,12)
 loft('legs',[(-.436,y,-.063,.013,.013),(-.396,y,-.06,.024,.025),(-.326,y,-.032,.034,.041),(-.21,y,-.006,.047,.071),(-.113,y,-.01,.047,.06)],ivory,4,18)
 for j in [-1,0,1]:
  z=-.105
  loft('legs',[(-1.301+.031*abs(j),y*.69+j*.018,z-.023+.005*j,.001,.001),(-1.262+.014*abs(j),y*.69+j*.012,z-.009+j*.003,.003,.003),(-1.212,y*.69+j*.007,z-.004,.004,.004),(-1.175,y*.68+j*.005,z,.005,.005)],(.031,.029,.027),5,8)
# Layered curved vanes. The raised central shaft and barb field are carried with each vane.
def plume(group,x0,y0,z0,x1,y1,z1,width,col,camber=.024,bend=.012,thin=0.,flip=1,detail=17):
 dx=x1-x0;dy=y1-y0;r=hypot(dx,dy)
 phase=rng.random()*tau
 shade=rng.uniform(.865,1.02)
 def vane(t,s):
  t=1-(1-t)**1.46
  u=2*s-1
  w=max(.004,(sin(pi*t**1.64))**(.163+.32*thin))
  w*=1-thin*.48*smooth(.51,.94,t)
  a=u*width*w*(1-.071*u)+bend*sin(pi*t)
  a*=1+.017*sin(t*77+phase)+.012*sin(t*135-.45*phase)
  x=x0+dx*t-dy*a/r
  y=y0+dy*t+dx*a/r
  z=z0+(z1-z0)*t+camber*sin(t*pi)+width*w*(.116*(1-u*u)+.031*exp(-u*u*29)+flip*.1*u)
  tint=(.77+.23*smooth(0,.85,t)+.065*smooth(.74,.97,t))*(.975-.095*u*u+.021*cos(49*t+phase))
  c=colour(col,shade*tint)
  if abs(u)<.05:c=blend(c,ivory,.011 if col[0]<.3 else .22)
  return (x,y,z),c,(r*t+abs(u)*width*.49)*464+phase+t*18*sin(phase)
 grid(group,detail,13 if detail>20 else 9,vane,False,True)
# Fan of tucked short white tail feathers
for j in range(-7,8):
 u=j/7
 plume('torso',-.273,.061*u,.074,-.636+.094*u*u+rng.uniform(-.017,.012),.134*u,.036-.039*u*u,.028,ivory,.015,.01*u)
# Contour feathers on the scapulae
for side in [-1,1]:
 for j in range(12):
  u=j/11
  plume('torso',-.084,side*(.022+u*.077),.127-.04*u,-.49+.12*u+rng.uniform(-.018,.024),side*(.022+.119*u),.071-.039*u,.032,ivory,.013,-.006*side)
# The profile at each span station is (span, leading x, trailing x, z, airfoil half-thickness).
wing=np.array([(.037,.162,-.321,.056,.061),(.125,.175,-.319,.056,.07),(.222,.159,-.314,.068,.065),(.351,.144,-.301,.075,.055),(.506,.175,-.272,.073,.046),(.67,.208,-.196,.064,.031),(.733,.203,-.151,.056,.03),(.834,.177,-.069,.04,.021),(.906,.129,.008,.029,.017),(.951,.092,.072,.011,.003)])
def sample(y):return tuple(float(np.interp(y,wing[:,0],wing[:,k])) for k in range(1,5))
for side in [-1,1]:
 group='wing' if side==1 else 'port'
 def section(t,q):
  y=.04+t*.91;lead,trail,z,h=sample(y)
  r=(1-cos(tau*q))*.5
  x=lead*(1-r)+trail*r
  z+=h*(sin(tau*q)*(1-.68*r)-.8*r+.16)
  return (x,y*side,z),colour(ivory,1-.15*r+.021*sin(193*t+6*q))
 grid(group,62,42,section,True,side>0)
 # Rich black secondaries spreading from the ulna
 for j in range(22):
  u=j/21;y=.105+.561*u
  front,back,z,h=sample(y)
  tx=-.598+.138*u+.124*u**4+rng.uniform(-.011,.011)
  ty=.136+.804*u+rng.uniform(-.006,.006)
  plume(group,front*.67+back*.33,y*side,z-.39*h,tx,ty*side,-.024+.008*u-.033*u**4+rng.uniform(-.004,.004),.063,blend(coal,slate,.09+.125*u),.016,.027*side,.041,side,27)
 # Long splayed white primaries, narrowing outboard and individually swept.
 targets=[(-.354,.966),(-.322,1.019),(-.279,1.082),(-.224,1.143),(-.167,1.195),(-.106,1.239),(-.043,1.269),(.027,1.276),(.085,1.256),(.141,1.211),(.177,1.145),(.191,1.057)]
 for j,(x,y) in enumerate(targets):
  u=j/(len(targets)-1)
  sy=.636+.175*u
  tipz=-.052+.024*u-.029*sin(pi*u)+rng.uniform(-.007,.01)
  plume(group,-.124+.295*u,sy*side,.017+.023*u,x,y*side,tipz,.059-.023*u,colour(ivory,.81+.12*u),.022,-.036*side,.19+.955*u,side,31)
 # Covert layers, both dorsal and ventral
 for face in [1,-1]:
  for row in range(3):
   n=27+7*row
   for j in range(n):
    u=j/(n-1);y=.107+.71*u
    front,back,z,h=sample(y)
    xx=front*(.64+.114*row)+back*(.36-.114*row)
    sy=y+.005*rng.random()
    tx=back-.056+.088*row+.06*u
    ty=y+.039+.143*u-.034*row
    top=z+(h*(.89+.007*row))*face-.001
    low=z-.05+h*(.25+.393*row)*face+.009*row
    if face<0:low-=.01*(1-u)
    plume(group,xx,sy*side,top,tx+rng.uniform(-.02,.02),ty*side,low+rng.uniform(-.003,.003),.042-.006*row,ivory,(.013+.001*row)*face,.006*side,.015,side,15)
print('Geometry:',len(points),len(polygons))
mesh=bpy.data.meshes.new('Grus japonensis')
mesh.from_pydata(points,[],polygons)
mesh.update()
mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),dtype=bool))
attrib=mesh.color_attributes.new(name='Albedo',type='FLOAT_COLOR',domain='POINT')
attrib.data.foreach_set('color',np.asarray(colours,dtype=np.float32).ravel())
bar=mesh.attributes.new(name='Barb',type='FLOAT',domain='POINT')
bar.data.foreach_set('value',np.asarray(bars,dtype=np.float32))
bird=bpy.data.objects.new('Crane',mesh);scene.collection.objects.link(bird)
mat=bpy.data.materials.new('Silk plumage');mat.use_nodes=True
nodes=mat.node_tree.nodes
link=mat.node_tree.links.new
surf=nodes.get('Principled BSDF')
color=nodes.new('ShaderNodeVertexColor');color.layer_name='Albedo'
bt=nodes.new('ShaderNodeAttribute');bt.attribute_name='Barb'
sine=nodes.new('ShaderNodeMath');sine.operation='SINE'
multiply=nodes.new('ShaderNodeMath');multiply.operation='MULTIPLY_ADD'
multiply.inputs[1].default_value= .072;multiply.inputs[2].default_value=1.
mix=nodes.new('ShaderNodeMixRGB')
mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1.
link(bt.outputs['Fac'],sine.inputs[0]);link(sine.outputs[0],multiply.inputs[0])
link(color.outputs[0],mix.inputs[1]);link(multiply.outputs[0],mix.inputs[2]);link(mix.outputs[0],surf.inputs['Base Color'])
surf.inputs['Roughness'].default_value=.77
surf.inputs['Specular IOR Level'].default_value= .083
mesh.materials.append(mat)
# Spanwise integration of flexion preserves the physical lengths of all wing elements.
rest=np.array(points);indices=np.asarray(groups)
def beating(f):
 # Nonuniform wing phases. The two clean strokes taper into a dihedral glide.
 def curve(keys):
  for (x1,v1,m1),(x2,v2,m2) in zip(keys,keys[1:]):
   if f<=x2:
    d=x2-x1; a=(f-x1)/d
    return v1+(v2-v1)*a*a*(3-2*a)+d*a*(1-a)*((1-a)*m1-a*m2)
  return keys[-1][1]
 phase=pi*curve([(0,.255,.05),(6,.5,.044),(19,1.5,.057),(38,2.5,.04),(55,3.5,.049),(70,4.05,.024),(95,4.42,.008)])
 strength=curve([(0,.86,.003),(8,.92,0),(21,.84,0),(40,.99,0),(55,.79,-.017),(68,.19,-.041),(76,0,0),(95,0,0)])
 heading=curve([(0,0,.20),(20,10,.71),(42,31,1.11),(64,57.8,1.09),(78,71.9,.74),(95,76.52,0)])
 bank=curve([(0,-3.,-.32),(20,-13.,-.26),(37,-15.,.12),(49,-17.,-.25),(58,-16.6,.26),(70,-13.7,.36),(83,-4.1,.73),(95,1.85,.05)])
 climb=curve([(0,1.2,-.05),(13,-1.1,0),(25,1.4,.19),(42,5.9,0),(63,1.5,-.21),(83,-1.,0),(95,-.39,.02)])
 bird.rotation_euler=(radians(bank),-radians(climb),radians(heading))
 glide=1-strength
 bankload=sin(radians(-bank))

 xyz=rest.copy()
 for g in ['wing','port']:
  select=indices==g
  side=1 if g=='wing' else -1
  x,y,z=rest[select].T;y=abs(y)
  u=np.linspace(0,1.38,501);ds=u[1]
  def ramp(a,b,x):
   h=np.clip((x-a)/(b-a),0,1)
   return h*h*(3-2*h)
  joint=ramp(.18,.52,u)
  tip=ramp(.643,.84,u)
  finger=ramp(.79,1.29,u)
  lag=.19*joint+.52*tip+.34*finger
  glide_angle=.103+.096*joint-.10*tip-.066*finger
  glide_angle+=.025*joint*sin(.19*f+side*.28)+.044*tip*sin(.27*f)
  localphase=phase-.19*bankload*side
  angle=(.817+.183*joint+.043*tip)*np.sin(localphase-lag)+.102+.065*joint-.113*tip-.12*finger
  angle=angle*strength+glide_angle*glide
  angle-=side*bankload*(.049+.101*joint)
  # recovering wrists flex, primary feathers give way to the air
  recover=max(0,cos(localphase-.35))**1.3*strength
  angle-=.218*recover*tip
  angle*=ramp(.07,.191,u)
  sweep=(.19*joint-.3*tip-.1*finger)*recover-.067*glide*tip+.028*side*bankload*joint
  line=np.stack([np.sin(sweep),np.cos(angle)*np.cos(sweep),np.sin(angle)*np.cos(sweep)],axis=0)
  axes=np.cumsum(line,axis=1)*ds
  ax,ay,az=[np.interp(y,u,k)-k[0] for k in axes]
  a=np.interp(y,u,angle);s=np.interp(y,u,sweep)
  twist=(.111+.19*ramp(.25,.85,y))*(cos(localphase-.31)*strength+.089*glide)*ramp(.08,.39,y)
  t=x*np.cos(twist)-z*np.sin(twist)
  height=x*np.sin(twist)+z*np.cos(twist)
  xx=ax+t*np.cos(s)
  yy=ay-height*np.sin(a)-t*np.sin(s)*np.cos(a)
  zz=az+height*np.cos(a)-t*np.sin(s)*np.sin(a)
  xyz[select]=np.column_stack([xx,side*yy,zz])
 neck = np.clip((xyz[indices=='head',0]-.24)/.76,0,1)
 lift=curve([(0,.011,0),(17,0,0),(40,.086,0),(58,.028,-.0025),(73,.008,0),(95,.015,.001)])
 xyz[indices=='head',2]+=(.014*strength*cos(phase-.61)+lift)*neck**1.5
 xyz[indices=='head',1]+=.109*bankload*neck**1.4
 xyz[indices=='legs',1]+=.069*bankload*np.clip((-xyz[indices=='legs',0]-.4)/.8,0,1)**1.7
 tail=(indices=='torso')&(xyz[:,0]<-.303)
 base=np.clip((-xyz[tail,0]-.303)/.35,0,1)**1.7
 xyz[tail,1]*=1+base*(.26*strength+.25*bankload)
 xyz[tail,2]+=base*(.016*cos(phase-.92)*strength-.015+.057*bankload)
 xyz[indices=='legs',2]+=.024*strength*cos(phase+.96)*np.clip((-xyz[indices=='legs',0]-.4)/.8,0,1)
 mesh.vertices.foreach_set('co',np.asarray(xyz,dtype=np.float32).ravel())
 mesh.update()
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else list(range(96))
if not args: args=list(range(96))
for n in args:
 f=int(n);beating(f)
 if os.getenv('CRANE_BOUNDS'):
  bpy.context.view_layer.update()
  view=np.asarray(camera.matrix_world.inverted() @ bird.matrix_world)
  coords=np.empty(len(points)*3,dtype=np.float32)
  mesh.vertices.foreach_get('co',coords)
  proj=coords.reshape((-1,3))@view[:2,:3].T+view[:2,3]
  pp=np.rint(proj*np.array([960/2.805,-960/2.805])+np.array([480,432])).astype(int)
  if f==0: bounds=[]
  bounds.append([*pp.min(0),*pp.max(0)])
  if f==95: print("Projected extrema",np.min(bounds,axis=0),np.max(bounds,axis=0))
  continue
 scene.render.filepath=os.path.join(os.getcwd(),f'{f:04d}.png')
 bpy.ops.render.render(write_still=True)
