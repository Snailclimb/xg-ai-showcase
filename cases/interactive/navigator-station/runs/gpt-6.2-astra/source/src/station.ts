import * as T from 'three';
import {burnCue} from './ignition';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), PI=Math.PI, TAU=2*PI;
export const partNames=[['指令舱','COMMAND DECK'],['外重力环','HABITAT RING'],['内休眠环','CRYO RING'],['主桁架与燃料舱','TRUSS & FUEL'],['四向停泊舱','DOCKING PORTS'],['太阳能帆板','SOLAR ARRAYS'],['散热翼','THERMAL FINS'],['聚变推进器','FUSION DRIVE']];
function mat(color:number,metalness=.5,roughness=.42){return new T.MeshStandardMaterial({color,metalness,roughness})}
function emit(color:number,n:number){return new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:n,metalness:.24,roughness:.29})}
let seed=13; const rand=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
function texture(draw:(c:CanvasRenderingContext2D)=>void,w=512,h=256){let e=document.createElement('canvas');e.width=w;e.height=h;let c=e.getContext('2d')!;draw(c);let t=new T.CanvasTexture(e);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function materialMap(t:T.Texture,m:number,r:number){return new T.MeshStandardMaterial({map:t,metalness:m,roughness:r})}
const skin=materialMap(texture(c=>{
c.fillStyle='#cbd1cf';c.fillRect(0,0,512,256);
for(let y=0;y<4;y++)for(let x=0;x<8;x++){let k=Math.floor(178+rand()*55);c.fillStyle='rgb('+k+','+(k+2)+','+k+')';c.fillRect(x*64+1,y*64+1,62,62);c.fillStyle='#797f80';for(let a of [4,58])for(let b of [4,58])c.fillRect(x*64+a,y*64+b,1.5,1.5);if(rand()>.6){c.fillStyle='#a57943';c.fillRect(x*64+4,y*64+49,17,3)}}
}),.36,.54);
const foil=materialMap(texture(c=>{c.fillStyle='#b78542';c.fillRect(0,0,512,256);for(let i=0;i<9500;i++){let x=rand()*512,y=rand()*256,v=rand();c.fillStyle=v>.5?'rgba(255,212,120,.22)':'rgba(75,42,16,.19)';c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*14,y-8*rand());c.lineTo(x+rand()*6,y+rand()*12);c.fill()}}),.83,.31);
foil.bumpMap=foil.map;foil.bumpScale=.034;skin.bumpMap=skin.map;skin.bumpScale=.009;
const solar=materialMap(texture(c=>{c.fillStyle='#7b8792';c.fillRect(0,0,512,256);for(let x=0;x<16;x++)for(let y=0;y<8;y++){let k=rand()*25;c.fillStyle='rgb('+Math.floor(17+k/3)+','+Math.floor(34+k/2)+','+Math.floor(60+k)+')';c.fillRect(x*32+1,y*32+1,30,30);c.fillStyle='#b1a37f77';for(let i=0;i<5;i++)c.fillRect(x*32+3,y*32+3+i*6,26,0.7)}}),.54,.32);
solar.color.setRGB(.39,.54,.86);solar.roughness=.47;
const white=mat(0xcad1d0,.33),light=mat(0xadb8bc,.5),gun=mat(0x29323a,.66),steel=mat(0x758389,.72),black=mat(0x141b21,.48),brass=mat(0xb59769,.68),gold=mat(0xd5ad68,.78),amber=emit(0xffb257,1.7),ice=emit(0x95deff,1.25),darkIce=mat(0x40738c,.55),red=emit(0xf52114,1.4),hot=emit(0xbc431e,.35),noz=emit(0x96dbec,1.0);
noz.emissiveMap=texture(c=>{const size=512;c.fillStyle='#90999e';c.fillRect(0,0,size,size);c.translate(256,256);for(const r of [166,183,208,235,249]){c.strokeStyle='#52636a';c.lineWidth=r===235?5:3;c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()}for(let i=0;i<36;i++){c.save();c.rotate(i*TAU/36);c.fillStyle='#35484f';c.fillRect(181,-2,65,4);c.fillStyle='#d9ebed';c.fillRect(199,5,30,3);c.restore()}},512,512);
const boxG=new T.BoxGeometry(),ballG=new T.SphereGeometry(1,24,16),cylG=new T.CylinderGeometry(1,1,1,20),barG=new T.CylinderGeometry(1,1,1,7);
const geoCache=new Map<string,T.BufferGeometry>();function geo(key:string,fn:()=>T.BufferGeometry){if(!geoCache.has(key))geoCache.set(key,fn());return geoCache.get(key)!}
const fromY=(d:T.Vector3)=>new T.Quaternion().setFromUnitVectors(V(0,1,0),d.clone().normalize());
class Kit{
 buckets=new Map<string,{g:T.BufferGeometry,m:T.Material,ts:T.Matrix4[]}>();constructor(public root:T.Object3D){}
 put(g:T.BufferGeometry,m:T.Material,p:T.Vector3,s:T.Vector3,q=new T.Quaternion()){let k=g.uuid+m.uuid;if(!this.buckets.has(k))this.buckets.set(k,{g,m,ts:[]});this.buckets.get(k)!.ts.push(new T.Matrix4().compose(p,q,s))}
 box(p:T.Vector3,s:T.Vector3,m:T.Material,q?:T.Quaternion){this.put(boxG,m,p,s,q)}
 ball(p:T.Vector3,s:T.Vector3,m:T.Material){this.put(ballG,m,p,s)}
 beam(a:T.Vector3,b:T.Vector3,r:number,m:T.Material){this.put(barG,m,a.clone().lerp(b,.5),V(r,a.distanceTo(b),r),fromY(b.clone().sub(a)))}
 cylinder(a:T.Vector3,b:T.Vector3,r:number,m:T.Material,rEnd=r,n=40){const g=geo('c'+rEnd/r+','+n,()=>new T.CylinderGeometry(rEnd/r,1,1,n));this.put(g,m,a.clone().lerp(b,.5),V(r,a.distanceTo(b),r),fromY(b.clone().sub(a)))}
 ax(a:number,b:number,r:number,m:T.Material,re=r,n=40){this.cylinder(V(a),V(b),r,m,re,n)}
 finish(){for(const {g,m,ts} of this.buckets.values()){const o=new T.InstancedMesh(g,m,ts.length);ts.forEach((t,i)=>o.setMatrixAt(i,t));o.computeBoundingSphere();this.root.add(o)}}
}
const polar=(x:number,r:number,a:number)=>V(x,r*Math.cos(a),r*Math.sin(a));
const rot=(a:number)=>new T.Quaternion().setFromAxisAngle(V(1,0,0),a);
function bearing(k:Kit,x:number,end:number,R:number,m:T.Material){let r=.81;let d=end-x;let g=geo('bearing'+d+','+R,()=>new T.LatheGeometry([new T.Vector2(r,-d/2),new T.Vector2(R-.035,-d/2),new T.Vector2(R,-d/2+.025),new T.Vector2(R,d/2-.025),new T.Vector2(R-.035,d/2),new T.Vector2(r,d/2),new T.Vector2(r,-d/2)],64));k.put(g,m,V((x+end)/2),V(1,1,1),fromY(V(1)))}
function radialBox(k:Kit,x:number,r:number,a:number,l:number,h:number,w:number,m:T.Material){k.box(polar(x,r,a),V(l,h,w),m,rot(a))}
function badge(k:Kit,txt:string,p:T.Vector3,w:number,h:number,q:T.Quaternion){let t=texture(c=>{c.fillStyle='#d5d6c9';c.fillRect(0,0,512,160);c.fillStyle='#262e31';c.fillRect(12,16,6,125);c.font='bold 64px Helvetica';c.fillText(txt,32,87);c.font='22px Menlo';c.fillText('UEG  /  FLIGHT SYSTEMS',34,130)},512,160);k.put(new T.PlaneGeometry(1,1),materialMap(t,.14,.55),p,V(w,h,1),q)}
export function station(){
 const root=new T.Group(),parts=partNames.map(()=>{let g=new T.Group();root.add(g);return g}),off=[V(-8),V(-3.2,1.6),V(.15,1.4),V(.6,-7.3),V(2.8,.9),V(4.5,2.1),V(7.2,1),V(10)],ks=parts.map(g=>new Kit(g));
 const [cmd,outer,inner,main,dock,panel,fin,engine]=ks;
 // The structural spine, exposed square lattice and insulated pressure vessels.
 main.ax(-9.65,10.7,.31,gun);for(let i=0;i<26;i++){
 let x=-9.65+i*.78;for(let j=0;j<4;j++){let a=PI*.25+j*PI/2,r=.58;main.beam(polar(x,r,a),polar(x+.78,r,a),.061,light);main.beam(polar(x,r,a),polar(x,r,a+PI/2),.045,steel);main.beam(polar(x,r,a),polar(x+.78,r,a+PI/2),.034,steel)}
 if(i%6===0)main.ax(x,x+.12,.65,gun, .65,8)}
 for(let x of [-8.6,-1.7,1.3,5.1,8.45]){main.ax(x-.65,x+.65,.69,skin);for(let d of [-.58,.47])main.ax(x+d,x+d+.09,.72,steel)}
 for(let x of [-7.55,-5.95])for(let j=0;j<4;j++){let a=PI/4+j*PI/2,p=polar(x,1.02,a);main.ball(p,V(.71,.645,.645),foil);main.cylinder(p.clone().add(V(-.08)),p.clone().add(V(.08)),.65,brass);main.beam(polar(x-.8,.52,a),polar(x,1.4,a),.05,steel)}
 for(let x of [-8.65,-1.6,5.03,8.5])for(let j=0;j<8;j++){let a=j*TAU/8;radialBox(main,x,.685,a,.68,.055,.27,light);for(let h=0;h<6;h++)radialBox(main,x-.23+h*.085,.721,a,.034,.02,.21,gun)}
 // Tapered command module, layered gimbal and front-facing lens.
 cmd.ax(-11.55,-10.85,.97,skin,1.25,12);cmd.ax(-10.85,-9.63,1.25,skin,.76,12);cmd.ax(-9.69,-9.43,.78,steel);
 for(let i=0;i<12;i++){let a=TAU*i/12;radialBox(cmd,-10.9,1.17,a,.63,.09,.39,black);radialBox(cmd,-10.92,1.23,a,.44,.035,.28,darkIce);radialBox(cmd,-10.55,1.13,a,.045,.055,.32,brass);cmd.beam(polar(-11.5,.92,a),polar(-10.88,1.24,a),.035,light)}
 cmd.ax(-11.64,-11.54,.99,gun);cmd.ax(-11.82,-11.62,.83,white,.95,12);cmd.ax(-11.96,-11.81,.67,brass,.75);cmd.ax(-12.10,-11.95,.61,gun,.67);cmd.ax(-12.21,-12.09,.49,steel,.52);cmd.ax(-12.25,-12.2,.44,black);
 for(let i=0;i<16;i++){let a=i*TAU/16;cmd.cylinder(polar(-12.115,.575,a),polar(-12.142,.575,a),.028,brass,.028,6);radialBox(cmd,-12.258,.373,a,.018,.065,.019,steel)}
 const optics=new T.ShaderMaterial({uniforms:{pulse:{value:1}},vertexShader:'varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',fragmentShader:`
 varying vec3 p;uniform float pulse;
 void main(){float r=length(p.yz),a=atan(p.y,p.z);
 float iris=(.5+.5*sin(a*61.+r*10.))*(.52+.48*sin(a*37.-r*18.));
 float aperture=1.-smoothstep(.22,.265,r);
 float ring=exp(-abs(r-.30)*53.)+.42*exp(-abs(r-.65)*78.)+.19*exp(-abs(r-.84)*120.);
 vec3 c=mix(vec3(.073,.010,.012),vec3(.40,.038,.018),pow(1.-r,.7)) + vec3(.28,.037,.015)*iris*(1.-r);
 c+=vec3(.72,.092,.029)*(aperture+.70*ring)*pulse;
 c+=vec3(.77,.41,.19)*exp(-dot(p.yz-vec2(.06,.07),p.yz-vec2(.06,.07))*89.)*pulse;
 float ref=exp(-dot((p.yz-vec2(.48,.28))*vec2(11.,4.),(p.yz-vec2(.48,.28))*vec2(11.,4.)));
 gl_FragColor=vec4(c+vec3(.56,.43,.38)*ref,1.);}`});
 cmd.ball(V(-12.285),V(.15,.33,.33),optics);
 for(let h=0;h<4;h++){let x=-12.19+h*.039;cmd.ax(x,x+.014,.522+h*.021,gun)}
 for(let i=0;i<32;i++){let a=i*TAU/32;radialBox(cmd,-11.974,.67,a,.185,.036,.031,black)}
 const plateQ=new T.Quaternion().setFromAxisAngle(V(0,1,0),-PI/2);
 cmd.box(V(-12.06,-.714,0),V(.095,.20,.73),gun);badge(cmd,'MOSS  550W',V(-12.110,-.714,0),.70,.182,plateQ);
 for(let j=0;j<12;j++){let a=j*TAU/12;
 for(let i=0;i<6;i++)radialBox(cmd,-10.42+i*.06,1.099-i*.022,a,.026,.064,.25,gun);
 cmd.beam(polar(-11.79,.84,a),polar(-11.57,.97,a),.028,brass);
 }
 for(let a of [1.1,4.24]){cmd.beam(polar(-10.1,.9,a),polar(-10.4,1.72,a),.047,light);cmd.beam(polar(-10.4,1.72,a),polar(-11.1,1.83,a),.025,steel)}
 // A continuous structural rim, modular pressure hulls, service lanes and illuminated slits.
 function ring(k:Kit,x:number,R:number,N:number,W:number,H:number,cryo:boolean){
 let m=cryo?ice:amber;const arc=(r:number,tube:number,material:T.Material,xx:number)=>{let g=geo('tor'+r+':'+tube,()=>new T.TorusGeometry(r,tube,8,120));k.put(g,material,V(xx),V(1,1,1),new T.Quaternion().setFromAxisAngle(V(0,1),PI/2))};
 for(let v of [-1,1]){arc(R-H*.46,.086,steel,x+v*W*.45);arc(R+H*.26,.05,brass,x+v*W*.37)}
 bearing(k,x-W*.52,x+W*.52,1.0,steel);bearing(k,x-W*.58,x-W*.46,1.04,skin);bearing(k,x+W*.45,x+W*.56,1.01,light);
 for(let i=0;i<N;i++){let a=TAU*i/N,step=TAU/N,len=2*R*Math.tan(PI/N);radialBox(k,x,R,a,W,H,len*.985,gun);radialBox(k,x,R+H*.41,a,W*.87,H*.26,len*.92,cryo?darkIce:skin);
 for(let s of [-1,1]){radialBox(k,x+s*W*.49,R,a,.09,H*.86,len*.91,skin);radialBox(k,x+s*(W*.49+.057),R+.015,a,.027,H*.35,len*.77,black);
 for(let j=0;j<4;j++){let aj=a+step*(j-1.5)*.187;radialBox(k,x+s*(W*.49+.078),R+.014,aj,.02,H*.19,len*.115,m)}}
 radialBox(k,x,R+H*.59,a,W*.47,.077,len*.68,cryo?darkIce:light);radialBox(k,x,R+H*.645,a,W*.32,.034,len*.48,cryo?ice:steel);
 for(let ss of [-1,1]){
 let xx=x+ss*(W*.5+.075);k.beam(polar(xx,R-H*.32,a-step*.47),polar(xx,R-H*.32,a+step*.47),.026,steel);
 k.beam(polar(xx,R+H*.4,a+step*.37),polar(xx,R-H*.42,a+step*.46),.039,steel);
 radialBox(k,x-W*.24,R+H*.59,a,.065,.045,len*.80,brass);
 }
 if(cryo){const g=geo('cryo-berth',()=>new T.SphereGeometry(1,12,10));k.put(g,darkIce,polar(x,R+H*.61,a),V(W*.31,.11,len*.33),rot(a));radialBox(k,x,R+H*.79,a,.24,.027,len*.19,ice)}
 if(i%3===0){radialBox(k,x,R+H*.65,a,W*.73,.055,len*.11,brass);radialBox(k,x,R-H*.60,a,W*.78,.14,len*.52,light)}
 }
 for(let j=0;j<(cryo?4:6);j++){let a=j*TAU/(cryo?4:6)+(cryo?.32:0);for(let d of [-1,1]){
 let at=(r:number,t:number)=>polar(x+d*W*.20,r,a).add(V(0,-Math.sin(a)*t,Math.cos(a)*t));k.beam(at(.85,d*.13),at(R-H*.4,d*.17),.075,light);for(let n=0;n<8;n++){let r=.96+(R-H*.5-.96)*n/8,rr=.96+(R-H*.5-.96)*(n+1)/8;k.beam(at(r,d*.14),at(rr,-d*.14),.028,steel)}}
 radialBox(k,x+(cryo?0:.1),R*.55,a,.21,R*.71,.17,gun);radialBox(k,x,R-.48,a,W*.68,.48,.44,skin)}
 }
 ring(outer,-3.65,5.45,48,1.03,.67,false);ring(inner,.88,3.98,36,.82,.53,true);
 const lifts:T.Object3D[]=[];for(let i=0;i<6;i++){let car=new T.Group(),k=new Kit(car);k.box(V(),V(.32,.46,.29),white);k.box(V(-.17,.02,0),V(.045,.18,.22),amber);k.finish();outer.root.add(car);lifts.push(car)}
 // Cross-shaped docking node, portholes, bumper rings and navigation beacons.
 for(let x of [-8.66,-1.70,3.09,8.5])for(let j of [0,2]){let a=j*PI/2+.33;radialBox(main,x,.738,a,.18,.10,.15,black);main.ball(polar(x,.823,a),V(.065,.06,.065),red)}
 dock.ax(2.31,4.38,.88,skin,.84,12);for(let j=0;j<4;j++){let a=PI*.25+j*PI/2;let pt=(r:number)=>polar(3.35,r,a);dock.cylinder(pt(.67),pt(1.65),.44,skin,.43,12);dock.cylinder(pt(1.65),pt(1.92),.51,gun);dock.cylinder(pt(1.92),pt(2),.51,white);dock.cylinder(pt(2),pt(2.02),.37,black);for(let d of [-.18,.18])dock.ball(pt(1.9).add(V(d)),V(.055,.055,.055),ice)}
 // Four pairs of hinged photovoltaic wings, subdivided into hinged leaves.
 for(let i=0;i<4;i++){let x=5.48+i*.86;for(let s of [-1,1]){let a=PI/2*s+.24;panel.beam(polar(x,.5,a),polar(x,5.05,a),.085,brass);for(let q=0;q<3;q++){let r=1.64+q*1.31;radialBox(panel,x,r,a,.78,1.26,.105,steel);radialBox(panel,x,r,a,.716,1.21,.125,solar)} }}
 // Six swept radiators with individual copper cooling lines.
 for(let j=0;j<6;j++){let a=j*TAU/6+.2;let shape=new T.Shape();shape.moveTo(8.83,.63);shape.lineTo(9.65,2.58);shape.lineTo(11.63,3.12);shape.lineTo(11.28,.72);shape.closePath();fin.put(new T.ExtrudeGeometry(shape,{depth:.08,bevelEnabled:false}),hot,V(),V(1,1,1),rot(a));for(let n=0;n<11;n++){let t=n/11,x=9.05+2.18*t,r=t<.29?.8+5.6*t:2.43+.46*t;for(let side of [-1,1])fin.beam(polar(x,.78,a).add(V(0,-side*.096*Math.sin(a),side*.096*Math.cos(a))),polar(x+.31,r,a).add(V(0,-side*.096*Math.sin(a),side*.096*Math.cos(a))),.034,gun)}fin.beam(polar(9.65,2.58,a),polar(11.63,3.12,a),.052,steel)}
 engine.ax(10.55,10.95,.84,skin,1.03);engine.ax(10.95,11.51,1.03,gun,.71);engine.ax(11.51,12.33,.71,steel,1.05);engine.ax(12.33,12.5,1.05,gun);engine.ax(12.502,12.51,.85,noz);engine.ax(12.511,12.52,.55,black);
 for(let j=0;j<22;j++){let a=j*TAU/22;engine.beam(polar(11.36,.8,a),polar(12.38,1.04,a),.05,brass)}
 ks.forEach(k=>k.finish());
 // Individually posed craft share a short swept docking corridor for each port.
 const fleet=new T.Group();root.add(fleet);const ships:T.Group[]=[];for(let i=0;i<16;i++){let ship=new T.Group(),k=new Kit(ship);let tug=i%3===0;let size=tug?1.16:.94; k.ax(-.32,.24,.10,white,.145,8);k.ax(-.47,-.32,.045,steel,.10,8);if(tug){k.box(V(.005,.12,0),V(.29,.13,.22),foil);k.box(V(.08,.194,0),V(.042,.027,.25),steel)}else{k.box(V(.17,.11,0),V(.12,.13,.035),gun);for(let side of [-1,1]){
 const wing=geo('ferry-wing'+side,()=>{const sh=new T.Shape();sh.moveTo(-.18,.07*side);sh.lineTo(.13,.30*side);sh.lineTo(.24,.31*side);sh.lineTo(.22,.07*side);sh.closePath();return new T.ExtrudeGeometry(sh,{depth:.019,bevelEnabled:false}).rotateX(PI/2)});
 k.put(wing,skin,V(),V(1,1,1));k.cylinder(V(-.09,0,side*.259),V(.01,0,side*.259),.041,steel,.056,12);
 }k.ball(V(-.21,.072,0),V(.133,.061,.084),darkIce)}k.box(V(-.12,.083,0),V(.18,.066,.15),darkIce);k.box(V(.08,-.013,0),V(.17,.044,tug?.50:.68),light);for(let d of [-1,1]){let z=d*(tug?.19:.26);k.cylinder(V(-.02,0,z),V(.29,0,z),.054,gun);k.ball(V(.31,0,z),V(.055,.035,.035),ice)}k.finish();ship.scale.setScalar(size);fleet.add(ship);ships.push(ship)}
 function shipPose(i:number,t:number){
 // Four equally spaced craft on each closed approach ellipse. Fixed phase
 // separation prevents faster craft catching slower ones at the same port.
 const port=i%4,a=PI*.25+port*PI/2,u=t*(.052+port*.002)+port*.73+Math.floor(i/4)*PI/2;
 const sn=Math.sin(u),away=1-Math.cos(u),r=2.87+away*2.45,tangent=sn*1.42;
 return polar(3.35+away*1.32+1.36*sn,r,a).add(V(0,-Math.sin(a)*tangent,Math.cos(a)*tangent))
 }
 function move(t:number,e:number,ig:number,env:number){
 parts.forEach((p,i)=>p.position.copy(off[i]).multiplyScalar(e));parts[1].rotation.x=t*.063;parts[2].rotation.x=-t*.085;
 for(let i=0;i<6;i++){let a=i*TAU/6;let p=polar(-4.24,1.40+(Math.sin(t*.55+i)+1)*1.74,a);lifts[i].position.copy(p);lifts[i].quaternion.copy(rot(a))}
 fleet.visible=e<.8;fleet.position.copy(off[4]).multiplyScalar(e);ships.forEach((s,i)=>{let p=shipPose(i,t);s.position.copy(p);s.quaternion.setFromUnitVectors(V(-1),shipPose(i,t+.02).sub(p).normalize())});
 const cue=burnCue(ig);optics.uniforms.pulse.value=cue.stage===0?.12+2.6*cue.pulse:1.25+.45*Math.sin(t*2.4);
 red.emissiveIntensity=env===2?.9+2.5*(.5+.5*Math.sin(t*5)):.18;noz.emissiveIntensity=cue.stage===1?.09+1.85*cue.power:1+.80*cue.power;noz.color.set(cue.stage===1?0x37556c:0x96dbec);hot.emissiveIntensity=env===2?1.12:.27;
 }
 move(0,0,-1,0);
 const ringBounds=[1,2].map(i=>{const b=new T.Box3().setFromObject(parts[i]);return [b.min.x,b.max.x]});
 const hullRadii=ships.map(s=>{const b=new T.Box3().setFromObject(s),r=b.getBoundingSphere(new T.Sphere());return r.radius+r.center.distanceTo(s.position)});
 function fleetGap(t:number){const p=ships.map((_,i)=>shipPose(i,t));let gap=Infinity;for(let i=0;i<16;i++)for(let j=0;j<i;j++)gap=Math.min(gap,p[i].distanceTo(p[j])-hullRadii[i]-hullRadii[j]);return gap}
 return {root,parts,move,ships,shipPose,lifts,offsets:off,ringBounds,fleetGap}
}
