#include <metal_stdlib>
using namespace metal;
struct Para {float t,sx,sy,width; int layer,nx,ny,idx; float rnd,shutter,h,pad;};
#define P constant Para &p [[buffer(0)]]
#define T2(n,a) texture2d<float> n [[texture(a)]]
#define N3 texture3d<float> nv [[texture(9)]]
constexpr sampler lin(filter::linear,address::clamp_to_edge,mip_filter::linear);
constexpr sampler ns(filter::linear,address::repeat);
constant float pi=3.14159265;
constant float asp=9./16.;
float sat(float a){return clamp(a,0.f,1.f);}
float sq(float a){return a*a;}
float bell(float x){return exp(-x*x);}
float s(float a,float b,float x){float y=sat((x-a)/(b-a));return y*y*(3.-2.*y);}
float2 rot(float2 a,float theta){float c=cos(theta),h=sin(theta);return float2(a.x*c-a.y*h,a.y*c+a.x*h);}
float rand1(uint a){a^=a>>16;a*=0x7feb352du;a^=a>>15;a*=0x846ca68bu;a^=a>>16;return float(a)*2.3283064e-10;}
float rnd(float2 a){float3 p3=fract(a.xyx*float3(.1031,.11369,.13787));p3+=dot(p3,p3.zyx+19.19);return fract((p3.x+p3.y)*p3.z);}
float nz(texture3d<float> nv,float3 a){return nv.sample(ns,a*(1./128.)).r;}
float fb(texture3d<float> nv,float3 a){
 float q=nz(nv,a)*.52; a=a.zxy*2.06+3.45;q+=nz(nv,a)*.255;a=a.zxy*2.12+23.18;q+=nz(nv,a)*.132;a=a.zxy*2.04+4.4;q+=nz(nv,a)*.063;return q+nz(nv,a*2.02)*.03;}
