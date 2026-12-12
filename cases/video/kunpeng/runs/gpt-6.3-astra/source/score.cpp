// 北冥 — original score and sound design, 48 kHz binaural stereo
// clang++ -O3 -std=c++17 score.cpp -o score && ./score
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <vector>
using namespace std;
constexpr int R=48000, N=15*R;
constexpr double pi=3.141592653589793, tw=2*pi, D=73.4161919794, A=110, E=82.40689, G=97.99886, F=87.30706, C=65.40639, B=61.7354;
uint32_t seed=47228;
double white(){seed^=seed<<13;seed^=seed>>17;seed^=seed<<5;return int32_t(seed)*0x1.0p-31;}
double un(){return white()*.5+.5;}
double S(double t){t=clamp(t,0.,1.);return t*t*(3-2*t);}
double sm(double a,double b,double t){return S((t-a)/(b-a));}
double eg(double t,double attack,double hold,double end){return S(t/attack)*sm(end,hold,t);}
double gauss(double d){return exp(-d*d);}
double form(double f,double center,double width){return gauss((f-center)/width);}
double db(double a){return 20*log10(a+1e-12);}
struct BQ{
 double b0=0,b1=0,b2=0,a1=0,a2=0,s1=0,s2=0;
 BQ(double f=440,double q=.707,int kind=0){
  double w=tw*f/R,co=cos(w),al=sin(w)/(2*q), a0=1+al;
  a1=-2*co/a0;a2=(1-al)/a0;
  if(kind==0)b0=al/a0,b1=0,b2=-b0;
  else b0=(1+(kind==1?-1:1)*co)/2/a0,b1=(kind==1?2:-2)*b0,b2=b0;
 }
 double operator()(double x){double out=x*b0+s1;s1=x*b1-out*a1+s2;s2=x*b2-out*a2;return out;}
};
struct Bus{double data[2][N]={};} music, design, send, room, master;
struct Voice{
 Bus &bus; double pan,space,l,r;
 Voice(Bus &b,double p,double wet):bus(b),space(wet){pos(p);}
 void pos(double p){pan=p;l=sqrt(.5-.5*p);r=sqrt(.5+.5*p);}
 void put(int i,double x){ if(i<0 || i>=N)return;
  bus.data[0][i]+=x*l;bus.data[1][i]+=x*r;
  send.data[0][i]+=x*l*space;send.data[1][i]+=x*r*space;}
};
// normalized noise "wind" (a sum of slowly moving, spatially separated narrow bands)
template<class Fn>void air(Bus &bus,double t0,double len,double center,double Q,double amp,double pan,double width,double wet,Fn env,int layers=4,double motion=0){
 int offset=round(t0*R),n=min<int>(N-offset,round(len*R));
 for(int k=0;k<layers;k++){
  double f=center*pow(2,white()*.45),q=Q*(1+.15*white());
  BQ bp(f,q),lp(min(f*2.0,19000.),.707,1),hp(.42*f,.707,2);
  vector<float> data(n);
  double eng=1e-15;
  for(int i=-R/8;i<n;i++){double v=hp(lp(bp(white())));if(i>=0){data[i]=v;eng+=v*v;}}
  double g=amp*sqrt(n/eng/layers),p=pan+width*(2.*k/(layers-1)-1);
  Voice src(bus,clamp(p,-.99,.99),wet);
  double r1=tw*un(),r2=tw*un(),r3=tw*un(),f1=tw*(1+2*un()),f2=tw*(4+6*un()),f3=tw*(18+12*un());
  for(int i=0;i<n;i++){
   double x=double(i)/R;
   double mod=1+.17*cos(r1+f1*x)+.12*sin(r2+f2*x)+.07*sin(r3+f3*x);
   if(motion)src.pos(clamp(p+motion*(2*S(x/len)-1),-.99,.99));
   src.put(offset+i,data[i]*g*env(x)*mod);
  }
 }
}
void wash(double t,double a,double h,double d,double hz,double level,double p=0,double width=.8,double wet=.2,double q=.8,double motion=0){
 air(design,t,d,hz,q,level,p,width,wet,[=](double x){return eg(x,a,h,d);},5,motion);
}
// Resonant hide and wooden frame. Non-harmonic circular modes, amplitude-dependent pitch bend.
void drum(double t,double root,double gain,double p,double size){
 Voice src(music,p,.60);
 double fs[]={1,1.495,1.62,2.106,2.38,2.84,3.16,3.51,3.92,4.12,4.55,5.88,6.01,7.9,9.31,11.61,13.56,16.8};
 double ws[]={1,.30,.42,.47,.25,.31,.26,.13,.16,.21,.12,.13,.157,.09,.06,.05,.048,.03};
 for(int m=0;m<18;m++){
  double g=ws[m]*gain*(1+white()*.16), f=root*fs[m]*(1+.006*white()), ph=tw*un();
  double life=(.60+.08*white())*size/pow(fs[m],.95);
  for(int i=0;i<int(min(life*8,15-t)*R);i++){
   double x=double(i)/R;
   double phase=ph+tw*f*(x+.018*size*(1-exp(-x/(.061*size)))+.0033*(1-exp(-x/.005)));
   src.put(int(t*R)+i,g*exp(-x/life)*sm(0,.0035*size,x)*sin(phase));
  }
 }
 for(double f:{260.,770.,1480.,4120.})
    air(music,t-.006,.26*size,f,1.15,gain*.14*pow(260/f,.24),p,.1,.5,[=](double x){return (1-exp(-x/.0018))*exp(-x/(size*(.016+7/f)));},3);
}
// A struck bronze bell — softened, rippling two close pitches
void bronze(double t,double root,double gain,double p){
 double f[]={1,1.009,1.507,2.013,2.445,2.486,3.112,3.98,4.66,5.505,6.122,7.443,8.05,9.211,10.41,12.91,15.2,19.35,23.19};
 double a[]={1,.6,.5,.27,.21,.08,.26,.4,.3,.2,.18,.12,.08,.09,.05,.03,.02,.011,.009};
 double center=tw*un();
 for(int m=0;m<19;m++){
  Voice s(music,clamp(p+white()*.24,-.9,.9),.83);
  double hz=f[m]*root,life=(2.6+.64*white())*pow(f[m],-.47),ph=tw*un();
  for(int i=0;i<(15-t)*R;i++){
   double x=double(i)/R;
   s.put(int(t*R)+i,gain*a[m]*sm(0,.015,x)*exp(-x/life)*sin(ph+tw*hz*x+.04*sin((7+m*.31)*x+center)));
  }
 }
}
// Plucked silk strings with finger noise, soundboard colouring and drifting split polarizations
void qin(double t,double root,double gain,double p,double glide=0){
 Voice src(music,p,.65);
 int start=round(t*R),len=min(4*R,N-start);
 double pick=.135+.04*white(),vphase=tw*un(), b=.000049+.00001*un();
 vector<float> sound(len);
 for(int m=1;m*root<7800 && m<38;m++){
  double f=root*m*sqrt(1+b*m*m);
  double amp=(1+.14*white())*(.5+1.23*form(f,380,210)+.64*form(f,1130,170)+1.08*form(f,2190,440))*sin(pi*pick*m)*pow(m,-1.39);
  double ph=white()*.28,decay=(1.05+.17*white())*pow(m,-.6);
  double drift=.0038*white();
  for(int i=0;i<len && i<8*decay*R;i++){
   double x=double(i)/R;
   double curve=x+.00052*(1-exp(-x/.041)) + glide*.094*log1p(exp((x-.33)/.094))+.00020*sin(29*x+vphase)*S(x/.55);
   double phase=ph+tw*f*curve;
   sound[i]+=amp*exp(-x/decay)*(sin(phase)+.45*sin(phase+tw*f*drift*x));
  }
 }
 BQ reson(174,3),board(475,4),bridge(1250,4);
 for(int i=0;i<len;i++){double x=double(i)/R,v=sound[i];v+=.16*reson(v)+.21*board(v)+.13*bridge(v);
 src.put(start+i,gain*v*sm(0,.0027,x));}
 air(music,t-.014,.065,2900,1,gain*.064,p,.13,.49,[](double x){return exp(-fabs(x-.013)*83);},3);
}
// Independent players. Time-varying harmonic energy, breath & vibrato.
// kind=0 low bow; 1 horn; 2 strings; 3 solo end-blown xiao
void choir(int kind,double t,double att,double hold,double end,double f,double gain,double pan,double width,int n){
 for(int v=0;v<n;v++){
  double p=pan+width*(n==1?0.:2.*v/(n-1)-1);
  double t1=t+.034*white(),freq=f*(1+(kind==3?.0005:.0032)*white());
  int st=round(t1*R),len=min(N-st,int(end*R));if(len<=0) continue;
  Voice player(music,clamp(p,-.94,.94),kind==3?.9:.59);
  double vph=tw*un(),vib=tw*(5.25+white()*.65),bph=tw*un(),bow=tw*(.82+white()*.38);
  double gl=kind==3?.043:.012*white();
  vector<float> phase(len),env(len),audio(len);
  double theta=tw*un();
  BQ wind(18,1.5),gesture(2.8,.7);
  for(int i=0;i<len;i++){
   double x=double(i)/R,nz=white();
   double g=eg(x,att*(1+.15*sin(vph)),hold,end)*(.94+.042*sin(bph+bow*x)+.042*sin(vph+vib*x+.7*sin(8*x)));
   double vibrato=(kind==3?.008:(kind==2?.004:.002))*sin(vib*x+vph+.6*sin(4*x))*sm(0,.49,x);
   theta+=tw*freq/R*(1+vibrato-gl*exp(-x/.104)+.0012*sin(bph+bow*x)+.043*wind(nz)+.10*gesture(nz));
   phase[i]=theta;env[i]=g;
  }
  int hmax=kind==3?10:kind==1?36:58;
  for(int h=1;h<=hmax && h*freq<7850;h++){
   double hz=h*freq,ph=un()*tw;
   double w=0;
   if(kind==3)w=h==1?.93:h==2?.44:h==3?.165:h==4?.101:h==5?.042:h==6?.022:.01;
   if(kind==0||kind==2)w=pow(h,-1.13)*(.58+1.3*form(hz,275,135)+.8*form(hz,553,120)+.89*form(hz,1160,340)+1.32*form(hz,2570,610)+.48*form(hz,3710,290));
   if(kind==1)w=pow(h,-1.1)*(.9+1.38*form(hz,386,160)+1.45*form(hz,826,321)+.95*form(hz,1400,310))*exp(-hz*.00046);
   w*=(1+.18*white())*gain/sqrt(n);
   double speed=tw*(1.3+un()*4.8);
   for(int i=0;i<len;i++){
    float share=env[i];if(h>2)share*=.44+.56*env[i];
    audio[i]+=w*share*sinf(phase[i]*h+ph)*(1+.12*sinf(i*(speed/R)+ph));
   }
  }
  for(int i=0;i<len;i++)player.put(st+i,audio[i]);
 }
 if(kind!=1)air(music,t,end,kind==3?2850:3300,1.5,gain*(kind==3?.069:.022),pan,width,.64,[=](double x){return eg(x,att*.66,hold,end);},4);
}
// A moving baleen-whale call with a shifting resonant cavity.
void whale(double t,double len,double low,double high,double finish,double gain,double p,double move){
 Voice src(design,p,1.1);double ph=0;
 BQ body(405,5),rattle(580,4.8),breath(1200,2.3);
 for(int i=0;i<len*R;i++){
  double x=double(i)/R,z=x/len;
  double f=low+(high-low)*sm(-.07,.49,z)+(finish-high)*sm(.47,1.1,z);
  f*=1+.012*sin(x*23)+.004*sin(x*47.4)+.028*sin(x*6.7+.7);
  ph+=tw*f/R;
  double level=eg(z,.22,.46,1.)*(.96+.08*sin(x*7.5)+.055*sin(x*16));
  double tone=sin(ph)+.34*sin(ph*2+.16)+.16*sin(3*ph+.04)+.095*sin(4*ph)+.036*sin(5*ph+.5)+.052*sin(6*ph)+.037*sin(ph*7);
  tone+=1.1*body(tone)+.56*rattle(tone)+.146*breath(white());
  src.pos(p+move*z);src.put(int(t*R)+i,tone*level*gain);
 }
}
// Random bubble trains from turbulent vortices; free-decay Minnaert oscillation.
void drops(double from,double until,int count,double base,double level,double span){
 for(int k=0;k<count;k++){
  double t=from+un()*(until-from),f=base*pow(2,white()*1.67),g=level*pow(un(),2.2)*(1-.4*pow(f/(base*3.2),.5));
  g*=eg(t-from,.09,(until-from)*.8,until-from);
  double life=min(.045,(4+un()*8)/f),bend=.058+.198*un();
  Voice src(design,white()*span,.24);
  for(int i=0;i<life*6*R;i++){
   double x=double(i)/R;
   double phase=tw*f*(x+bend*x*x/(x+life));
   src.put(int(t*R)+i,g*sin(phase)*exp(-x/life)*sm(0,min(.001,1/f),x));
  }
 }
}
void whoom(double t,double f,double gain,double life,double bend){
 Voice src(design,0,.25);
 for(int i=0;i<life*6*R;i++){
  double x=double(i)/R;
  double ph=tw*f*(x+bend*life*.22*(1-exp(-x/(life*.22))));
  double y=sin(ph)+.284*sin(2*ph+.44)+.11*sin(ph*3);
  src.put(int(t*R)+i,gain*y*exp(-x/life)*sm(0,.027,x));
 }
}
void cues(){
 // Cold pedal under the dark water, the gold of the eye is picked out on silk & bronze
 choir(0,-.77,1.72,2.36,4.66,D,.045,-.11,.48,6);
 choir(0,-.62,1.90,2.64,4.40,D/2,.044,.10,.33,5);
 choir(2,-.50,2.49,2.59,4.09,A,.027,.18,.67,6);
 drum(1.63,46,.122,-.04,1.30); bronze(1.69,2*D,.027,-.32);
 qin(1.76,2*D,.087,.20);qin(2.13,4*A,.072,.28);
 qin(2.80,4*C,.059,.17,.017);qin(3.15,4*D,.087,.10);
 // Dive, rush to light
 choir(2,1.66,1.75,2.93,3.93,2*D,.020,-.17,.75,7);
 choir(2,2.13,1.22,1.89,2.49,2*A,.019,.28,.50,6);
 choir(1,2.82,1.37,1.67,2.69,2*G,.043,.10,.64,6);
 choir(0,2.91,1.18,1.79,2.65,G/2,.061,.10,.41,6);
 choir(0,3.11,1.11,1.77,2.53,G,.042,-.23,.61,5);
 choir(2,3.71,1.18,1.38,1.82,2*F,.032,.26,.62,6);
 choir(2,4.36,.69,.86,1.23,2*G,.038,-.18,.71,5);
 choir(2,4.76,.46,.58,.80,2*A,.029,.16,.62,5);
 drum(3.43,52,.090,.12,.94);drum(3.86,83,.058,-.24,.72);
 drum(4.20,48,.132,-.12,.96);drum(4.56,79,.058,.24,.60);
 drum(4.90,68,.095,.11,.70);drum(5.069,91,.047,-.29,.59);
 drum(5.242,98,.059,.25,.51);
 // Breach: broad suspended chords, thematically echoing the first ascending call
 drum(5.61,49,.182,-.01,1.31); drum(5.647,74,.089,.29,.84);
 bronze(5.625,D,.040,.24);
 double Bb=58.27047;
 choir(0,5.50,.37,1.73,2.65,Bb,.064,.06,.43,7);
 choir(1,5.56,.52,1.74,2.75,2*Bb,.057,-.21,.59,6);
 choir(1,5.56,.48,1.64,2.78,2*F,.046,.22,.55,5);
 choir(2,5.47,.83,1.78,2.77,2*D,.041,-.08,.84,7);
 choir(2,5.62,1.21,1.79,2.38,4*D,.037,.07,.83,7);
 choir(2,6.29,.79,1.,1.60,4*F,.028,-.24,.58,7);
 qin(6.64,2*D,.11,.41); qin(6.985,4*F,.091,.22);qin(7.34,4*G,.1,.14);
 drum(7.00,66,.082,.23,.84); drum(7.715,53,.113,-.12,1.10);
 choir(0,7.46,.58,1.66,2.73,C,.063,.01,.51,7);
 choir(1,7.46,.74,1.86,2.52,2*C,.054,-.04,.60,7);
 choir(1,7.51,1.15,1.84,2.61,2*G,.048,.16,.67,7);
 choir(2,7.43,.65,1.5,2.29,4*G,.036,.05,.83,7);
 choir(2,7.54,.84,1.33,2.41,4*C,.04,-.02,.78,7);
 choir(3,7.686,.20,.67,.96,4*D,.049,.18,.2,1);
 choir(3,8.37,.14,.44,.73,4*G,.048,.18,.2,1);
 choir(3,8.80,.12,.42,.66,4*A,.046,.16,.2,1);
 drum(8.41,68,.068,.24,.79);drum(8.76,74,.064,-.27,.8);
 drum(9.11,57,.086,-.05,.72);drum(9.27,85,.064,.26,.60);
 // A single long downstroke, light opens above
 drum(9.805,46,.212,.04,1.38);drum(9.839,64,.106,-.28,1.19);
 bronze(9.82,G,.039,-.17);
 choir(0,9.71,.35,2.06,3.18,G/2,.086,.03,.42,6);
 choir(0,9.74,.31,1.89,2.98,G,.05,.17,.54,6);
 choir(1,9.77,.52,2.09,3.29,2*D,.058,-.17,.65,6);
 choir(1,9.78,.66,2.15,2.93,2*G,.045,.18,.64,6);
 choir(2,9.76,.48,1.24,2.28,4*D,.043,-.05,.78,8);
 choir(2,9.85,.65,.83,1.53,4*G,.035,.01,.78,8);
 choir(2,10.59,.59,1.24,2.08,4*A,.045,.05,.74,8);
 choir(2,11.08,.56,.89,1.66,4*E,.043,-.08,.71,7);
 choir(2,11.50,.47,.66,1.18,8*B,.032,-.09,.71,7);
 drum(10.85,72,.063,-.2,.7);drum(11.21,59,.098,-.14,.79);
 drum(11.74,68,.052,.23,.62);drum(11.95,79,.063,-.31,.64);
 // Rising sun: D, open pentatonic sixth and added ninth
 drum(12.75,54,.118,-.08,1.0);
 choir(0,12.53,.35,1.15,2.52,D/2,.071,0,.33,5);
 choir(0,12.55,.4,1.25,2.52,D,.060,-.07,.51,6);
 choir(1,12.58,.62,1.33,2.46,2*D,.051,.08,.68,7);
 choir(1,12.58,.72,1.22,2.46,2*A,.038,-.09,.67,7);
 choir(2,12.52,.80,1.29,2.61,4*D,.034,.12,.74,8);
 choir(2,12.52,.7,1.17,2.60,4*A,.032,-.14,.74,8);
 choir(2,12.81,.62,.94,2.13,4*92.49861,.018,-.12,.68,7);
 choir(2,12.75,.76,1.06,2.36,8*D,.024,.10,.75,6);
 bronze(12.80,2*D,.036,.22);
 qin(12.845,2*D,.098,-.34);qin(12.91,2*A,.077,-.2);qin(12.97,4*E,.060,.12);qin(13.075,4*A,.096,.23);
 choir(3,12.83,.29,.73,.99,4*A,.044,-.18,.20,1);
 choir(3,13.53,.18,.62,1.31,8*D,.041,-.16,.18,1);
 qin(13.87,8*D,.080,.29);
}
void world(){
 // Wide, soft undersea wash. Two distant calls pass behind the pod.
 wash(-1,.7,5.54,6.75,49,.022,0,.47,.26);
 wash(-1,.9,4.28,6.71,136,.018,0,.84,.30);
 wash(-1,.83,3.94,6.44,318,.009,0,.89,.26);
 wash(-.25,.49,1.57,4.18,1160,.0029,.18,.68,.33);
 whale(-.33,2.23,87,139,61,.050,-.61,.53);
 whale(.41,2.20,284,358,183,.021,.59,-.43);
 whale(2.19,1.84,106,71,49,.036,-.23,.25);
 drops(.01,1.56,78,788,.017,.92);drops(1.21,3.79,154,1090,.013,.84);
 // Lids of stone unseal
 wash(1.21,.6,.86,1.97,68,.032,-.08,.48,.39);
 wash(1.47,.32,.67,1.48,246,.014,.06,.66,.49);
 wash(1.57,.40,.54,1.46,2840,.004,.18,.54,.54);
 whoom(1.62,33,.103,.53,.58);
 // Fluke, acceleration, cavitation
 wash(2.70,.77,.91,1.83,58,.046,-.05,.40,.33,.88,.31);
 wash(2.98,.52,.71,1.46,198,.044,.05,.48,.21,.72,.55);
 wash(3.28,.28,.51,1.13,691,.019,.03,.43,.24,.73,.68);
 whoom(3.44,35,.118,.44,.83);
 wash(3.44,1.5,1.71,2.16,84,.058,0,.64,.23);
 wash(3.69,1.48,1.64,2.04,362,.038,.04,.86,.29);
 wash(3.91,1.35,1.47,1.76,1390,.022,-.03,.85,.31);
 wash(4.29,1.05,1.13,1.29,3280,.011,.00,.91,.25);
 drops(3.12,4.43,350,864,.02,.94);drops(4.13,5.52,1100,1780,.027,.91);
 // The surface tears, successive folds of white water then cascades
 whoom(5.565,33,.224,.68,1.26);
 wash(5.49,.15,.37,1.42,71,.090,.01,.60,.32);
 wash(5.55,.053,.16,1.16,194,.064,.06,.77,.42);
 wash(5.576,.048,.19,.73,623,.055,.03,.78,.42);
 wash(5.59,.037,.16,.66,2253,.030,.05,.86,.39);
 wash(5.62,.047,.28,1.03,6464,.015,0,.92,.26);
 for(int j=0;j<37;j++){
  double t=5.62+pow(un(),1.52)*2.85,v=un(),p=white()*.81;
  double d=.12+.58*un(), g=(.013+un()*.013)*pow(1.-(t-5.6)/4,1.4);
  wash(t,.047,d*.43,d,218+800*v,g,p,.13,.27);
  wash(t+.017,.035,d*.31,d*.95,2050+4320*un(),g*.43,p,.15,.17);
 }
 drops(5.63,6.81,1080,2425,.036,.97);drops(6.39,9.53,2610,2035,.021,.98);
 wash(5.64,.33,1.42,3.93,118,.036,0,.75,.35);
 wash(5.69,.4,1.19,3.82,349,.037,.02,.89,.28);
 wash(5.80,.66,1.34,3.60,1187,.022,0,.82,.31);
 wash(5.88,.64,1.57,3.55,4807,.012,0,.95,.25);
 // Wing feathers and spray unfolding in two directions
 for(double side:{-1.,1.}){
  wash(6.65+.08*side,1.21,1.45,2.49,126,.024,side*.41,.18,.24,.91,side*.37);
  wash(6.93+.11*side,1.22,1.31,2.31,628,.017,side*.49,.13,.25,1.34,side*.36);
  for(int k=0;k<11;k++){
   double t=7.04+k*.145+.065*white(),g=.005+.0036*un();
   wash(t,.10,.135,.342,640+un()*2110,g,side*(.15+.063*k),.06,.29,1.17,side*.08);
  }
 }
 // Pressure front of the first wingbeat
 wash(8.80,.94,1.02,1.76,48,.053,0,.53,.23);
 wash(9.04,.69,.80,1.52,178,.058,0,.62,.25);
 wash(9.19,.48,.61,1.18,576,.036,0,.86,.26);
 wash(9.322,.39,.46,.86,2226,.018,0,.81,.27);
 whoom(9.76,31,.262,.68,1.15);
 wash(9.74,.114,.31,1.48,78,.084,0,.64,.35);
 wash(9.80,.073,.18,1.19,247,.055,0,.72,.31);
 wash(9.87,.16,.32,1.03,1469,.026,0,.83,.27);
 for(double s:{-1.,1.}){
  wash(9.79+.029*s,.27,.49,1.27,454,.022,s*.47,.12,.26,.83,s*.42);
  wash(9.94+.043*s,.28,.48,1.20,4220,.012,s*.49,.08,.26,.77,s*.38);
 }
 // Three turbulent strata, opening to a high quiet wind
 wash(10.21,1.37,2.15,3.28,104,.032,0,.67,.31);
 wash(10.36,1.1,2.07,3.14,436,.021,.01,.87,.23);
 wash(10.62,1.02,1.67,2.34,2103,.011,0,.93,.21);
 for(int i=0;i<3;i++){
  double s=i==1?-1:1,t=10.65+i*.734;
  wash(t,.30,.36,.77,156,.032,-s*.06,.49,.23,.78,s*.39);
  wash(t+.04,.29,.32,.63,796,.024,s*.07,.34,.25,.97,s*.61);
  wash(t+.11,.20,.25,.53,3298,.012,s*.14,.19,.24,.93,s*.58);
 }
 wash(12.47,.42,.84,2.57,95,.020,.05,.65,.28);
 wash(12.55,.86,1.13,2.53,355,.012,0,.87,.32);
 wash(12.65,.44,.84,2.46,2520,.0045,-.18,.73,.37);
}
void space(){
 // 16 asymmetrical delay lines coupled by an energy-preserving Walsh matrix.
 constexpr int n=16;
 int delay[n]={1433,1621,1811,1987,2221,2351,2593,2791,2963,3187,3371,3593,3847,4057,4463,4679};
 double fb[n],bright[n]={},a[n],b[n];
 vector<double> mem[n];
 BQ rollL(5900,.7,1),rollR(5900,.7,1),subL(78,.68,2),subR(78,.68,2);
 for(int j=0;j<n;j++){
  mem[j].resize(delay[j]);fb[j]=pow(.001,delay[j]/(2.81*R));
 }
 for(int i=0;i<N;i++){
  for(int j=0;j<n;j++){
   double x=mem[j][i%delay[j]];
   bright[j]+=.40*(x-bright[j]);
   a[j]=x;
   b[j]=fb[j]*(.40*x+.60*bright[j]);
  }
  double l=0,r=0;
  for(int j=0;j<n;j++){
   l+=a[j]*((j&4)?1:-1);r+=a[j]*((j&8)?1:-1);
  }
  room.data[0][i]=subL(rollL(l))*.223;
  room.data[1][i]=subR(rollR(r))*.223;
  for(int k=1;k<n;k*=2)for(int j=0;j<n;j+=2*k)for(int h=j;h<j+k;h++){
   double p=b[h],q=b[h+k];b[h]=p+q;b[h+k]=p-q;
  }
  for(int j=0;j<n;j++)mem[j][i%delay[j]]=.25*b[j]+send.data[j%2][i]*((j&2)?-.38:.38);
 }
}
void finish(double gain){
 BQ lows[2]={BQ(29,.72,2),BQ(29,.72,2)},low2[2]={BQ(22,.71,2),BQ(22,.71,2)},lo[2]={BQ(128,.707,1),BQ(128,.707,1)},mid[2]={BQ(1270,.63),BQ(1270,.63)};
 BQ body[2]={BQ(286,1.16),BQ(286,1.16)},bright[2]={BQ(2250,.70,2),BQ(2250,.70,2)};
 BQ monoLow(128,.68,1);
 double aten=1;
 for(int i=0;i<N;i++){
  double t=double(i)/R;
  double out=sm(0,.092,t)*sm(15,14.27,t);
  double v[2];
  for(int k=0;k<2;k++){
   double surge=gauss((t-5.46)/.106)*.34 + gauss((t-9.63)/.115)*.16;
   double s=(design.data[k][i]*.97+music.data[k][i]*.92+room.data[k][i]*.82)*(1-surge);
   double z=lows[k](low2[k](s));
   v[k]=z-.17*lo[k](z)+.134*mid[k](z)-.17*body[k](z)+.36*bright[k](z);
  }
  double side=(v[0]-v[1])*.5;
  side=.34*side-.42*monoLow(side);
  v[0]+=side;v[1]-=side;
  double peak=max(abs(v[0]),abs(v[1]));
  double tgt=pow(.51/max(.51,peak),.6);
  aten+=(tgt-aten)*(tgt<aten?.005:.000145);
  for(int k=0;k<2;k++)master.data[k][i]=1.038*tanh(v[k]*aten*out*gain/.875);
 }
}
void report(){
 printf("sec   music   design room    master  peak  mono corr\n");
 for(int j=0;j<30;j++){
  auto rms=[j](Bus &b){double tot=0;for(int k=0;k<2;k++)for(int i=j*R/2;i<(j+1)*R/2;i++)tot+=pow(b.data[k][i],2);return db(sqrt(tot/R));};
  double mono=0,pk=0,lr=0,eng=0;
  for(int i=j*R/2;i<(j+1)*R/2;i++){
   double l=master.data[0][i],r=master.data[1][i];
   mono+=pow((l+r)*.5,2);lr+=l*r;eng+=(l*l+r*r)*.5;pk=max(pk,max(abs(l),abs(r)));
  }
  printf("%4.1f  %5.1f  %5.1f   %5.1f   %5.1f  %5.1f %5.1f  %4.2f\n",.5*j,rms(music),rms(design),rms(room),rms(master),db(pk),db(sqrt(mono/(R/2))),lr/eng);
 }
}
void wav(const char* file, Bus &b){
 FILE *o=fopen(file,"wb");
 auto put=[=](int n,int k=4){fwrite(&n,1,k,o);};
 fwrite("RIFF",1,4,o);put(36+N*6);fwrite("WAVEfmt ",1,8,o);put(16);put(1,2);put(2,2);put(R);put(R*6);put(6,2);put(24,2);fwrite("data",1,4,o);put(N*6);
 for(int i=0;i<N;i++)for(int c=0;c<2;c++)put(lround(clamp(b.data[c][i],-.999999,.999999)*8388607+un()-un()),3);
 fclose(o);
}
int main(int argc,char** argv){
 cues();world();space();finish(argc>=2?atof(argv[1]):1.44);report();wav("mix.wav",master);
}
