import {lensProbe} from './clearance'
import {burnDuration,cuts,pulses,holds,phaseAt} from './score'
import {assemblyFraming} from './assembly-frame'
import {lens} from './optics'
import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import {createCosmos} from './cosmos'
import {service} from './service'
import {v,at,nav} from './fabric'
import {centers,radii,centrifuge,backbone,command} from './orbital'
import {ui,el,shots,type Mode,type Box} from './interface'
import {Soundscape} from './sound'
import './style.css'

const canvas=el('sky') as HTMLCanvasElement
const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
renderer.autoClear=false;renderer.info.autoReset=false
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02
renderer.setPixelRatio(Math.min(1.65,devicePixelRatio));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
const finish=lens(renderer)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.045,1200)
const controls=new OrbitControls(camera,canvas);controls.minDistance=1.15;controls.enableDamping=false;controls.rotateSpeed=.71;controls.zoomSpeed=.84
const room=new RoomEnvironment(),gen=new T.PMREMGenerator(renderer)
scene.environment=gen.fromScene(room,.018).texture;scene.environmentIntensity=.22;room.dispose();gen.dispose()
const key=new T.DirectionalLight(0xffdfbc,2.12),rim=new T.DirectionalLight(0xbddfff,4.25),back=new T.DirectionalLight(0xffae67,.96),ambient=new T.HemisphereLight(0xd5e5ff,0x535474,.31)
key.position.set(-16,27,6);rim.position.set(7,10,-20);back.position.set(10,-12,9);key.castShadow=true;key.shadow.mapSize.set(2048,2048)
Object.assign(key.shadow.camera,{left:-22,right:22,top:17,bottom:-17,near:1,far:82});key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.012;key.shadow.bias=-.00025
scene.add(key,rim,back,ambient)
const world=new T.Group();world.rotation.z=.097;scene.add(world)
const parts=Array.from({length:8},()=>{const p=new T.Group();world.add(p);return p})
const optics=command(parts[0]),outer=centrifuge(parts[1],false),inner=centrifuge(parts[2],true);backbone(parts[3])
const aft=service(parts),sound=new Soundscape(),cosmos=createCosmos(renderer)
const alarm=new T.PointLight(0xff3015,0,10),flood=new T.PointLight(0xa0e9ff,0,7);alarm.position.set(-4,2.9,1);flood.position.set(13.15,.38,.18);world.add(alarm);parts[7].add(flood)
const offsets=[v(-7.8),v(-3.7,1.72),v(-.36,1.22),v(.27,-7.65),v(1.67,-1.9),v(3.18,3.8),v(6.38,.22),v(6.48,-14.17)]
const anchors=[v(-11.87),v(-3.82,.85,-5.12),v(.45,3.86,0),v(-6.4,.9,0),v(3.36,-1.54,1.54),v(6.12,2.54,-3.29),v(10.3,.86,.2),v(12.38,.65,.36)]
const beams=new T.Mesh(new T.ConeGeometry(.71,1,52,1,true),new T.ShaderMaterial({
 uniforms:{t:{value:0},intensity:{value:0}},transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
 vertexShader:`varying vec2 f;varying vec3 g,o;void main(){vec4 p=modelViewMatrix*vec4(position,1.);g=normalMatrix*normal;o=-p.xyz;f=uv;gl_Position=projectionMatrix*p;}`,
 fragmentShader:`varying vec2 f;varying vec3 g,o;uniform float intensity,t;
 void main(){float x=f.y;float rays=pow(.5+.5*sin(94.248*f.x+8.*x-3.*t),3.);
 float sh=.4+.6*pow(.5+.5*cos(21.*x-t*2.),4.);
 float endFade=smoothstep(.01,.32,abs(dot(normalize(o),normalize(g))));
 float a=(.23+.38*rays+.39*sh)*endFade*pow(max(0.,1.-x),1.25)*smoothstep(.0,.16,x);
 gl_FragColor=vec4(mix(vec3(.15,.52,1.),vec3(.72,.91,1.),sh*(1.-x)),a*intensity);}`
}))
beams.rotation.z=-Math.PI/2;parts[7].add(beams)
function glow(parent:T.Group,x:number,color:number){
 const mesh=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({uniforms:{c:{value:new T.Color(color)},gain:{value:1}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec2 q;uniform vec3 c;uniform float gain;void main(){float r=length(q);gl_FragColor=vec4(c,(exp(-r*6.)+.06*exp(-13.*abs(q.y)-4.*abs(q.x)))*gain*(1.-smoothstep(.76,1.,r)));}'}))
 mesh.position.x=x;mesh.rotation.y=x<0?-Math.PI/2:Math.PI/2;parent.add(mesh);return mesh
}
const redGlow=glow(parts[0],-12.506,0xff3821),blueGlow=glow(parts[7],12.59,0x78defe)
const boundsFor=(p:T.Group)=>new T.Box3().setFromObject(p)
// Seat all lifts on the rotating rails before measuring the axial envelopes.
outer.update(0);inner.update(0)
const ranges=[parts[1],parts[2]].map(g=>{const b=boundsFor(g);return [b.min.x,b.max.x]})
const reflectors=parts.map(p=>{const meshes:T.Mesh[]=[];p.traverse(o=>{if(o instanceof T.InstancedMesh)meshes.push(o)});return meshes})
world.updateMatrixWorld(true)
const probe=lensProbe(world)
const keepInFrame=assemblyFraming(parts,reflectors)
let manualAssembly=false
const pickMeshes=reflectors.flat(),ray=new T.Raycaster()
const saved=new Map<T.Mesh,T.MeshStandardMaterial>(),litMaterials=new WeakMap<T.MeshStandardMaterial,T.MeshStandardMaterial>()
let selected=-1
function select(i:number,toggle=false){
 if(toggle&&i===selected)i=-1
 if(i===selected)return
 for(const [o,m] of saved)o.material=m;saved.clear();selected=i
 if(i>=0)for(const o of reflectors[i]){
  if(!(o.material instanceof T.MeshStandardMaterial))continue
  let m=litMaterials.get(o.material)
  if(!m){
   m=o.material.clone()
   // Highlight the silhouette without replacing the live material's emission.
   m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.25);
     outgoingLight+=vec3(.95,.46,.12)*(.053+.78*edge);
     #include <opaque_fragment>`)
   }
   litMaterials.set(o.material,m)
  }
  saved.set(o,o.material);o.material=m
 }
}
const smooth=(x:number)=>{x=T.MathUtils.clamp(x,0,1);return x*x*(3-2*x)}
const ramp=(a:number,b:number,t:number)=>smooth((t-a)/(b-a))
let t=0,last=performance.now(),start=0,paused=false,manual=false,hidden=false,gesture=false,mode:Mode='panorama',env=0
let held=false,followShuttle=false
const tracked=v()
let requestedDistance=0,actualDistance=0,detour=0
let focus=-1,expansion=0,fromE=0,change=-10,ageStart=-100,fly=false
const source=v(),aim=v()
const ignition=()=>{const age=t-ageStart;return age>=0&&age<burnDuration?age:-1}
function cue(age:number){
 const flash=Math.max(...pulses.map(a=>ramp(a-.13,a,age)*(1-ramp(a+.08,a+.25,age))))
 const power=ramp(3.92,5.25,age)*(1-ramp(9.45,12.25,age)),front=T.MathUtils.clamp((age-6.2)/3,0,1)
 return {stage:phaseAt(age),flash,power,front}
}
function atmosphere(n:number){
 env=(n+3)%3;key.color.set([0xffe4c7,0xc2e3ff,0xffb888][env]);rim.color.set([0xafd8ff,0x82ceff,0xffdbac][env]);back.color.set([0xffaf6f,0x87accd,0xff5d26][env])
}
function go(m:Mode,animate=true){
 detour=manual&&followShuttle&&mode==='closeup'?ramp(0,.45,requestedDistance-actualDistance):0
 gesture=false;down=null
 source.copy(camera.position);aim.copy(controls.target);select(-1);mode=m;focus=-1;manual=false;manualAssembly=false;start=t;change=animate?t:t-5;fromE=expansion;fly=animate
 camera.fov=32;camera.updateProjectionMatrix()
}
function cut(){ageStart=-100;held=false;sound.stop()}
function seekBurn(seconds:number){
 ageStart=t-seconds
 sound.stop()
 if(!held)sound.burn(seconds)
}
function toggleBurn(){
 if(ignition()<0){atmosphere(0);go('panorama');held=false;seekBurn(0)}
 else{
  held=!held
  if(held)sound.stop()
  else sound.burn(ignition())
 }
 last=performance.now()
}
function jump(n:number,lock=true){cut();go('closeup');focus=lock?n:-1;start=t-n*9.5;paint()}
function segment(lead=0){return Math.floor((((t-start+lead)%38)+38)%38/9.5)}
function index(){return focus>=0?focus:segment(1.55)}
function input(key:string){
 if(['1','2','3','4'].includes(key)&&ignition()>=0){
  cut()
  if(key==='3')go('panorama')
 }
 switch(key){
  case '1':go('panorama');break
  case '2':if(mode==='closeup')jump((index()+1)%4,false);else go('closeup');break
  case '3':atmosphere(env+1);break
  case '4':go(mode==='exploded'?'panorama':'exploded');break
  case ' ':toggleBurn();break
  case 'tour':jump(index(),false);break
  case 'reset':{const previous=selected;go(mode);select(previous);break}
  case 'red':case 'thrust':case 'beam':case 'shock':
   if(ignition()>=0){
    // Scrubbing while paused is an exact seek. During live playback
    // take the current pose as the source of a fresh camera move.
    go('panorama',!held)
    const times=held?holds:cuts.map(x=>x?x+.01:0)
    seekBurn(times[['red','thrust','beam','shock'].indexOf(key)])
   }
   break
  case 'm':void sound.switch(held?-1:ignition()).then(paint);break
  case 'h':hidden=!hidden;break
  case 'escape':
   if(hidden)hidden=false
   else if(ignition()>=0){cut();go('panorama')}
   else if(mode==='exploded'){if(selected>=0)select(-1);else if(manual)go('exploded');else go('panorama')}
   else if(mode==='closeup'&&(manual||focus>=0))jump(index(),false)
   else if(mode==='closeup'||manual)go('panorama')
   break
  case 'arrowleft':case 'arrowright':{
   const dir=key==='arrowright'?1:-1
   if(mode==='exploded')select(selected<0?(dir>0?0:7):(selected+dir+8)%8)
   else if(mode==='closeup')jump((index()+dir+4)%4)
   break
  }
 }
 paint()
}
const hud=ui(input,i=>{select(i,true);paint()},jump)
addEventListener('keydown',e=>{if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return
 const k=e.key.toLowerCase();if(['1','2','3','4',' ','escape','m','h','arrowright','arrowleft'].includes(k)){e.preventDefault();input(k)}})
controls.addEventListener('start',()=>gesture=true)
controls.addEventListener('end',()=>gesture=false)
controls.addEventListener('change',()=>{
 if(!gesture||ignition()>=0)return
 if(!manual&&mode==='closeup'){
  focus=index()
  tracked.copy(local(aft.chase(t)))
  followShuttle=focus===1&&controls.target.distanceTo(tracked)<.55
  requestedDistance=actualDistance=camera.position.distanceTo(controls.target)
 }
 manual=true;manualAssembly=mode==='exploded';fly=false
 if(paused)requestAnimationFrame(paint)
})
function pick(x:number,y:number){
 ray.setFromCamera(new T.Vector2(2*x/innerWidth-1,1-2*y/innerHeight),camera)
 const hit=ray.intersectObjects(pickMeshes,false)[0]
 return hit?reflectors.findIndex(g=>g.includes(hit.object as T.Mesh)):-1
}
let down:{x:number,y:number,drag:boolean}|null=null
let hoverPending=false
canvas.addEventListener('pointerleave',()=>hud.hover(-1))
canvas.addEventListener('pointerdown',e=>{down=mode==='exploded'&&controls.enabled&&e.isPrimary&&e.button===0&&!hidden?{x:e.clientX,y:e.clientY,drag:false}:null})
canvas.addEventListener('pointermove',e=>{
 if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>4)down.drag=true
 if(mode!=='exploded'||hidden||!controls.enabled||e.pointerType==='touch'||hoverPending)return
 if(e.buttons){hud.hover(-1);return}
 hoverPending=true
 requestAnimationFrame(()=>{
  hoverPending=false
  if(mode==='exploded'&&controls.enabled&&!hidden&&canvas.matches(':hover'))hud.hover(pick(e.clientX,e.clientY))
 })
})
canvas.addEventListener('pointercancel',()=>down=null)
canvas.addEventListener('pointerup',e=>{
 const click=down&&!down.drag&&mode==='exploded'&&!hidden
 down=null
 if(click){select(pick(e.clientX,e.clientY),true);paint()}
})
const local=(p:T.Vector3)=>p.applyMatrix4(world.matrixWorld)
const screen=(p:T.Vector3)=>{p.project(camera);return v((1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2,p.z)}
function inspect(i:number):[T.Vector3,T.Vector3]{
 let eye:T.Vector3,look:T.Vector3
 if(i===0){let a=.94+.3*Math.sin(.21*t);look=at(centers[0],radii[0],a);eye=at(-9.06,7.56,a+.21)}
 else if(i===1){look=aft.chase(t);eye=look.clone().add(v(-1.12,1.47,2.52))}
 else if(i===2){look=v(-7.16,.1,.53);eye=v(-10.1,3.87,5.6)}
 else{look=v(-11.95,-.062,0);eye=v(-16.18,1.29,2.06)}
 return [local(eye),local(look)]
}
function mixView(p:T.Vector3,a:T.Vector3,p2:T.Vector3,a2:T.Vector3,f:number,raise=0){
 const u=p.clone().sub(a),vv=p2.clone().sub(a2),r=u.length(),s=vv.length()
 if(f<=0)return
 if(f>=1){p.copy(p2);a.copy(a2);return}
 const q=new T.Quaternion().setFromUnitVectors(u.normalize(),vv.normalize())
 u.applyQuaternion(new T.Quaternion().slerp(q,f));a.lerp(a2,f)
 // Blend focal distances in log space to ease the last few metres of
 // a macro approach. The extra clearance has a flat tangent at each end.
 const distance=r*Math.pow(s/r,f)+raise*Math.sin(Math.PI*f)**2
 p.copy(a).addScaledVector(u,distance)
}
// Preserve the requested orbit radius separately from the unobstructed
// radius. Close in before a passing craft reaches the sightline, and ease
// back out without changing the user's orbit angle or the ship trajectories.
function follow(){
 const current=local(aft.chase(t)),delta=current.clone().sub(tracked)
 camera.position.add(delta);controls.target.add(delta);tracked.copy(current)
 const offset=camera.position.clone().sub(controls.target)
 requestedDistance=T.MathUtils.clamp(requestedDistance*offset.length()/actualDistance,controls.minDistance,controls.maxDistance)
 offset.normalize()
 let radius=requestedDistance
 for(let j=1;j<aft.ships.length;j++){
  const other=aft.ships[j].getWorldPosition(v()).sub(controls.target)
  const depth=other.dot(offset)
  if(depth<=0||depth>requestedDistance+1.05)continue
  const miss=other.addScaledVector(offset,-depth).length()
  // All craft fit inside a 0.45-unit sphere. Leave room for the lens.
  const cap=Math.max(controls.minDistance,depth-.88)
  radius=Math.min(radius,T.MathUtils.lerp(cap,requestedDistance,ramp(.54,1.24,miss)))
 }
 camera.position.copy(controls.target).addScaledVector(offset,radius)
 actualDistance=radius
}
function place(age:number){
 if(manual&&followShuttle&&mode==='closeup')follow()
 if(manual||gesture)return
 const aspect=camera.aspect,fit=Math.max(1,1.67/aspect),short=Math.max(1,.98/aspect),elapsed=t-start
 const az=-.73+elapsed*.0125,dist=34.65
 let p=v(Math.sin(az)*dist,9.65+1.15*Math.sin(.047*elapsed),Math.cos(az)*dist).multiplyScalar(fit),a=v(-.55,-.84,0)
 if(age>=0){
  const q=v(12.84,.15,0),z=q.clone().addScaledVector(v(27.7,10.7,35.8),fit)
  mixView(z,q,p,a,ramp(13.2,burnDuration,age))
  if(age<6.15){
   const throat=local(v(13.05,0,0)),stern=local(v(18.57,2.39,5.64+.86*ramp(3.9,5.8,age)))
   stern.sub(throat).multiplyScalar(short).add(throat)
   ;[p,a]=inspect(3)
   p.sub(a).multiplyScalar(short*(1.055-.095*ramp(1.08,2.55,age))).add(a)
   // Leave the hull along a high arc, then hold on the nozzle until it
   // reaches full power. Be back in the wide view before the beam forms.
   mixView(p,a,stern,throat,ramp(2.52,3.94,age),15.5*short)
   mixView(p,a,z,q,ramp(5.26,6.15,age))
  }else{p=z;a=q}
 }else if(mode==='exploded'){
  const f=fit*(innerWidth<=790&&innerHeight>540?1:innerWidth<=790?1.19:innerWidth<=1100?1.13:1)
  a=v(-.25,-1.42,0);p=v(-18,13.2,58.5).multiplyScalar(f)
 }else if(mode==='closeup'){
  const j=focus<0?segment():focus;[p,a]=inspect(j);const [p2,a2]=inspect((j+1)%4)
  if(focus<0){const u=((elapsed%9.5)+9.5)%9.5;mixView(p,a,p2,a2,ramp(5.95,9.5,u),4.85);p.z+=.16*Math.sin(u*Math.PI/9.5)}
  p.sub(a).multiplyScalar(short).add(a)
 }
 if(fly){
  const duration=age>=0?1.09:1.45
  const k=ramp(change,change+duration,t),z=source.clone(),q=aim.clone()
  // A moving shuttle can cross any distance threshold mid-flight. Vary
  // the lift continuously, including when a new command interrupts a move.
  const lift=(mode==='closeup'||age>=0)?10*ramp(2,12,aim.distanceTo(a))*(1-ramp(13,31,source.distanceTo(aim))):0
  mixView(z,q,p,a,k,lift)
  if(age>=0&&age<2.52){
   // Pan to the nose ahead of the dolly so that the command module
   // stays above the lower-left controls as it returns from separation.
   const lead=(1-k)*(1-(1-k)**2)*ramp(6,21,source.distanceTo(aim))
   const pan=a.clone().sub(aim).multiplyScalar(lead)
   z.add(pan);q.add(pan)
  }
  // On leaving a shortened follow shot, first pass to the port side
  // of the foreground craft before backing out to the station.
  if(detour>0)z.x-=detour*1.65*ramp(0,.14,k)*(1-ramp(.22,.65,k))
  p=z;a=q
  if(k===1)fly=false
 }
 camera.position.copy(p);controls.target.copy(a);controls.update()
}
let W=0,H=0
function paint(){
 if(W!==innerWidth||H!==innerHeight){W=innerWidth;H=innerHeight;renderer.setSize(W,H,false);camera.aspect=W/H;controls.maxDistance=Math.max(105,173/camera.aspect);camera.updateProjectionMatrix()}
 document.body.classList.toggle('still',paused)
 const age=ignition(),{stage,flash,power}=cue(age)
 const opening=mode==='exploded'
 // Move away from the nose before it slides out, and reassemble the
 // modules before the lens arrives at a close-up, even on a reversal.
 const travel=opening?ramp(.26,1.95,t-change):ramp(0,age>=0?.79:1.05,t-change)
 expansion=T.MathUtils.lerp(fromE,opening?1:0,travel)
 // A wheel event in the first frames must not strand the camera at
 // the prior macro lens while the separated modules move out of view.
 if(age>=0||opening&&(fly||expansion<1))gesture=false
 parts.forEach((p,i)=>p.position.copy(offsets[i]).multiplyScalar(expansion))
 // Turn the two end caps around their own local pivots to reveal the
 // front optics and the interior of the nozzle in the separated view.
 for(const [i,x,angle] of [[0,-10.95,.54],[7,11.42,-1.43]]){
  const part=parts[i],pivot=v(x)
  part.rotation.y=angle*ramp(.33,1,expansion)
  part.position.add(pivot).sub(pivot.clone().applyQuaternion(part.quaternion))
 }
 outer.update(t);inner.update(t);aft.update(t,expansion,env,power)
 const intensity=stage===0?.09+2.21*flash:.99+.36*Math.sin(t*2.35)
 optics(intensity);redGlow.material.uniforms.gain.value=.30*intensity;redGlow.scale.setScalar(.63+intensity*.32)
 blueGlow.material.uniforms.gain.value=.11+.56*power;blueGlow.scale.setScalar(1.45+1.45*power)
 beams.scale.y=.64+power*3.88;beams.position.x=12.57+beams.scale.y/2;beams.material.uniforms.intensity.value=.14+.89*power;beams.material.uniforms.t.value=t
 flood.intensity=power*6;alarm.intensity=env===2?4.8*(1+Math.sin(5*t)):0;nav.emissiveIntensity=env===2?2.4+2.2*Math.sin(5*t):.28
 for(const [mesh,base] of saved){
  const live=mesh.material as T.MeshStandardMaterial
  live.emissiveIntensity=base.emissiveIntensity
  live.emissive.copy(base.emissive)
 }
 world.updateMatrixWorld(true);place(age);camera.updateMatrixWorld()
 controls.enabled=age<0&&!(opening&&(fly||expansion<1))
 const reveal=opening?Math.min(ramp(.88,1,expansion),ramp(1.45,1.78,t-change)):0
 const area=hud.assemblyArea()
 if(manualAssembly&&area&&!hidden)keepInFrame(camera,controls.target,area)
 const nozzle=blueGlow.getWorldPosition(v()).project(camera)
 renderer.info.reset();cosmos(env,t,age,new T.Vector2((1+nozzle.x)/2,(1+nozzle.y)/2),expansion);renderer.render(scene,camera);finish()
 const pts=mode==='exploded'?anchors.map((q,i)=>screen(i===0||i===7?parts[i].localToWorld(q.clone()):local(q.clone().add(parts[i].position)))):[]
 hud.frame({mode,env,t,age,stage,held,reveal,manual,hidden,sound:sound.enabled,lens:index(),locked:focus>=0,selection:selected},camera,pts)
}
function bounds(group:T.Group):Box{
 let l=Infinity,r=-Infinity,top=-Infinity,bottom=Infinity
 const m=new T.Matrix4(),matrix=new T.Matrix4(),u=v()
 group.traverse(o=>{
  if(!(o instanceof T.InstancedMesh))return
  const geo=o.geometry;if(!geo.boundingBox)geo.computeBoundingBox();const b=geo.boundingBox!
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,m);matrix.multiplyMatrices(o.matrixWorld,m)
   for(let j=0;j<8;j++){u.set(j&1?b.max.x:b.min.x,j&2?b.max.y:b.min.y,j&4?b.max.z:b.min.z).applyMatrix4(matrix).project(camera)
    l=Math.min(l,u.x);r=Math.max(r,u.x);top=Math.max(top,u.y);bottom=Math.min(bottom,u.y)}
  }
 })
 return {x:(l+1)*W/2,y:(1-top)*H/2,w:(r-l)*W/2,h:(top-bottom)*H/2}
}
function metrics(){
 const box=parts.map(bounds),age=ignition(),gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
 const pixel=(obj:T.Object3D)=>{const p=screen(obj.getWorldPosition(v()));return {x:p.x,y:p.y,z:p.z}}
 let gap=Infinity
 for(let i=0;i<aft.ships.length;i++)for(let j=0;j<i;j++)gap=Math.min(gap,aft.ships[i].position.distanceTo(aft.ships[j].position))
 return {mode,environment:env,time:t,modeTime:t-start,paused,manualCamera:manual,subject:mode==='closeup'?shots[index()]:null,explosion:expansion,selectedPart:selected,
  uiHidden:hidden,audioEnabled:sound.enabled,ignitionTime:age,ignitionPaused:held,focusLocked:mode==='closeup'&&focus>=0,ignitionCue:{...cue(age),eyeScreen:pixel(redGlow),nozzleScreen:pixel(blueGlow)},
  followingShuttle:manual&&followShuttle&&mode==='closeup',camera:{position:camera.position.toArray(),target:controls.target.toArray(),fov:camera.fov},renderer:info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
  viewport:[W,H],drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,ships:aft.ships.length,minimumShipCenterDistanceKm:gap*.1,
  lifts:outer.cars.length,liftRadiiKm:outer.cars.map(car=>Math.hypot(car.position.y,car.position.z)*.1),rotationRadians:[parts[1].rotation.x,parts[2].rotation.x],
  ringAxialBounds:ranges,ringAxialGapKm:(ranges[1][0]+parts[2].position.x-ranges[0][1]-parts[1].position.x)*.1,
  nearPlaneContacts:probe(camera),componentBounds:box,labels:hud.metrics(box)}
}
type State={mode?:Mode,environment?:number|string,time?:number,paused?:boolean,modeTime?:number,focus?:string,ignitionTime?:number,selectedPart?:number,uiHidden?:boolean}
function setState(s:State={}){
 if(Number.isFinite(s.time))t=s.time!;paused=s.paused??true
 if(s.environment!==undefined){const e=typeof s.environment==='number'?s.environment:['jupiter','aurora','solar'].indexOf(s.environment);if([0,1,2].includes(e))atmosphere(e)}
 if(s.mode){go(s.mode,false);if(s.ignitionTime===undefined)cut()}
 if(Number.isFinite(s.modeTime))start=t-s.modeTime!
 if(s.focus!==undefined)focus=shots.indexOf(s.focus)
 if(mode==='exploded'&&Number.isInteger(s.selectedPart)&&s.selectedPart!>=-1&&s.selectedPart!<8)select(s.selectedPart!)
 if(s.uiHidden!==undefined)hidden=s.uiHidden
 if(s.ignitionTime!==undefined){held=false;if(s.ignitionTime<0)cut();else{go('panorama',false);ageStart=t-s.ignitionTime;atmosphere(0)}}
 last=performance.now();paint();return metrics()
}
function pose(s:{position:number[],target:number[],fov?:number}){
 manual=true;manualAssembly=false;followShuttle=false;fly=false;camera.position.fromArray(s.position);controls.target.fromArray(s.target);camera.fov=s.fov??32;camera.updateProjectionMatrix();controls.update();paint();return metrics()
}
Object.assign(window,{__setDioramaState:setState,__advanceSimulation:(seconds=1/60)=>{paused=true;t+=seconds;paint();return metrics()},__setCameraPose:pose,__getDioramaMetrics:metrics})
go('panorama',false);atmosphere(0);paint();last=performance.now()
function tick(now:number){if(!paused&&!held){const dt=Math.max(0,(now-last)/1000);t+=ignition()<0?Math.min(.09,dt):dt;paint()}last=now;requestAnimationFrame(tick)}
addEventListener('resize',paint);requestAnimationFrame(tick)
