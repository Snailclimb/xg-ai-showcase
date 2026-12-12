import * as T from 'three';
import {burnCue,strike} from './ignition';
// The heavy cloud field is drawn into a background target once per environment/resize.
const common=`
precision highp float;
varying vec2 uv0;
uniform vec2 res;
uniform float env,t,ign; uniform vec2 source;
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=mat2(1.67,1.12,-1.12,1.67)*p+vec2(4.12,7.42);a*=.5;}return s;}
float sat(float x){return clamp(x,0.,1.);}
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float stars(vec2 p,float size,float limit){vec2 g=p/size,i=floor(g),f=fract(g);vec2 loc=.15+.7*vec2(hash(i+5.3),hash(i+2.1));float h=hash(i+91.);vec2 d=(f-loc)*size;return step(limit,h)*exp(-dot(d,d)/(h*1.05))*(.25+.7*hash(i+9.));}
vec3 earth(vec2 p,bool low){
 float r=length(p);vec3 n=vec3(p,sqrt(max(0.,1.-r*r)));
 vec2 ll=vec2(atan(n.x,n.z),asin(clamp(n.y,-1.,1.)));float land=fb(ll*4.+vec2(3.,2.)),cl=fb(ll*vec2(12,18)+fb(ll*6.)*2.5);
 vec3 c=mix(vec3(.035,.105,.16),vec3(.32,.42,.48),smoothstep(.42,.61,land));c=mix(c,vec3(.72,.81,.84),smoothstep(.38,.68,cl)*.83);
 float day=sat(dot(n,normalize(vec3(-.78,.95,.32)))); c*=.09+day*.93;
 if(low){vec2 gi=(ll/vec2(6.2831853,3.14159265)+.5)*vec2(200.,50.);vec2 d=fract(gi)-(.17+.65*vec2(hash(floor(gi)),hash(floor(gi)+12.)));float city=exp(-dot(d,d)*108.)*(.32+.68*smoothstep(.39,.57,land))*(1.-day);c+=vec3(.50,.81,1.)*city*1.12;float aur=ll.y-.62-.08*sin(ll.x*5.)-.09*sin(ll.x*11.);float curtains=exp(-abs(aur)*19.)*(.28+.72*fb(vec2(ll.x*140.,ll.y*9.)));c+=vec3(.10,.81,.62)*curtains;}
 return c+pow(1.-n.z,3.2)*vec3(.14,.34,.52);
}
`;
const bg=common+`
void main(){
 vec2 uv=uv0,aspect=vec2(res.x/res.y,1.),pix=uv*res;
 vec3 c=mix(vec3(.021,.032,.051),vec3(.048,.072,.10),fb(uv*vec2(5.,3.)));
 float dust=fb(uv*8.+3.);c+=pow(max(0.,dust-.31),2.)*vec3(.075,.09,.15);
 c+=(stars(pix,29.,.73)+stars(pix+22.,59.,.71)*1.25)*vec3(.78,.85,.97);
 if(env<.5){
 vec2 p=(uv-vec2(.89,1.46))*aspect/1.20;float rr=dot(p,p),dist=sqrt(rr);
 c+=vec3(.43,.29,.19)*exp(-abs(dist-1.)*230.)*.6;
 if(rr<1.){vec3 n=vec3(p,sqrt(1.-rr));vec2 pp=rot(.24)*p;
 vec2 ll=vec2(atan(pp.x,n.z),asin(clamp(pp.y,-1.,1.)));vec2 st=ll-vec2(.23,-.88);st.x*=.63;
 float re=length(st*vec2(1.0,1.78));float spin=2.65*exp(-re*re*23.);
 vec2 w=rot(spin)*st;ll+=vec2((w.x-st.x)/.63,w.y-st.y);
 float broad=fb(ll*vec2(4.2,8.));float meander=fb(ll*vec2(12.,16.)+broad*2.);float v=ll.y+.14*(broad-.5)+.043*(meander-.5);
 float fil=fb(vec2(ll.x*18.,v*91.)+vec2(meander,broad)*4.);
 float belts=.46+.19*sin(v*22.+.6*sin(ll.x*3.))+.15*sin(v*49.+.7)+.11*sin(v*81.+fil)+.10*sin(v*143.+broad*5.);
 belts+=.40*(fil-.5)+.1*(noise(vec2(ll.x*23.,v*310.))-.5);
 vec3 j=mix(vec3(.33,.17,.105),vec3(.92,.78,.59),smoothstep(.18,.79,belts));
 float oval=length(st*vec2(1.,2.05));float eye=1.-smoothstep(.115,.164,oval+.013*(fil-.5));
 j=mix(j,mix(vec3(.53,.23,.13),vec3(.82,.49,.29),.5+.23*sin(oval*240.+fil*8.)+.22*fil),eye*.9);
 float light=.38+.62*max(0.,dot(n,normalize(vec3(.25,.54,.92))));j*=light;
 c=mix(c,j,smoothstep(1.,.998,dist));c+=vec3(.38,.25,.14)*exp(-abs(dist-1.)*520.);
 }
 vec2 e=(uv-vec2(.128,.497))*aspect/.043;float er=length(e);c+=vec3(.20,.39,.55)*exp(-abs(er-1.)*15.)*.6;if(er<1.)c=earth(e,false);
 }else if(env<1.5){
 vec2 p=(uv-vec2(.80,-.91))*aspect/1.62;float r=length(p);
 c+=vec3(.13,.41,.70)*exp(-abs(r-1.)*160.);if(r<1.)c=earth(p,true);
 vec2 auv=uv*aspect;float a=uv.y-.70+.11*pow((uv.x-.80)*2.,2.)-.018*sin(uv.x*22.);c+=vec3(.02,.30,.24)*exp(-abs(a)*31.)*(.16+.84*fb(vec2(auv.x*112.,a*5.)));
 }else{
 vec2 p=(uv-vec2(1.09,.92))*aspect/.55;float r=length(p),an=atan(p.y,p.x),f=fb(p*6.);float streamer=.5+.5*sin(an*27.+f*8.);
 c+=vec3(.84,.35,.10)*exp(-max(0.,r-1.)*(6.+9.*streamer))*(.32+.68*f);c+=vec3(.75,.22,.08)*exp(-abs(r-1.04-.17*fb(vec2(an*12.,2.)))*45.)*(.2+streamer*.4);
 if(r<1.){float g=fb(p*39.+f*5.);c=mix(vec3(.85,.37,.16),vec3(.99,.82,.53),.6*g+.38*sqrt(1.-r*r));}
 }
 c*=1.-.31*smoothstep(.40,1.05,length((uv-vec2(.53,.53))*vec2(1.,.91)));
 gl_FragColor=vec4(c,1.);
}`;
const fg=common+`
uniform sampler2D skyTex; uniform vec4 waveCue;uniform float launchSlope;uniform vec2 dest;
void main(){
 vec2 uv=uv0;vec3 c=texture2D(skyTex,uv).rgb;float ar=res.x/res.y;
 if(env<.5){
 float u=(uv.x-.128)/(dest.x-.128);float path=.497+(dest.y-.497)*u+.153*sin(clamp(u,0.,1.)*3.14159);float dy=uv.y-path;
 float visible=smoothstep(.027,.067,u)*(1.-smoothstep(.93,1.025,u));
 float gas=0.;for(int i=0;i<6;i++){float fi=float(i);float line=.007*sin(u*(9.+fi*.72)+fi+t*.10)+.003*sin(u*30.+fi)-.0031*(fi-2.5);gas+=exp(-abs(dy-line)*360.)*(.55+.45*sin(u*28.+fi+t*.2));}
 c+=visible*gas*.12*mix(vec3(.56,.79,1.),vec3(.84,.62,.42),u)+visible*exp(-abs(dy)*55.)*vec3(.023,.047,.055);
 if(ign>=0.){
 vec2 asp=vec2(ar,1.);
 float head=waveCue.x,beam=waveCue.y,age=waveCue.z,energy=waveCue.w;
 // The first section leaves the visible nozzle. It joins the existing
 // atmospheric stream tangentially and ends on the same cloud coordinate.
 float span=dest.x-source.x;
 if(beam>.001&&span>.015){
 float u0=(uv.x-source.x)/span,x=clamp(u0,0.,1.),along=(uv.x-.128)/(dest.x-.128);
 float gasY=.497+(dest.y-.497)*along+.153*sin(clamp(along,0.,1.)*3.14159);
 float y=mix(source.y+clamp(launchSlope,-.85,.85)*(uv.x-source.x),gasY,smoothstep(0.,.52,x));
 float d=abs(uv.y-y),inside=step(0.,u0)*(1.-smoothstep(.985,1.013,u0));
 float tip=exp(-pow((u0-head)*25.,2.)),trail=1.-smoothstep(head,head+.017,u0);
 float fil=.0029*sin(49.*u0-4.*ign)*sin(3.14159*x);
 vec3 ray=vec3(.37,.75,.98)*exp(-d*145.)*.64+vec3(.87,.96,1.)*exp(-d*590.)*.85;
 ray+=vec3(.17,.45,.6)*exp(-abs(uv.y-y-fil)*365.)*.56;
 c+=beam*inside*(ray*trail+vec3(.85,.93,.97)*tip*exp(-d*100.));
 }
 if(energy>.001){
 vec2 p=(uv-dest)*asp/min(1.,ar/1.58);float angle=atan(p.y,p.x),r=length(p*vec2(.90,1.18));
 float radius=.021+.158*age/(1.+.26*age);
 float grain=fb(vec2(cos(angle),sin(angle))*5.+vec2(31.,4.));
 float edge=r-radius*(.985+.037*grain);float ring=exp(-abs(edge)*214.);
 float wake=exp(-abs(edge+.021+.005*sin(7.*angle))*145.);
 float planet=1.-smoothstep(.995,1.,length((uv-vec2(.89,1.46))*asp/1.20));
 vec2 dir=p/max(.001,length(p));vec2 bend=dir/asp*.009*exp(-abs(edge)*69.)*energy;
 c+=(texture2D(skyTex,uv+bend).rgb-texture2D(skyTex,uv).rgb)*planet;
 c+=planet*energy*(vec3(.91,.58,.24)*ring+vec3(.54,.31,.12)*wake+vec3(.39,.18,.048)*exp(-abs(edge)*38.))*(.53+.67*grain);
 c+=vec3(.96,.68,.27)*exp(-r*(16.+9.*age))*exp(-.60*age)*energy*planet;
 float hotCloud=exp(-r*11.)*smoothstep(.13,.46,c.r)*exp(-age*.56);c+=vec3(.28,.12,.033)*hotCloud*energy*planet;
 }
 }

 }else if(env>1.5){float d=uv.y-uv.x*.51;float h=hash(vec2(floor(d*285.),2.));float wind=pow(sat(sin(uv.x*18.+t*.9+h*126.)),18.)*step(.86,h)*pow(1.-fract(d*285.),6.);c+=wind*vec3(.18,.069,.026);}
 c*=mix(.80,1.,smoothstep(.0,.35,uv.y)); c*=1.-.25*smoothstep(.77,.99,uv.y);
 gl_FragColor=vec4(c,1.);
}`;
export function sky(renderer:T.WebGLRenderer){
 const vert='varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,.999999,1.);}';
 const sc=new T.Scene(),cam=new T.Camera(),geo=new T.PlaneGeometry(2,2),target=new T.WebGLRenderTarget(2,2,{depthBuffer:false,stencilBuffer:false});
 const u={res:{value:new T.Vector2()},t:{value:0},env:{value:0},ign:{value:-1},dest:{value:new T.Vector2(strike.x,strike.y)},launchSlope:{value:0},waveCue:{value:new T.Vector4()},source:{value:new T.Vector2()},skyTex:{value:target.texture}};
 let bgMat=new T.ShaderMaterial({vertexShader:vert,fragmentShader:bg,uniforms:u,depthTest:false,depthWrite:false}),fgMat=new T.ShaderMaterial({vertexShader:vert,fragmentShader:fg,uniforms:u,depthTest:false,depthWrite:false});
 let plane=new T.Mesh(geo,bgMat);plane.frustumCulled=false;sc.add(plane);
 let old=-1,w=0,h=0;return function render(e:number,t:number,i:number,sx:number,sy:number,slope:number){u.launchSlope.value=slope;const cu=burnCue(i);u.waveCue.value.set(cu.front,cu.beam,cu.waveAge,cu.wave);u.source.value.set(sx,sy);u.t.value=t;u.ign.value=i;u.env.value=e;
 let rw=renderer.domElement.width,rh=renderer.domElement.height;if(old!==e||w!==rw||h!==rh){old=e;w=rw;h=rh;target.setSize(w,h);u.res.value.set(w,h);plane.material=bgMat;renderer.setRenderTarget(target);renderer.clear();renderer.render(sc,cam);renderer.setRenderTarget(null);}
 plane.material=fgMat;renderer.clear();renderer.render(sc,cam);renderer.clearDepth();
 }
}
