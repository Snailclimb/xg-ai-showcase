#include <metal_stdlib>
using namespace metal;
struct Params { int w,h,frame,sampleIdx,samples; float t; int filler,seed; };
typedef texture2d<float> Plate;
typedef texture3d<float> Fog;
constexpr sampler lin(coord::normalized,filter::linear,mip_filter::linear,address::clamp_to_edge);
constexpr sampler cut(coord::normalized,filter::linear,mip_filter::linear,address::clamp_to_zero);
constexpr sampler repeatNoise(coord::normalized,filter::linear,address::repeat);
constant float2 aspect=float2(2.1,1.);
constant float3 amber=float3(1.,.624,.255);
constant float3 ice=float3(.60,.80,1.);
constant float PI=3.14159265359;
float sat(float x){return saturate(x);}
float S(float a,float b,float x){float z=sat((x-a)/(b-a));return z*z*(3.-2.*z);}
float sq(float x){return x*x;}
float gauss(float x){return exp(-x*x);}
float bell(float x,float mid,float width){return gauss((x-mid)/width);}
float radial(float2 a){return dot(a,a);}
float lum(float3 c){return dot(c,float3(.25,.65,.10));}
float2 turn(float2 a,float t){float c=cos(t),s=sin(t);return float2(c*a.x-s*a.y,s*a.x+c*a.y);}
float hash(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float rand2(float2 p){
    float3 a=fract(p.xyx*float3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
float noise(Fog n,float3 p){return n.sample(repeatNoise,p*(1./128.)).x;}
float fBm(Fog n,float3 p){
    float a=noise(n,p);p=p.yzx*2.09+11.5;
    float b=noise(n,p);p=p.zxy*2.04+25.3;
    float c=noise(n,p);p=p.yzx*2.11+7.1;
    float d=noise(n,p);p=p.zxy*2.07+3.58;
    return .506*a+.26*b+.133*c+.067*d+.034*noise(n,p);
}
float4 tex(Plate p,float2 uv,float lod=0.){return p.sample(cut,uv,level(lod));}
float3 proj(Plate p,float2 uv,float lod=0.){return p.sample(lin,uv,level(lod)).rgb;}
float3 over(float3 c,float4 x){return c*(1.-x.a)+x.rgb;}
float3 mistLight(Fog n,float2 q,float3 col,float t,float travel,float jitter,float gate,float flash,bool heaven){
    // Accumulate scattered light along a ray in moving, stratified cloud.
    float3 T=float3(0.);float visibility=1.;
    float3 origin=heaven?float3(.05*t,-.07-.065*travel,travel):float3(.021*t,.02,travel);
    float3 dir=float3(q,1.);
    float3 light=normalize(heaven?float3(-.93,-.58,.93):float3(-.4,-1.,.28));
    float g=dot(normalize(dir),light);
    for(int i=0;i<18;i++){
        float depth=.23+(float(i)+jitter)*.081;
        float3 P=origin+dir*depth;
        float profile=heaven?S(.052,.36,P.y+.04*sin(P.z*4.+P.x*7.)):max(S(.03,.43,P.y),.85*S(-.23,-.53,P.y));
        if(profile<.01)continue;
        float3 a=P*float3(3.7,6.6,3.8)+float3(t*.1,.04*t,18.3);
        float base=noise(n,a);
        float d=base*.53+.27*noise(n,a*2.12)+.14*noise(n,a*4.34)+.06*noise(n,a*9.25);
        float density=S(.435,.86,d)*profile*S(.18,.84,depth);
        if(density<.001)continue;
        float shadow=noise(n,a+light*.53);
        float edge=sat(1.-shadow*.83+.15*(base-shadow));
        float3 lightcol;
        if(heaven){
           lightcol=mix(float3(.43,.58,.72),float3(1.23,1.071,.881),edge)*(.82+.28*g);
        }else{
           lightcol=float3(.3,.41,.52)*(.44+.8*edge+flash*1.5);
           lightcol+=gate*amber*(.55+.85*edge)*exp(-3.5*abs(P.x-.021*t));
        }
        float attenuation=density*(heaven?.185:.23);
        T+=visibility*attenuation*lightcol;visibility*=1.-attenuation;
    }
    return col*visibility+T;
}
// Gold dust, rain and vapour droplets are projected at a range of distances.
float flecks(float2 q,float time,float advance,float z,int k,float size){
    float2 g=q*z+float2(time*(1.4+k*.43),time*(-.58-k*.29))+k*14.7;
    float2 cell=floor(g);
    float h=rand2(cell);
    float2 r=fract(g)-.15-.7*float2(h,rand2(cell+6.41));
    r+=.086*float2(sin(h*17.+time*3.),cos(h*30.+time*2.3));
    float width=size*(.018+.026*h);float d=dot(r,r);
    return S(.59,.99,h)*(.66+.34*sin(12.*h+4.5*time))*(exp(-d/(width*width))+.14*exp(-d/(width*width*11.)));
}

// Buildings sit at separate distances. A roofline and a cloud feather delimit each projection.
float citadel(float2 uv){
    float x=uv.x*1816.,y=uv.y*866.;
    // A continuous silhouette avoids a split in the ridge as foreground
    // pinnacles slide away. Slight feathering keeps the distant liquid haze.
    if(x<772.||x>1693.||y<149.||y>845.) return 0.;
    float roof=345.;
    roof-=31.*S(800.,897.,x);
    roof-=44.*bell(x,906.,17.);
    roof-=30.*S(910.,982.,x);
    roof-=26.*S(985.,1089.,x);
    roof-=26.*S(1113.,1196.,x);
    roof-=43.*S(1183.,1248.,x);
    roof+=32.*S(1280.,1368.,x);
    roof-=7.*bell(x,1394.,21.);
    roof+=40.*S(1406.,1476.,x);
    roof+=11.*S(1486.,1518.,x);
    roof-=13.*bell(x,1552.,23.);
    roof+=44.*S(1567.,1649.,x);
    float low=482.+259.*bell(x,1186.,277.)-40.*bell(x,925.,70.);
    return S(roof-27.,roof+15.,y)*S(low+55.,low-47.,y)*S(772.,856.,x)*S(1693.,1645.,x);
}
// A falling sheet breaks into ropes and a fan of spray. Derive its advection
// coordinate from distance under gravity so the threads stretch toward the foot.
float3 falls(Fog n,float2 uv,float3 col,float t,float2 source,float span,
             float radius,float drift,float seed,float alpha,float haze){
    float z=(uv.y-source.y)/span;
    if(z<-.004||z>1.16)return col;
    float h=sat(z), g=sqrt(max(0.,.015+h))-.122475;
    float x=(uv.x-source.x+drift*(1.-exp(-g*3.73)))/radius;
    if(abs(x)>6.9)return col;
    float stream=g*9.-t*(2.03+.05*seed);
    float fan=h*h*.48;
    x+=.22*fan+.28*h*(noise(n,float3(seed,stream*.5,17.))-.5);
    float3 co=float3(x*2.5+seed,stream,seed*2.4+8.);
    float billows=fBm(n,co*1.04);
    float sprayNoise=fBm(n,float3(x*1.35+seed,stream*1.4,t*.31+seed));
    float edge=abs(x)+(billows-.48)*(.56+1.1*h);
    float path=x+.25*(sprayNoise-.5)+.055*sin(14.*g-t*2.+seed)*h;
    float line=noise(n,float3(7.2*path+seed,stream*.318,seed))*.42+
               noise(n,float3(16.7*path+seed,stream*.57,seed+10.))*.32+
               noise(n,float3(25.*path+seed,stream,t*.3))*.26;
    float rugged=noise(n,float3(4.*path,stream*2.73,seed*1.2));
    float flow=(.67*billows+.33*rugged);
    float breakup=sat(.69*line+.52*flow-.11-.22*h);
    float jet=S(1.04+fan,.36,edge)*S(-.006,.036,z)*S(1.08,.49,z);
    float ribbon=jet*S(.13,.63,breakup);
    float shade=.66+.48*line+.37*(flow-.56);
    float3 water=mix(float3(.40,.579,.693),float3(1.133,1.036,.85),
                       S(.46,.997,shade-.113*x))*shade;
    float crest=pow(sat((flow+.51*line)*1.06),3.)*S(1.52,.18,edge);
    water+=float3(.264,.22,.136)*crest;
    // Moon-white highlights over translucent grey-blue gaps.
    float3 under=mix(col,col*float3(.49,.625,.74),jet*(1.-ribbon)*haze);
    col=mix(under,water,sat((ribbon*.61+jet*.167)*alpha));
    float spray=S(.06,.69,h)*S(1.09,.48,z)*gauss(edge/(1.24+2.28*h))*
                S(.31,.82,sprayNoise*.51+billows*.49);
    col=mix(col,float3(.932,.969,.986),.63*spray*alpha);
    return col;
}
// Volumetric mist: integrate to the closest solid. Phase and two-point
// self shading are evaluated in world space so cloud edges move across peaks.
float3 cloudSea(Fog n,float2 ray,float3 cam,float3 col,float t,float zMax,float jitter){
    if(ray.y<-.145)return col;
    float transmission=1.;
    float3 result=0.;
    float3 key=normalize(float3(-.93,-.37,.92));
    float scatter=sat(dot(normalize(float3(ray,1.)),key));
    float densityStep=.049;
    for(int i=0;i<35;i++){
       float dist=.103+(float(i)+jitter)*densityStep;
       if(dist>=zMax)break;
       float3 P=cam+float3(ray,1.)*dist;
       float r=length(P.xz-float2(.18,1.76));
       float level=.196+.055*sin(4.76*P.z+1.57*P.x)-.11*abs(P.x)+.16*gauss(r*2.38);
       float cover=S(level-.164,level+.103,P.y);
       if(cover<.002)continue;
       float3 c=P*float3(6.6,12.8,6.1)+float3(t*.235,11.5-t*.019,3.41+t*.09);
       float base=noise(n,c);
       float fractal=.56*base+.235*noise(n,c*2.16+3.)+.124*noise(n,c*4.35)+
                  .056*noise(n,c*8.63+19.3)+.025*noise(n,c*17.67);
       float d=S(.47,.75,fractal+.155*(cover-.83));
       if(d<.003)continue;
       float a=noise(n,c+key*.41);
       float b=noise(n,c+key*.95);
       float diff=sat(.41+1.4*(base-a)+.79*(.66-b));
       float lit=diff*.71+.29*scatter;
       float3 incoming=mix(float3(.246,.415,.536),float3(1.062,.965,.847),lit);
       incoming+=float3(.158,.107,.066)*pow(scatter,4.)*S(.49,.8,fractal);
       float depthInGulf=1.-.86*gauss((P.x-.114)*3.91);
       float w=cover*d*depthInGulf*S(.109,.461,dist)*S(1.83,1.4,dist)*S(zMax,zMax-.104,dist);
       float tau=1.-exp(-.169*w);
       result+=transmission*tau*incoming;
       transmission*=1.-tau;
       if(transmission<.022)break;
    }
    return result+transmission*col;
}
float3 aglow(Fog n,float2 sun,float3 c,float t,float closer){
    float angle=atan2(sun.y,sun.x);
    float x=length(sun);
    float broad=noise(n,float3(angle*16.7+1.9,24.+t*.12,14.));
    float medium=noise(n,float3(angle*47.2+1.6,29.+t*.11,2.));
    float narrow=noise(n,float3(angle*192.7+3.8,18.+t*.21,49.));
    float shafts=pow(sat(.603*broad+.32*medium+.12*narrow),3.);
    float sunRays=(.574*shafts+.056*medium+.014*narrow)*S(-.07,.241,angle)*S(1.53,.66,angle)*S(1.51,.34,x);
    float3 zinc=float3(1.18,.907,.565);
    c+=zinc*sunRays*(.17+.383*S(.21,.75,x))*(1.-.73*closer);
    c+=zinc*.174*gauss(4.31*x)+float3(.43,.338,.22)*exp(-x*22.);
    return c;
}
float3 rockGrade(float3 c,float y,float3 edge,float warm,float dark){
    float b=lum(c);
    float shadow=S(.89,.18,b);
    float3 cool=float3(.75,.902,1.012);
    float3 area=mix(float3(1.085,1.007,.954),cool,shadow*.71);
    float grad=.80+.213*S(.683,.172,y);
    float3 value=(c-.375)*1.12+.349;
    value*=area*grad*(1.-dark*shadow);
    value+=float3(.017,.040,.054);
    value+=edge*warm*float3(1.,.682,.317);
    return max(value,0.);
}
// Perspective paths. The near bird is an animated, banked 3D turn.
// Keep each bird's projected feet, bill, and wing tips at the same depth.
float3 plumage(texture2d_array<float> flock,float3 col,float2 q,int id,
               float2 screen,float width,float pitch,float res,float distance,float opacity,float facing){
    float2 p=turn(q-(screen-.5)*aspect,-pitch);
    float2 coord=p/(float2(1.,.9)*width)+float2(.5,.5185);
    if(any(coord<0.)||any(coord>1.))return col;
    float lod=max(.0,log2(.882*res/width)-.37);
    float4 feather=flock.sample(cut,coord,uint(id),level(lod));
    if(feather.w<.0005)return col;
    float4 above=flock.sample(cut,coord-float2(.0038,.0046),uint(id),level(lod+.18));
    float4 backlit=flock.sample(cut,coord-float2(.014,.009),uint(id),level(lod+1.46));
    float3 fill=feather.rgb/max(feather.w,.002);
    float l=lum(fill);
    float crown=S(.14,.37,fill.r-fill.g);
    float edge=(.36*(1.-above.a)+.24*(1.-backlit.a));
    float3 gold=float3(.92,.586,.203);
    float3 bird=fill*mix(float3(.824,.927,1.018),float3(1.,.968,.882),S(.22,.94,l));
    bird=mix(bird,fill,crown);
    bird=(bird-.5)*1.062+.49+float3(.019,.034,.055);
    float edgeGlow=mix(.42,1.,S(.2,.84,l))*(.49+facing*.4);
    bird+=edge*gold*edgeGlow;
    float3 fog=mix(float3(.984,.814,.653),float3(.712,.804,.891),S(.10,.79,screen.x));
    bird=mix(bird,fog,distance);
    return mix(col,bird,feather.a*opacity);
}
float3 scouts(texture2d_array<float> flock,texture2d_array<float> lead,Fog n,float3 col,float2 q,float t,int frame,float res){
    float dt=t-10.;
    if(dt<.05)return col;
    // Birds on the far side of the rock move behind the true foreground matte.
    float a=dt-.21;
    float x=-.078+.281*a-.007*a*a;
    float y=.211-.055*sin(.663*a)-.039*bell(a,2.62,.96)+.005*cos(4.19*a)+.04*S(3.12,3.87,a);
    float w=.259/(1.+.264*a);
    float alpha=S(.025,.16,a);
    col=plumage(flock,col,q,(frame+39)%48,float2(x,y),w,-.023+.114*sin(a*1.89),res,.125+.192*sat(a*.52),alpha,.64);
    float b=dt-.459;
    float k=sat((b-.16)/3.79);
    int turnFrame=clamp(int(floor(b*23.5+8.5)),0,95);
    float2 p=float2(-.061+.461*(1.-pow(1.-k,3.04))-.049*S(2.61,4.,b),
                .262-.015*S(.26,2.77,b)-.007*cos(4.3*b)+.171*S(1.81,3.96,b));
    float span=.218/(1.+.18*b+.26*b*b);
    col=plumage(lead,col,q,turnFrame,p,span,-.11+.107*sin(b*1.62),res,.12+.386*k,S(.047,.26,b)*S(4.02,3.34,b),.8);
    return col;
}
float3 flightpath(texture2d_array<float> lead,Fog n,float3 col,float2 q,float t,int frame,float res){
    if(t<11.)return col;
    float age=t-11.;
    int pose=clamp(frame-264,0,95);
    float k=sat(age/2.67);
    float approach=1.-pow(1.-k,2.65);
    float x=-.165+.639*approach-.127*S(2.30,4.02,age);
    float y=.939-.281*(1.-exp(-1.127*age))-.212*S(1.87,4.05,age);
    y+=.022*sin(4.1*age-.315)*S(3.82,1.1,age);
    float sz=.908/(1.+.198*age+.141*age*age+.039*age*age*age+.119*pow(max(age-1.06,0.),3.));
    float depth=S(1.13,4.04,age);
    float fog=fBm(n,float3(q*float2(6.,11.)+float2(t*.31,.2*t),t*.13));
    float transparency=S(3.98,3.27,age+.29*(fog-.4));
    float bank=.055*sin(age*2.85-.85)-.058*bell(age,1.56,.49);
    col=plumage(lead,col,q,pose,float2(x,y),sz,bank,res,.031+.44*depth,transparency,.86);
    return col;
}float3 heaven(Plate realm,Plate sky,Plate isle,Plate spire,texture2d_array<float> birds,
              texture2d_array<float> lead,Fog n,float2 q,float t,int frame,float jitter,float res){
    // The lens levels out beyond the gate. Travel decelerates in the last second.
    float j=max(0.,t-9.14);
    float advance=t-9.71;
    float dolly=.226*advance-.058*sq(max(advance-3.54,0.));
    float flight=(1.-exp(-j*.234))*1.34;
    float2 horizon=float2(.004-.017*flight,.014-.028*S(9.47,11.88,t)+.026*S(11.85,15.16,t));
    float3 cam=float3(.041*sin(.95*advance)-.047*S(2.11,5.5,advance),-.009-.029*sin(j*.86),dolly);
    float2 pix=q-horizon;
    float2 uv=pix/aspect/1.043+.5;
    float2 sun=(uv-float2(.077,.17))*aspect;
    float2 moon=(uv-float2(.915,.105))*aspect;
    float3 c=proj(sky,uv);
    // Roll highlights toward champagne, preserve the deep blue of the abyss.
    float cloudbank=S(.16,.412,uv.y)*S(.749,.364,uv.y);
    float3 air=mix(float3(1.03,.817,.571),float3(.655,.788,.883),S(.033,.858,uv.x));
    float3 slate=float3(.066,.238,.352);
    float3 cloudShadow=mix(float3(.794,.626,.51),slate,S(.066,.473,uv.x));
    float haze=.151*cloudbank+.029;
    c=mix(c,air,haze);
    c=mix(c,float3(lum(c)),.041);
    c*=mix(float3(.975,.980,1.),float3(1.,.976,.968),S(.50,.91,lum(c)));
    c+=float3(.083,.103,.15)*gauss(10.9*length(moon));
    float3 w=float3(pix*float2(4.,7.4)+float2(.129*t,0.),t*.084);
    float density=fBm(n,w);
    c+=float3(.75,.87,.93)*.147*(density-.52)*S(.36,.12,uv.y);
    c=mix(c,cloudShadow,.61*S(.57,.989,uv.y)*S(.867,.135,lum(c)));
    // Palace plane, rim light on glinting eaves. Above the cloud deck the
    // distance haze is pale blue, below it the mountain falls into jade shadow.
    float z=1.613-.76*flight;
    float2 mid=pix*z+float2(-.009+.036*flight+.176*cam.x,-.027+.034*flight+.32*cam.y);
    float2 v=mid/aspect+.5;
    float city=citadel(v);
    if(city>.0001){
        float3 pal=proj(realm,v);
        float l=lum(pal);
        float sunlight=S(.042,.209,pal.r-pal.b)*S(.58,.863,l);
        float flicker=noise(n,float3(v*float2(243.,8.)+float2(t*.85,0.),1.3*t));
        pal+=float3(.217,.151,.085)*sunlight*S(.40,.91,flicker);
        float lower=S(.418,.685,v.y);
        pal=mix(pal,(pal-.494)*1.15+.464,lower*.81);
        pal*=float3(1.,.979,.976);
        pal=falls(n,v,pal,t,float2(.600,.496),.388,.0042,.0015,4.,.91,.73);
        pal=falls(n,v,pal,t,float2(.6695,.509),.373,.0033,.001,14.,.91,.62);
        pal=falls(n,v,pal,t,float2(.6735,.510),.312,.0016,-.0003,12.5,.66,.52);
        pal=falls(n,v,pal,t,float2(.859,.446),.224,.0026,.0016,12.,.79,.81);
        float wash=.079+.156*sat(z-.88)+.151*S(.646,.80,v.y);
        pal=mix(pal,mix(air,float3(.476,.638,.761),lower),wash);
        c=mix(c,pal,city);
    }
    float2 vl=(pix*(1.028-.37*flight)+float2(-.039+.158*flight+.29*cam.x,-.006-.017*flight+.21*cam.y))/aspect+.5;
    float left=S(.0,.069,vl.x)*S(.395,.288,vl.x)*S(.376,.513,vl.y)*S(.992,.812,vl.y);
    if(left>.0001){
       float3 lower=proj(realm,vl);
       lower=falls(n,vl,lower,t,float2(.224,.758),.26,.004,.002,6.,.59,.64);
       lower=mix(lower,air,.102);
       c=mix(c,lower,left);
    }
    // Wind shears the mist behind the foreground silhouettes.
    float3 locus=float3(pix*float2(5.31,13.8)+float2(.259*t,.17*t+cam.y*12.),flight*3.7);
    float fog=fBm(n,locus);
    float filaments=S(.443,.758,fog)*bell(q.y,.105+.073*sin(5.*q.x+t*.56),.117);
    float3 spray=mix(float3(1.071,.901,.704),float3(.729,.819,.856),S(-.55,.384,pix.x));
    c=mix(c,spray,filaments*.283);
    c=scouts(birds,lead,n,c,q,t,frame,res);
    // The focal plane clears two silhouettes at different moments, revealing
    // the stream bed, stair landings and pine trees in succession.
    float nearL=1.158-dolly;
    float nearR=1.257-.899*dolly;
    float zLimit=2.1;
    float cover=0.;
    float2 ip=(pix*nearL+cam.xy+float2(.666,-.015))/.721+float2(.5,.273);
    if(nearL>.08&&ip.x>-.01&&ip.x<1.01&&ip.y>-.01){
        float lod=max(0.,log2(res*1.43*nearL)-.16);
        float4 p0=tex(isle,ip,lod);
        p0*=.34+.66*S(.04,.86,p0.a);
        if(p0.a>.001){
            float edge=(1.-tex(isle,ip-float2(.0034,.0043),lod+.76).a);
            float3 p=rockGrade(p0.rgb/p0.a,ip.y,float3(edge),.26,.117);
            float br=S(.18,.42,p.r-p.b)*S(.649,.85,p.r);
            p+=float3(.126,.096,.035)*br*noise(n,float3(ip.x*167.+t,ip.y*7.,t*.83));
            float shadow=fBm(n,float3(ip*float2(4.,3.5)+float2(.24*t,.037*t),.15*t));
            p*=mix(.874,1.05,S(.332,.68,shadow));
            float heightFog=.018+.039*sat(nearL-.49)+.117*S(.56,.92,ip.y);
            p=mix(p,float3(1.022,.827,.632),heightFog);
            c=mix(c,p,p0.a);
            zLimit=mix(zLimit,nearL,S(.08,.92,p0.a));
            cover=p0.a;
        }
        c=falls(n,ip,c,t,float2(.747,.429),.902,.0195,-.023,1.,1.04,.23);
        c=falls(n,ip,c,t,float2(.774,.428),.91,.0054,-.015,5.,.91,.31);
        c=falls(n,ip,c,t,float2(.411,.565),.816,.0087,-.014,6.1,.94,.22);
    }
    float2 R=(pix*nearR+cam.xy*.812-float2(.897,-.043+.043*S(10.13,12.09,t)))/float2(.603,.946)+float2(.5,.301);
    if(nearR>.05&&R.x>-.02&&R.x<1.02&&R.y>-.01){
        float lod=max(0.,log2(res*1.558*nearR)-.16);
        float4 peg=tex(spire,R,lod);
        float mask=S(.149,.92,peg.a);
        peg*=.203+.797*mask;
        if(peg.a>.001){
           float edge=1.-tex(spire,R-float2(.0047,.0032),lod+.68).a;
           float3 p=rockGrade(peg.rgb/peg.a,R.y,float3(edge),.39,.099);
           float ridges=S(.71,.069,R.x)*S(.04,.49,p.r-p.b);
           p+=float3(.122,.077,.032)*ridges;
           float wind=fBm(n,float3(R*float2(2.6,3.9)+float2(t*.192,-.073*t),t*.25));
           p*=mix(.826,1.035,S(.38,.69,wind));
           p=mix(p,float3(.634,.770,.827),.018+.035*sat(nearR-.66)+.129*S(.57,.919,R.y));
           peg.a*=S(.999,.808,R.y);
           c=mix(c,p,peg.a);
           zLimit=mix(zLimit,nearR,S(.08,.81,peg.a));
           cover=max(cover,peg.a);
        }
        c=falls(n,R,c,t,float2(.212,.416),.762,.046,.115,7.,.97,.82);
        c=falls(n,R,c,t,float2(.301,.398),.764,.028,.079,11.,.91,.69);
        c=falls(n,R,c,t,float2(.202,.421),.696,.009,.126,3.1,.88,.73);
        c=falls(n,R,c,t,float2(.32,.397),.684,.008,.076,4.9,.84,.70);
    }
    c=cloudSea(n,pix,cam,c,j,zLimit,jitter);
    c=aglow(n,sun,c,j,cover);
    c=flightpath(lead,n,c,q,t,frame,res);
    float motes=flecks(q,t*.36,advance,13.,1,.56)*.117;
    c+=float3(1.,.824,.439)*motes*S(.2,.82,density);
    return c;
}

// Keys on the virtual dolly. Axis is +Z, +Y points down, distances in units of the mountain face height.
float flashKey(float t){
    return bell(t,4.138,.042)+.46*bell(t,4.222,.032)+.86*bell(t,4.337,.045)+.37*bell(t,4.48,.054)+.13*bell(t,4.76,.088);
}
float flashScatter(float t){
    return .39*bell(t,4.209,.229)+.18*bell(t,4.614,.321)+.073*bell(t,1.25,.102)+.09*bell(t,1.51,.18);
}
float doorEnergy(float t){return S(4.39,5.38,t)*(.54+.46*S(5.66,7.94,t));}
float3 mortalWorld(Plate stone,Plate bolt,Fog n,float2 q,float3 celestial,float t,float jitter,float res){
    float flash=flashKey(t),glare=flashScatter(t);
    float flame=doorEnergy(t);
    float fly=max(0.,(t-7.95)/1.91);
    float accel=fly*fly*(.61+.39*fly);
    float progress=accel*.791;
    float z=.894-.0113*t-progress;
    float depth=.096;
    float yaw=.021-.0053*t+.0215*S(7.9,9.83,t);
    float vertical=.020-.049*S(0.,4.3,t)+.028*S(5.,9.38,t);
    float2 cam=float2(yaw,vertical);
    float2 center=float2(.49934,.4996);
    // Project the camera ray onto front and rear surfaces of the carved gates.
    float2 ray=q/float2(2.,1.);
    float2 front=cam+ray*z+center;
    float2 back=cam+ray*(z+depth)+center;
    float signX=front.x>center.x?1.:-1.;
    float open=.0011*S(4.63,5.53,t)+.109*S(5.28,9.74,t);
    float dFront=abs(front.x-center.x)-open;
    float dBack=abs(back.x-center.x)-open;
    float2 uv=front;
    float limit=.129+max(0.,front.y-.151)*.096;
    float doorway=S(.174,.189,front.y)*S(limit,limit-.008,abs(front.x-center.x));
    float2 slabUV=uv-float2(signX*open,0.);
    float3 a=float3(uv*float2(8.9,7.1)+float2(.26*t,-.055*t),2.1+.2*t);
    float vapour=fBm(n,a);
    float skylight=S(.29,.39,abs(uv.x-.5))*S(.363,.163,uv.y);
    float2 skyuv=uv+skylight*float2(.009*(t-3.15)+.039*(vapour-.5),.028*(noise(n,a*.82)-.5));
    // Prevent the clouds from pulling rock detail into the sky.
    float skyZone=S(.279+.18*uv.y,.352+.18*uv.y,abs(uv.x-.5));
    skyuv.x=clamp(skyuv.x,.004,.996);
    float3 rock=mix(proj(stone,uv),proj(stone,slabUV),doorway);
    float3 sky=proj(stone,skyuv);
    rock=mix(rock,sky,skyZone);
    rock*=1.+skylight*(vapour-.5)*.71;
    float veil=fBm(n,float3(uv*float2(6.,12.)+float2(t*.294,t*.092),.43+t*.113));
    float drift=S(.54,.78,veil)*(S(.50,.83,uv.y)*.42+S(.37,.078,uv.y)*.22+.035);
    float3 col=mix(rock*float3(.855,.903,.981),float3(.565,.674,.768),drift);
    // The front lip, eroded inner walls and rear opening occlude one another.
    if((dFront<0.||z<=0.)&&front.y>.176&&open>.001){
        float nearSide=abs(back.x-center.x)<open?0.:1.;
        float sgn=sign(back.x-center.x);
        float u=(sgn*open-cam.x)/(abs(ray.x)<1.e-5?.00001:ray.x);
        float tU=sat((u-z)/depth);
        float yy=center.y+cam.y+ray.y*u;
        float3 inner=proj(stone,float2(.246+tU*.056,yy));
        float sideGlow=pow(tU,2.22);
        float bands=(.67+.19*cos(22.*tU)+.16*noise(n,float3(tU*28.,yy*41.,7.))) ;
        float3 wall=inner*(.956+.68*bands)+float3(1.14,.735,.366)*sideGlow*(.58+bands*1.03);
        float high=1.-S(.167,.192,back.y);
        float3 soffit=float3(.22,.152,.101)+amber*.62*sat((back.y-.145)*34.);
        float enter=S(7.25,9.52,t);
        float3 light=mix(float3(1.175,.886,.456),celestial,enter);light+=amber*.056*(veil-.4);
        float3 behind=mix(light,soffit,high);
        col=mix(behind,wall,nearSide);
        col=mix(rock,col,S(.178,.185,front.y));
    }
    if(t<5.23){
        float2 rel=(uv-float2(.49934,.48))*float2(2.,1.);
        float lightning=.49*flash+.41*glare;
        float3 strike=proj(bolt,uv+float2(.00066,0.));
        float backlight=.22+.54*exp(-radial((uv-float2(.28,.069))*float2(5.,3.5)))+.27*exp(-radial(rel*2.92));
        col*=1.+lightning*(.57+1.6*backlight);
        col+=ice*(lightning*(.041+.144*backlight)+.065*glare);
        col+=strike*(flash*1.35+.43*glare);
        col+=ice*(.92*flash+.16*glare)*(exp(-length(rel)*19.5)+.35*exp(-abs(rel.y)*114.-abs(rel.x)*3.2));
    }
    if(t>4.38){
        // The contact seam ignites from impact and travels up and down before the doors move.
        float y=front.y-.48;
        float shiver=(noise(n,float3(y*92.,4.,2.))-.5)*.00145+(noise(n,float3(y*19.,15.,2.))-.5)*.0013;
        float crack=(1.-S(4.35,5.9,t))*shiver;
        float lit=S(.0,.07,(t-4.38)*.49-abs(y))*S(.17,.19,front.y);
        float dist=abs(dFront+crack);
        float photon=exp(-dist*1459.)*1.94+.92*exp(-dist*279.)+.36*exp(-dist*51.);
        float hot=bell(t,5.08,.28);
        col+=float3(1.47,.899,.352)*photon*lit*(.73+.57*hot)*S(-.005,.021,z);
        // Light fan through suspended dust, plus warm scatter from the inner bevels.
        float2 beam=float2(abs(front.x-center.x)*2.,front.y-.445);
        float angle=atan2(beam.y,.035+beam.x);
        float bands=fBm(n,float3(angle*7.8,t*.36,3.2));
        bands*=.62+noise(n,float3(angle*34.,t*.61,4.));
        float radiance=mix(.28,pow(bands,2.)*(.81+.77*veil),S(-.021,.006,dFront));
        float shaft=mix(1.,.19,S(7.35,9.48,t)*S(.008,-.018,dFront))*exp(-max(0.,dFront)*6.94)*exp(-abs(beam.y)*2.35);
        float transmission=(.6+.73*S(5.3,8.5,t))*S(.14,.27,front.y);
        col+=float3(1.12,.656,.238)*flame*shaft*transmission*(.162+.755*radiance);
        float lightpath=S(5.23,8.76,t)*S(9.65,7.57,t)*S(.24,.48,front.y)*exp(-abs(front.x-center.x)*5.4);
        col+=amber*.258*lightpath*(.76+veil);
        col+=float3(1.03,.595,.19)*.15*bell(front.y,.482,.004)*exp(-abs(front.x-center.x)*8.)*hot;
    }
    // Shedding fragments fall in the lee of the mountain. The gate silhouette
    // and stone are backlit by the opening.
    if(t>4.19 && t<8.98) {
        float phase=t-4.19;
        float amount=S(0.,.29,phase)*S(4.72,3.47,phase);
        float crumble=0.;
        for(int i=0;i<3;i++){
           float2 debrisUV=(front-center)*float2(2.,1.)*(36.-i*10.);
           debrisUV-=float2(sin(phase+i)*1.58,phase*(4.8+float(i)*.74)+.87*phase*phase);
           float2 cell=floor(debrisUV);
           float r=rand2(cell+17.);
           float2 loc=turn(fract(debrisUV)-.28-.44*float2(r,rand2(cell)),r*7.+(1.+r)*phase*3.);
           float fall=max(abs(loc.x)-.004,abs(loc.y)*.77);
           crumble+=S(.81,.994,r)*S(.082,.011,fall);
        }
        float band=S(.05,.13,abs(front.x-.5))*S(.39,.23,abs(front.x-.5));
        col=mix(col,float3(.041,.049,.068),sat(amount*band*crumble)*.81);
    }
    float smoke=fBm(n,float3(front*float2(9.4,18.5)+float2(t*.47,-.13*t),t*.21+73.1));
    float plumes=S(.41,.72,smoke)*S(.55,.90,front.y)*(.28+.19*glare);
    col=mix(col,float3(.458,.542,.642)+flame*amber*exp(-abs(front.x-.5)*6.)*.66,plumes);
    col=mistLight(n,q,col,t,.025*t+progress*.75,jitter,flame*S(9.91,8.1,t),.52*flash+.52*glare,false);
    // Occlusion by close, broken clouds as the lens moves between the stone leaves.
    float thick=bell(t,9.69,.191);
    float transition=S(9.62,9.975,t);
    float3 organic=fBm(n,float3(q*float2(3.,5.)/(1.+progress),t*1.5))*float3(1.,.883,.63);
    col+=thick*(.16+organic)*float3(.28,.214,.135);
    col=mix(col,celestial,transition);

    return col;
}

// Independent foreground debris. Ballistic arcs, then tumble off the lip into the gorge.
float3 debris(float3 col,float2 q,float d,float h,float xh,float t,float f,float door,float res){
    if(q.y<-.04||t<4.13||t>8.64)return col;
    for(int i=0;i<92;i++){
        float id=float(i)+27.;
        float a=hash(id),b=hash(5.031*id+1.013),c=hash(6.84*id+2.);
        float signB=b>.5?1.:-1.;
        float delay=i<54?a*.42:a*2.52+.68;
        float time=t-4.137-delay;
        if(time<0.||time>1.58)continue;
        float spread=(.8+2.6*abs(2.*b-1.));
        float3 pos=float3(xh-.30+signB*spread,h-.045,d+1.12*c-.25);
        float up=1.3+3.34*hash(id*13.57);
        float3 vel=float3(signB*(1.86*c+.48),-up,1.47*b+.47);
        pos+=vel*time;pos.y+=4.91*time*time;
        float radius=(.022+.102*pow(c,4.))*(i<54?1.:.78);
        float2 uv=(q*pos.z-pos.xy)/radius;
        if(abs(uv.x)>1.42||abs(uv.y)>1.42)continue;
        uv=turn(uv,id+time*(4.+a*9.));
        uv.y*=1.28+.26*b;
        float m=max(max(dot(uv,float2(.79,.56)),dot(uv,float2(-.61,.83))),max(-uv.y*.91,max(uv.x-.08,-uv.x-.19)));
        float edge=S(1.05,.76,m);
        float facet=.16+.33*step(.13,dot(uv,float2(.2,.93)))+.23*step(.28,uv.x+.4*uv.y);
        float3 rock=float3(.176,.202,.216)*facet*(.88+.65*f);
        rock+=amber*door*S(.5,.98,m)*.48;
        col=mix(col,rock,edge);
    }
    return col;
}
// Resolve the animated silk surface in material coordinates. The fix points are the
// belt, shoulders and weight-bearing feet. Wind travels down the loose trains.
float4 traveller(Plate robe,Fog n,float2 q,float d,float h,float xh,float t,float door,float flash,float res){
    const float tall=1.797;
    float2 xy=(q*d-float2(xh,h))/tall+float2(.616,.989);
    if(xy.x<-.16||xy.x>1.023||xy.y<-.16||xy.y>1.09)return 0.;
    float gust=1.+.33*sin(3.9*t)+.18*cos(7.38*t)+.38*bell(t,4.63,.68);
    float sway=(.009*sin(t*2.81)+.0045*sin(5.74*t)+.022*S(4.14,4.4,t)-.019*S(4.45,5.43,t))*S(.924,.15,xy.y);
    float x=xy.x-sway;
    float y=xy.y;
    float stream=clamp((.574-x)*1.85,0.,1.2);
    float hair=S(.438,.299,y)*S(.56,.363,x);
    float belt=S(.37,.552,y)*S(1.025,.793,y);
    float sleeve=S(.678,.791,x)*S(.119,.53,y)*S(.832,.67,y);
    float back=S(.59,.26,x)*S(.33,.547,y);
    float lift=gust*(.045+.024*sin(7.4*t+8.*x+2.*y));
    float2 uv=xy-float2(sway,0.);
    float depth=0.,light=0.;
    for(int k=0;k<3;k++){
        float wave=16.*uv.x+9.7*t+.79*sin(5.*uv.y+4.12*t);
        float curl=27.*uv.x+14.67*t+uv.y*4.;
        float ripple=sin(wave)+.34*sin(curl);
        float silk=stream*(.8+.41*gust)*(.72*back+.65*belt+.24);
        float pull=stream*hair*1.5;
        depth=.048*ripple*silk+.036*sin(wave+1.2)*sleeve+.031*pull*sin(curl);
        float2 shift=float2(.014*(silk+.32*belt)*ripple+.021*sleeve*cos(wave+.7)-.013*pull*cos(curl),
             .043*silk*sin(wave)+.012*silk*cos(curl)+pull*(.028*sin(curl)+.028*cos(wave))-.048*stream*(gust-1.)+.014*sleeve*sin(curl));
        float2 target=xy+q*depth/tall-float2(sway,0.)-shift;
        uv=mix(uv,target,.44);
        light=(cos(wave)*silk*.21+cos(curl)*pull*.11+cos(wave)*sleeve*.09);
    }
    float lod=max(0.,log2(.656*res*d));
    float4 p=tex(robe,uv,lod);
    float2 ds=float2(.0034,.0038)*(1.+.24*d);
    float rim=1.-tex(robe,uv+float2(ds.x,-ds.y),lod+.65).a;
    float second=1.-tex(robe,uv-float2(ds.x*1.78,ds.y),lod+.78).a;
    float3 shade=float3(.729,.823,.91)*(1.+light+.32*flash);
    shade*=1.-.29*door;
    float edge=sat(rim*.82+second*.61);
    p.rgb*=shade;
    p.rgb+=p.a*edge*(ice*(.115+.26*flash)+door*float3(1.063,.723,.36));
    p.rgb+=p.a*door*float3(.162,.092,.019)*(S(.635,.818,uv.x)+S(.382,.031,uv.y)*.5);
    p.rgb*=1.-.32*S(.936,1.,y);
    return p;
}
float3 precipice(Plate cliff,Plate robe,Fog n,float3 col,float2 q,float t,float res) {
    float f=flashKey(t)+flashScatter(t),door=doorEnergy(t);
    float speed=max(0.,t-7.77);
    float d=8.99-.484*t-4.52*speed*speed;
    if(d<.38)return col;
    float h=2.84-.788*S(0.,7.8,t)+.15*S(7.88,8.96,t);
    float xh=-.232-.390*S(.0,6.83,t)+.286*S(7.65,8.89,t);
    float2 foot=float2(xh,h);
    if(q.y>.068){
       // Ray-to-ground projection of the cliff top, with independent parallax on its sides.
       float2 local=q*d-foot;
       float x=local.x+.32;
       float y=local.y;
       float depth=clamp(h/max(q.y,.05)-d,-3.5,3.);
       float2 uv=float2(.531+(x+.295*q.x*depth)/8.89,.31+(y+.32*q.y*depth)/3.85);
       float4 base=tex(cliff,uv,max(0.,log2(.19*res*d)));
       float shadow=exp(-radial((local-float2(-.015,.052))*float2(2.4,12.)))+.49*exp(-radial((local-float2(-.16,.28))*float2(2.18,2.7)));
       float reflection=exp(-abs(q.x)*4.8)*S(.21,.52,lum(base.rgb))*(.79+.21*sin(t*6.));
       base.rgb*=float3(.435,.509,.587)*(1.+f*.85+door*.13);
       base.rgb+=base.a*amber*door*(reflection*.64+.032);
       base.rgb*=1.-.733*sat(shadow);
       col=over(col,base);
    }
    col=debris(col,q,d,h,xh,t,f,door,res);
    float4 person=traveller(robe,n,q,d,h,xh,t,door,f,res);
    col=over(col,person);
    float embers=0.;
    if(t>4.35){
       embers=flecks(q,t,.0,29.,1,1.)+.78*flecks(q,t*.84,.0,12.,2,.93)+.41*flecks(q,t,.0,6.,3,.49);
       col+=amber*embers*door*sat(1.21-length(q))*.93;
    }
    return col;
}
kernel void journey(texture2d<float,access::read_write> store [[texture(0)]],
                Plate storm [[texture(1)]],Plate realm [[texture(2)]],Plate sky [[texture(3)]],
                Plate hero [[texture(4)]],Plate cliff [[texture(5)]],Plate isle [[texture(6)]],
                Plate bolt [[texture(7)]],texture2d_array<float> bird [[texture(8)]],Fog n [[texture(9)]],
                Plate spire [[texture(10)]],texture2d_array<float> lead [[texture(11)]],constant Params& p [[buffer(0)]],uint2 g [[thread_position_in_grid]]){
    float t=p.t;
    float res=1080./p.h;
    float jitter=rand2(float2(g)+float2(p.seed,12.));
    float2 sub=p.samples==1?float2(.5):fract(float2(.75487766,.5698403)*(p.sampleIdx+1)+float2(.17,.27));
    float2 q=((float2(g)+sub)/float2(p.w,p.h)-.5)*aspect;
    float quake=S(4.115,4.18,t)*exp(-max(0.,t-4.22)*1.92)+.11*S(5.5,6.3,t)*S(8.99,8.,t);
    float2 shake=float2(sin(t*94.7)+.38*cos(t*54.),cos(t*68.)+.81*sin(t*49.8));
    q+=shake*quake*.0086;
    float roll=.0065*sin(t*.84+.28)+quake*.005*sin(t*71.07)+.021*bell(t,9.39,.85)-.029*bell(t,11.46,1.27);
    q=turn(q,roll);
    float3 color=0.;
    if(t>=7.1)color=heaven(realm,sky,isle,spire,bird,lead,n,q,t,p.frame,jitter,res);
    if(t<10.)color=mortalWorld(storm,bolt,n,q,color,t,jitter,res);
    color+=float3(.236,.176,.106)*bell(t,9.834,.239);
    if(t<8.95)color=precipice(cliff,hero,n,color,q,t,res);
    float3 sample=max(float3(0.),color);
    float3 combined=sample*sample;
    if(p.sampleIdx!=0)combined+=store.read(g).rgb;
    if(p.sampleIdx+1==p.samples)combined=sqrt(combined/float(p.samples));
    store.write(float4(combined,1.),g);
}
float3 halation(Plate frame, float2 uv, float lod){
    float2 d=exp2(lod)*.32/float2(frame.get_width(),frame.get_height());
    float3 sum=0.;
    sum+=proj(frame,uv+float2(d.x,-d.y),lod);
    sum+=proj(frame,uv+float2(-d.x,d.y),lod);
    sum+=proj(frame,uv-d,lod);
    sum+=proj(frame,uv+d,lod);
    return sum*.25;
}
kernel void develop(Plate src [[texture(0)]],texture2d<float,access::write> out [[texture(1)]],
        constant Params& p [[buffer(0)]],uint2 g [[thread_position_in_grid]]){
    float2 uv=(float2(g)+.5)/float2(p.w,p.h);
    float2 q=(uv-.5)*aspect;
    float3 c=proj(src,uv);
    float3 nearGlow=halation(src,uv,2.6);
    float3 medGlow=halation(src,uv,4.67);
    float3 wide=halation(src,uv,6.87);
    float h=S(9.63,10.48,p.t);
    float3 light=max(nearGlow-.61,0.)*.086+max(medGlow-.48,0.)*.104+max(wide-.31,0.)*.119;
    c+=light*mix(.81,.23,h);
    c+=(c-proj(src,uv,1.38))*.28;
    c=(c-.119)*mix(1.066,1.057,h)+.111;
    c=mix(float3(lum(c)),c,mix(1.044,1.034,h));
    c*=1.-(.216-.076*h)*dot(uv-.5,uv-.5)*1.69;
    c+=float3(.004,.011,.018)*S(.24,.0,lum(c));
    // Soft highlight roll-off.
    float3 hot=max(c-.857,0.);
    c=min(c,.857)+.143*(1.-exp(-hot/.143));
    float grain=(rand2(float2(g)+p.frame*12.68)+rand2(float2(g.yx)+p.frame*4.16+33.3)-1.);
    c+=grain*(.0095+.008*S(.12,.75,lum(c)));
    out.write(float4(saturate(c),1.),g);
}
