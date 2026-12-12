import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const tau=2*Math.PI
const spin=(a:number)=>new T.Quaternion().setFromAxisAngle(v(1),a)
const radial=(x:number,r:number,a:number)=>v(x,Math.cos(a)*r,Math.sin(a)*r)
const plate=new T.BoxGeometry(1,1,1)
const bead=new T.SphereGeometry(1,14,10)
const unit=v(1,1,1)
const up=v(0,1,0)
const cylinders=new Map<string,T.BufferGeometry>()
type Piece={g:T.BufferGeometry,m:T.Material,tr:T.Matrix4}
type Paint=T.MeshStandardMaterial
function metal(color:number,metalness=.56,roughness=.44){
 return new T.MeshStandardMaterial({color,metalness,roughness})
}

// A part uses one instanced draw per geometry/material pair. For the much
// smaller craft, merge the painted shell once, then clone the two draw calls.
class Assembly{
 pieces:Piece[]=[]
 add(g:T.BufferGeometry,m:T.Material,p:T.Vector3,s=unit,q=new T.Quaternion()){
  this.pieces.push({g,m,tr:new T.Matrix4().compose(p,q,s)})
 }
 box(m:T.Material,p:T.Vector3,x:number,y:number,z:number,q?:T.Quaternion){
  this.add(plate,m,p,v(x,y,z),q)
 }
 band(m:T.Material,x:number,r:number,a:number,dx:number,dr:number,dt:number){
  this.box(m,radial(x,r,a),dx,dr,dt,spin(a))
 }
 tube(m:T.Material,start:T.Vector3,end:T.Vector3,bottom:number,top=bottom,sides=12){
  const d=end.clone().sub(start),key=[top/bottom,sides].join('/')
  if(!cylinders.has(key))cylinders.set(key,new T.CylinderGeometry(top/bottom,1,1,sides))
  this.add(cylinders.get(key)!,m,start.clone().lerp(end,.5),v(bottom,d.length(),bottom),new T.Quaternion().setFromUnitVectors(up,d.normalize()))
 }
 axial(m:T.Material,x0:number,x1:number,r:number,r1=r,n=48){
  this.tube(m,v(x0),v(x1),r,r1,n)
 }
 finish(group:T.Group){
  const batches=new Map<string,Piece[]>()
  for(const p of this.pieces){
   const key=p.g.uuid+p.m.uuid
   if(!batches.has(key))batches.set(key,[])
   batches.get(key)!.push(p)
  }
  for(const b of batches.values()){
   const mesh=new T.InstancedMesh(b[0].g,b[0].m,b.length)
   b.forEach((p,i)=>mesh.setMatrixAt(i,p.tr))
   mesh.computeBoundingSphere()
   mesh.castShadow=mesh.receiveShadow=true
   group.add(mesh)
  }
 }
 prototype(glowing:Set<T.Material>){
  const group=new T.Group()
  for(const luminous of [false,true]){
   const geos=this.pieces.filter(p=>glowing.has(p.m)===luminous).map(({g,m,tr})=>{
    const geo=(g.index?g.toNonIndexed():g.clone()).applyMatrix4(tr)
    const color=(m as Paint).color,arr=new Float32Array(geo.attributes.position.count*3)
    for(let i=0;i<arr.length;i+=3)color.toArray(arr,i)
    geo.setAttribute('color',new T.BufferAttribute(arr,3))
    geo.deleteAttribute('uv')
    return geo
   })
   const material=luminous?new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}):new T.MeshStandardMaterial({vertexColors:true,metalness:.34,roughness:.42})
   const mesh=new T.Mesh(mergeGeometries(geos),material)
   mesh.castShadow=mesh.receiveShadow=!luminous
   group.add(mesh)
   geos.forEach(g=>g.dispose())
  }
  return group
 }
}

