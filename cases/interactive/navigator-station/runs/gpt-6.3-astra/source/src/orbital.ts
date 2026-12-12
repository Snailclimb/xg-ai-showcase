import * as T from 'three'
import {v,at,roll,tau,Batch,alloy,graphite,white,carbon,bronze,bright,oxide,frost,amber,warm,cool,nav,shell,foil,decal,steel,light} from './fabric'
export const centers=[-3.82,.45],radii=[5.19,3.93]
const lamp=light(0x428ec0,.52),gold=steel(0xe8b460,.79,.31)
const spaced=(n:number,fn:(a:number,i:number)=>void)=>{for(let i=0;i<n;i++)fn(tau*i/n,i)}
export function centrifuge(root:T.Group,cold:boolean){
 const b=new Batch(root),i=Number(cold),x=centers[i],r=radii[i],w=cold?.43:.54,h=cold?.32:.365
 const tint=cold?cool:amber,N=cold?40:54,pitch=tau/N,segment=2*r*Math.sin(pitch/2)
 b.tube(x-w,x+w,r+h*.76,r-h*.91,graphite,.065,144)
 b.tube(x-w*.76,x+w*.76,r+h*.89,r-h*.7,alloy,.012,144)
 // Sun shields alternate with pressure locks. Two inset light decks face both sides.
 for(const sign of [-1,1]){
  const edge=x+sign*(w+.012)
  b.tube(edge-.024,edge+.024,r+.14,r-.116,carbon,.008,144)
  b.hoop(edge,r+h*.61,.043,bright);b.hoop(edge,r-h*.70,.035,bronze)
  b.hoop(x+sign*w*.72,r-h*.98,.046,bright)
  b.hoop(x+sign*w*.19,r+h*.94,.036,cold?lamp:bronze)
 }
 spaced(N,(a,k)=>{
  const rib=k%(cold?5:9)===0
  const m=rib?bright:k%4===2?steelShade:white
  for(const sign of [-1,1]){
   const edge=x+sign*(w+.035)
   b.block(edge,r+h*.52,a,.095,h*.49,segment*.96,m)
   b.block(edge,r-h*.53,a,.081,h*.32,segment*.91,k%5===3?alloy:m)
   b.block(edge,r,a+pitch*.49,.106,.34,.039,alloy)
   for(let j=-2;j<=2;j++){
    let aa=a+j*pitch*.172
    const glow=cold?(k%5===2&&j===-2?lamp:cool):((j+3*k)%7===0?warm:(j===2&&k%4===0)?bronze:amber)
    b.block(edge+sign*.015,r+.013,aa,.03,cold?.157:.114,segment*.113,glow)
    if(!cold)b.block(edge+sign*.016,r-.093,aa,.031,.027,segment*.112,k%6===0?bronze:warm)
   }
   if(k%2===0)b.block(edge+sign*.05,r+h*.57,a,.026,.047,.14,rib?oxide:graphite)
   b.block(x+sign*w*.62,r+h*.92,a,w*.67,.108,segment*.92,cold?frost:m)
   b.block(x+sign*w*.64,r+h*1.105,a,w*.45,.028,segment*.62,cold?lamp:alloy)
   if(!cold)for(let l=-1;l<=1;l++)b.block(x+sign*w*.64,r+h*1.158,a+l*.012,w*.35,.016,.021,graphite)
  }
  if(cold){
   const can=at(x,r+h*.96,a)
   b.box(can,v(.34,.16,segment*.76),carbon,roll(a));b.block(x,r+h*1.18,a,.255,.072,segment*.66,cool)
   b.block(x,r+h*1.30,a,.034,.03,segment*.73,bright)
  }else{
   b.block(x,r+h*.96,a,.263,.07,segment*.66,k%3?graphite:oxide)
   b.block(x,r+h*1.10,a,.12,.034,segment*.42,k%3?bright:bronze)
  }
  b.block(x,r-h*.96,a,w*1.35,.085,segment*.93,k%3?alloy:white)
  if(rib){b.block(x,r+h*.98,a+pitch*.45,w*1.97,.19,.076,bronze);b.block(x,r-h*1.28,a,w*1.9,.23,segment*.87,shell)}
 })
 // Hollow rotating bearing. All spokes start at the outside of the bearing.
 b.tube(x-w*.94,x+w*.94,1.025,.70,graphite,.045)
 b.tube(x-w*.79,x+w*.79,1.064,.85,shell,.04)
 for(const sign of [-1,1]){
  b.tube(x+sign*w-.055,x+sign*w+.055,1.031,.69,bright,.025)
  b.hoop(x+sign*(w+.056),.91,.019,tint)
  spaced(24,a=>b.block(x+sign*(w+.059),.794,a,.039,.073,.064,graphite))
 }
 const cars:T.Group[]=[]
 spaced(cold?5:6,(a,k)=>{
  const outer=r-h-.06,L=outer-1.025
  const local=(dx:number,y:number,z:number)=>at(x+dx,y,a).add(v(0,-Math.sin(a)*z,Math.cos(a)*z))
  for(const sign of [-1,1]){
   b.box(local(0,1.025+L*.5,sign*.161),v(.39,L,.048),bright,roll(a))
   b.beam(local(-.24,1.015,sign*.155),local(-.24,outer,sign*.155),.039,alloy)
   b.beam(local(.24,1.015,sign*.155),local(.24,outer,sign*.155),.038,bronze)
   for(let j=0;j<9;j++){const y=1.05+j*L/9
    b.beam(local(sign*.18,y,-.15),local(sign*.18,y+L/9,.15),.022,alloy)
   }
   b.beam(local(.18,1.04,sign*.12),local(.18,outer,sign*.53),.059,bright)
  }
  b.block(x,1.23,a,.72,.38,.55,shell);b.block(x,outer-.16,a,.74,.29,.56,white)
  if(!cold){
   const car=new T.Group(),c=new Batch(car)
   c.box(v(),v(.31,.445,.325),white);c.box(v(-.155),v(.03,.27,.30),graphite)
   c.box(v(-.178),v(.015,.11,.22),warm);c.box(v(.012,.15),v(.35,.047,.345),oxide);c.bake()
   car.quaternion.copy(roll(a));cars.push(car);root.add(car)
  }
 })
 b.bake()
 return {cars,update:(t:number)=>{root.rotation.x=(cold?-.089:.062)*t+(cold?.52:.13)
  cars.forEach((car,j)=>car.position.copy(at(x-.478,1.79+(outerTravel*.5)*(1+Math.sin(t*.64+j*1.57)),j*tau/6)))}}
}
const steelShade=steel(0xacb4b5,.48),outerTravel=2.23
export function backbone(root:T.Group){
 const b=new Batch(root)
 b.shaft(-9.3,10.46,.25,graphite)
 const start=-9.28,segments=27,L=19.68/segments
 for(let i=0;i<segments;i++){
  let x=start+i*L
  spaced(4,a=>{a+=Math.PI/4
   const p=at(x,.51,a),q=at(x+L,.51,a),u=at(x,.51,a+Math.PI/2),w=at(x+L,.51,a+Math.PI/2)
   b.beam(p,q,.058,bright);b.beam(p,u,.036,alloy);b.beam(i%2?p:u,i%2?w:q,.038,bright)
   if(i%3===0)b.box(p,v(.14,.13,.13),alloy)
  })
 }
 spaced(4,a=>b.beam(at(-9.26,.32,a),at(10.4,.32,a),.04,bronze))
 for(const [a,z,r] of [[-9.34,-8.59,.71],[-5.72,-5.10,.66],[-2.82,-1.56,.76],[-1.4,-.54,.59],[1.31,2.19,.65],[4.4,4.91,.69],[8.18,8.89,.61],[9.76,10.43,.68]]){
  b.shaft(a,z,r,shell,r,24)
  for(const t of [a+.012,z-.09])b.shaft(t,t+.078,r+.025,bright)
  spaced(10,(t,i)=>{b.block((a+z)/2,r+.012,t,(z-a)*.52,.041,.225,i%3?white:graphite);if(i%3===0)b.block((a+z)/2,r+.035,t,.16,.018,.049,warm)})
 }
 for(const x of [-7.93,-6.39]){
  spaced(4,(a,k)=>{a+=.23
   const p=at(x,1.104,a);b.ball(p,v(.715,.686,.686),foil)
   const g=new T.TorusGeometry(.684,.025,6,48).rotateY(Math.PI/2)
   b.put(g,bronze,p);b.put(g,gold,p,v(1.04,1,1),new T.Quaternion().setFromAxisAngle(v(0,0,1),Math.PI/2))
   for(const dx of [-1,1]){b.beam(at(x+dx*.81,.67,a),at(x+dx*.62,1.04,a),.048,bronze);b.block(x+dx*.64,1.104,a,.117,.31,.36,alloy)}
   b.block(x,1.78,a,.16,.045,.14,bronze)
  })
 }
 for(const x of [-8.69,-5.60,-2.37,1.89,8.5])spaced(3,a=>{b.block(x,.759,a,.17,.14,.14,graphite);b.block(x,.848,a,.11,.05,.093,nav)})
 b.bake()
}
export function command(root:T.Group){
 const b=new Batch(root)
 b.shaft(-11.75,-11.16,1.03,shell,1.25,16);b.shaft(-11.16,-10.6,1.25,graphite,1.25,16)
 b.shaft(-10.6,-9.22,1.25,shell,.65,16)
 b.shaft(-11.83,-11.72,1.055,alloy);b.shaft(-11.99,-11.82,.91,white,1.055)
 b.shaft(-12.04,-11.988,.87,graphite);b.shaft(-12.13,-12.04,.692,bright,.78)
 b.shaft(-12.22,-12.13,.652,graphite,.69)
 for(const x of [-11.18,-10.67])b.tube(x,x+.07,1.265,1.09,white)
 spaced(16,(a,i)=>{a+=Math.PI/16
  b.block(-10.90,1.218,a,.42,.061,.418,frost);b.block(-10.86,1.255,a,.225,.025,.303,i%4===0?warm:carbon)
  b.block(-10.86,1.273,a,.028,.025,.31,bright)
  b.beam(at(-11.73,1.024,a),at(-11.20,1.252,a),.026,bright)
  b.block(-11.72,1.008,a,.082,.074,.31,i%4?white:oxide)
  b.beam(at(-10.58,1.253,a),at(-9.33,.709,a),.023,bright)
  for(let k=0;k<6;k++)b.block(-10.45+k*.056,1.172-.024*k,a,.027,.05,.201,graphite)
  b.block(-12.046,.799,a,.021,.081,.112,alloy)
  b.beam(at(-12.15,.62,a),at(-12.241,.62,a),.023,bronze)
 })
 b.tube(-12.31,-12.19,.575,.37,alloy,.034);b.tube(-12.36,-12.246,.527,.34,carbon,.02)
 b.hoop(-12.357,.504,.012,bronze);b.hoop(-12.354,.37,.016,steelShade)
 spaced(48,(a,k)=>b.block(-12.365,.438,a,.014,k%4?.024:.057,k%4?.009:.013,k%4?alloy:bright))
 for(const s of [-1,1]){
  const a=s*1.29;b.beam(at(-10.18,1.12,a),at(-10.1,1.89,a),.039,bright);b.beam(at(-10.1,1.89,a),at(-11.44,1.97,a),.018,bronze)
  b.block(-10.1,1.77,a,.16,.24,.32,shell);b.ball(at(-11.44,1.97,a),v(.032,.032,.032),nav)
 }
 b.box(v(-12.10,-.725,0),v(.129,.218,.78),graphite);b.plate(v(-12.166,-.726,0),.756,.193,decal('MOSS 550W','UEG  /  NAVIGATOR    01',true))
 b.bake()
 const optics=new T.ShaderMaterial({uniforms:{gain:{value:0}},vertexShader:`
 varying vec2 q;void main(){q=position.zy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`
 varying vec2 q;uniform float gain;
 void main(){float r=length(q),a=atan(q.y,q.x);
 float iris=(.51+.49*sin(74.*a+9.*r))*(.63+.37*cos(163.*a-4.*r));
 float bands=exp(-abs(r-.325)*85.)+.46*exp(-abs(r-.61)*85.)+.43*exp(-abs(r-.84)*120.);
 vec3 col=vec3(.044,.013,.018)+vec3(.44,.035,.006)*(1.-r)*(.38+.5*iris);
 col+=vec3(.91,.072,.011)*(bands*.57+exp(-r*r*5.)*(.46+.52*iris))*gain;
 col+=vec3(1.,.32,.067)*(1.-smoothstep(.16,.29,r))*gain*.68+vec3(1.,.60,.32)*gain*exp(-r*r*93.)*.64;
 vec2 pt=(q-vec2(.20,.52))*vec2(3.9,11.);col+=vec3(.57,.46,.41)*exp(-dot(pt,pt));
 gl_FragColor=vec4(col,1.);}`})
 const eye=new T.Mesh(new T.SphereGeometry(1,80,48),optics);eye.scale.set(.16,.352,.352);eye.position.x=-12.339;root.add(eye)
 return (power:number)=>optics.uniforms.gain.value=power
}
