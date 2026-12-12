import * as THREE from 'three'

/**
 * The atmosphere is evaluated on a spherical surface. Cache the expensive
 * turbulence pass at drawing-buffer resolution, then animate the upper layers.
 * The two passes use display-referred colours, independent of PBR exposure.
 */
const vertex = /* glsl */ `
varying vec2 screen;
void main(){
  screen = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}
`
const shared = /* glsl */ `
varying vec2 screen;
uniform vec2 resolution;
uniform float environmentID;
#define PI 3.14159265
float sat(float x) {return clamp(x,0.,1.);}
float square(float x) {return x*x;}
float bell(float x) {return exp(-x*x);}
float h(vec2 p) {
  vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float n(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  vec2 u=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h(i),h(i+vec2(1.,0.)),u.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.)),u.x),u.y);
}
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float fBm(vec2 p) {
  float r=0.,g=.512;
  for(int j=0;j<5;j++){
    r+=g*n(p);
    p=mat2(1.81,1.04,-1.04,1.81)*p+vec2(6.31,12.78);
    g*=.499;
  }
  return r;
}
vec2 aspect(){return vec2(resolution.x/resolution.y,1.);}
vec2 jove(vec2 uv){return (uv-vec2(1.06,1.43))*aspect()/1.235;}
vec2 lowEarth(vec2 uv){return (uv-vec2(.69,-1.23))*aspect()/1.958;}
vec2 sun(vec2 uv){return (uv-vec2(1.028,.936))*aspect()/.485;}
vec3 sphere(vec2 p){return vec3(p,sqrt(max(0.,1.-dot(p,p))));}
float inside(float d){return 1.-smoothstep(-.85/resolution.y,.85/resolution.y,d);}
vec3 addLight(vec3 c,vec3 light){return c+(1.-c)*(1.-exp(-light));}
`
const sky = shared + /* glsl */ `
vec3 starLayer(vec2 p,float cell,float chance,float scale) {
  vec2 at=p/cell,id=floor(at);
  float seed=h(id);
  if(seed>chance)return vec3(0.);
  vec2 xy=(fract(at)-.12-.76*vec2(h(id+48.63),h(id-75.49)))*cell;
  float value=h(id+51.73), sz=(.36+.52*value)*scale;
  float ds=dot(xy,xy)/(sz*sz);
  float point=exp(-ds)+.085*exp(-ds*.085);
  vec3 tint=mix(vec3(.69,.82,1.),vec3(1.,.83,.68),h(id-87.64));
  if(value>.985 && scale>1.12)point+=.18*exp(-abs(xy.x*xy.y)*3.-.16*length(xy));
  return tint*point*(.14+.68*value*value);
}
vec3 starfield(vec2 uv) {
  vec2 skyPoint=uv*aspect(), p=skyPoint*940.;
  vec2 dust=turn(.64)*skyPoint;
  float field=fBm(dust*vec2(3.8,6.1)+8.);
  float lane=bell((dust.y-.67+(field-.5)*.36)*4.);
  float wisp=lane*pow(fBm(dust*vec2(7.,20.)+field*2.2),3.);
  vec3 c=mix(vec3(.012,.023,.044),vec3(.036,.057,.089),field);
  c+=wisp*vec3(.13,.15,.21)+lane*vec3(.006,.007,.015);
  c+=starLayer(p,14.,.28+.22*lane,.72)*.56;
  c+=starLayer(p+104.73,32.,.31,1.05)*.86;
  c+=starLayer(p+292.5,79.,.36,1.55);
  return c;
}
vec2 jovianLL(vec3 normal) {
  vec3 north=normalize(vec3(.155,.94,.24));
  vec3 east=normalize(vec3(north.y,-north.x,0.));
  vec3 southFront=cross(east,north);
  return vec2(atan(dot(normal,east),dot(normal,southFront)),asin(clamp(dot(normal,north),-.99999,.99999)));
}
vec3 gasGiant(vec2 p) {
  vec3 normal=sphere(p);
  vec2 ll=jovianLL(normal);
  vec2 eye=jovianLL(sphere(jove(vec2(.82,.56))));
  // Flatten the vortex in its local tangent plane, before applying differential rotation.
  vec2 v=(ll-eye)*vec2(cos(eye.y),1.88);
  float d=length(v), edge=exp(-square(d/.163));
  vec2 rolled=turn(-3.75*edge)*v;
  vec2 wind=eye+rolled/vec2(cos(eye.y),1.88);
  float curl=fBm(wind*vec2(5.,12.)+3.7)-.5;
  vec2 turbulent=wind+vec2(.049,.058)*curl;
  float front=fBm(turbulent*vec2(12.,27.)+curl*.95)-.5;
  turbulent+=vec2(.026,.018)*front;
  // Scalloped shear boundaries and narrow jet streams.
  float gyre=fBm(turbulent*vec2(38.,61.)+front*.92)-.5;
  float y=turbulent.y+gyre*.009+.006*sin(turbulent.x*12.+turbulent.y*9.);
  float swirl=fBm(vec2(turbulent.x*19.,y*114.)+vec2(front,gyre)*2.3);
  float wisps=fBm(vec2(turbulent.x*73.,y*290.)+swirl*3.3);
  float bands=.46+.13*sin(26.*y+.83)+.21*sin(47.*y-1.2)+.086*sin(91.*y+swirl*1.9)
    +.063*sin(161.*y+swirl*4.1)+.042*sin(274.*y+gyre*3.2);
  bands+=.37*(swirl-.5)+.23*(wisps-.5)+.042*front;
  vec3 rust=vec3(.32,.145,.079),tawny=vec3(.685,.414,.245),ivory=vec3(.978,.824,.641);
  vec3 clouds=mix(rust,tawny,smoothstep(.05,.53,bands));
  clouds=mix(clouds,ivory,smoothstep(.46,.86,bands));
  float ed=d+.015*front+.009*gyre+.004*(wisps-.5);
  float azimuth=atan(rolled.y,rolled.x);
  float streak=sin(227.*ed+azimuth*2.+swirl*5.7);
  float redCloud=.43+.15*streak+.88*(wisps-.5)+.26*(swirl-.5)+.18*front;
  vec3 rustStorm=mix(vec3(.57,.167,.072),vec3(.985,.545,.277),sat(redCloud));
  rustStorm*=1.-.27*bell(d/.049);
  clouds=mix(clouds,vec3(.982,.78,.535)*(.78+.35*swirl),.80*bell((ed-.126)/.014));
  clouds=mix(clouds,rustStorm,1.-smoothstep(.097,.119,ed));
  clouds+=vec3(.053,.045,.037)*streak*bell((ed-.139)/.047);
  float light=max(0.,dot(normal,normalize(vec3(-.68,-.20,.68))));
  float terminator=smoothstep(.035,.96,normal.z);
  float brightness=.35+.37*light+.065*terminator;
  float grazing=pow(1.-normal.z,4.);
  clouds*=brightness*(1.-.43*grazing);
  clouds=mix(clouds,vec3(.34,.205,.127),grazing*.31);
  return clouds+vec3(.080,.043,.019)*grazing;
}
vec3 terrestrial(vec2 p,bool low) {
  vec3 normal=sphere(p);
  vec2 ll=vec2(atan(normal.x,normal.z),asin(clamp(normal.y,-.99999,.99999)));
  float land=fBm(ll*3.52+vec2(9.6,4.8));
  float relief=fBm(ll*18.+3.2*land);
  float ice=smoothstep(.42,.59,land+.12*relief);
  float day=sat(dot(normal,normalize(low?vec3(-1.,.47,-.49):vec3(-.36,1.,.32))));
  vec3 base=mix(vec3(.028,.097,.172),vec3(.27,.445,.568),ice)*(.38+relief*.81);
  vec2 coord=ll*vec2(6.,10.)+1.55*fBm(ll*5.8);
  float cloud=fBm(coord+2.35*fBm(coord*1.41));
  float cirrus=fBm(coord*5.5+cloud*3.1);
  base=mix(base,vec3(.70,.81,.869),smoothstep(.39,.71,cloud+.12*(cirrus-.48))*.89);
  base=base*(low?.13:.16)+base*day*.88;
  if(low){
    // Equal-area longitude / sin(latitude) cells, one engine per cell, 200 x 50.
    vec2 grid=(vec2(ll.x/(2.*PI),normal.y*.5)+.5)*vec2(200.,50.);
    vec2 cell=floor(grid);
    vec2 local=(fract(grid)-.12-.76*vec2(h(cell+22.),h(cell-13.)))*vec2(.75,1.37);
    float energy=(.32+.62*h(cell+38.))*(1.-day);
    float r=length(local);
    base+=energy*(vec3(.68,.86,1.)*bell(r*18.)+vec3(.075,.29,.60)*bell(r*6.));
    base+=vec3(.25,.54,.93)*energy*bell(local.x*37.)*bell((local.y-.055)*7.);
  }else base+=day*.12*vec3(.38,.68,.94)*cirrus;
  float rim=pow(1.-normal.z,3.2);
  return base+rim*vec3(.14,.39,.66);
}
vec3 solar(vec2 p,vec3 c){
  float r=length(p),a=atan(p.y,p.x);
  vec2 ring=vec2(cos(a),sin(a));
  float turbulence=fBm(ring*11.+r*2.);
  float stream=fBm(ring*39.+r*.68+1.6*turbulence);
  float altitude=max(0.,r-1.);
  float corona=exp(-altitude*(8.1-6.3*stream))*(.15+.64*stream);
  vec3 light=vec3(1.35,.39,.075)*corona;
  light+=vec3(1.,.62,.23)*exp(-altitude*45.)*.68;
  // Closed prominence loops reach out of the solar limb.
  for(int j=0;j<5;j++){
    float k=float(j),angle=-2.98+.278*k;
    vec2 q=turn(-angle)*p-vec2(.984,0.);
    float size=.081+.123*h(vec2(k,211.));
    float d=length(q*vec2(.72,1.26))-size+.018*(turbulence-.5);
    light+=vec3(.92,.285,.045)*(.45+.66*stream)*(bell(d*125.)+.50*bell(d*40.));
  }
  c=addLight(c,light);
  if(r<1.006){
    float cloud=fBm(p*11.6),cell=fBm(p*73.+4.4*cloud);
    vec3 star=mix(vec3(.70,.225,.055),vec3(.99,.87,.58),.26+.43*cell+.30*cloud);
    star+=vec3(.05,.09,.11)*bell((r-.997)*69.);
    c=mix(c,star,inside(r-1.));
  }
  return c;
}
void main(){
  vec2 uv=screen;
  vec3 c=starfield(uv);
  if(environmentID<.5){
    vec2 p=jove(uv);float d=length(p)-1.;
    c+=vec3(.10,.055,.029)*exp(-abs(d)*47.);
    if(d<.003)c=mix(c,gasGiant(p),inside(d));
    c+=vec3(.39,.249,.132)*exp(-abs(d)*459.)+vec3(.090,.047,.026)*exp(-abs(d)*135.);
    vec2 q=(uv-vec2(.135,.54))*aspect()/.044;
    float rim=length(q)-1.;
    c+=vec3(.062,.211,.36)*exp(-abs(rim)*6.);
    if(rim<.03)c=mix(c,terrestrial(q,false),inside(rim*.044));
    c+=vec3(.28,.48,.59)*exp(-abs(rim)*38.);
  }else if(environmentID<1.5){
    vec2 p=lowEarth(uv);float d=length(p)-1.;
    c+=vec3(.07,.26,.49)*exp(-abs(d)*96.);
    if(d<.003)c=mix(c,terrestrial(p,true),inside(1.958*d));
    c+=vec3(.22,.55,.77)*exp(-abs(d)*418.)+vec3(.076,.20,.30)*exp(-abs(d)*110.);
  }else c=solar(sun(uv),c);
  c*=1.-.19*smoothstep(.28,.83,length((uv-.5)*vec2(1.,1.13)));
  c+=(h(floor(gl_FragCoord.xy))-.5)*.009;
  gl_FragColor=vec4(c,1.);
}
`
const motion = shared + /* glsl */ `
uniform sampler2D backdrop;
uniform vec2 nozzle;
uniform float clockTime;
uniform float age,assembly;
float streamPath(float x) {
  float k=clamp((x-.135)/.675,0.,1.);
  return .54+.01*k+.175*sin(PI*k);
}
vec3 transfer(vec2 uv,vec3 c) {
  float u=(uv.x-.135)/.675;
  float y=streamPath(uv.x);
  // The gas stream bends under the fully lit nozzle. Its downstream
  // centreline is also the trajectory of the travelling pulse.
  if(age>=5.68&&age<13.35){
    float s=(uv.x-nozzle.x)/max(.01,.81-nozzle.x);
    float q=clamp(s,0.,1.);
    float bend=mix(nozzle.y+.24*(uv.x-nozzle.x),y,smoothstep(.01,.48,q));
    y=mix(y,bend,smoothstep(5.68,6.19,age)*smoothstep(-.52,0.,s)*(1.-smoothstep(12.5,13.35,age)));
  }
  float d=uv.y-y;
  float gate=smoothstep(.019,.075,u)*(1.-smoothstep(.88,1.01,u));
  float t=clockTime;
  if(abs(d)<.105&&gate>0.){
    float ribbon=0.;
    for(int i=0;i<7;i++){
      float k=float(i);
      float wobble=.004*sin(35.*u+.7*k-t*.39)+.006*sin(17.*u+2.2*k+t*.28);
      float strand=d-wobble-(k-3.)*(.001+.003*sin(PI*u));
      float filament=exp(-abs(strand)*(235.+38.*k));
      ribbon+=filament*(.045+.056*square(sin(u*18.-t*.42+k*1.5)));
    }
    vec3 tint=mix(vec3(.39,.73,1.),vec3(.98,.65,.36),smoothstep(.18,.89,u));
    c=addLight(c,tint*gate*(ribbon*1.72+.12*bell(d*29.)));
  }
  if(age<6.2||age>=13.3)return c;
  vec2 dest=vec2(.81,.55);
  float span=dest.x-nozzle.x;
  float front=sat((age-6.2)/3.);
  if(span>.01&&age<10.8){
    float s=(uv.x-nozzle.x)/span;
    float q=clamp(s,0.,1.);
    float path=uv.y-y;
    float on=smoothstep(6.20,6.38,age)*(1.-smoothstep(9.49,10.78,age));
    float width=min(1.,aspect().x/1.55);
    float radius=abs(path)/max(.50,width);
    float tail=step(0.,s)*(1.-smoothstep(front-.009,front+.006,s));
    float tip=bell((s-front)*37.)*bell(radius*78.);
    float stria=pow(.5+.5*sin(112.*s-age*32.+16.*sin(19.*s-age*3.)),8.);
    float sheath=abs(path-.0065*sin(48.*s-age*4.)*sin(q*PI));
    float bright=exp(-radius*500.)+.42*exp(-radius*109.);
    float helix=abs(path+.0035*sin(s*56.-age*7.)*sin(q*PI));
    vec3 pulse=vec3(1.38,2.46,3.05)*bright+.36*vec3(.28,.75,1.)*exp(-helix*440.);
    pulse+=vec3(.16,.57,.85)*(.17+.53*stria)*exp(-sheath*320.);
    c=addLight(c,on*(pulse*tail+vec3(2.65,2.94,3.23)*tip*step(0.,s)));
  }
  if(age>9.2){
    float a=age-9.2;
    vec2 p=(uv-dest)*aspect()/min(1.,aspect().x/1.67);
    vec2 q=turn(.20)*p;
    float r=length(q*vec2(.89,1.24));
    float wave=.012+.173*a/(1.+.24*a);
    float mask=1.-smoothstep(.991,1.,length(jove(uv)));
    float power=smoothstep(0.,.065,a)*(1.-smoothstep(.96,4.10,a))*mask;
    float f=.67*n(23.*p+vec2(.37,-.29)*a)+.33*n(97.*p-a*.7);
    float theta=atan(q.y,q.x);
    float spokes=n(vec2(104.*theta,r*4.-a*1.3));
    float trailing=exp(-abs(r-wave*.78+wave*.07*(f-.5))*129.);
    float err=r-wave+wave*.018*(f-.5);
    float halo=exp(-abs(err)*45.);
    float ring=exp(-abs(err)*269.);
    float ripple=exp(-abs(err+.017+.004*(f-.5))*154.);
    vec2 offset=p/max(.001,length(p))*.012*halo*power;
    c+=texture2D(backdrop,uv+offset/aspect()).rgb-texture2D(backdrop,uv).rgb;
    vec3 glow=vec3(3.1,1.42,.36)*ring+vec3(1.07,.47,.085)*(halo*.56+ripple*.66);
    glow+=vec3(1.,.5,.08)*(trailing*.55*f+pow(spokes,4.)*exp(-abs(err)*19.)*.8);
    glow+=vec3(2.62,1.28,.46)*exp(-r*14.-1.3*a);
    glow+=vec3(.45,.19,.035)*exp(-r*7.)*exp(-a*.65);
    c=addLight(c,glow*power*(.76+.43*f));
  }
  return c;
}
vec3 curtains(vec2 uv,vec3 c){
  vec2 p=lowEarth(uv);float a=atan(p.x,p.y),t=clockTime;
  float d=length(p)-1.;
  float f=n(vec2(a*17.+t*.031,3.));
  float fold=d-.004+.019*sin(a*14.+t*.15)+.009*sin(a*32.-t*.27)+.018*(f-.5);
  float ray=n(vec2(a*290.+f*6.+t*.40,fold*9.));
  float h1=exp(-abs(fold)*(fold>0.?32.:137.));
  float h2=exp(-abs(fold+.046+.012*sin(16.*a))*87.);
  float w=.40+.60*n(vec2(a*9.-.06*t,a*4.));
  vec3 colour=mix(vec3(.08,.97,.67),vec3(.25,.36,.90),smoothstep(-.003,.049,fold));
  return addLight(c,colour*(.56+w)*(.31+.89*ray)*(h1+.63*h2));
}
vec3 solarWind(vec2 uv,vec3 c) {
  vec2 p=sun(uv);
  float r=length(p),a=atan(p.y,p.x),t=clockTime;
  float lane=(a+.044*sin(1.42*r+.16*t)+.002*sin(5.*r-.45*t))*209.;
  float k=floor(lane);
  float filament=bell((fract(lane)-.5)*5.);
  float value=h(vec2(k,9.));
  float wind=pow(sat(.5+.5*sin(r*(5.+6.*value)-t*2.3+13.*value)),8.);
  vec3 glint=vec3(.73,.27,.09)*step(.67,value)*filament*wind*.38;
  return addLight(c,glint*smoothstep(1.,1.36,r)*exp(-.38*(r-1.)));
}
void main(){
  vec2 uv=screen;
  vec3 c=texture2D(backdrop,uv).rgb;
  if(environmentID<.5)c=transfer(uv,c);
  else if(environmentID<1.5)c=curtains(uv,c);
  else c=solarWind(uv,c);
  c*=1.-.48*assembly;
  c*=.74+.26*smoothstep(0.,.26,uv.y);
  c*=1.-.32*smoothstep(.79,1.,uv.y);
  gl_FragColor=vec4(c,1.);
}
`

