#include <metal_stdlib>
using namespace metal;
struct Params {float t,w,h,dx,dy,weight,frame; int sample,layer,nx,ny,mirror;};
#define PAR constant Params &p [[buffer(0)]]
#define IMG(name,num) texture2d<float> name [[texture(num)]]
constant float pi=3.14159265359;
constant float ratio=9./16.;
constant float F=1.026;
constant float L=2.78016;
constant float U=.00128;
constant float2 artSize(2172.,724.);
constexpr sampler linearTex(filter::linear,address::clamp_to_edge,mip_filter::linear);
constexpr sampler bound(filter::linear,address::clamp_to_zero);
constexpr sampler wrap(filter::linear,address::repeat);
float sq(float a){return a*a;}
float s(float a,float b,float x){float u=saturate((x-a)/(b-a));return u*u*(3.-2.*u);}
float gauss(float x){return exp(-x*x);}
float2 turn(float2 q,float r){float a=cos(r),b=sin(r);return float2(a*q.x-b*q.y,b*q.x+a*q.y);}
float hash(uint h){h^=h>>16;h*=0x7feb352du;h^=h>>15;h*=0x846ca68bu;h^=h>>16;return float(h)*2.328306437e-10;}
float nz(texture3d<float> noise,float3 w){return noise.sample(wrap,w/128.,level(0)).r;}
float fbm(texture3d<float> noise,float3 w){
 float r=nz(noise,w)*.53; w=w.zxy*2.04+9.8;r+=nz(noise,w)*.265;w=w.yzx*2.07+7.41;r+=nz(noise,w)*.135;return r+nz(noise,w*2.1)*.07;
}
struct Camera {float x,y,d,roll;float2 offset;};
float angle(float t){
 // Smooth approach to constant angular velocity and back to rest.
 float u=clamp((t-4.31)/5.20,0.f,1.f),edge=.265;
 float m=min(u,1.-u);
 float l=(m<edge?m*m*(1.-m/(3.*edge))/edge:m-edge/3.)/(1.-2.*edge/3.);
 return pi*(u<.5?l:1.-l);
}
float bob(float t){return .0041*sin(t*1.65+1.17)+.0023*sin(t*2.67+.3)+.004*sin(1.91*(t-3.65));}
float slope(float t){return .0058*sin(t*1.26-.02)+.0012*cos(t*3.45);}
Camera camera(float t){
 float a=angle(t);
 // Shoulder the dolly into the contact, let the wrist finish moving, then follow the reflection.
 float creep=s(-.53,4.07,t),look=s(3.75,6.18,t),dive=s(4.37,7.17,t);
 float size=.206+.032*t+.593*creep+.113*s(3.13,4.76,t)+.15*look;
 float h=.324+.186*creep+.145*look;
 float d=F*L/size+.24;
 float x=-.921+1.09*creep+.282*look;
 float2 off=float2(-.076+.074*creep,.027+.05*creep-.044*look-.737*dive);
 off.x-=F*(.23*creep+.093*look-x)/(d-.29);
 off.y-=F*h/(d-.34);
 if(t>7.14){
   float slide=s(7.34,9.94,t),pull=s(7.44,12.26,t);
   d=3.224+10.23*pull+.19*(t-8.);
   h=.482+.32*pull;
   x=-.426+1.28*pull;
   a-=pi;
   off.x=-.129+.189*slide+.036*pull+F*x/d;
   off.y=-.654+.706*slide-.019*pull-F*h/(d-.28);
 }
 return {x,h,d,a,off};
}
float2 filmPoint(float3 pos,Camera cam){
 return turn(F*float2(pos.x-cam.x,cam.y-pos.y)/(cam.d+pos.z)+cam.offset,cam.roll);
}
// Period boat, hewn shell, projecting silk, head and forearm in camera space.
struct Model {float4 position [[position]];float2 uv;float3 world;float edge;};
float hullSurface(float x){return -.32+.071*x*x+.269*sq(x*x);}
float3 relaxArm(float3 pos,float2 px,float t){
 float lift=1.-s(2.65,4.11,t);
 float languor=1.-s(2.57,3.72,t);
 float wrist=s(463.,510.,px.y);
 float3 pivot=float3(.311,.177,-.479);
 float3 v=pos-pivot;
 v.xy=turn(v.xy,-(.221*lift+.054*languor)*wrist);
 v.yz=turn(v.yz,(.37*lift+.092*languor)*wrist);
 pos=pivot+v;
 pos.z-=.003;
 float tip=s(609.,665.,px.y)*s(1307.,1297.,px.x);
 float relax=s(3.03,3.69,t);
 pos.x+=tip*(.014*(1.-relax)+.0018*sin(2.94*t+.5));
 pos.y+=tip*(.005*(1.-relax)-.0013*relax);
 pos.z-=tip*.014*(1.-relax);
 // The wrist floats back a fraction after first contact.
 pos.y+=wrist*(.00405*s(3.845,3.52,t)+.0018*s(3.91,4.52,t));
 return pos;
}
float3 body(float2 pixel,float t,bool arm){
 float x=pixel.x,y=pixel.y;
 float xn=(x-1086.)/1086.;
 float c=gauss((x-1455.)/128.)+gauss((x-732.)/120.);
 float gunwale=430.-46.*sq(xn)-192.*pow(max(0.f,xn),6.f);
 float rise=s(gunwale-96.,gunwale+36.,y);
 float shell=hullSurface(xn);
 float z=mix(-.058+.051*sin(.0085*x),shell,rise);
 z+=.038*sq((y-502.)/146.)*rise;
 z-=.147*c*s(200.,405.,y);
 z-=.061*gauss((x-1710.)/100.)*gauss((y-177.)/110.);
 z-=.122*gauss((x-1779.)/67.)*s(227.,308.,y);
 z-=.032*gauss((x-812.)/183.)*s(109.,210.,y);
 z=mix(z,shell,s(.81,.976,abs(xn)));
 z-=.051*gauss((x-1330.)/100.)*s(280.,411.,y);
 float forearm=s(421.,470.,y)*s(1230.,1272.,x)*s(1471.,1386.,x);
 z=mix(z,-.479,forearm*(arm?1.:1.-s(459.,530.,y)));
  float wx=xn*1.39008*(1.+z/5.7);
 float wy=(636.-y)*U*(1.+z/5.7)-.042*(z+.32);
 float breath=sin(1.58*t+.57)*.0068+.0018*sin(3.16*t+.17);
 float linen=s(461.,633.,y)*c;
 wx+=linen*.0049*sin(2.06*t+.011*x)+.002*linen*sin(3.17*t+.036*x);
 z-=linen*.006*sin(1.53*t+x*.016);
 wy+=breath*gauss((x-1412.)/259.)*s(449.,267.,y);
 wy+=.0017*sin(1.57*t+x*.018)*c*s(450.,630.,y);
 if(arm)wy+=.034*s(455.,571.,y)*forearm;
 float3 pos=float3(wx,wy,z);
 if(arm)pos=relaxArm(pos,pixel,t);
 pos.y+=bob(t)+slope(t)*wx;
 pos.z+=.011*sin(t*.83);
 pos.x+=.012*sin(t*.8+.3);
 return pos;
}
vertex Model project(uint id[[vertex_id]],PAR){
 float2 uv=float2(id%(p.nx+1),id/(p.nx+1))/float2(p.nx,p.ny);
 bool arm=p.layer==1;
 float2 pixel=arm?mix(float2(1234.,398.),float2(1478.,685.),uv):uv*artSize;
 float3 world=body(pixel,p.t,arm);
 Camera cam=camera(p.t);
 float3 v=world;
 if(p.mirror)v.y=-v.y;
 float2 q=filmPoint(v,cam)-float2(p.dx,p.dy)/p.w;
 float d=cam.d+v.z;
 return {float4(q*float2(2.,-2./ratio)*d,d-.2,d),pixel/artSize,world,pixel.y};
}
float handMask(float2 u,float3 color){
 float x=u.x,y=u.y;
 float l=1346.-.493*(y-464.)-.069*max(0.f,y-499.)+.422*max(0.f,y-563.)+.151*max(0.f,y-612.);
 float r=1435.-1.39*(y-466.)+1.357*max(0.f,y-501.)-.212*max(0.f,y-524.)-.37*max(0.f,y-614.);
 float m=s(l-6.,l-3.,x)*s(r+6.,r+3.,x)*s(453.,460.,y);
 float fl=s(584.,600.,y)*s(610.,603.,y)*s(1274.,1278.,x)*s(1290.,1285.,x);
 return max(m,fl);
}
fragment float4 silk(Model in[[stage_in]],PAR,IMG(poet,0)){
 float t=p.t;
 float2 u=in.uv*artSize;
 float4 c=poet.sample(linearTex,in.uv);
 float3 raw=c.rgb/max(.001f,c.a);
 float4 lo=poet.sample(linearTex,in.uv,bias(1.55));
 float3 micro=clamp(raw-lo.rgb/max(.001f,lo.a),float3(-.094),float3(.094));
 raw+=micro*.312*s(.64,.998,c.a);
 float mask=handMask(u,raw);
 if(p.layer==1){
   if(mask<.42||c.a<.16)discard_fragment();
   float skin=s(.117,.19,raw.r)*s(-.011,.011,raw.r-raw.g);
   if(skin<.46&&u.y>493.)discard_fragment();
   c.a=1.;
 }else if(u.y>419.&&u.x>1250.&&u.x<1469.){
   float repair=mask*s(462.,475.,u.y);
   float4 patch=poet.sample(linearTex,float2((u.x-121.)/2172.,in.uv.y));
   raw=mix(raw,patch.rgb,repair);
   if(u.y>655.)c.a*=1.-s(653.,656.,u.y);
 }
 if(c.a<.28)discard_fragment();
 if(in.world.y<0.&&t<7.14)discard_fragment();
 float a=s(.35,.889,c.a);
 if(a<.05)discard_fragment();
 float3 color=max(float3(.0),raw-.015);
 float moon=s(.152,.61,color.g);
 float face=gauss((u.x-1712.)/124.)*gauss((u.y-199.)/97.);
 float skin=max(face,s(459.,509.,u.y)*float(p.layer==1));
 float pearly=s(.285,.705,color.g);
 float night=s(7.11,9.67,t);
 float rollLight=.6+.4*cos(t*1.068+.47*in.world.x);
 float textile=moon*.17+.902;
 color*=mix(float3(.78,.87,1.04),float3(.986,1.054,1.079),moon)*textile;
 float wood=s(.27,.109,raw.g)*s(371.,456.,u.y)*(1.-skin);
 color+=float3(.028,.015,.001)*wood;
 color+=float3(.075,.038,.021)*skin*(.78+.23*rollLight);
 color+=float3(.008,.016,.027)*night+float3(.003,.008,.024);
 float3 rimTint=mix(float3(.57,.791,.998),float3(.742,.858,1.),night);
 float2 grad=float2(.75,1.45);
 float4 behind=poet.sample(linearTex,in.uv-grad/artSize,bias(1.1));
 float rim=max(c.a-behind.a,0.f);
 color+=rimTint*rim*(.119+.163*night);
 // Low-angle silver bounce at the gunwale and shifting reflected light on wet wood.
 float ridge=gauss((u.y-432.+47.*sq((u.x-1075.)/1075.))/7.5);
 float nearWater=s(.245,.0,abs(in.world.y));
 float caustic=.44+.24*sin(in.world.x*22.+1.73*t+in.world.y*19.)+.18*cos(in.world.x*43.-t+in.world.y*29.);
 color+=rimTint*(ridge*.053*wood+nearWater*caustic*.096);
 color+=pearly*float3(.033,.036,.027);
 color*=1.-.253*s(.051,.0,in.world.y)*(1.-night);
 color+=float3(.048,.078,.108)*s(.076,.0,abs(in.world.y))*night;
 // Two small catches of moving moonlight on the glazed bottle.
 float jug=gauss((u.x-1784.)/54.)*gauss((u.y-345.)/62.);
 color+=rimTint*.262*jug*s(.39,.778,raw.b)*(.6+.4*rollLight);
 color+=float3(.019,.016,.01)*face;
 return float4(color*a,a);
}
// A homogeneous star catalogue is sampled by the camera ray and its lake reflection.
float3 points(float2 uv,float cells,float radius,float intensity,uint seed){
 float2 grid=uv*cells;
 int2 coord=int2(floor(grid));
 uint h=(uint(coord.x)*0x85ebca6bu)^(uint(coord.y)*0xc2b2ae35u)^seed;
 float luminosity=hash(h);
 float2 offset=float2(hash(h+37865u),hash(h+479133u))*.88+.06;
 float2 delta=(fract(grid)-offset)/cells;
 float j=luminosity*luminosity;j*=j;
 float r2=dot(delta,delta)/sq(radius*(.72+j*.45));
 float v=exp(-r2)+.097*exp(-r2*.094)+.011*exp(-r2*.011);
 return mix(float3(.53,.74,1.),float3(1.04,1.,.865),hash(h+1887u))*intensity*(.1+.90*j)*v;
}
float3 beacon(float2 uv,float2 center,float rad){
 float2 d=(uv-center)/rad;
 float r=dot(d,d);
 return float3(.8,.915,1.)*(1.54*exp(-r)+.266*exp(-r*.062)+.077*exp(-r*.006)+.021*exp(-r*.0006));
}
// Finite star layers have their own parallax in the final pullback.
float3 dust(float2 ray,float t){
 float flight=s(4.81,7.42,t);
 float retreat=s(7.37,12.83,t);
 float3 light=0.;
 for(int i=0;i<3;i++){
    float z=1.+float(i)*.94-.21*flight+.44*retreat;
    float2 at=ray*z+float2(.085*retreat-.068*flight,.014*flight+.006*t);
    float2 g=at*(5.+float(i))+float(i)*98.7;
    int2 k=int2(floor(g));
    uint h=uint(k.x)*0x94257683u+uint(k.y)*0xae832781u;
    float2 sep=fract(g)-(.078+.844*float2(hash(h+17u),hash(h+160u)));
    float len=length(sep)/((5.+float(i))*z);
    float magnitude=hash(h+1u);
    float sz=.00061+.0031*sq(sq(hash(h+41u)))/float(i+1);
    float v=.32*gauss(len/sz)+.073*gauss(len/(sz*3.2))+.017*gauss(len/(sz*9.5));
    v*=sq(magnitude)*.0011/(sz+.00031)*(.88+.12*sin(t*.87+float(h%100u)));
    light+=v*mix(float3(.66,.84,1.),float3(1.,.917,.759),hash(h+1852u));
 }
 return light*s(4.95,7.44,t);
}
// Fine-scale extinction in the Galactic plane and separate, nearer star clouds.
float3 interstellar(float2 plane, float mass, float t, texture3d<float> noise){
 float travel=s(4.32,7.37,t)-s(7.54,12.48,t)*.82;
 float2 base=turn(plane,.38);
 base.y-=.024*sin(6.88*base.x);
 float2 uv=base*(1.-.146*travel)+float2(.028,-.014)*travel;
 float vignette=gauss((uv.y+.015)/.115);
 float soft=fbm(noise,float3(uv*float2(32.,48.),12.2));
 float grain=fbm(noise,float3(uv*float2(111.,176.)+soft*2.9,78.));
 float brash=fbm(noise,float3(uv*float2(335.,560.)+grain*1.05,98.));
 float stria=uv.y+.036*(soft-.5)+.021*(grain-.5)+.012*sin(uv.x*16.1)+.015;
 float fold=gauss(stria/.035);
 float3 w=float3(.53,.738,1.);
 float3 chalk=mix(w,float3(1.,.922,.811),s(.14,.5,mass));
 float floss=.83*(grain-.5)+.61*(brash-.5);
 float3 grainLight=chalk*(.116*floss+.022)*vignette*(.57+mass);
 grainLight+=w*.039*gauss((stria-.012)/.0046)*(.31+.87*grain)*fold;
 grainLight+=points(plane,338.,.00012,.59,67328093u)*vignette*(.38+mass);
 grainLight+=points(uv,228.,.000138,.69,4687u)*fold*(.48+mass);
 return grainLight;
}
float3 skyStars(float2 sky,float t,float dream,float blur,texture2d<float> galaxy,texture3d<float> noise){
 float deep=s(5.36,7.51,t),out=s(7.68,12.7,t);
 float scale=.845-.204*s(2.82,7.48,t)+.258*out;
 float2 g=sky*scale;
 // A subtle arc in the star river. Conserve the shape as it turns from image to sky.
 g.y+=.046*sq(g.x)+.014*sin(g.x*8.1+.28)+.035*gauss((g.x+.06)/.26)*out;
 float2 uv=turn(g,-.151);
 uv=uv/(1.+.115*dot(uv,uv));
 float2 edge=max(abs(uv)-.446,0.);
 uv=sign(uv)*(min(abs(uv),float2(.446))+.052*tanh(edge/.052))+.5;
 float3 tex=galaxy.sample(linearTex,uv,level(.06+.7*blur)).rgb;
 float3 avg=galaxy.sample(linearTex,uv,level(2.03+.32*blur)).rgb;
 float3 mixtex=mix(avg,tex,.345-.12*blur);
 float3 span=mixtex*float3(.842,.985,1.157);
 float density=dot(avg,float3(.31,.53,.16));
 float3 dark=float3(.008,.015,.046);
 float3 color=max(float3(0),span-float3(.033,.047,.057));
 float cloud=s(3.87,7.61,t);
 color=color*(.579+.317*cloud);
 color*=1.-.183*s(.239,.443,density)*out;
 color+=interstellar(g,density,t,noise)*(.46+.48*cloud);
 color=max(color,float3(.0));
 color+=dark+float3(.014,.018,.041)*density;
 float wisps=fbm(noise,float3(uv*float2(56.,99.),6.34+.087*t));
 color*=.90+.207*wisps;
 float2 close=sky*(scale-.07-.059*deep+.075*out);
 float3 extra=points(g,151.,.000218,.555,4850u);
 extra+=points(g,96.,.000247,.557,692344u)*s(.045,.31,density);
 extra+=points(close,42.,.000487,.805,12789u);
 extra+=points(g,61.,.000291,.91,64143u);
 extra+=points(close,19.,.000537,1.21,82348u);
 extra+=beacon(close,float2(.033,.023),.000525)+beacon(close,float2(.052,.011),.00033)*.81+beacon(close,float2(.037,.0035),.00027)*.67;
 color+=extra*(1.01-.43*min(blur,1.f))+dust(sky,t);
 float blueTint=gauss((g.y+.46*g.x-.14)/.14)*(.6+wisps*.36);
 color+=float3(.009,.018,.042)*blueTint;
 color+=float3(.021,.033,.045)*gauss((g.y+.412*g.x)/.116)*(.17+wisps);
 return color;
}
struct Water {float2 shift;float light,ao,phase,echoShift;};
Water surfaceWaves(float2 q,Camera c,float t,texture3d<float> noise){
 float sy=max(.0001f,(q.y-c.offset.y)/F);
 float dist=c.y/sy;
 float2 at=float2(c.x+(q.x-c.offset.x)*dist/F,dist-c.d);
 float l=clamp(dist,.5f,200.f);
 // Nearly still, overlapping trains of capillary waves running at oblique angles.
 float2 g=at*float2(.408,1.);
 float wind=fbm(noise,float3(g*2.3,.33*t));
 float longW=sin(dot(g,float2(2.38,12.7))+wind*4.2-2.6*t)+.69*sin(dot(g,float2(-5.72,17.94))+2.8*t+wind*3.);
 float midW=sin(g.x*18.1+g.y*43.5-4.5*t+wind*5.)+.74*sin(-g.x*28.46+g.y*48.+6.6*t+wind*6.15);
 float cap=nz(noise,float3(g*float2(29.5,78.8),t*1.28))-.5;
 float micro=nz(noise,float3(g*float2(63.,148.)+wind*4.,t*2.2))-.5;
 float tiny=cap*1.83+.61*micro;
 float near=s(18.,1.5,l),far=s(38.,5.,l);
 float2 slopeW=float2(.31*midW+cap,.49*longW+.27*midW+tiny*.56);
 slopeW*=.00151*(.25+far*.44+near*.47)*(.46+wind);
 float x=at.x-.012*sin(t*.8+.3);
 float dz=at.y-hullSurface(x/1.39)-.011*sin(.83*t);
 float edge=s(1.053,.885,x)*s(-1.177,-.989,x);
 float rim=exp(-abs(dz)*31.)*edge;
 float wv=(dz+.018*sin(x*13.+t*2.))*79.+t*3.1;
 slopeW.y+=.013*exp(-abs(dz)*8.4)*sin(wv)*edge*(.28+wind);
 float reflectShade=1.-.62*exp(-abs(dz)*10.)*edge;
 float light=rim*(.10+.24*s(.31,.57,wind))*(.5+.41*midW);
 float meniscus=gauss((dz+.061+.007*midW)/.005);
 light+=edge*meniscus*(.05+.14*wind)*(.753+.24*longW);
 float inc=gauss((at.x-.58)/.96)*s(.06,.24,abs(dz))*s(6.,.2,l);
 light+=inc*.032*sq(max(.0f,.65*midW+.26*longW+tiny*.68));
 // Side light fragmented by capillary crests. The reflection broadens towards the lens.
 float bloom=gauss((q.x+.236)/(.041+.071*s(0.,.38,sy)));
 float mirror=s(.006,.084,sy)*s(.324,.02,sy)*bloom;
 float glints=s(.48,1.52,tiny*.75+midW*.41+.32*longW);
 light+=mirror*(.016+.033*wind+glints*.20)*s(.136,.57,abs(dz));
 float wake=exp(-abs(dz)*13.)*edge;
 light+=.073*wake*pow(max(0.f,cos(wv+.33*midW)),6.f);
 // Group and phase velocity differ. A short initial depression releases the train.
 float elapsed=t-3.65;
 float2 finger=body(float2(1291.,677.),3.65,true).xz;
 float2 rvec=at-finger;
 float radius=length(rvec)+1.e-5;
 // One leading gravity wave with a receding, weaker capillary tail.
 float age=max(0.f,elapsed);
 float crest=.437*age-.034*age*age;
 float drift=radius-crest;
 float gate=s(-.012,.058,elapsed)*s(2.65,1.33,elapsed);
 float shade=s(.02,-.095,dz);
 float damp=gate*exp(-.73*age)*shade;
 float spread=.017+.034*age;
 float phase=drift*(128.-23.*age)+age*2.85;
 float profile=gauss(drift/spread);
 float secondary=gauss((drift+.044+.014*age)/(spread*.952));
 float wave=profile*(sin(phase)+.118*sin(phase*1.71));
 wave+=.203*secondary*sin(phase*1.15-1.6);
 float rip=wave*damp;
 float bend=mix(.036,.0047,s(.32,1.66,elapsed));
 slopeW+=rvec/radius*rip*bend;
 float facet=s(.05,.97,.69*wind+.216*midW+.19*longW+.18);
 float oblique=.58+.42*abs(rvec.y/radius);
 float thin=gauss((drift-.009-.0019*midW)/(.0048+.0031*age));
 float fringe=gauss((drift+.038+.011*age)/(.0058+.006*age));
 light+=damp*(.225*thin+.103*profile*sq(max(0.f,sin(phase+.23)))+.067*fringe)*(.43+1.64*facet)*oblique;
 light+=.244*s(3.614,3.695,t)*gauss((radius-.011)/.0045)*(.7+.24*midW);
 light+=.094*s(3.61,3.71,t)*gauss(radius/.021);
 reflectShade*=1.-.35*damp*gauss((drift+.008)/(.009+.009*age));

 float3 ray=float3((q.x-c.offset.x)/F,-sy,1.);
 float3 up=normalize(float3(slopeW.x,1.,slopeW.y));
 float3 reflected=reflect(ray,up);
 float2 shift=F*(reflected.xy/max(.46f,reflected.z)-float2(ray.x,sy));
 shift=clamp(shift,float2(-.22),float2(.22));
 float echo=saturate((c.d-.31-dist)/(c.d-.31));
 return {shift,light,reflectShade,abs(rip),echo};
}
// Narrow banks of cold vapour slide slowly across the distant water.
float3 lowFog(float2 q,float t,texture3d<float> noise){
 float2 g=float2(q.x+t*.0037,q.y);
 float flow=fbm(noise,float3(g*float2(8.,28.),.074*t+87.));
 float spray=fbm(noise,float3(g*float2(23.,72.)+float2(.57,1.19)*flow,t*.044+13.67));
 float gauze=fbm(noise,float3(g*float2(37.,141.)+spray*2.88,t*.039+39.));
 float w=.35*flow+.45*spray+.20*gauze;
 float drift=(w-.5)*.026;
 float base=gauss((g.y-.003+drift)/(.011+.02*flow));
 float ribbon=gauss((g.y+.006-.008*flow+drift)/(.004+.014*spray));
 float distant=gauss((g.y+.015+drift)/(.018+.03*w));
 float haze=(.42*base+.62*ribbon+.23*distant)*s(.246,.714,w);
 float beam=gauss((g.x+.204)/.255);
 return float3(.763,.856,1.)*(.133+.097*beam)*haze;
}
// Paired wavefronts and a near layer of stars skim the hull in front of the far field.
float3 celestialWake(float2 r,float t,texture3d<float> noise){
 float d=.79-r.x;
 if(d<0.)return float3(0.);
 float gate=s(.15,1.97,d)*s(7.92,4.32,d)*s(7.29,8.58,t);
 float3 glow=0.;
 float flow=d-.459*t;
 float ridges=nz(noise,float3(12.*flow,37.*r.y,.29*t));
 float bank=fbm(noise,float3(1.91*flow,5.*r.y,.21*t));
 float bow=.023+.013*sin(1.40*d-.611*t+.75)+.0045*sq(d);
 for(int side=0;side<2;side++){
   float i=side==0?-1.:1.;
   float separation=.014+.019*d+.069*max(0.f,d-1.47);
   float drift=bow+i*(separation+.009*cos(d*3.2-.68*t+i));
   float y=r.y-drift;
   float n=fbm(noise,float3(flow*7.29,y*37.,i*17.+.32*t));
   float v=fbm(noise,float3(flow*2.9,y*7.91,i*19.+.26*t));
   y-=(v-.51)*(.059+.017*d)+.064*(bank-.5);
   float thickness=.0048+d*.00169;
   float main=gauss(y/thickness);
   float cloud=gauss(y/(.028+.014*d));
   float sideWave=gauss((y+i*(.02+.006*d))/(thickness*1.13));
   float surf=gauss((y-i*.007)/(.016+.006*d));
   float layer=gauss(y/(.13+.02*d));
   float f=(.73+.176*sin(flow*14.+v*8.17+2.*i)+.106*cos(d*31.+6.8*n))*(.54+.57*s(.294,.576,v));
   float intensity=main*(.064+.29*s(.26,.734,n))+.081*sideWave*v;
   intensity+=cloud*pow(n,3.f)*.321+layer*.052*v+surf*ridges*.089;
   float3 flecks=points(float2(flow,y),48.,.0028,1.06,612345u);
   float3 specs=points(float2(flow*.89,y),31.,.0036,.93,193519u);
   glow+=gate*(.465+.59*s(.225,.56,v))*(float3(.589,.835,1.)*intensity*f+(flecks*.73+specs*.63)*(main+cloud));
 }
 return glow;
}
float3 keelGlow(float2 r,float t,texture3d<float> noise){
 float x=r.x;
 float traverse=x+.319*t;
 float cut=gauss((x+.17)/1.27);
 float w=fbm(noise,float3(traverse*2.64,r.y*12.,58.14+t*.36));
 float wave=r.y-.016+.029*x*x+.01*x+.022*(w-.53)+.007*sin(9.49*x+1.47*t);
 float sheet=gauss(wave/.074);
 float edge=gauss(wave/.021);
 float flake=gauss(wave/.011);
 float low=gauss((wave-.034)/.023);
 float grain=fbm(noise,float3(traverse*21.44,r.y*47.,5.79+.34*t));
 float3 motes=points(float2(traverse,r.y),44.,.003,.91,462813u);
 float3 rim=points(float2(traverse*.61,r.y),18.,.0055,1.12,1625434u);
 float3 under=float3(.518,.80,1.)*cut*(.146*edge*w+.067*sheet*grain+.064*flake*grain);
 under+=float3(.823,.92,1.)*cut*low*.054*w;
 return under+cut*(edge*(motes+.65*rim)+sheet*(motes*.46+.31*rim));
}
kernel void flow(uint2 id [[thread_position_in_grid]],PAR,
 IMG(hull,0),IMG(echo,1),IMG(galaxy,2),IMG(lake,3),texture3d<float> noise[[texture(4)]],
 texture2d<float,access::read_write> sum[[texture(5)]]){
 float t=p.t;
 float2 coord=(float2(id)+.5)/float2(p.w,p.h);
 float2 frame=(coord-.5)*float2(1.,ratio)+float2(p.dx,p.dy)/p.w;
 float theta=angle(t);
 float2 v=turn(frame,-theta);
 Camera cam=camera(t);
 float dist=v.y-cam.offset.y;
 float dream=s(5.29,7.11,t);
 bool water=dist>0.&&t<7.14;
 Water surf={float2(0.),0.,1.,0.,0.};
 if(water)surf=surfaceWaves(v,cam,t,noise);
 float fade=1.-s(5.23,7.11,t);
 float2 off=surf.shift*fade;
 float hY=mix(cam.offset.y,-.71,s(5.7,7.14,t));
 float elev=abs(v.y-hY);
 float2 ray=float2(v.x,elev+hY);
 ray.x+=.037-.079*s(-.25,5.4,t)+.079*s(5.32,11.98,t);
 ray.y+=-.218+.159*s(-.1,5.58,t)+.102*s(4.77,8.17,t)+.038*s(8.12,11.82,t);
 ray+=off;
 float3 star=skyStars(ray,t,dream,surf.phase*2.,galaxy,noise);
 float3 bg=star;
 if(t<7.14){
   float2 lakeUV=float2(.5+(v.x+off.x+.021-.046*s(0.,5.5,t))*.873,.607-(elev+off.y)*2.56);
   float3 shore=lake.sample(linearTex,lakeUV,level(.24)).rgb;
   float fadeMist=1.-s(.006,.235,elev);
   float3 fog=shore*float3(.58,.646,.664)*(.18+.715*fadeMist);
   float2 bank=float2(v.x+off.x,dist+off.y*.8);
   float3 mist=lowFog(bank,t,noise);
   float sweep=gauss((v.x+.219+.05*s(.0,5.,t))/.211);
   float velvet=gauss((dist+.006)/.104);
   fog+=mist+float3(.061,.081,.094)*sweep*velvet;
   fog+=float3(.018,.027,.044)*gauss((dist+.14)/.144)*(.5+sweep);
   float lakeshine=fbm(noise,float3((v.x+.006*t)*8.2,dist*63.,t*.07));
   fog+=float3(.037,.067,.09)*gauss((dist-.002)/.024)*(.17+.74*lakeshine);
   float clear=s(.012,.145,elev);
   float starsWeight=mix(.08+.679*clear,1.,dream);
   bg=star*starsWeight+fog*(1.-dream);
   if(water){
     bg*=mix(float3(.887,.942,1.005),float3(1.),dream);
     bg+=float3(.006,.015,.024)*fade;
     float2 displace=turn(off*(surf.echoShift+.060*s(0.,.112,surf.echoShift)),theta)/float2(1.,ratio);
     float2 refuv=coord+displace;
     float4 copy=echo.sample(bound,refuv,level(0));
     float smudge=(1.01+surf.echoShift*1.9+surf.phase*3.)*fade;
     float2 delta=turn(float2(0.,smudge/p.w),theta)/float2(1.,ratio);
     copy=.58*copy+.21*echo.sample(bound,refuv+delta,level(0))+.21*echo.sample(bound,refuv-delta,level(0));
     float4 same=echo.sample(bound,coord,level(0));
     copy=mix(same,copy,s(.0,.024,surf.echoShift));
     float opacity=fade*clamp(.865-.44*surf.echoShift-.21*surf.phase,.0f,1.f);
     opacity*=1.-.36*s(4.6,5.98,t)*s(.06,.53,surf.echoShift);
     bg=bg*(1.-opacity*copy.a)+copy.rgb*float3(.60,.715,.779)*opacity;
     // Thin highlights picked up on the near face of the travelling wave.
     float3 flash=points(ray*.705,35.,.00052,1.19,84322u);
     float2 still=ray-off*(.69+.19*s(4.63,5.39,t));
     flash+=beacon(still,float2(-.037,.0025),.00126)*.91+beacon(still,float2(-.094,.009),.00088)*.95;
     flash+=beacon(still,float2(.035,-.012),.00091)*.86+beacon(still,float2(.024,-.026),.00064)*.674;
     float motion=min(.67f,surf.phase*3.6);
     bg+=flash*fade*(.27+.48*s(1.54,3.73,t))*(.477+motion+.61*surf.echoShift);
     bg=mix(bg,bg*surf.ao+float3(.692,.87,1.)*surf.light,fade);
   }
 }
 float2 local=turn(frame,-cam.roll);
 if(t>7.14){
   float2 r=(local-cam.offset)*(cam.d-.26)/F+float2(cam.x,-cam.y);
   bg+=celestialWake(r,t,noise);
   float trough=gauss((r.y-.06)/.052)*gauss(r.x/1.44);
   bg*=1.-.14*trough;
   float drift=fbm(noise,float3(.99*r.x+t*.39,9.07*r.y,13.+t*.17));
   bg+=float3(.083,.113,.161)*gauss((r.y+.006-.08*(drift-.5))/.21)*gauss((r.x+.63)/2.57)*drift;
   float aura=gauss(r.x/1.67)*gauss((r.y-.029)/.153);
   bg+=float3(.044,.078,.104)*aura;
 }
 float4 man=hull.read(id);
 float veil=(1.-s(0.,2.97,t))*.12;
 man.rgb=man.rgb*(1.-veil)+man.a*float3(.171,.271,.421)*veil;
 bg=bg*(1.-man.a)+man.rgb;
 if(t>7.14){
   float2 r=(local-cam.offset)*(cam.d-.26)/F+float2(cam.x,-cam.y);
   bg+=keelGlow(r,t,noise);
   float stream=gauss((r.y-.02-.012*r.x)/(.037+.006*abs(r.x)))*gauss(r.x/1.28);
   float veilStrength=s(8.02,9.48,t)*.128*stream;
   bg=mix(bg,star,veilStrength*man.a);
   float lightWrap=(1.-hull.sample(bound,coord+float2(-1.7,-2.4)/float2(p.w,p.h),level(0)).a)*man.a;
   bg+=lightWrap*star*.16;
   float2 nearP=turn(frame,-theta)*(.54+.64*s(7.21,12.67,t))+float2(.14*s(8.13,12.7,t),.002*t);
   float forward=s(7.41,9.82,t);
   float3 passing=points(nearP,12.2,.00164,.177,73746352u)+points(nearP,19.,.00073,.391,8193832u);
   bg+=passing*forward*(1.-man.a*.57);
 }
 if(water && dist>.003 && t<5.88){
   float2 nudge=turn(float2(0.,.00232),theta)/float2(1.,ratio);
   float hullEdge=hull.sample(bound,coord-nudge,level(0)).a;
   float overlap=echo.sample(bound,coord+nudge,level(0)).a;
   float2 wpos=(v-cam.offset)*(cam.d-.32)/F+float2(cam.x,-cam.y);
   float glitter=fbm(noise,float3(wpos*float2(31.,184.),.629*t));
   float waterline=max(0.f,hullEdge-man.a)*overlap;
   float gap=gauss((wpos.y-.005)/.072);
   bg+=fade*float3(.084,.134,.181)*waterline*gap*s(.398,.74,glitter);
 }
 float3 old=p.sample>0?sum.read(id).rgb:float3(0.);
 sum.write(float4(old+min(bg*bg,float3(4.))*p.weight,1.),id);
}
kernel void printFilm(uint2 id[[thread_position_in_grid]],PAR,IMG(sum,0),
 texture2d<float,access::write> film[[texture(1)]]){
 float2 uv=(float2(id)+.5)/float2(p.w,p.h);
 float3 c=sum.read(id).rgb;
 float m=log2(p.w/1920.);
 float3 scatter=sum.sample(linearTex,uv,level(2.8+m)).rgb*.28+
 sum.sample(linearTex,uv,level(4.73+m)).rgb*.37+sum.sample(linearTex,uv,level(6.64+m)).rgb*.35;
 c=sqrt(max(float3(0.),c*.973+scatter*.127));
 float2 q=(uv-.5)*float2(1.,.777);
 c*=1.054-.74*dot(q,q);
 c*=float3(1.004,1.003,1.011);
 float3 over=max(float3(0.),c-.687);
 c=min(c,float3(.687))+.313*(1.-exp(-over/.313));
 uint key=id.x+id.y*8192u+uint(p.frame)*39078169u;
 float dither=hash(key)+hash(key+13567u)-1.;
 c+=dither*(.006+.003*c.g);
 film.write(float4(c,1.),id);
}