float fn(texture3d<float> nv,float2 a,float z){return fb(nv,float3(a,z));}
float4 straight(float4 a){return float4(a.rgb/max(.003f,a.a),a.a);}
float4 alpha(float3 c,float op){return float4(c*sat(op),sat(op));}
struct FS {float4 pos [[position]];float2 uv;};
float2 jitter(constant Para &par){return float2(par.sx,par.sy)/par.width;}
vertex FS full(uint id [[vertex_id]],P){
 float2 uv=float2((id<<1)&2,id&2);
 return {float4(uv*float2(2,-2)+float2(-1,1),0,1),(uv-.5)*float2(1,asp)+jitter(p)};
}
float surge(float t){return s(3.16,4.0,t);}
float2 quake(float t){
 float k=.00044+.005*bell((t-5.71)/.227)+.00168*bell((t-9.94)/.28)+.0027*bell((t-3.62)/.31);
 return k*float2(sin(t*24.4)+.41*sin(t*37.),cos(t*34.)+.33*sin(t*61.));
}
float pull(float t){return .168+.799*s(-.88,3.74,t);}
float2 pupil(float t){return float2(.128*bell((t-.3)/1.56)-.025+surge(t)*.04,-.005+.010*cos(1.2*t)-.078*surge(t));}
float3 deep(float2 q,float t,texture2d<float> eye,texture3d<float> nv){
 float z=pull(t),open=s(1.34,2.97,t);
 float2 a=(q-pupil(t))*z*float2(1672.,1672.);
 if(abs(a.y)>352.)a.y=sign(a.y)*(352.+106.*tanh((abs(a.y)-352.)/106.));
 a.x+=.000044*a.y*a.x;
 a.y+=.000034*a.x*a.x;
 float x=a.x, y=a.y;
 float d=sq(x/322.);float e=sqrt(max(.0f,1.-d));
 float rad=length(a);
 float rim=8.+37.*min(d,1.)+4.*sin(x/100.)+1.3*sin(x/21.);
 float top=-252.*e+10.*d,bot=240.*e-2.*d;
 float o=1.-open;
 float cc=rim+11.*(1.-e)-17.*s(1.44,2.6,t)+1.3*sin(x*.12)*o;
 float up=mix(top,cc,o),dn=mix(bot,cc,o)-4.*o;
 float dy=y;
 float cov=max(up-y,y-dn);
 if(abs(x)<322. && cov>0.){
  float b=y<up?up:dn;float signY=y<up?-1.:1.;
  float margin=(y-b)*signY;
  float range=max(12.f,signY*((signY<0.?-478.:470.)-b));
  float fall=sat(margin/range);
  float weight=1.-pow(1.-fall,1.29);
  dy=y+(signY<0.?top-up:bot-dn)*(1.-weight);
  dy+=signY*o*(1.-fall)*(2.+4.*sin(x*.04+1.7*fall));
  dy=mix(y,dy,s(322.,288.,abs(x)));
 }
 float2 skinUv=(float2(x,dy)+float2(844,468))/float2(1672,941);
 float3 c=eye.sample(lin,skinUv,level(0)).rgb;
 c*=.99+.05*fn(nv,a*.066,1.03);
 if(cov<=0. && abs(x)<322.){
  float2 pos=a+float2(11.,-8.)*s(2.08,2.86,t)*s(238.,74.,rad);
  pos*=1.+s(183.,59.,rad)*(-.31+.35*s(2.06,3.12,t));
  float3 iris=eye.sample(lin,(pos+float2(844,468))/float2(1672,941),level(0)).rgb;
  float2 glint=a+float2(-41.+31.*sin(.94*t),149.-17.*cos(t*2.19));
  float ray=fn(nv,glint*float2(.031,.082)+float2(-.42*t,.54*t),4.2+.6*t);
  float shine=bell(glint.x/158.)*bell(glint.y/52.)*s(.43,.74,ray);
  iris+=float3(.38,.76,.99)*shine*open*.58;
  iris*=1.-.54*o*exp(cov/28.);
  iris*=.75+.51*s(1.45,2.37,t);
  iris+=float3(.78,.37,.09)*.18*bell((rad-159.)/77.)*open; c=mix(c,iris,s(1.,-12.,cov));
 } else {
  float shade=s(361.,279.,abs(x))*s(-45.,20.,cov)*exp(-abs(cov)*.010);
  c*=1.-.38*shade*o;
  c+=float3(.086,.158,.179)*bell((cov-13.)/6.)*s(326.,260.,abs(x))*o*o;
  c*=1.-.79*bell(cov/12.)*s(351.,264.,abs(x))*o;
  c*=.69+.20*open;
 }
 float light=fn(nv,a*.005+float2(.3*t,-.21*t),1.34+t*.28);
 c*=.70+.57*light+.07*sin(4.*t+.02*y)*light;
 float haze=(1.-open)*.448+.06;
 float caust=fn(nv,a*float2(.006,.012)+float2(-.34*t,.69*t),4.01+.3*t);
 c*=1.+.32*(caust-.47)*s(195.,317.,rad);
 c=mix(c,float3(.009,.105,.16)*(.87-.97*q.y),haze);
 c+=float3(.128,.062,.01)*bell(rad/285.)*s(1.38,2.75,t);
 return c;
}
float3 ceiling(float2 q,float t,texture3d<float> nv){
 float h=s(3.96,5.68,t);
 float2 vp=float2(.10-.094*h,-.27+.13*h);
 float2 r=q-vp;
 float l=length(r*float2(1.,1.9));
 float3 c=mix(float3(.002,.031,.064),float3(.012,.29,.4),exp(-l*1.8-.76*q.y));
 float2 b=r*float2(1.1,3.4)/(1.+h*h*2.);
 float n=fn(nv,b*19.,5.+t*.86);
 float m=fn(nv,b*51.+n*1.4,3.+t*1.1);
 float v=(.42+.58*h)*(.64+1.65*s(.39,.72,n*.7+m*.3));
 float3 sun=mix(float3(.36,.87,1.),float3(.95,1.17,1.22),h);
 c+=v*sun*exp(-l*(9.-4.*h))*(.91+.39*h);
 float caustics=s(.42,.06,abs(r.y))*(n*.6+.4*m);
 c+=float3(.12,.28,.32)*caustics;
 return c;
}
float liftCam(float t){return s(10.36,10.825,t);}
float hydro(float t){return .174+.011*s(5.6,7.5,t)-.034*s(9.28,10.51,t)+.286*liftCam(t);}
float hor(float t){return .066-.044*s(5.65,8.76,t)-.092*s(9.01,10.7,t)+.286*liftCam(t);}
float2 centerOcean(float t){return float2(.006*sin(1.56*t),hydro(t));}
float wave(float2 q,float t,texture3d<float> nv,thread float &foam){
 float z=(q.y-hor(t))/max(.01f,hydro(t)-hor(t));
 float2 w=float2(q.x-centerOcean(t).x,(1.-z)*.63)/max(.47f,z*.57+.43);
 float r=length(w);
 float rough=fn(nv,w*float2(78.,73.),t*1.14)-.5;
 float small=fn(nv,w*247.+rough*1.4,t*2.31)-.5;
 float swell=fn(nv,w*21.,t*.794)-.5;
 float peak=fn(nv,w*488.,t*3.46)-.5;
 float detail=rough+.84*small+.62*peak;
 float pressure=max(t-9.52f,0.f);
 float radius=.044+pressure*.479;
 float a=r-radius;
 float wv=a+.042*rough+.044*swell+.019*small+.011*peak;
 float line=bell(wv/.022)+.43*bell((wv+.061)/.019)+.22*bell((wv+.116)/.018);
 line+=.18*bell((wv-.023)/.069);
 float hit=s(9.52,9.85,t);
 float b=r-.052-(t-5.65)*.13;
 float splash=bell((b+rough*.045)/.035)*s(5.7,6.05,t)*s(10.,6.,t);
 float wake=hit*line;
 foam=(wake*(.69+detail*1.71)+splash*(.51+detail)+.26*hit*s(.015,-.05,a)*s(-.39,-.04,a)*s(-.11,.28,detail))*s(.0,.35,z);
 float trough=hit*bell((wv+.11)/.086);
 foam+=trough*.13*s(.03,.22,detail)*(.6+.4*cos(wv*173.+rough*6.));
 foam-=.229*hit*bell((wv-.051)/.027);
 foam-=.115*hit*bell((wv+.034)/.013);
 return (.012*wake+.014*splash-.012*hit*bell((wv-.035)/.042))*s(.0,.45,z);
}
float3 ocean(float2 q,float t,texture2d<float> sea,texture3d<float> nv){
 float2 uv=.5+q/float2(1,asp);
 float h=hor(t);
 float zoom=.902+.07*s(5.66,9.45,t);
 uv.x=.5+q.x*zoom-.003*cos(t);
 float d=q.y-h;
 uv.y=.557+d/(d<0.?(.691f+.37*liftCam(t)):(.824f));
 float foam=0.;
 float vv=0.;
 if(d>0.){
  vv=wave(q,t,nv,foam);
  float f=fn(nv,float2(q.x*133.,q.y*510.+t*1.31),t*.83);
  uv.y+=(f-.5)*.017*s(0.,.09,d)+vv;
  uv.x+=(fn(nv,q*47.,t*.6)-.5)*.012;
 }else {
  float2 offs=float2(t*.002,t*-.001)*s(0.,-.11,d);
  uv+=offs;
 }
 float3 c=sea.sample(lin,uv,level(0)).rgb;
 if(d>0.){
  float shadow=bell(q.x/.28)*bell((q.y-hydro(t))/.097);
  float hd=s(9.48,9.944,t)*s(10.68,10.25,t);
  float2 pressurePoint=(q-centerOcean(t))/float2(.174+.32*max(0.f,t-9.48f),.09+.118*max(0.f,t-9.48f));
  c=mix(c,c*float3(.46,.661,.764),hd*exp(-dot(pressurePoint,pressurePoint))*.84);
  c*=1.-.41*shadow*(1.-s(9.6,10.74,t));
  c*=1.+min(0.f,foam)*1.39;
  c=mix(c,float3(.87,.92,.945)+.096*q.x,sat(foam));
  c+=float3(.088,.083,.076)*s(.007,.017,vv);
 }
 return c*float3(.95,.99,1.);
}
float2 sunloc(float t){return float2(.218+.012*s(12.5,15.3,t),-.094-.024*s(13.,15.5,t));}
float2 tracking(float t){return float2(-.074*s(12.95,15.61,t),.005);}
float3 sunrise(float2 q,float t,texture2d<float> dawn){
 float phase=s(12.51,15.8,t);
 float2 uv=float2(.72,.336)+(q-sunloc(t))*float2(.896,1.438);
 float g=s(.32,.94,uv.y);
 uv.y-=.082*phase*g;
 uv.x+=(.5-uv.x)*.17*phase*g;
 float3 c=dawn.sample(lin,uv).rgb;
 c=mix(c,float3(dot(c,float3(.23,.66,.11))),.11);
 c*=float3(1.,.98,.96);
 c+=float3(.66,.49,.14)*bell(length(q-sunloc(t))/.033);
 return c;
}
fragment float4 background(FS in [[stage_in]],P,T2(eye,0),T2(sea,1),T2(dawn,2),T2(surf,10),N3){
 float t=p.t;float2 a=in.uv+quake(t);float3 c;
 if(t<3.625)c=deep(a,t,eye,nv);
 else if(t<5.66667){
  float m=t-3.625;
  float h=s(.13,2.24,m);
  float2 vp=float2(.042-.031*h,-.222+.077*h);
  float2 scale=float2(.833,1.502)*(1.-.59*h);
  float2 coord=(a-vp)*scale+float2(.528,.133);
  float turbulence=fn(nv,coord*15.,1.27*t);
  coord+=float2(turbulence-.5,fn(nv,coord*26.,2.1*t)-.5)*.038;
  float3 base=surf.sample(lin,coord).rgb;
  float3 low=ceiling(a,t,nv);
  c=base*float3(.58,.65,.817)*(.95+.25*h)+low*(.20+.136*h);
  c+=float3(.007,.065,.081);
 }
 else if(t<10.75)c=ocean(a,t,sea,nv);
 else c=sunrise(a,t,dawn);
 return float4(c,1.);
}
struct Mesh {float4 clip [[position]];float2 uv; float3 xyz; float4 extra;};
float3 spinX(float3 a,float ang){a.yz=rot(a.yz,ang);return a;}
float3 spinY(float3 a,float ang){a.xz=rot(a.xz,ang);return a;}
float3 spinZ(float3 a,float ang){a.xy=rot(a.xy,ang);return a;}
float4 project(float3 w,float2 offset,constant Para& par){
 float2 screen=w.xy+(offset-jitter(par)-quake(par.t))*w.z;
 return float4(screen*float2(2,-2./asp),.42*w.z,w.z);
}
float2 origin(float t){
 float rise=s(5.404,6.405,t);
 float y=.236-.343*rise-.013*s(6.41,7.37,t)+.11*s(7.32,9.06,t)-.086*s(9.24,10.24,t)-.233*s(10.24,10.88,t)+.144*liftCam(t);
 y+=.009*bell((t-9.37)/.248);
 return float2(.006*sin(t*1.56),y);
}
float span(float t){return 1.17-.335*s(6.74,8.87,t)-.098*s(8.99,10.29,t)+.17*s(10.27,10.98,t);}
float flight(float t){return s(6.49,8.83,t);}
float3 pose(float2 uv,float t,bool rear, thread float &flex,thread float &illum){
 float u=(uv.x-.5)*2.,x=abs(u),side=u<0.?-1.:1.;
 float y=(uv.y-(rear?.191f:.347f))*(rear?.833f:.80f);
 float chord=s(.09,.24,x)*s(.36,.205,y-.47*(x-.12));
 float tail=s(.158,.284,y)*s(.237,.15,x-.38*max(0.f,y-.124f));
 chord*=1.-tail;float reach=s(.08,.36,x);
 float j=max(0.f,x-.119f)*chord;float elbow=min(j,.315f);float wrist=max(0.f,j-.315f);
 float tt=t-(.19*x+.065*s(0.,.2,y))*chord;
 float w=flight(tt);
 float pitch,angle,wristAngle,sweep,sweepOuter,stroke;
 float backlight=0.;
 if(!rear){
  stroke=s(8.98,10.06,tt);
  angle=.47-.96*s(6.66,8.79,tt)+1.06*stroke-.31*s(10.07,10.75,tt);
  wristAngle=.45-.773*s(7.1,8.99,tt)+1.158*s(8.99,10.07,tt)-.512*s(10.11,10.92,tt);
  sweep=.73*(1.-w)+.03+.17*s(9.64,10.29,tt);
  sweepOuter=1.04*(1.-w)+.03+.32*s(9.38,10.44,tt);
  pitch=.21+.57*s(7.55,9.04,tt)-.85*s(9.14,9.98,tt)+.52*s(10.11,10.89,tt);
  backlight=stroke;
 }else{
  float a=tt-10.75;
  angle=.11-.54*s(-.2,.74,a)+.71*s(.89,1.87,a)-.45*s(1.86,3.1,a)+.127*s(3.19,4.43,a);
  wristAngle=angle+.35*cos(a*3.32-.91)*exp(-a*.51)-.096;
  sweep=-.094-.2*sq(sin(a*1.46))-.081*s(2.05,3.93,a);
  sweepOuter=sweep-.105;
  pitch=-.49-.34*sin(a*2.7)-.32*s(2.41,4.14,a);
  backlight=s(12.22,13.27,t);
 }
 float3 fore=float3(cos(angle)*cos(sweep),sin(angle),cos(angle)*sin(sweep))*elbow;
 float3 hand=float3(cos(wristAngle)*cos(sweepOuter),sin(wristAngle),cos(wristAngle)*sin(sweepOuter))*wrist;
 float mask=rear?1.f:.76+.24*w;
 if(!rear)hand*=.994+.006*s(6.91,7.83,tt);
 float zfeather=rear?-.9:.8;
 float3 joint=float3(x-j,0,0)+mask*(fore+hand);
 float rounding=s(0.,.136,x);
 float body=1.-s(.02,.18,x);
 float3 v=float3(0.,y*(rear?.96f:.78f+.19f*w),-.10*body*bell(y/.19)+.08*rounding*sq(sat(y/.32)));
 float feather=s(.53,.92,x)*s(-.25,.056,y);
 float drift=.0039*sin(45.*y+19.*x+6.3*t)*feather+.0025*sin(47.*x+4.*y+7.*t)*s(.091,.27,y);
 v.y+=drift+feather*.006*sin(t*9.53-12.*x);
 if(!rear){
  // Flight feathers unfurl from the leading edge as the outer joint clears the water.
  float release=s(6.62+reach*.31,7.86+reach*.24,t);
  v.y-=.076*chord*(1.-release)*s(.05,.25,y);
  v.z+=.19*chord*(1.-release)*s(.0,.205,y);
  float crown=body*bell((y+.066)/.131);
  v.y+=crown*(.022*cos((t-6.98)*2.49)+.028*bell((t-9.48)/.28));
  v.z-=crown*.031*sin(1.92*t+.71);
 }
 v.z+=.014*sin(x*12.4+t*5.2)*reach+drift*1.8;
 v=spinX(v,pitch*chord);
 v=spinX(v-float3(0.,.18,0.),tail*(rear?-.49+.21*sin(2.66*t):.42+.23*cos(3.5*t)))+float3(0.,.18,0.);
 v=spinZ(v,.33*mix(angle,wristAngle,s(.3,.8,x))*chord);
 float3 point=joint+v;
 if(rear){
  float3 aft=float3(x*(.9+.071*cos(3.72*t)),y*.894+.004*sin(44.*x+3.*t),-.1*body*bell(y/.19)-.61*max(0.f,y-.174f));
  aft=spinX(aft-float3(0.,.19,0.),-.116+.141*sin(2.66*t))+float3(0.,.19,0.);
  point=mix(point,aft,tail);
 }
 point.x*=side;
 point.x+=tail*y*.072*sin(3.*t+3.6*y);
 point.z+=tail*y*zfeather*.212;
 if(rear){
  point=spinZ(point,.205*sin((t-10.49)*2.81)*s(14.97,12.35,t)-.095*s(13.37,14.99,t));
  point=spinY(point,.218*sin((t-10.38)*2.32)*s(15.61,12.47,t));
 }else{
  point=spinZ(point,.027*cos(2.44*t)+.021*sin(4.01*t));
  point=spinY(point,.126*cos((t-7.2)*1.28));
 }
 flex=chord;illum=.89+.14*cos(angle*3.)+.09*backlight-.22*chord*sin(angle*2.8)+.1*side;
 return point;
}
float2 birdPos(float2 uv,float t){
 float f=0.,l=0.;
 float3 w=pose(uv,t,false,f,l)*.5*span(t);return w.xy/(1.+w.z)+origin(t);
}
float rearSpan(float t){return 1.04-.353*s(10.59,11.97,t)+.21*s(11.91,12.98,t)-.456*s(12.75,15.41,t);}
float2 rearLoc(float t){float a=t-10.75;return float2(.045*sin(a*2.73)*s(14.31,12.73,t),-.041+.027*cos(a*2.72)) + tracking(t)+float2(0.,.007*s(12.73,14.5,t));}
constant float4 whales[]={float4(-.238,-.062,.056,1.17),float4(.089,-.037,.049,1.19),float4(-.09,.066,.064,1.084),float4(.17,.071,.065,1.04),float4(-.152,.025,.094,.997),float4(-.035,-.026,.087,.93),float4(.019,.029,.114,.875)};
vertex Mesh anatomy(uint id [[vertex_id]],uint ii [[instance_id]],P){
 float2 uv=float2(id%(p.nx+1),id/(p.nx+1))/float2(p.nx,p.ny);
 Mesh o;o.uv=uv;
 float u=uv.x-.5,v=uv.y,t=p.t;
 float3 a;float2 loc=0.;float4 ex=1.;
 if(p.layer==0){
  float4 b=whales[ii];float k=ii*3.51;
  float wag=sin(t*2.24+k+uv.x*5.);
  float off=2.1*t+k;
  float y=(v-.403)*.4;
  a=float3(u,y+.11*wag*sq(sat((.66-uv.x)/.61)),0.);
  a.z=-.087*s(.48,.04,abs(u))*s(.12,.014,abs(y));
  float fin=s(.17,.24,y);
  a.y+=fin*.039*sin(off+.8);
  a.x+=fin*.06*cos(off);
  a.z-=fin*.1;
  a=spinY(spinZ(a,-.024+.083*sin(t*1.16+k)-.18*surge(t)),.4*sin(k+t*.41));
  a*=b.z*(1.-.132*s(1.14,3.07,t));
  a=spinZ(a,-.054*sin(1.217*t+2.*k));
  a.x+=b.x+t*(.029+.002*ii)+.003*cos(off*.74)+.11*surge(t);
  a.y+=b.y+.012*cos(.978*t+k)+.029*sin(k)*surge(t);
  a.z+=max(.12f,pull(t)+.028f+(b.w-1.)*.74f);
  ex=float4(b.w,0.,0.,0.);
 }else if(p.layer==1){
  float age=t-3.625;
  float high=s(.43,2.16,age);
  float th=.61+age*4.34-5.*v;
  float fin=s(.14,.44,abs(u))*s(.61,.38,v);
  float fluke=s(.494,.93,v);
  float z=-.14*bell(u/.153)*s(.95,.45,v)+.178*fluke*sin(th)+.062*fin*sin(age*2.78+1.34+abs(u)*3.);
  a=float3(u+.128*fluke*sin(th+.91),v-.31+fluke*.036*sin(th)+.07*fin*sin(3.9*t-2.9*abs(u)),z);
  a=spinX(a,-.61-.061*s(.54,2.11,age));
  a=spinZ(a,.29-.39*s(0.,1.9,age));
  a=spinY(a,-.31*cos(1.98*age)+.096*sin(v*3.97-3.98*age));
  a*=.72;
  a.z+=1.337-.54*s(.09,1.56,age)-.317*high;
  loc=float2(-.095+.148*sin(2.1*age+.28),-.047-.039*s(.08,.99,age)+.305*high);
  ex=float4(fin,fluke,high,age);
 }else if(p.layer==5){
  float side=ii==0?1.:-1.;
  float x=.13+.798*uv.x;
  float age=1.77*v;
  float birth=t-age;
  float2 st=float2(.5+.5*x*side,.615+.051*sin(x*4.1)+.015*sin(73.*x));
  float2 start=birdPos(st,birth);
  float2 vi=(birdPos(st,birth+.018)-start)/.018;
  float2 flow=vi*float2(.233,.128)+float2(.011*side+.012*cos(x*11.6+side),.146+.011*cos(x*17.9));
  float2 pos=start+age*flow+float2(0.,.167*age*age);
  pos.x+=.0033*sin(22.*pos.y-6.8*t+side*3.)*s(0.,.3,age);
  a=float3(pos,1.);
  ex=float4(x,birth,age,side);
 }else if(p.layer==2){
  float e=s(6.31,7.49,t);float fin=s(.165,.42,abs(u));
  float width=span(t)*(.585-.183*e);
  float head=s(.423,.065,v)*s(.254,.104,abs(u));
  float tuck=s(6.27,6.866,t);
  a=float3(u*(1.+.41*e*fin),(v-.18)*.667-.19*fin*e,-.121*bell(u/.186)*bell((v-.29)/.35)+.25*v+.09*fin);
  a.x*=1.-.362*head*tuck;
  a.x*=1.-.211*s(6.51,7.21,t)*s(.076,.484,abs(u));
  a.y+=.056*fin*s(6.57,7.12,t);
  a.y+=.097*tuck*head;
  a.z+=.084*tuck*head;
  a=spinX(a,.185+.19*e);
  a=spinZ(a,.026*cos(2.44*t));
  a*=width;a.z+=1.;
  loc=origin(t)-float2(0,.021);
  ex=float4(fin,e,0.,0.);
 }else {
  bool rear=p.layer==4;float l,f;
  a=pose(uv,t,rear,f,l);
  a*=.5*(rear?rearSpan(t):span(t));
  a.z+=1.;
  loc=rear?rearLoc(t):origin(t);
  ex=float4(f,l,0.,0.);
 }
 o.extra=ex;o.xyz=a;o.clip=project(a,loc,p);return o;
}
fragment float4 surface(Mesh m [[stage_in]],P,T2(w,3),T2(k,4),T2(b,5),T2(f,6),T2(r,7),N3){
 float t=p.t;float2 uv=m.uv;
 float2 q=(m.clip.xy-float2(p.width,p.h)*.5)/p.width;
 float4 a;
 if(p.layer==5){
  float x=m.extra.x,birth=m.extra.y,age=m.extra.z,side=m.extra.w;
  float fade=s(6.61,7.16,birth)*s(9.26,7.76,birth)*s(0.,.18,age)*s(1.81,.32,age);
  fade*=s(hydro(t)+.019,hydro(t)-.029,q.y)*s(.127,.19,x)*s(.94,.84,x);
  float longwave=fn(nv,float2(x*34.+side*7.,birth*1.25),.51*t);
  float stream=fn(nv,float2(x*264.+longwave*1.5,birth*5.1),t*.756);
  float mist=fn(nv,float2(x*906.,birth*19.17),t*1.83);
  float value=.51+.29*cos(93.*x+side*2.+birth*.25)+.21*sin(35.*x-1.6*side)+.24*sin(57.*x+1.56*side);
  float thickness=sat(.12+value)*s(.18,.705,.50*stream+.24*longwave+.26*mist);
  float3 albedo=float3(.643,.776,.889)+.59*(stream-.4)+.65*(mist-.5)+.23*q.x;
  return alpha(albedo,fade*thickness*.74);
 }
 if(p.layer==0)a=w.sample(lin,uv);
 else if(p.layer==1)a=k.sample(lin,uv);
 else if(p.layer==2)a=b.sample(lin,uv);
 else if(p.layer==3)a=f.sample(lin,uv);
 else a=r.sample(lin,uv);
 if(a.a<.018)discard_fragment();
 a=straight(a);
 float3 c=a.rgb;float op=a.a;
 float3 norm=normalize(cross(dfdx(m.xyz),dfdy(m.xyz)));
 float light=abs(dot(norm,normalize(float3(.45,-.4,.78))));
 float x=abs(uv.x-.5)*2.;
 float h=fn(nv,float2(uv.x,uv.y*.44)*82.+float2(0.,-t*.7),.27*t);
 if(p.layer==0){
  c*=float3(.37,.75,.83)*(.44+.38*light+.29*h);
  float d=m.extra.x;
  float3 fog=float3(.014,.155,.207);
  c=mix(c,fog,s(.84,1.31,d)*.72);
  c*=.98-.485*s(1.69,2.76,t);
  c+=float3(.16,.065,.012)*s(.47,.19,uv.y)*bell(length(q)/.21)*s(1.6,2.71,t);
  op=s(.14,.85,op);
 }else if(p.layer==1){
  float age=t-3.625;
  c*=float3(.28,.62,.77)*(.55+.42*light+.36*h);
  float wv=fn(nv,uv*float2(21.,17.)+float2(0.,-3.27*age),t*.85);
  float f=s(.4,.83,wv)*s(.38,.81,h);
  c+=float3(.49,.82,1.)*f*.31;
  float dist=s(.24,1.97,m.xyz.z);
  c=mix(c,float3(.005,.162,.244),dist*.7);
  c+=float3(.064,.196,.208)*s(.41,.05,uv.y)*(.47+.9*m.extra.z);
  op=s(.11,.79,op);
 }else{
  float d=length(q-sunloc(t));
  float sh=fn(nv,uv*float2(42.,21.),t*.35);
  float2 base=q-origin(t);
  float waterNoise=fn(nv,base*float2(61.,35.)+float2(-.25*t,-1.52*t),2.72*t);
  float sp=length(float2(base.x,base.y*.61));
  float localTime=t-6.651-2.19*sp-.26*max(0.f,base.y)+.232*(waterNoise-.5);
  float fissure=bell(localTime/.085)*s(6.43,6.61,t)*s(7.73,7.35,t);
  if(p.layer==2){
   op=s(.67,.99,op)*s(.159,.031,localTime)*s(7.449,7.38,t);
   c=c*float3(.71,.83,.91)*(.78+.30*light)+.015;
  }else {
   if(p.layer==3)op*=s(-.088,.05,localTime);
   if(p.layer==3){
    float glint=bell(length((float2(abs(uv.x-.5),uv.y)-float2(.0165,.292))*float2(1.,.5))/.0047);
    c+=float3(.74,.441,.056)*glint*(.42+.56*bell((t-7.93)/.49));
   }
   float g=p.layer==3?s(7.55,9.21,t):s(12.11,13.23,t);
   float l=m.extra.y;
   c=c*(.75+.30*light)*l;
   float3 tint=mix(float3(.52,.76,.94),float3(1.075,.97,.87),g);
   c*=tint;
   if(p.layer==4){
    c*=.784+.359*g;
    c+=float3(.17,.086,.007)*g*exp(-4.*d)*(.4+light);
    c+=float3(.033,.062,.105)*(1.-g);
    float gleam=bell((uv.y-.162+.064*x)/.092)*s(.143,.636,x);
    c+=float3(.136,.082,.025)*g*gleam*s(.24,.71,c.g)*(.45+.84*h);
   }
   c+=float3(.066,.081,.092)*s(.48,.94,x)*(.61+.39*h);
  }
  if(p.layer<4){
   op*=s(hydro(t)+.006,hydro(t)-.025,q.y);
   float sheen=s(.43,.82,h)*s(.35,.81,sh)*s(8.92,7.21,t);
   c+=float3(.65,.82,.97)*sheen*.53;
   float fleck=s(.40,.752,h*.61+sh*.39);
   c+=float3(1.13,.909,.607)*(.044+.73*fleck)*fissure;
   c+=float3(.091,.146,.17)*s(7.37,6.75,t)*s(.547,.22,abs(base.x));
   c=mix(c,float3(.34,.47,.56),.069+.14*s(-.05,.18,q.y));
  }
 }
 return alpha(c,op);
}
float4 over(float4 a,float4 b){return a+b*(1.-a.a);}
fragment float4 breaker(FS in [[stage_in]],P,T2(spl,8),N3){
 float tt=p.t;float2 q=in.uv+quake(tt);
 float t=tt-5.635;
 float2 r=q-centerOcean(tt);
 float4 result=0.;
 bool near=p.layer==1;
 float width=.35+.33*t;
 float3 water=float3(.79,.908,1.);
 float m=fn(nv,q*9.-float2(0,.68*t),1.+.95*t)-.5;
 float d=fn(nv,39.*q+float2(0,1.2*t)+m*1.9,3.+t*1.86)-.5;
 float fine=fn(nv,q*195.+float2(0,5.7*t),1.8*t)-.5;
 float mask=r.y+.059*m+.021*d;
 for(int j=0;j<3;j++){
  float i=float(j);
  float dt=t-.17*i-(near?.064f:0.f);
  if(dt<0.||dt>3.6)continue;
  float fall=(near?.95f:.793f)+.127*i;
  float ht=(near?.31f:.552f)*(1.-.14*i)*max(0.f,dt*(2.07-.15*i-dt*fall));
  float life=s(3.38,1.8,dt);
  ht+=.083*life*s(0.,.42,dt);
  float w=.145+(.518-.037*i)*dt+.105*i;
  float2 a=float2((r.x+(.018+.017*i)*sin(1.5*dt+3.*i))*(j==1?-1.:1.),r.y-(near?.055f:-.03f)+i*.003);
  float2 uv=float2(a.x/max(.12f,w)+.5,a.y/max(.013f,ht)+.971);
  float lifeNoise=fn(nv,uv*float2(24.,32.)+i*7.+float2(0,dt*1.45),i+.72*dt);
  uv+=float2(m*.062+.036*d+.011*fine,(lifeNoise-.5)*.08+m*.109+d*.051+fine*.014)*(.41+.43*dt);
  float4 el=straight(spl.sample(lin,uv));
  float opacity=s(-.01,.17,uv.y)*s(1.,.796,uv.y)*s(.5,.433,abs(uv.x-.5))*life;
  opacity*=s(.077,-.021,mask)*s(0.,.131,dt);
  opacity*=(near?.57f:.962f)*(.95-.165*i)*s(2.62,1.32,dt);
  if(near)opacity*=.4+.6*s(-.071,.079,r.y+.118);
  float3 col=el.rgb*(near?float3(.816,.933,.978):float3(.84,.977,1.07));
  col=(col-.7)*1.32+.67+float3(.13,.108,.076)*s(-.17,.29,q.x);
  col*=.87+.12*i+.26*lifeNoise+.23*fine;
  result=over(alpha(col,opacity*el.a),result);
 }
 float rFog=abs(r.x+.055*m);
 float lift=s(0.,.45,t);
 float ff=bell(rFog/(.17+.19*t))*s(.09,-.03,mask)*s(-.216-.09*lift,-.028,mask+.063*d);
 float op=ff*lift*(near?.48f:.84f)*(.75+.85*m+.49*d+.41*fine)*s(4.87,1.21,t);
 result=over(alpha(water*(.84+.4*d+.37*m+.19*fine),op),result);
 if(near){
  float blur=s(.04,.42,t)*s(2.76,.92,t);
  float v=s(.044,-.051,mask)*s(-.441,-.163,mask+.071*d+.24*m);
  float hole=s(.68,.20,abs(r.x/width)+.55*d);
  float4 mist=alpha(float3(.67,.81,.906)*(.88+.43*m+.33*d+.38*fine),blur*v*hole*(.35+.78*d+.49*m+.37*fine)*s(.06,.54,t));
  result=over(mist,result);
  float surf=s(.096,-.009,abs(mask)-.025)*s(.69,.039,abs(r.x))*s(0.,.27,t)*s(5.13,2.2,t);
  float spray=s(.21,.81,.58+2.*m+1.33*d+fine);
  result=over(alpha(water*(.81+.41*d+.4*m+.34*fine),surf*spray*.62),result);
 }
 return result;
}
struct Drop {float4 clip [[position]];float2 loc;float4 tint;float blur;};
vertex Drop emitter(uint id [[vertex_id]],uint inst [[instance_id]],P){
 uint seed=inst*14+142909;
 float a=rand1(seed),b=rand1(seed+1),c=rand1(seed+2),d=rand1(seed+3),e=rand1(seed+4),f=rand1(seed+5),g=rand1(seed+6),h=rand1(seed+7);
 float t=p.t;
 float2 uv=float2((id==1||id==4||id==5)?1.:-1.,(id==2||id==3||id==5)?1.:-1.);
 float2 q;
 float2 vel=0.;
 float rad=.0004,op=1.,trail=0.,blur=0.;
 float3 col=1.;
 if(p.layer==0){
  float z=c*1.34+.15+.46*pull(t);
  float u=surge(t);
  float2 world=float2((a-.5)*1.72,(b-.5)*1.08);
  float angle=sin(world.x*9.-t*.44)+cos(world.y*10.+t*.82);
  float flow=e*.02+t*.001;
  world.x+=flow*angle+.013*t+.41*u*(.63+.31*angle);
  world.y+=-.011*t+.009*sin(a*41.+t)+.126*u*sin(world.x*6.+t);
  q=world/z;
  vel=float2(.025+u,.13*u);
  rad=(.00028+.00084*pow(d,7.))/z;
  blur=s(.60,.2,z);rad*=1.+3.*blur;
  op=(.14+.47*f)*(.64-.36*blur)*s(1.71,.5,z);
  col=mix(float3(.266,.69,.91),float3(.99,.843,.68),s(.34,.056,length(q))*s(1.93,2.66,t));
  trail=.00045*(.32+19.*u);
 }else if(p.layer==1){
  float m=t-3.625;
  float z=fract(c+1.-.077*m-.31*m*m)*1.3+.089;
  float layer=(inst%3==0?1.f:0.f);
  float pair=a<.5?-1.:1.;
  float shaft=pair*(.122+b*.27);
  float ax=mix((a-.5)*1.34,shaft+.033*sin(3.1*m+b*7.),layer);
  float2 world=float2(ax,(d-.5)*.98);
  float2 vp=float2(.074-.05*m,-.191);
  q=world/z+vp;
  vel=q-vp+float2(.014*sin(6.*m+8.*b),.031);
  blur=s(.34,.09,z);
  rad=(.00019+.00139*pow(e,6.))/z;
  op=(.09+.57*g)*s(1.43,.73,z)*s(.106,.26,z);
  trail=length(vel)*(.0015+.003*m*m)*(.53+f*1.37)/z;
  col=float3(.59,.88,1.1)*(.74+.66*h);
 }else if(p.layer==2){
  float age=t-5.62-1.108*pow(b,2.4);
  float speed=.241+.478*pow(c,1.43);
  float theta=a*2.*pi;
  float drag=.62+.64*h;
  float tau=(1.-exp(-drag*max(age,0.f)))/drag;
  float width=.097+.57*e*tau;
  float3 vel3=float3(sin(theta)*.57*e*exp(-drag*age),-speed+age*(.56+.24*d),cos(theta)*.36*e*exp(-drag*age));
  float3 pt=float3(sin(theta)*width,-speed*age+.5*age*age*(.56+.24*d),cos(theta)*width*.69);
  pt.y+=.037*(.4+pt.z)+.024*sin(12.*a+4.*t+7.*b);
  pt.x+=.031*age*sin(3.76*t+b*17.+5.*theta);
  float z=1.+pt.z;
  q=centerOcean(t)+float2(pt.x,pt.y-.18*pt.z)/z;
  vel=vel3.xy/z;
  op=s(0.,.14,age)*s(.071,-.023,pt.y)*s(3.12,1.72,age)*((.14+.49*d)*(.54+.46*s(-.191,.028,pt.y)));
  rad=(.00022+.00088*pow(f,5.))/z;
  blur=s(.81,.54,z);
  rad*=1.+3.1*blur;
  op*=1.-.53*blur;
  col=float3(.77,.9,1.02)*(.71+.59*g+.24*e);
  trail=length(vel)*(.0018+.0014*d);
 }else if(p.layer==4){
  float age=fract(b+t*1.964)*.509;
  float time=t-age;
  float angle=a*2.*pi;
  float width=.044+(time-9.52)*.479;
  float breakage=.4+.208*sin(43.*angle-.9*t)+.231*sin(123.*angle+2.*t)+.18*cos(76.*angle-5.*t);
  float launch=.055+.17*pow(e,1.38)*(.16+.84*breakage);
  float height=launch*age-.51*age*age;
  float radius=width+(.375+.22*d)*age+.015*(h-.5)+.0031*sin(angle*35.);
  float2 ring=radius*float2(cos(angle),sin(angle));
  float z=(.63-.43*ring.y)/(.63+.57*ring.y);
  q=float2(ring.x*(z*.57+.43)+centerOcean(t).x,hor(t)+(hydro(t)-hor(t))*z-height);
  op=s(9.48,9.736,time)*s(0.,.035,age)*s(-.006,.004,height)*s(.0,.43,z)*(.21+.43*g)*sat(breakage+.44);
  rad=(.00026+.00083*pow(c,3.))*(.5+.59*z);
  vel=float2(.478*cos(angle),.2*sin(angle)-launch+age);
  trail=.0026*length(vel)*f;
  col=float3(.831,.927,1.)*(.82+.32*g);
  blur=.41;
 }else{
  float birth=6.49+b*2.73;
  float age=t-birth;
  float side=inst%2==0?1.:-1.;
  float x=.106+float((inst/2)%239)/239.*.829;
  float2 st=float2(.5+.5*x*side,.563+.075*sin(x*4.1)+.027*sin(73.*x)+.062*(e-.5));
  float2 x0=birdPos(st,birth);
  float2 v0=(birdPos(st,birth+.03)-x0)/.03;
  float3 w=float3(x0,.0);
  float slip=.059*(c-.5)+.033*sin(x*63.+side*4.)+.012*side;
  float2 initial=float2(.39*v0.x+slip, .093+e*.088+.25*v0.y);
  float grav=.24+.135*d;
  vel=initial+float2(.0,grav*max(0.f,age));
  q=w.xy+age*initial+float2(.0,grav*.5*age*age);
  q.x+=.007*sin(birth*7.+q.y*21.+x*281.)+.006*sin(53.*q.y-5.7*t);
  op=s(0.,.076,age)*s(1.98,.59,age)*s(9.36,7.88,birth)*s(hydro(t)+.04,hydro(t)-.04,q.y);
  float strand=.51+.29*cos(93.*x+side*2.+birth*.25)+.21*sin(35.*x-1.6*side)+.24*sin(57.*x+1.56*side);
  op*=(.19+.48*f)*sat(.22+strand);
  rad=.00036+.00223*pow(g,3.);
  trail=length(vel)*(.004+.049*pow(c,3.));
  col=float3(.75,.88,.97)*(.82+.35*h);
  blur=.16;
 }
 if(op<.002||abs(q.x)>.55||abs(q.y)>.336)q=float2(1.,1.);
 float2 dir=normalize(vel+float2(.000001,.00001));
 float2 pt=q+float2(dir.y,-dir.x)*rad*uv.x+dir*(rad+trail)*uv.y;
 pt-=quake(t)+jitter(p);
 return {float4(pt*float2(2,-2./asp),0,1),uv,float4(col,op),blur};
}
fragment float4 droplet(Drop z [[stage_in]]){
 float len=length(z.loc);
 float k=mix(1.-s(.44,1.,len),.4*bell((len-.68)/.22)+.55*bell(len/.62),z.blur);
 return alpha(z.tint.rgb,k*z.tint.a);
}
float density(texture3d<float> nv,float3 a,float t,bool fine){
 float q=a.z+.19*a.y-.079*a.x;
 float slab=min(abs(q-.68),min(abs(q-1.84),abs(q-3.19)));
 if(slab>.695 || q<-.12 || q>3.85)return 0.;
 float3 v=float3(a.xy*2.5,a.z*2.8)+float3(t*.097,9.1,.06*t);
 float n=fb(nv,v)-.5;
 float2 swirl=a.xy+float2(.115*cos(3.76*q+.42),.08*sin(4.76*q));
 float hole=(1.-s(.0,.34,length(swirl)))*(.58+.39*sin(2.1*q+1.));
 float dens=.267-slab+1.29*n+.153*(nz(nv,v*3.11)-.5)-.39*hole;
 if(fine&&dens>-.23)dens+=.29*(fb(nv,v.yzx*7.91+2.11*n)-.5);
 return sat(dens*3.66)*s(3.713,3.412,q);
}
fragment float4 vapor(FS in [[stage_in]],P,N3){
 float t=p.t;
 float2 q=in.uv+quake(t);
 float3 rd=normalize(float3(q*1.76,1.));
 float3 cam=float3(.147*sin((t-10.79)*2.517),.036*cos(4.1*t),-.163+(t-10.75)*1.438);
 float3 sun=normalize(float3(.385,-.35,1.));
 float light=.17+.83*s(11.21,13.21,t);
 bool near=p.layer==1;
 float step=near?.0164:.0301;
 float start=near?.019:.79;
 float end=near?.79:4.69;
 float ds=(start+step*rnd(floor(in.pos.xy)+p.rnd)) / rd.z;
 float3 acc=0.;
 float remain=1.;
 float3 low=mix(float3(.074,.154,.224),float3(.305,.294,.342),light);
 float3 white=mix(float3(.78,.89,.994),float3(1.44,1.155,.854),light);
 float glow=pow(sat(dot(sun,rd)),9.);
 for(int i=0;i<138;i++){
  if(ds*rd.z>end||remain<.009)break;
  float3 a=cam+rd*ds;
  if(a.z+.19*a.y-.079*a.x>3.773)break;
  float rho=density(nv,a,t,true);
  if(near){
   float2 wake=q-rearLoc(t);
   wake.x+=.018*sin(a.z*8.41+3.*t);
   wake.y-=wake.x*.153*sin(2.8*t);
   float2 wide=wake/float2(.26,.167);
   float clear=.803*exp(-dot(wide,wide))+.061*bell(wake.y/.13);
   rho*=1.-clear;
   rho*=1.-.221*bell((t-11.916)/.212);
  }
  if(rho>.002){
   float s1=density(nv,a+.067*sun,t,false);
   float s2=density(nv,a+.198*sun,t,false);
   float s3=density(nv,a+.441*sun,t,false);
   float tr=exp(-1.56*s1-1.32*s2-.87*s3);
   float3 col=low+white*(.075+.29*(1.-rho)+tr*(.64+.39*glow));
   col=mix(col,white,.245*s(.52,3.87,ds));
   float op=1.-exp(-step*16.*rho);
   acc+=remain*op*col;remain*=1.-op;
  }
  ds+=step/rd.z;
 }
 if(!near){
  float cover=s(13.13,12.26,t);
  float3 behind=mix(float3(.283,.406,.51),float3(1.06,.98,.8),light)+glow*.25;
  acc+=cover*remain*behind;
  remain*=1.-cover;
 }
 return float4(acc,1.-remain);
}
fragment float4 air(FS in [[stage_in]],P,N3){
 float2 q=in.uv+quake(p.t);float t=p.t;
 float3 c=0.;float op=0.;
 if(p.layer<2){
  bool rise=p.layer==1;
  float f=rise?s(3.9,5.64,t):surge(t);
  float2 vp=rise?float2(.073-.1*f,-.55):float2(.18,-.95);
  float2 r=q-vp;
  float shaft=fn(nv,float2(33.*r.x/max(.16f,r.y),.68),t*.55);
  float caustic=fn(nv,float2(94.*r.x/max(.15f,r.y),1.81),t*.62);
  float fo=fn(nv,q*float2(4.1,8.4)-float2(.35*t,.25*t),t*.27);
  float li=shaft*.68+caustic*.32;
  float glow=s(.25,-.32,q.y);
  float ray=s(.318,.742,li)*(.043+.15*glow*glow)*(.19+fo);
  c+=float3(.281,.735,.91)*ray;
  c+=float3(.029,.127,.165)*glow*glow;
  op+=.047+ray*.56;
  if(rise){
   float impact=s(5.41,5.741,t);
   float veil=impact*s(.18,.68,fo+.31-q.y);
   float3 flash=float3(.822,1.08,1.184);
   c+=veil*flash;
   op+=veil;
   float fog=s(.066,.57,abs(q.x)+.16*fo)*(.07+.44*f);
   float foam=fn(nv,float2(q.x*42.,q.y*14.-7.14*t)+fo*2.,.91*t);
   float breeze=s(.38,.85,foam+.14*li)*fog;
   float2 stream=(q-float2(.03,-.24))*float2(1.08,1.);
   float slope=stream.x/(.52+stream.y);
   float current=fn(nv,float2(slope*43.,stream.y*11.-4.11*t)+fo*1.65,t*.59);
   float vortex=bell((abs(slope)-.43+fo*.14)/.169)*s(.47,.87,current+.082*li);
   breeze+=vortex*(.081+.271*f)*s(.0,.16,stream.y);
   c+=float3(.52,.86,.95)*breeze;op+=breeze*.61;
  }else{
   float turb=surge(t)*s(.25,.57,fn(nv,float2(q.x*5.-8.*surge(t),q.y*21.),1.6*t)+.13);
   c+=float3(.174,.42,.52)*turb;op+=turb;
  }
 }else if(p.layer==2){
  float water=s(5.921,5.592,t);
  c+=water*float3(.766,.959,1.099);op+=.96*water;
  float2 d=q-float2(.195,hor(t)-.124);
  float glow=exp(-4.96*length(d))*(.142+.062*s(6.42,8.36,t));
  c+=float3(1.,.787,.527)*glow;op+=.37*glow;
  float wind=s(9.48,9.98,t)*s(10.92,10.28,t);
  float n=fn(nv,q*float2(13.,74.)+float2(-9.*abs(q.x)*wind,2.*t),.76*t);
  float m=s(0.,.146,q.y)*s(.34,.18,q.y);
  float v=fn(nv,float2(18.*abs(q.x)-t*4.5,q.y*66.+1.5*t),2.+.745*t);
  float veil=bell((abs(q.x)-.269-.24*(t-9.78))/.116)*bell((q.y-.129+q.x*q.x*.122)/.063);
  float mist=wind*m*s(.23,.74,n)*.193+wind*veil*(.042+.294*s(.28,.89,n*.5+v*.5));
  op+=mist;c+=float3(.68,.817,.926)*mist;
 }else{
  float2 d=q-sunloc(t);
  float m=s(12.27,13.27,t);
  float size=.068+.084*bell((t-13.27)/.36);
  float flare=bell(length(d)/size)*.21+bell(d.y/.008)*bell(d.x/.31)*.078;
  float glow=exp(-length(d)*4.65)*.19;
  float halo=m*(flare+glow);
  float3 tint=float3(1.19,.693,.276);
  c+=tint*halo;op+=.238*halo;
  float g=bell((t-13.131)/.221)*.143;
  c+=float3(1.19,.965,.672)*g;op+=g*.86;
 }
 // Cool mist passes across both cameras on the cut to the trailing aerial shot.
 if(t>10.393 && t<11.146){
  float u=t-10.75;
  float2 v=(q-float2(.094*u,1.33*u))*(1.-u*.71);
  float f=fn(nv,v*5.1+float2(3.,-1.),3.+1.61*u);
  float n=fn(nv,v*19.+f*.92,4.+u*2.);
  float d=fn(nv,v*66.+n*2.,4.28+u);
  float body=s(-.298,.027,u)*s(.306,-.021,u);
  float coverage=s(.064,1.102,body+(.5-f)*.826+.308*(n-.5)-.51*sign(-u)*q.y);
  float k=mix(coverage,1.,bell(u/.044));
  k*=s(-.357,-.239,u)*s(.396,.255,u);
  float3 fog=mix(float3(.115,.206,.298),float3(.846,.903,.931),sat(.424+.863*(f-.45)+.37*(n-.48)+.164*(d-.5)-.394*q.y+.362*q.x));
  c=c*(1.-k)+k*fog;
  op=op*(1.-k)+k;
 }
 return float4(c,sat(op));
}
kernel void accum(texture2d<float,access::read> src [[texture(0)]],texture2d<float,access::read_write> sum [[texture(1)]],P,uint2 id [[thread_position_in_grid]]){
 float3 a=p.idx==0?float3(0.):sum.read(id).rgb;
 float3 color=src.read(id).rgb;
 sum.write(float4(a+p.shutter*color,1.),id);
}
// Source artwork from JavaGuide's own website, composited after the lens pass.
float3 wordmark(float3 x,float2 uv,texture2d<float> brand,float width){
 float2 p=(uv-float2(.969,.951))*float2(3840.,2160.)+float2(444.,74.);
 if(p.x< -27.||p.x>471.||p.y< -25.||p.y>108.)return x;
 bool emblem=p.x<85.;
 float scale=emblem?74./162.:349./269.;
 float2 art=emblem?float2(116.,35.)+p/scale:float2(66.,203.)+(p-float2(95.,12.))/scale;
 float2 size=float2(404.,314.);
 float2 tc=art/size;
 float lod=max(0.f,log2(3840./(width*scale)));
 float4 orig=brand.sample(lin,tc,level(lod));
 float mask=orig.a;
 float2 px=1./size/scale;
 float outline=0.;
 float blur=0.;
 for(int i=0;i<12;i++){
  float phi=float(i)*.5235987756;
  float2 d=float2(cos(phi),sin(phi));
  float2 xy=tc+(d*2.0-float2(0.,.96))*px;
  float clipped=emblem?s(201.,194.,xy.y*314.):s(196.,201.,xy.y*314.);
  outline=max(outline,clipped*brand.sample(lin,xy,level(lod+.28)).a);
  float2 xc=tc+(d*6.-float2(.32,3.))*px;
  blur+=(emblem?s(201.,194.,xc.y*314.):s(196.,201.,xc.y*314.))*brand.sample(lin,xc,level(max(lod,log2(6./scale)))).a/12.;
 }
 mask*=emblem?s(200.,194.,art.y):s(196.,202.,art.y);
 if(!emblem)mask=s(.01,.88,mask);
 float3 white=float3(1.,.985,.94);
 float3 gold=float3(1.,.812,.47);
 float3 tint=emblem?mix(float3(.964,.949,.876),gold,s(.08,.55,orig.r-orig.b)):white;
 float3 under=mix(x,float3(.006,.021,.044),.612*outline+.41*blur);
 return mix(under,tint,mask*.859);
}
kernel void resolve(T2(im,0),texture2d<float,access::write> dst [[texture(1)]],T2(brand,2),P,uint2 id [[thread_position_in_grid]]){
 float2 uv=(float2(id)+.5)/float2(p.width,p.h);
 float2 q=(uv-.5)*float2(1,asp);
 float t=p.t;
 float2 ca=q*dot(q,q)*.0024;
 float3 x=im.sample(lin,uv,level(0)).rgb;
 float3 wide=im.sample(lin,uv,level(5)).rgb;
 float3 small=im.sample(lin,uv,level(2)).rgb;
 float3 medium=im.sample(lin,uv,level(3.9)).rgb;
 x.r=im.sample(lin,uv+ca,level(0)).r;
 x.b=im.sample(lin,uv-ca,level(0)).b;
 x+=.136*(x-small)+.07*(x-medium);
 x=mix(x,small,.037);
 x+=.119*max(float3(.0),wide-.43)+.067*max(float3(.0),medium-.58);
 x*=1.02-.46*dot(q,q);
 x=(x-.28)*1.054+.28;
 x=max(x,float3(0.));
 float3 a=min(x,.787f);
 float3 b=max(x-.787f,0.f);
 x=a+.233*(1.-exp(-4.37*b));
 x+=float3(.007,.01,.017)*s(.21,.01,x.g);
 float grain=(rnd(float2(id)+p.rnd*1.031)-.5)*.0134;
 x+=grain;
 dst.write(float4(wordmark(saturate(x),uv,brand,p.width),1.),id);
}
