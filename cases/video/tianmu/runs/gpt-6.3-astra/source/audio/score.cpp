// The Stone Gate • original 15 s sound design and score. No samples or external libraries.
// Build: c++ -std=c++17 -O3 score.cpp -o score && ./score
// Output: mix.wav (48k, 24-bit stereo, deterministic). Optional: ./score --stems
#include <cmath>
#include <array>
#include <cstdio>
#include <vector>
#include <string>
#include <algorithm>
#include <cstdint>
using namespace std;
using D = double;
using M = vector<D>;
constexpr int SR=48000, N=SR*15;
constexpr D pi=3.141592653589793, tau=pi*2, dt=1./SR, strike=4.14, reveal=9.84;
D db(D x){return pow(10., .05*x);}
D hz(D midi){return 440*exp2((midi-69)/12);}
D clip(D x){return min(1.,max(0.,x));}
D mix(D a,D b,D t){return a+(b-a)*t;}
D s(D a,D b,D x){x=clip((x-a)/(b-a));return x*x*(3-2*x);}
D w(D t, D a, D b, D c, D d){return s(a,b,t)*s(d,c,t);}
D gauss(D t,D c,D wd){t=(t-c)/wd;return exp(-.5*t*t);}
D sq(D x){return x*x;}
D wave(D phase){return sin(tau*phase);}
struct Rng {
 uint32_t val=0x3ac789be;
 D operator()(){val^=val<<13;val^=val>>17;val^=val<<5;return int32_t(val)*4.6566128730773926e-10;}
 D r(D a,D b){return a+(b-a)*(.5+.5*(*this)());}
} rnd;
D r(D a,D b){return rnd.r(a,b);}
struct Wander{
 D a,b,p,i; Wander(D speed):a(rnd()),b(rnd()),p(r(0,1)),i(speed*dt){}
 D operator()(){p+=i; if(p>=1){a=b;b=rnd();p-=1;} return mix(a,b,p*p*(3-2*p));}
};
struct LP{
 D z=0,coef;
 LP(D f):coef(-expm1(-tau*f*dt)){}
 D operator()(D v){return z+=coef*(v-z);}
};
struct BQ{
 D x=0,y=0,k0,k1,k2,b1,b2;
 BQ(D f, D q=.7071, char mode='b'){tune(f,q,mode);}
 void tune(D f, D q=.7071, char mode='b'){
  D om=tau*f*dt, a=sin(om)/(2*q), inv=1/(1+a), c=cos(om);
  b1=-2*c*inv;b2=(1-a)*inv;
  if(mode=='l') k2=k0=(1-c)*.5*inv,k1=2*k0;
  else if(mode=='h') k2=k0=(1+c)*.5*inv,k1=-2*k0;
  else { k0= a*inv;k2=-k0;k1=0;
   if(mode=='b'){k0=sqrt(3*k0);k2=-k0;}
  }
 }
 D operator()(D v){D out=k0*v+x; x=k1*v-b1*out+y; y=k2*v-b2*out; return out;}
};
struct Stereo{
 M l,r;
 Stereo():l(N),r(N){}
 void add(int j,D v,D p){if(j>=0&&j<N){p=clamp(p,-1.,1.);l[j]+=v*sqrt(1-p);r[j]+=v*sqrt(1+p);}}
 void sum(Stereo& b,D g=1){for(int i=0;i<N;i++){l[i]+=g*b.l[i];r[i]+=g*b.r[i];}}
 D rms(int j0,int j1){
  D tot=0;for(int j=j0;j<j1;j++){tot+=.5*(sq(l[j])+sq(r[j]));} return sqrt(tot/(j1-j0));
 }
 void stat(const char* what){
  D mx=0; for(int j=0;j<N;j++)mx=max(mx,max(abs(l[j]),abs(r[j])));
  printf("%12s RMS%5.1f PK%5.1f |",what,20*log10(rms(0,N)),20*log10(mx));
  for(int j=0;j<N;j+=SR)printf(" %3.0f",20*log10(rms(j,j+SR)));
  puts("");
 }
 void write(string path,D gain=1){
  Rng dither=rnd;
  FILE *out=fopen(path.c_str(),"wb");if(!out){perror("WAV");exit(1);}
  auto n=[&](int v,int bytes=4){for(int i=0;i<bytes;i++){fputc(v&255,out);v>>=8;}};
  fwrite("RIFF",1,4,out);n(36+N*6);fwrite("WAVEfmt ",1,8,out);n(16);n(1,2);n(2,2);n(SR);n(SR*6);n(6,2);n(24,2);fwrite("data",1,4,out);n(N*6);
  for(int j=0;j<N;j++)for(D x:{l[j],r[j]})n(lround(clamp(x*gain,-1.,1.)*8388606+.5*(dither()-dither())),3);
  fclose(out);
 }
};
struct Track{
 Stereo dry,send;
 void put(int j,D a,D pos,D wet){dry.add(j,a,pos);send.add(j,a*wet,pos*.83);}
 template<typename Fn>
 void span(D start,D len,D level,D p0,D p1,D wet,Fn fn){
  int offset=round(start*SR),count=round(len*SR); D g=db(level);
  for(int i=0;i<count&&i+offset<N;i++){
   D t=i*dt,v=fn(t,i)*g*s(len,len-.008,t);put(i+offset,v,mix(p0,p1,clip(t/len)),wet);
  }
 }
} sky,rock,music,wings,ritual,mist;
void band(Track& tr,D start,D len,D f,D q,D a,D d,D level,D p,D p1,D wet=.25,D flutter=0){
 BQ bp(f,q); Wander rough(r(9,24)),slow(r(1.8,4.));
 tr.span(start,len,level,p,p1,wet,[&](D t,int i){
  D v=bp(rnd());return v*s(0,a,t)*exp(-max(0.,t-a)/d)*(1+flutter*(.7*rough()+.6*slow()));
 });
}
void wind(){
 // Very low distant storm. Wider, brighter spray comes up after the threshold.
 for(int ix=0;ix<3;ix++){
  D pos=(ix-1)*.85;
  Wander gust(.83),slow(.31),gust2(7.8),gust3(3.1);
  BQ b1(56,.87),b2(115,.81),b3(274,1.4),b4(655,1.),b5(1800,.9),b6(4200,1.1),b7(9300,1.2);
  BQ hp(34,.75,'h'),lp(9000,.72,'l'),distant(365,13),distant2(487,21);
  sky.span(0,15,-34.5,pos,pos,.08,[&](D t,int i){
   D x=rnd(), y=rnd(), a=gust(),b=slow(),g=gust2(),c=gust3();
   D body=.72*b1(x)+.64*b2(y)+.46*b3(x),air=.34*b4(y)+.17*b5(x)+.095*b6(y)+.045*b7(x);
   D morning=s(9.63,10.57,t);
   D storm=1+.28*wave(.35*t-.18)+.17*wave(.59*t+.39)+.34*a+.23*b+.15*c;
   D noise=.77*(1-morning)*storm*(body+air*(1+.35*a+.14*g+.2*c));
   D falls=morning*(1+.14*g+.1*c+.26*a)*(.56*body+2.18*air);
   if(i%64==0){distant.tune(315+38*a+14*b+30*wave(.27*t),14);distant2.tune(485+26*b+23*a,22);}
   D howl=(.26*distant(y)+.145*distant2(x))*w(t,.2,1,3.24,4.19)*(.55+.35*a+.3*b);
   D duck=(1-.72*gauss(t,4.03,.19))*(1-.87*gauss(t,9.58,.23));
   return hp(lp((noise+falls+howl)*duck));
  });
 }
 // Air catching a heavy silk sleeve in irregular short flutters.
 for(D at:{.22,.68,1.39,2.9,3.24,5.32,7.23,8.21}){
  D p=r(-.55,.4),d=r(.07,.14);
  band(sky,at,.47,r(150,220),1.3,.044,d,-38,p,p+.23,.18,.78);
  for(int k=0;k<5;k++)band(sky,at+.043*k,.17,r(510,3100),.92,.017,r(.015,.05),-49+r(-2,2),p,p+.2,.22,.85);
 }
}
void drum(D at,D note,D vol,D po){
 D root=hz(note);
 const D ratios[]={1.,1.47,2.12,2.56,3.07,3.8,4.41,5.11,6.72,8.19,11.07,15.34};
 const D amps[]={1.,.69,.51,.27,.19,.17,.12,.13,.11,.09,.075,.052};
 for(int h=0;h<12;h++){
  D f=root*ratios[h]*r(.995,1.007),ph=r(-.09,.09),d=r(.71,1.03)/pow(ratios[h],1.28);
  D pos=po+r(-.06,.06);
  ritual.span(at,min(3.,d*6),vol,pos,pos,.85,[&](D t,int){
   D p=ph+f*(t+.017*(1-exp(-t/.098))+.004*(1-exp(-t/.013)));
   return amps[h]*wave(p)*s(0,.0027,t)*exp(-t/d);
  });
 }
 band(ritual,at-.003,.29,341,1.2,.003,.061,vol-8,po,po,.53);
 band(ritual,at,.084,1170,.8,.0009,.015,vol-13,po,po,.63);
}
void lightning(){
 D at=strike;
 for(int k=0;k<21;k++){
  D off=.005*pow(k,1.38), p=r(-.79,.79);
  if(k==0)off=0,p=0;
  for(int j=0;j<7;j++){
   D f=96*pow(2.,j)*r(.76,1.2);
   D a=(j>3?.0006:.0033)*r(.6,1.33);
   D d=.081*exp(-j*.27)*r(.55,1.12);
   band(rock,at+off,.48,f,1.17,a,d,-16.7-j*.93-3.5*log(k+1.)+r(-2.,1.),p,p,.62,.55);
  }
 }
 // Expanding, layered roll of thunder; near impact is tight and centred.
 for(int k=0;k<19;k++){
  D off=.056+.085*k+r(-.03,.03),p=r(-.92,.92);
  if(k==0) p=0,off=.027;
  for(int j=0;j<4;j++){
   D f=48*pow(1.96,j)*r(.88,1.17);
   D a=r(.033,.159),d=r(.26,.48)*exp(-j*.18);
   band(rock,at+off,3,f,1.43,a,d,-21.-2.6*j-6*log(1.+k*.52)+r(-1.6,1.2),p*.63,p,.52,.54);
  }
 }
 drum(at+.020,27,-17.8,-.035);
 drum(at+.137,32,-22.1,.16);
}
void chips(D start,D size,D level,D pan){
 D step=.154*r(.5,1.1),f=r(740,1270)/size;
 for(int n=0;n<5;n++){
  D p=pan+r(-.064,.064);
  for(int j=0;j<5;j++){
   D freq=f*pow(1.56,j)*r(.93,1.07);
   D d=r(.0038,.016)*size;
   if(freq<14000)rock.span(start,.19,level-j*2,p,p,.45,[&](D t,int){return wave(freq*t)*s(0,.0004,t)*exp(-t/d);});
  }
  band(rock,start,.123,1750/size,1.1,.001,.015,level+.4,p,p,.52,.31);
  band(rock,start,.185,300/size,1.4,.001,.03,level+1.8,p,p,.51,.25);
  start+=step;step*=.66; level-=3.1; f*=1.04;
 }
}
void gates(){
 // Boulders strike and slide down the rock face.
 for(int n=0;n<66;n++){
  D start=n<24?r(4.44,5.48):r(5.2,8.81), size=exp(r(-.56,1.37));
  D p=r(-.96,.96); chips(start,size,-35.9+6*log(size)+r(-3,4),p);
 }
 for(int side:{-1,1}){
  BQ b1(69,2.1),b2(152,2.2),b3(370,1.65),b4(1340,2),b5(3100,1.4);
  BQ hp(40,.8,'h'),lp(3400,.8,'l');
  Wander creak(2.63), grit(36.2), splinters(147.5),rocks(8.22);
  D ph=0;
  rock.span(4.72,4.76,-26.7,.12*side,.92*side,.42,[&](D t,int i){
   D a=creak(),b=grit(),c=splinters(),d=rocks(),x=rnd(),y=rnd();
   D e=w(t,0,.43,3.52,4.65)*(.55+.24*wave(.61*t-.135)+.31*a+.18*d);
   D rough=.98*b1(x)+.68*b2(y)+.4*b3(x)+.22*b4(y)+.075*b5(x);
   ph+=(36+3.9*sin(t*3.8)+3.1*d+1.4*a+1.2*b)*dt;
   D groan=wave(ph*2)+.67*wave(ph*3)+.29*wave(5*ph)+.17*wave(9*ph);
   D friction=rough*(1+.61*b+.41*c+.33*d)+.58*groan*(1+.34*a+.17*b);
   return hp(lp(e*friction));
  });
  for(int j=0;j<48;j++){
   D t=r(4.98,8.88),p=side*mix(.1,.9,(t-4.98)/3.9),f=r(69,315);
   band(rock,t,.59,f,r(1.3,3.7),r(.002,.01),r(.051,.11),r(-38,-26),p,p,.45,.79);
  }
 }
 drum(5.055,29,-21,.06);
 drum(6.76,26.5,-22.4,-.09);
 drum(8.455,26,-22.5,.06);
}
// Plucked silk strings. Body knock and moving fretting hand are separate excitations.
void qin(D start,D midi,D level,D pos,D bend=0,D delay=.48,D width=.32,D ring=1.,D wet=.77){
 D base=hz(midi),pick=r(.114,.229),sustain=r(1.05,1.45)*ring, vib=r(4.,5.1);
 D pluck=r(.4,.72);
 for(int h=1;h<=36;h++){
  D f=base*h*sqrt(1+.000037*sq(h));
  if(f>13000)break;
  D a=sin(pi*h*pick)*sin(pi*h*pluck)/pow(h,.96);
  D body=.94+.64*gauss(f,235,53)+.63*gauss(f,571,97)+.34*gauss(f,1175,320);
  a*=body/(1+sq(f/3500.));
  D d=sustain/(.8+.24*h+.013*h*h),ph=r(-.02,.02);
  D start2=start+r(0,.0003),dispersal=r(-.046,.046);
  music.span(start2,min(6.,d*6.),level,pos+dispersal,pos+dispersal,wet,[&](D t,int i){
   D cents=12*exp(-t/.071)+100*bend*s(delay,delay+width,t)+8.9*wave(vib*t)*w(t,.41,.74,1.28,2.4);
   ph+=dt*f*(1+.000578*cents+.00000017*sq(cents));
   return a*wave(ph)*s(0,.0014,t)*exp(-t/d);
  });
 }
 band(music,start-.001,.09,r(1150,1410),.95,.00081,.014,level-14,pos,pos,.51);
 band(music,start,.136,347,2.,.0014,.023,level-9,pos,pos,.49);
 band(music,start+.002,.118,2325,1.44,.00045,.008,level-15,pos,pos,.51);
 if(bend)band(music,start+delay,width*1.4,1317,1.4,width*.5,width*.17,level-26,pos,pos,.55,.54);
}
void bronze(D start,D note,D level,D pos,D decay){
 D base=hz(note);
 D ratios[]={1.,1.0027,2.005,2.748,3.874,4.534,5.902,7.83,9.711,10.514};
 D weights[]={.89,.48,.71,.23,.17,.24,.19,.09,.08,.07};
 for(int k=0;k<10;k++){
  D f=ratios[k]*base; if(f>14500)break;
  D ph=r(0,1),d=decay/pow(ratios[k],.78),p=pos+r(-.12,.12);
  music.span(start,6,level,p,p,1.43,[&](D t,int){return weights[k]*wave(ph+t*f)*s(0,.006,t)*exp(-t/d);});
 }
 band(music,start,.041,2170,.7,.001,.01,level-17,pos,pos,.59);
}
D bump(D x){return 1/(1+x*x);}
void strings(D start,D len,D note,D level,D p,D rise,D fall,D size,D brightness=1.,int count=6){
 D root=hz(note);
 for(int a=0;a<count;a++){
  D freq=root*exp2(r(-.009,.009)),pos=p+r(-.29,.29),onset=r(-.081,.072),vib=r(4.2,6.18),vphase=r(0,1);
  D phase=r(0,1),wobble=r(.0013,.0048),swelling=r(.35,.71),initial=r(0,1);
  Wander slide(3.1), bow(5.6),hair(54.7),fuzz(18.1);
  BQ breath(1750,1.2),body(470,1.7);
  array<D,49> a1={},a2={};
  int nh=min(48,int(12000/freq));
  D norm=0;
  for(int h=1;h<=nh;h++){
   D f=freq*h;
   D formant=.77+.45*bump((f-412)/115)+.56*bump((f-907)/228)+.72*bump((f-2760)/515);
   D n=pow(h,-1.15)*formant*r(.74,1.15)/(1+sq(f/(3500*brightness)));
   D color=(brightness<1.?exp(-h*.047/brightness):1.);
   a1[h]=n*color; a2[h]=a1[h]*.33*(h-1)/(h+1.);
   norm+=sq(a1[h]);
  }
  music.span(start+onset,len,level-10*log10(count*norm*.5),pos,pos,size,[&](D t,int i){
   D b=bow(),st=slide(),h=hair(),g=fuzz(),x=rnd();
   D riseEnv=s(0,rise,t),e=riseEnv*s(len,len-fall,t)*(start>9?.86+.155*wave(.39*t+.070)+.101*wave(.54*t+.17):1);
   D cres=.84+.17*wave(swelling*t+initial)+.091*b+.044*g+.022*h;
   phase+=dt*freq*(1+wobble*wave(vphase+vib*t+.12*st)*(.91+.22*b)+.0024*st+.00091*g+.0013*h);
   D sin1=wave(phase),cos2=2*cos(tau*phase);
   D sinPrev=0,sinNow=sin1,out=0;
   for(int k=1;k<=nh;k++){
    out+=sinNow*(a1[k]+a2[k]*(b*.72+g*.42+h*.42+riseEnv-1));
    D next=sinNow*cos2-sinPrev; sinPrev=sinNow;sinNow=next;
   }
   D noise=.023*breath(x)+.019*body(x);
   return (out+noise)*e*cres;
  });
 }
}
// Air-column tone with connected fingerings, reed noise and a shaped release.
void xiao(D at,D duration,D level,D p){
 struct Fingering {D time,midi,glide,accent;};
 Fingering notes[]={{0,73.59,0,.72},{.13,74,.13,.93},{.46,76,.081,.78},{.64,78,.069,.97},
 {.99,76,.06,.81},{1.152,78,.049,.96},{1.37,81,.088,1.},{2.09,83,.076,.78},
 {2.31,81,.112,.94},{2.76,78,.113,.87},{2.939,76,.048,.74},{3.12,74,.153,.83},{3.71,73.83,.51,.52}};
 D ph=0,pressure=0;
 BQ emb(1700,1.7),edge(3830,1.08),noise(1373,6.7);
 Wander breath(16.),trem(4.3),air(77.3);
 LP power(9.5);
 music.span(at,duration,level,p,p-.14,1.17,[&](D t,int i){
  D pitch=notes[0].midi,acc=notes[0].accent,kick=0;
  for(auto n:notes){
   if(t<n.time)break;
   if(n.time>0){
    pitch=mix(pitch,n.midi,s(n.time,n.time+n.glide,t));
    kick=max(kick,(1.-n.accent*.75)*gauss(t,n.time+.01,.026));
    acc=n.accent;
   }
  }
  D b=breath(),a=air(),tremor=trem(),q=wave(4.62*t+.18*tremor);
  D e=w(t,0,.135,duration-.64,duration);
  pressure=power(acc-kick);
  D flow=pressure*(1+.042*b+.018*a+.05*q+.076*tremor);
  D f=hz(pitch+.135*(flow-.8)+.064*q*s(.12,.36,t)+.033*b+.018*a);
  ph+=f*dt;
  if(i%64==0)noise.tune(2.05*f,5.9);
  D x=rnd(),wind=.127*noise(x)+.074*emb(x)+.052*edge(x);
  D note=wave(ph)+flow*(.315*wave(2*ph-.12)+.127*wave(3*ph+.17)+.058*wave(4*ph)+.024*wave(5*ph+.09));
  return e*(flow*note+wind*(1.27-.41*flow));
 });
 band(music,at-.184,.32,1300,1.,.139,.069,level-14,p,p,.71,.33);
}
void musicArc(){
 // Dark suspended fifth.
 strings(-.94,5.35,38,-26.7,-.17,1.09,.86,.86,.68);
 strings(-.72,4.97,45,-30.,.19,1.15,.72,.9,.72);
 strings(.86,3.36,50,-35,.22,1.4,.76,1.0,.64);
 strings(2.14,2.12,51,-36,-.25,1.09,.43,1.1,.68);
 drum(.08,28,-24.,-.05);
 qin(.46,50,-18.2,-.15,-2.0,.7,.443,1.19);
 qin(1.05,57,-24.2,.16,0);
 qin(2.48,45,-17.1,-.21,2.0,.47,.42,1.24);
 qin(2.515,50,-22,.14);
 drum(3.26,29,-25.4,.08);
 // Light in the seam.
 strings(4.37,5.30,38,-25.8,.06,.89,.52,.76,.77);
 strings(5.17,4.6,45,-30,-.24,.99,.52,.88,.88);
 strings(5.68,4.04,52,-31.,.19,1.37,.56,1.08,.85);
 strings(6.52,3.19,57,-31.,-.22,1.39,.42,.88,1.04);
 strings(7.18,2.59,64,-31.,.33,1.57,.38,.98,.88);
 strings(7.92,1.79,69,-33.,-.14,1.23,.38,1.1,.97);
 bronze(5.24,74,-32,.17,2.1);
 bronze(6.87,81,-34.7,-.38,1.76);
 qin(7.44,62,-23.2,.21,2.,.31,.29,1.03,.93);
 qin(7.475,57,-21.8,-.18,0,.35,.28,1.14,1.09);
 // Gate opens to the sky. D major arriving through a suspended ninth.
 drum(reveal+.008,26,-17.3,0);
 drum(reveal+.018,33,-22.3,.11);
 drum(reveal+.07,38,-24.5,-.16);
 bronze(reveal+.017,62,-23.,-.17,2.13);
 bronze(reveal+.081,81,-29.4,.32,1.62);
 strings(reveal-.136,5.28,38,-21.2,.04,.24,.88,.68,1.,8);
 strings(reveal-.127,5.24,45,-24.,.16,.26,.93,.88,.93,7);
 strings(reveal-.113,5.16,50,-24.4,-.22,.28,.81,.86,.88,7);
 strings(reveal-.082,5.01,57,-26.7,-.31,.42,1.1,.97,1.06,8);
 strings(reveal-.063,2.24,64,-28.6,.26,.43,1.,1.19,.93,7);
 strings(reveal+.20,4.46,66,-29.4,-.33,.75,.94,1.12,.94,7);
 strings(reveal+.35,4.21,69,-29.6,.21,1.,1.31,1.13,.92,8);
 strings(reveal+1.24,3.84,74,-31.3,-.26,.91,1.03,1.2,.98,8);
 xiao(10.32,4.28,-22.5,.18);
 qin(reveal+.038,50,-20.4,-.24,0);
 qin(reveal+.082,57,-22.2,-.16,0);
 qin(reveal+.131,62,-22.9,-.09,0);
 qin(reveal+.182,69,-25.4,.04,0);
 qin(11.79,47,-20.2,-.21,0);
 qin(11.85,54,-22.2,-.24,0);
 qin(12.448,57,-21.7,-.19,2.,.17,.273);
 qin(13.39,50,-17.7,-.22,0);
 qin(13.43,57,-21.7,.135,0);
 qin(13.477,62,-21.3,.25,0);
 bronze(13.5,74,-30.7,.19,1.44);
}
void crossing(){
 // A low intake before the cut through the portal.
 for(int side:{-1,1}){
  BQ dark(90,1.2),mid(380,1.2),hiss(3800,1.12),glint(1050,5.8);
  Wander fly(3.7),dust(19.1);
  sky.span(7.38,3.87,-26.1,.84*side,-.46*side,.54,[&](D t,int i){
   D a=fly(),b=dust(),ramp=s(0,2.44,t),tail=s(2.46,3.22,t);
   D env=w(t,0,1.95,2.03,2.43)*(.89+.16*a+.08*b);
   D x=rnd(),y=rnd();
   if(i%48==0){
    dark.tune(64+140*ramp-115*tail,1.22);
    mid.tune(180+790*ramp-730*tail+19*a,1.29);
    hiss.tune(1240+4900*ramp-4300*tail,1.2);
    glint.tune(381+600*ramp-640*tail+51*b,5.7);
   }
   D rumble=dark(x)+.61*mid(y),air=.24*hiss(x)+.18*glint(y);
   return (rumble+air*(.32+.97*ramp))*(env+1.21*w(t,2.363,2.511,2.63,3.75));
  });
  for(int k=0;k<5;k++)band(sky,reveal,.61,420*pow(2.,k),1.2,.025,.11,-30.-k*1.8,side*.2,side*.95,.48,.22);
 }
 // Fine suspended metallic light, quieter than the foreground instruments.
 int pent[]={74,76,78,81,83,86,88,90,93,95,98};
 for(int i=0;i<64;i++){
  D at=i<30?r(5.29,9.3):r(9.91,13.18);
  D f=hz(pent[int(r(0,10.999))])*r(.995,1.005);
  D d=r(.45,1.49),p=r(-.97,.97),ph=r(0,1);
  music.span(at,d,r(-56,-44),p,p,1.58,[&](D t,int){return wave(ph+f*t)*sq(sin(t*pi/d));});
 }
}
void craneCall(D start,D pitch,D p,D vol,D len){
 D ph=0;
 Wander rasp(70),vocal(12);
 BQ hiss(1730,2.1);
 wings.span(start,len,vol,p,p*.65,1.32,[&](D t,int i){
  D x=t/len,a=vocal(),b=rasp();
  D f=pitch*(1+.125*s(0,.20,x)-.168*s(.38,.97,x)+.025*wave(4.81*t)+.007*a+.012*b);
  ph+=f*dt;
  D v=.48*wave(ph)+.82*wave(2*ph)+.46*wave(3*ph+.3)+.21*wave(4*ph-.1)+.19*wave(5*ph+.3)+.143*hiss(rnd());
  return (1+.12*b+.121*a)*v*w(x,0,.118,.53,1.);
 });
}
void wing(D start,D span,D pos0,D pos1,D level,D distance=0.){
 BQ b1(140,1.12),b2(530,1.41),b3(2650,1.1),b4(5700,.71);
 Wander swish(29.),grain(92.);
 wings.span(start,span,level,pos0,pos1,.46+.55*distance,[&](D t,int i){
  D q=t/span,a=swish(),b=grain(),x=rnd(),y=rnd();
  if(i%64==0){b1.tune(210-132*q,1.2);b2.tune(860-520*q,1.31);b3.tune(2450-1230*q,1.62);}
  D low=b1(x)+.64*b2(y),hi=(.284*b3(x)+.157*b4(y))*(1-.73*distance);
  return low*w(q,0,.301,.36,.86)*(1+.19*a)+hi*w(q,.074,.431,.51,1)*(1+.43*a+.32*b);
 });
}
// Foreground crane crosses the lower left corner and banks into the distance.
// The primary downstrokes peak at 11.62 and 13.08 s. Its acoustic image narrows
// as the bird recedes on the centreline, leaving just a diffuse, high-cut tail.
void birds(){
 craneCall(10.77,554,-.41,-37.1,.59);
 craneCall(12.42,493,.065,-38.1,.48);
 craneCall(13.025,538,.06,-44.2,.34);
 wing(10.61,.39,-.79,-.49,-41.2,.73);
 wing(11.14,.36,.31,.63,-42.6,.77);
 wing(12.26,.38,-.57,-.21,-40.9,.71);
 wing(13.28,.34,-.3,.01,-44.2,.87);
 // The near wing sweeps from left to centre, with a little feather turbulence.
 wing(11.444,.44,-.69,-.025,-28.7);
 wing(11.507,.43,-.34,.16,-35.1);
 BQ chest(202,1.17),feathers(1700,1.36),fringe(4620,1.25);
 Wander eddies(36),rough(73);
 wings.span(11.216,1.36,-37.2,-.71,.13,.32,[&](D t,int i){
  D a=eddies(),b=rough(),x=rnd(),y=rnd(),pass=s(.34,.93,t);
  if(i%64==0){
   chest.tune(258-108*pass,1.1);
   feathers.tune(2210-1130*pass,1.33);
  }
  D air=.78*chest(x)+(1-.43*pass)*(.49*feathers(y)+.23*fringe(x));
  return w(t,0,.566,.652,1.36)*(1+.22*a+.16*b)*air;
 });
 wing(12.837,.60,.086,.014,-37.8,.83);
}
// Waterfall spray is layered over the much wider, continuous distant wind.
// The left cliff passes a little earlier. Both subside before the final chord.
void waterfall(D start,D len,D side,D level){
 BQ plunge(176,1.4),foam(576,1.1),spray(1760,1.04),droplets(4850,1.18),mistTop(8660,1.15);
 BQ hp(94,.8,'h');
 Wander wavelets(7.3),drift(2.7),gust(22.2),dust(132.);
 mist.span(start,len,level,.53*side,.987*side,.31,[&](D t,int i){
  D u=t/len,a=wavelets(),b=drift(),c=gust(),d=dust(),x=rnd(),y=rnd(),z=rnd();
  D close=gauss(u,.51,.184),depart=s(.53,.91,u);
  if(i%64==0){
   plunge.tune(194+21*a-58*depart,1.2);
   foam.tune(572+66*b+34*a-115*depart,1.1);
   spray.tune(1690+340*close+71*c-408*depart,1.03);
  }
  D body=.64*plunge(x)+.64*foam(y);
  D air=.48*spray(z)+.33*droplets(x)+.16*mistTop(y);
  D env=w(u,0,.47,.554,1.)*(.83+.11*a+.17*b+.055*c);
  return env*hp(body+air*(.71+.57*close+.14*d+.12*c-.25*depart));
 });
}
void flight(){
 birds();
 waterfall(10.01,2.51,-1.,-35.2);
 waterfall(10.773,2.82,1.,-35.7);
 // Fixed stream for the score, storm details, room impulse and final dither.
 rnd.val=0xf3750122;
}
struct Line{
 M data;
 int j=0;
 Line(){}
 void init(int length){data.assign(length,0.);}
 D read(){return data[j];}
 void write(D a){data[j]=a;if(++j==int(data.size()))j=0;}
 D ap(D v,D k){D u=read()-k*v;write(v+k*u);return u;}
};
void reverberate(Stereo& send,Stereo& ret){
 // Orthogonal 16-line diffuse network, with space-dependent early reflections.
 const int sizes[]={2081,2383,2621,2857,3163,3407,3631,3889,4099,4519,4909,5237,5557,5879,6079,6481};
 Line delay[16],left[6],right[6]; D z[16]={},zz[16]={},gain[16];
 for(int k=0;k<16;k++){
  delay[k].init(sizes[k]);gain[k]=exp(-6.908*sizes[k]*dt/3.91);
 }
 for(int k=0;k<6;k++){left[k].init(r(73,625));right[k].init(r(79,664));}
 BQ hiL(95,.71,'h'),hiR(95,.71,'h'),loL(7800,.71,'l'),loR(7800,.71,'l');
 for(int j=0;j<N;j++){
  D l=hiL(loL(send.l[j])),rr=hiR(loR(send.r[j]));
  for(int k=0;k<6;k++){
   l=left[k].ap(l,k%2?.625:-.612);rr=right[k].ap(rr,k%2?.649:-.618);
  }
  D v[16],ll=0,rrr=0;
  for(int k=0;k<16;k++){
   D x=delay[k].read();
   ll+=k&4?x:-x;rrr+=k&8?x:-x;
   z[k]+=.53*(x-z[k]);zz[k]+=.012*(z[k]-zz[k]);
   v[k]=(z[k]-.22*zz[k])*gain[k];
  }
  for(int gap=1;gap<16;gap*=2)for(int a=0;a<16;a+=gap*2)for(int k=a;k<a+gap;k++){
   D x=v[k],y=v[k+gap]; v[k]=x+y;v[k+gap]=x-y;
  }
  for(int k=0;k<16;k++)delay[k].write(.25*(v[k]+(k&1?l:-l)+(k&2?rr:-rr)));
  ret.l[j]=ll*.191+l*.18;
  ret.r[j]=rrr*.191+rr*.18;
 }
 int idx=0;
 for(int offset:{1729,2731,3817,5393,7699,10013,14077}){
  D g=.166*exp(-offset*dt*6.7);
  BQ dark(5650-idx*610,.7,'l'),cut(85,.77,'h');++idx;
  M &ch=idx%2?ret.l:ret.r, &src=idx%2?send.r:send.l;
  for(int j=offset;j<N;j++)ch[j]+=g*cut(dark(src[j-offset]));
 }
}
void finish(Stereo& out){
 BQ hp1(26,.7,'h'),hp2=hp1;
 LP low1(144),low2(144);
 D power=0,gr=0;

 for(int j=0;j<N;j++){
  D a=hp1(out.l[j]),b=hp2(out.r[j]);
  D side=(low1(a)-low2(b))*.29;
  a-=side;b+=side;
  D input=max(sq(a),sq(b));
  power+=(input-power)*(input>power?.0015:.000091);
  D attenuation=max(0., 10*log10(power+1e-10)+11.85)*.52;
  gr+=(attenuation-gr)*(attenuation>gr?.003:.00019);
  D t=j*dt;
  D g=db(-1.25-gr)*s(0,.065,t)*s(14.995,13.96,t);
  out.l[j]=1.078*tanh(a*g/.846);out.r[j]=1.078*tanh(b*g/.846);
 }
}
void details(){
 // Bright, ragged primary strike. Delayed crack paths across the valley.
 sky.span(4.104,.086,-20.,-.14,.15,.44,[&,phase=0.](D t,int)mutable{
  phase+=dt*(3920*exp(-t*49)+730);return wave(phase)*w(t,0,.035,.037,.067)*(.39+.61*rnd());
 });
 for(int k=0;k<5;k++){
  D off[]={-.012,.063,.279,.434,.726};
  D level[]={-21.4,-26.6,-25.6,-27.1,-29.3};
  D position[]={-.14,.65,-.56,.23,-.72};
  for(int h=0;h<6;h++){
   D f=176*pow(2.,h)*r(.82,1.14);
   band(rock,strike+off[k],1.4,f,1.42,r(.001,.006),(.11+.031*k)*exp(-h*.33),level[k]-h*.82,position[k],position[k]*.4,.61,.88);
  }
 }
 for(int k=0;k<5;k++){
  D t=4.41+k*.238+r(-.04,.04),p=r(-.84,.84);
  band(rock,t,1.12,r(63,141),1.4,r(.014,.043),.21,-23.-k*.84,p,p*.54,.54,.78);
  band(rock,t,.62,r(260,430),1.62,.018,.168,-26.7-k*1.19,p,p*.55,.54,.87);
 }
 for(D at:{4.59,4.92,5.42,6.31,7.72,8.51}){
  D p=r(-.95,.94);
  chips(at,r(.81,1.86),r(-26.6,-23.7),p);
 }
 band(rock,5.82,.84,88,1.24,.012,.17,-23.,-.27,-.39,.44,.68);
 band(rock,7.3,.84,71,1.24,.021,.17,-24.,.13,.55,.54,.71);
 band(rock,8.34,.84,82,1.15,.008,.18,-22.,-.4,-.64,.46,.58);
 // Bloom and release of the final orchestral chord.
 strings(11.41,2.21,47,-26.3,-.25,.48,.59,.9,.76,7);
 strings(12.13,1.53,52,-27.,.19,.53,.42,1.07,.91,6);
 strings(13.19,1.83,50,-23.5,.12,.31,.93,.94,1.18,8);
 qin(13.54,66,-24.7,.32,0);
 qin(13.62,69,-25.7,.39,0);
 bronze(10.86,86,-33.3,-.36,1.69);
 bronze(12.30,81,-34.5,.47,1.34);
}
int main(int argc,char**argv){
 bool stems=argc>1 && string(argv[1])=="--stems";
 wind();lightning();gates();musicArc();crossing();flight();details();
 Stereo out,send,ret;
 auto use=[&](Track& tr,string name,D gain){
  tr.dry.stat(name.c_str());out.sum(tr.dry,db(gain));send.sum(tr.send,db(gain));if(stems)tr.dry.write(name+".wav",db(gain-9));
 };
 use(sky,"air",0);use(rock,"stone",0);use(music,"ensemble",0);use(ritual,"drum",0);use(wings,"cranes",5.3);use(mist,"waterfalls",0);
 reverberate(send,ret);ret.stat("reverb");out.sum(ret,.79);if(stems)ret.write("reverb.wav",db(-9)*.79);
 out.stat("premix");finish(out);out.stat("master");out.write("mix.wav");
}