export function createCosmos(renderer: THREE.WebGLRenderer) {
  const world=new THREE.Scene(), camera=new THREE.Camera()
  const target=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false})
  const values={
    resolution:{value:new THREE.Vector2()}, environmentID:{value:0},
    clockTime:{value:0}, age:{value:-1}, assembly:{value:0}, nozzle:{value:new THREE.Vector2()},
    backdrop:{value:target.texture}
  }
  const material=(fragmentShader:string)=>new THREE.ShaderMaterial({
    vertexShader:vertex,fragmentShader,uniforms:values,depthTest:false,
    depthWrite:false,toneMapped:false
  })
  const fixed=material(sky), animated=material(motion)
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),fixed)
  quad.frustumCulled=false
  world.add(quad)
  let lastEnvironment=-1
  return function draw(env:number,time:number,ignitionAge:number,nozzleUV:THREE.Vector2,assembly:number){
    const width=renderer.domElement.width,height=renderer.domElement.height
    values.environmentID.value=env
    values.clockTime.value=time
    values.age.value=ignitionAge
    values.assembly.value=assembly
    values.nozzle.value.copy(nozzleUV)
    if(env!==lastEnvironment||width!==target.width||height!==target.height){
      const previous=renderer.getRenderTarget()
      target.setSize(width,height)
      values.resolution.value.set(width,height)
      quad.material=fixed
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(world,camera)
      renderer.setRenderTarget(previous)
      lastEnvironment=env
    }
    quad.material=animated
    renderer.clear()
    renderer.render(world,camera)
    renderer.clearDepth()
  }
}
