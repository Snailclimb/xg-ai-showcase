import * as T from 'three'
export const tau=2*Math.PI
export const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const at=(x:number,r:number,a:number)=>v(x,r*Math.cos(a),r*Math.sin(a))
export const roll=(a:number)=>new T.Quaternion().setFromAxisAngle(v(1),a)
export const steel=(color:number,metalness=.58,roughness=.42)=>new T.MeshStandardMaterial({color,metalness,roughness})
export function light(color:number,power=1){const m=steel(color,.26,.27);m.emissive.set(color);m.emissiveIntensity=power;return m}
export const alloy=steel(0x75828a,.8,.36),graphite=steel(0x28343b,.67,.43),white=steel(0xd6dad6,.33,.41),carbon=steel(0x101920,.54,.53),bronze=steel(0xb38a5b,.74,.36),bright=steel(0xadbac1,.64,.29),oxide=steel(0xb3512e,.42,.46),frost=steel(0x44607a,.57,.3)
export const amber=light(0xffae56,1.75),warm=light(0xffdfac,1.55),cool=light(0x75dbff,1.62),nav=light(0xff3617,1.1)
let seed=6284
export function dice(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
export function map(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 draw(canvas.getContext('2d')!);const t=new T.CanvasTexture(canvas);t.anisotropy=8;t.colorSpace=T.SRGBColorSpace;return t
}
const hullMap=map(1024,512,c=>{
 c.fillStyle='#535d62';c.fillRect(0,0,1024,512)
 for(let i=0;i<8;i++)for(let j=0;j<4;j++){
  const x=128*i,y=128*j,n=183+Math.floor(dice()*47)
  c.fillStyle='rgb('+n+','+(n+4)+','+(n+3)+')';c.fillRect(x+1,y+1,126,126)
  c.strokeStyle='#79888b';c.lineWidth=1;c.strokeRect(x+6,y+6,116,116)
  for(const a of [10,115])for(const b of [10,115]){c.fillStyle='#5b6467';c.fillRect(x+a,y+b,3,3)}
  c.fillStyle='#687378';c.fillRect(x+19,y+12,26,2);c.fillRect(x+19,y+17,17,2)
  if(dice()>.78){c.fillStyle='#a54b2d';c.fillRect(x+87,y+15,23,8)}
  if(dice()>.72)for(let u=0;u<9;u++){c.fillStyle='#444e54';c.fillRect(x+70,y+58+u*6,33,3)}
 }
})
export const shell=steel(0xf9f7f2,.37,.45);shell.map=hullMap;shell.bumpMap=hullMap;shell.bumpScale=.006
const wrap=map(512,256,c=>{
 c.fillStyle='#c29350';c.fillRect(0,0,512,256)
 for(let i=0;i<6800;i++){let x=dice()*512,y=dice()*256;c.fillStyle=dice()>.45?'rgba(255,212,126,.24)':'rgba(82,35,10,.19)';c.beginPath();c.moveTo(x,y);c.lineTo(x+1+dice()*12,y-2-dice()*15);c.lineTo(x+6*dice(),y+8*dice());c.fill()}
})
export const foil=steel(0xffedc4,.82,.34);foil.map=wrap;foil.bumpMap=wrap;foil.bumpScale=.032
export function decal(label:string,sub:string,dark=false){
 const t=map(1024,256,c=>{c.fillStyle=dark?'#141a20':'#d1d0c4';c.fillRect(0,0,1024,256);c.fillStyle='#b45834';c.fillRect(20,20,18,216);c.fillStyle=dark?'#eeeadd':'#222d33';c.font='bold 127px Helvetica';c.fillText(label,66,147,908);c.font='42px Menlo';c.fillText(sub,71,211,850)})
 const m=steel(0xffffff,.24,.54);m.map=t;return m
}
const xAxis=v(1),yAxis=v(0,1),unit=v(1,1,1)
const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,36,24),rod=new T.CylinderGeometry(1,1,1,8),panel=new T.PlaneGeometry()
const cache=new Map<string,T.BufferGeometry>()
function cached(id:string,fn:()=>T.BufferGeometry){if(!cache.has(id))cache.set(id,fn());return cache.get(id)!}
export class Batch{
 bins=new Map<string,{geometry:T.BufferGeometry,mat:T.Material,poses:T.Matrix4[]}>()
 constructor(public root:T.Group){}
 put(geometry:T.BufferGeometry,mat:T.Material,p:T.Vector3,s=unit,q=new T.Quaternion()){
  let k=geometry.uuid+mat.uuid;if(!this.bins.has(k))this.bins.set(k,{geometry,mat,poses:[]})
  this.bins.get(k)!.poses.push(new T.Matrix4().compose(p,q,s))
 }
 box(p:T.Vector3,s:T.Vector3,m:T.Material,q?:T.Quaternion){this.put(cube,m,p,s,q)}
 block(x:number,r:number,a:number,dx:number,dr:number,dw:number,m:T.Material){this.box(at(x,r,a),v(dx,dr,dw),m,roll(a))}
 ball(p:T.Vector3,s:T.Vector3,m:T.Material){this.put(sphere,m,p,s)}
 plate(p:T.Vector3,w:number,h:number,m:T.Material,q=new T.Quaternion().setFromAxisAngle(yAxis,-Math.PI/2)){this.put(panel,m,p,v(w,h,1),q)}
 beam(a:T.Vector3,b:T.Vector3,r:number,m:T.Material){let d=b.clone().sub(a);this.put(rod,m,a.clone().lerp(b,.5),v(r,d.length(),r),new T.Quaternion().setFromUnitVectors(yAxis,d.normalize()))}
 // Revolved cross section. Points in (axial, radial) space. Winding is
 // selected per face to preserve the inner walls of the open bearings.
 lathe(points:number[][],m:T.Material,n=72,from=0,arc=tau){
  const id=JSON.stringify([points,n,arc])
  const geo=cached(id,()=>{
   const positions:number[]=[],uv:number[]=[],idx:number[]=[]
   for(let k=0;k<points.length-1;k++){
    const [x,r]=points[k],[x2,r2]=points[k+1];let base=positions.length/3
    for(let i=0;i<=n;i++){let a=i/n*arc;positions.push(...at(x,r,a).toArray(),...at(x2,r2,a).toArray());uv.push(i/n,0,i/n,1)
     if(i<n){let j=base+2*i;idx.push(j,j+2,j+1,j+2,j+3,j+1)}}
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g
  });this.put(geo,m,v(),unit,roll(from))
 }
 tube(x0:number,x1:number,r:number,inner:number,m:T.Material,bevel=.025,n=72){
  const b=Math.min(bevel,(x1-x0)*.35,(r-inner)*.37)
  this.lathe([[x0,inner],[x0,r-b],[x0+b,r],[x1-b,r],[x1,r-b],[x1,inner],[x0,inner]],m,n)
 }
 shaft(x0:number,x1:number,r:number,m:T.Material,r2=r,n=48){
  const g=cached('ax'+n+':'+r2/r,()=>new T.CylinderGeometry(r2/r,1,1,n))
  this.put(g,m,v((x0+x1)/2),v(r,x1-x0,r),new T.Quaternion().setFromUnitVectors(yAxis,xAxis))
 }
 hoop(x:number,r:number,w:number,m:T.Material){
  const g=cached('ring'+r+':'+w,()=>new T.TorusGeometry(r,w,8,128).rotateY(Math.PI/2))
  this.put(g,m,v(x))
 }
 bake(){
  for(const {geometry,mat,poses} of this.bins.values()){
   const mesh=new T.InstancedMesh(geometry,mat,poses.length);poses.forEach((t,i)=>mesh.setMatrixAt(i,t))
   mesh.computeBoundingBox();mesh.computeBoundingSphere();mesh.castShadow=mesh.receiveShadow=true
   this.root.add(mesh)
  }
 }
}