function photovoltaic(){
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=768
 const c=canvas.getContext('2d')!
 c.fillStyle='#485971';c.fillRect(0,0,512,768)
 for(let j=0;j<12;j++)for(let i=0;i<8;i++){
  const x=i*64,y=j*64,b=.5+.5*Math.sin(53*i+97*j)
  c.fillStyle='rgb('+Math.floor(10+6*b)+','+Math.floor(30+16*b)+','+Math.floor(75+36*b)+')'
  c.fillRect(x+1,y+1,62,62)
  c.fillStyle='#95bbdc33'
  for(let z=0;z<11;z++)c.fillRect(x+4+z*5.5,y+3,.85,58)
  c.fillStyle='#c0ad8e94'
  for(const z of [15,47])c.fillRect(x+1,y+z,62,1)
 }
 c.fillStyle='#c1aa84'
 for(let i=0;i<=8;i+=4)c.fillRect(i*64-1,0,2,768)
 for(let j=0;j<=12;j+=4)c.fillRect(0,j*64-1,512,2)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return new T.MeshStandardMaterial({map,color:0x99c5ff,metalness:.28,roughness:.49,emissive:0x406aaf,emissiveMap:map,emissiveIntensity:.5})
}

export function service(parts:T.Group[]){
 const ceramic=metal(0xd8d8ca,.25,.49),white=metal(0xa6b4bc,.43),graphite=metal(0x1d2632,.71),black=metal(0x08101a,.29),
 ti=metal(0x75838f,.74),bronze=metal(0xbc8950,.75),gold=metal(0xe5a954,.81),visor=metal(0x30668b,.65,.18)
 const lit=(col:number,n:number)=>new T.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:n,roughness:.28})
 const cyan=lit(0x8de4fd,1.06),beacon=lit(0xfc5224,.9),warm=lit(0xffc882,1.2)
 const dock=new Assembly()
 dock.axial(graphite,2.46,4.31,.76,.76,16)
 dock.axial(ceramic,2.61,4.10,.81,.81,16)
 for(const x of [2.49,2.72,3.88,4.12]){
  dock.axial(ti,x,x+.084,.848,.848,24)
  dock.axial(bronze,x+.085,x+.118,.821)
 }
 for(let i=0;i<4;i++){
  const a=Math.PI/4+i*Math.PI/2,pt=(r:number,dx=0,w=0)=>radial(3.36+dx,r,a).add(v(0,-w*Math.sin(a),w*Math.cos(a)))
  dock.tube(ti,pt(.62),pt(1.09),.579,.434,12)
  dock.tube(ceramic,pt(1.09),pt(1.88),.43,.43,12)
  for(const r of [1.14,1.72,1.84])dock.tube(graphite,pt(r),pt(r+.049),.45,.45,16)
  dock.tube(ti,pt(1.88),pt(2.07),.44,.54,24)
  dock.tube(white,pt(2.07),pt(2.14),.542,.542,28)
  dock.tube(graphite,pt(2.141),pt(2.17),.463,.463,28)
  dock.tube(bronze,pt(2.171),pt(2.185),.362,.362,28)
  dock.tube(black,pt(2.186),pt(2.193),.33,.33,28)
  for(const s of [-1,1]){
   dock.tube(ti,pt(.71,.65*s),pt(1.66,.39*s),.058)
   dock.tube(bronze,pt(.79,.35*s,-.31),pt(1.89,.29*s,-.31),.037)
   dock.box(graphite,pt(1.42,.412*s),.06,.30,.25,spin(a))
   for(let q=-1;q<=1;q++)dock.box(cyan,pt(1.42+.077*q,.447*s),.019,.035,.18,spin(a))
   for(const side of [-1,1])dock.add(bead,beacon,pt(2.12,.36*s,.34*side),v(.052,.048,.052))
  }
  for(let j=0;j<12;j++){
   const phi=tau*j/12,r=.412
   dock.add(bead,j%3===0?cyan:ti,pt(2.172,Math.cos(phi)*r,Math.sin(phi)*r),v(.029,.026,.029))
  }
  dock.band(graphite,3.38,.797,i*Math.PI/2,.81,.16,.41)
  dock.band(white,3.43,.88,i*Math.PI/2,.63,.09,.37)
  for(let j=0;j<6;j++)dock.band(graphite,3.19+.092*j,.935,i*Math.PI/2,.042,.013,.255)
 }
 dock.finish(parts[4])

 const sails=new Assembly(),cell=photovoltaic(),baseAngle=Math.PI/2+.658
 sails.axial(ti,4.68,8.55,.58,.58,12)
 for(let b=0;b<4;b++){
  const x=5.15+b*.967
  sails.axial(white,x-.23,x+.23,.69,.69,16)
  sails.axial(graphite,x-.085,x+.085,.735,.735,16)
  for(const s of [0,1]){
   const a=baseAngle+Math.PI*s,pt=(r:number,dx=0,w=0)=>radial(x+dx,r,a).add(v(0,-w*Math.sin(a),w*Math.cos(a)))
   sails.tube(bronze,pt(.63),pt(1.22),.115)
   sails.tube(graphite,pt(.82),pt(1.03),.165)
   for(const d of [-1,1])sails.tube(ti,pt(.87),pt(1.24,.41*d),.034)
   for(let j=0;j<4;j++){
    const r=1.77+j*1.145
    sails.band(graphite,x,r,a,.887,1.121,.068)
    // Side faces of the box carry the grid, on both faces of every leaf.
    sails.band(cell,x,r,a,.836,1.067,.081)
    for(const d of [-1,1]){
     sails.band(ti,x+d*.436,r,a,.023,1.116,.092)
     sails.band(bronze,x,r+d*.545,a,.869,.019,.088)
    }
    if(j<3)sails.tube(gold,pt(r+.571,-.22),pt(r+.571,.22),.041)
   }
  }
 }
 sails.finish(parts[5])

 const fin=new Assembly(),surf=lit(0x9f331a,.31),coils=lit(0xde5221,.45)
 const tip=new T.Shape()
 tip.moveTo(8.73,.72);tip.lineTo(9.21,1.69);tip.lineTo(9.72,2.62)
 tip.lineTo(11.44,3.04);tip.lineTo(11.29,1.18);tip.lineTo(10.96,.77);tip.closePath()
 const vane=new T.ExtrudeGeometry(tip,{depth:.08,bevelEnabled:false}).translate(0,0,-.04)
 fin.axial(graphite,8.63,10.34,.68,.75,20)
 for(let i=0;i<6;i++){
  const a=i*tau/6+.22,pt=(x:number,r:number,w=0)=>radial(x,r,a).add(v(0,-Math.sin(a)*w,Math.cos(a)*w))
  fin.add(vane,surf,v(),unit,spin(a))
  fin.tube(ti,pt(8.71,.72),pt(9.72,2.62),.047)
  fin.tube(bronze,pt(9.72,2.62),pt(11.44,3.04),.046)
  fin.tube(ti,pt(11.44,3.04),pt(11.29,1.18),.043)
  fin.tube(graphite,pt(9.06,.87),pt(10.84,.91),.145)
  for(const s of [-1,1]){
   for(let j=0;j<17;j++){
    const u=j/16,w=.047*s,x1=8.94+2.22*u,x2=9.78+1.59*u
    fin.tube(j%4===0?bronze:coils,pt(x1,.98+.14*u,w),pt(x2,2.582+.387*u,w),.023, .023,6)
   }
   for(const k of [0,.5,1]){
    const x=9.09+2*k,xx=9.87+1.41*k
    fin.tube(graphite,pt(x,1.03,.071*s),pt(xx,2.62+.36*k,.071*s),.028)
   }
  }
 }
 fin.finish(parts[6])

 const motor=new Assembly(),throat=lit(0x47788a,.37),rim=lit(0x60aebe,.55)
 motor.axial(white,10.21,10.74,.80,.96,24)
 motor.axial(graphite,10.74,11.28,.96,.706,24)
 motor.axial(ti,11.28,11.5,.765)
 motor.axial(graphite,11.5,12.29,.76,1.08)
 motor.axial(ti,12.29,12.47,1.09)
 motor.axial(graphite,12.47,12.5,1.032)
 for(let i=0;i<36;i++){
  const a=tau*i/36
  motor.tube(i%3===0?bronze:ti,radial(11.48,.756,a),radial(12.36,1.09,a),.039,.044,7)
  motor.band(i%3===0?bronze:graphite,12.38,1.079,a,.164,.057,.085)
  motor.band(i%6===0?cyan:ti,12.502,.979,a,.009,.069,.031)
 }
 motor.axial(rim,12.501,12.508,.902)
 motor.axial(graphite,12.509,12.515,.836)
 motor.axial(ti,12.516,12.521,.78)
 motor.axial(black,12.522,12.527,.714)
 motor.axial(throat,12.528,12.532,.65)
 motor.axial(black,12.533,12.536,.573)
 const shader=new T.ShaderMaterial({uniforms:{power:{value:0},t:{value:0}},
  vertexShader:'varying vec2 pos; void main(){pos=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
  fragmentShader:`
    varying vec2 pos;uniform float t,power;
    void main(){
     float r=length(pos),angle=atan(pos.y,pos.x);
     float rays=.5+.5*sin(23.*angle+7.*r-2.*t);
     float ridges=.5+.5*cos(38.*r-2.3*t);
     float ring=exp(-abs(r-.77)*42.);
     float core=pow(1.-clamp(r,0.,1.),1.1);
     vec3 col=vec3(.025,.086,.123)+vec3(.01,.05,.08)*ridges;
     col+=vec3(.017,.19,.26)*ring;
     col+=power*(mix(vec3(.035,.37,.56),vec3(.78,.94,.99),core)*(.78+.14*rays+.08*ridges)+vec3(.054,.14,.16)*ring);
     gl_FragColor=vec4(col,1.);
    }`})
 motor.add(new T.CircleGeometry(.565,64),shader,v(12.54),unit,new T.Quaternion().setFromAxisAngle(v(0,1),Math.PI/2))
 motor.finish(parts[7])

 const fleet=new T.Group()
 fleet.name='Orbital ferries and tugs';parts[4].add(fleet)
 const prototypes=[false,true].map(tug=>{
  const a=new Assembly()
  a.axial(ceramic,-.274,.165,.118,.139,10);a.axial(white,.165,.321,.139,.071,10)
  a.axial(graphite,.321,.389,.071,.042,10)
  a.axial(graphite,-.341,-.274,.105,.121,10)
  a.axial(cyan,-.35,-.342,.078,.078,10)
  // A cockpit gasket, segmented pressure hull and manoeuvring nacelles.
  a.add(bead,graphite,v(.146,.087,0),v(.159,.063,.104))
  a.add(bead,visor,v(.151,.097,0),v(.145,.062,.089))
  a.axial(graphite,-.269,-.231,.122,.124,12)
  a.axial(white,-.257,-.243,.124,.125,12)
  a.axial(ti,-.092,-.075,.129,.13,10)
  a.axial(graphite,.295,.309,.087,.081,10)
  a.axial(bronze,.31,.319,.081,.078,10)
  for(const z of [-1,1]){
   a.tube(ti,v(.146,.155,0),v(.158,.116,z*.09),.006,.004,5)
   a.box(graphite,v(-.154,.044,z*.115),.124,.049,.011)
   for(let k=0;k<5;k++)a.box(white,v(-.201+.022*k,.047,z*.122),.009,.037,.006)
   a.box(white,v(.094,.003,z*.134),.077,.045,.006)
   a.box(bronze,v(.094,.004,z*.138),.059,.008,.003)
  }
  a.box(bronze,v(-.045,.113,0),.052,.018,.147)
  if(tug){
   a.box(ti,v(-.134,.117,0),.30,.089,.245)
   a.box(gold,v(-.135,.178,0),.27,.061,.203)
   for(const x of [-.21,-.062])a.box(graphite,v(x,.211,0),.018,.012,.218)
  }else{
   a.box(graphite,v(-.217,.145,0),.117,.126,.027)
   a.box(white,v(-.234,.209,0),.088,.029,.035)
  }
  for(const s of [-1,1]){
   const z=s*(tug?.19:.255)
   const sh=new T.Shape()
   sh.moveTo(-.23,.07*s);sh.lineTo(-.231,z);sh.lineTo(-.116,z);sh.lineTo(.19,.078*s);sh.closePath()
   const g=new T.ExtrudeGeometry(sh,{depth:.034,bevelEnabled:false}).rotateX(Math.PI/2)
   a.add(g,white,v(0,.013,0))
   a.tube(ti,v(-.27,0,z),v(.018,0,z),.059,.045,9)
   a.tube(graphite,v(-.314,0,z),v(-.221,0,z),.066,.057,9)
   a.tube(bronze,v(-.292,0,z),v(-.278,0,z),.066,.065,9)
   a.tube(graphite,v(-.105,0,z),v(-.082,0,z),.054,.053,9)
   a.tube(white,v(.018,0,z),v(.058,0,z),.045,.019,9)
   a.tube(black,v(.057,0,z),v(.061,0,z),.019,.016,9)
   a.tube(cyan,v(-.32,0,z),v(-.315,0,z),.052,.052,9)
   a.add(bead,s>0?beacon:warm,v(-.095,.05,z),v(.019,.015,.015))
   for(let j=0;j<3;j++)a.box(visor,v(.023-.064*j,.027,.12*s),.044,.038,.014)
  }
  return a.prototype(new Set([beacon,cyan,warm]))
 })
 const ships=Array.from({length:16},(_,i)=>{
  const tug=i%3===2,ship=prototypes[Number(tug)].clone()
  ship.name=(tug?'Tug ':'Shuttle ')+String(i+1).padStart(2,'0')
  fleet.add(ship)
  return ship
 })
 // There are four tracks with one quarter-cycle between consecutive craft.
 // The aft turn only begins beyond the solar array's outer tips.
 function position(i:number,time:number){
  const port=i%4,a=Math.PI/4+port*Math.PI/2,u=time*(.061+port*.003)+port*.77+Math.floor(i/4)*Math.PI/2-.92
  const sn=Math.sin(u),away=1-Math.cos(u),radius=2.86+2.48*away
  const tangent=1.12*sn+.18*away
  const x=3.36+.65*sn+3.5*Math.max(0,away-1.19)**2
  return radial(x,radius,a).add(v(0,-Math.sin(a)*tangent,Math.cos(a)*tangent))
 }
 const localX=v(1),localUp=v(0,1)
 function update(time:number,separation:number,env:number,power:number){
  const heat=env===2?1:.09+.16*power
  surf.emissiveIntensity=.157+.82*heat;coils.emissiveIntensity=.25+.98*heat
  rim.emissiveIntensity=.19+power*.94;throat.emissiveIntensity=.18+power*1.28
  shader.uniforms.power.value=power;shader.uniforms.t.value=time
  beacon.emissiveIntensity=.53+(env===2?2.55:.62)*(.5+.5*Math.sin(5*time))
  const k=1-T.MathUtils.smoothstep(separation,.03,.49)
  fleet.visible=k>.005
  if(!fleet.visible)return
  ships.forEach((s,i)=>{
   const here=position(i,time),forward=position(i,time+.022).sub(here).normalize()
   const right=forward.clone().cross(localUp)
   if(right.lengthSq()<1e-5)right.copy(localX)
   right.normalize()
   s.position.copy(here)
   s.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(forward,right.clone().cross(forward),right))
   s.scale.setScalar(k*(i%3===2?1.10:.98))
  })
 }
 update(0,0,0,0)
 return {ships,update,chase:(time:number)=>position(0,time)}
}
