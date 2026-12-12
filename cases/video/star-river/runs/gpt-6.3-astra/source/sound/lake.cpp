// Dongting. Procedural stereo night exterior, 48 kHz 24-bit.
// clang++ -std=c++17 -O3 lake.cpp -o lake && ./lake
// ./lake [linear gain] [water contact in seconds] [stereo pan]
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <random>
using namespace std;
constexpr int rate=48000, len=rate*12;
constexpr double tau=6.283185307179586;
double dry[2][len], late[2][len];
mt19937 rng;
double rnd(double a=0,double b=1){return a+(b-a)*(double(rng())/4294967296.);}
double white(){return rnd(-1.73205080757,1.73205080757);}
double sq(double x){return x*x;}
double fog(double x){return exp(-x*x);}
double ramp(double a,double b,double t){
 double x=clamp((t-a)/(b-a),0.,1.);
 return x*x*(3.-2.*x);
}
struct Filter {
 double b0,b1,b2,a1,a2,z1=0,z2=0;
 // Normalized biquad, normally fed by spectrally flat unit variance noise.
 Filter(double f,double q, int mode=0){
   double omega=tau*f/rate,k=sin(omega)/(2*q),c=cos(omega);
   b0=mode==0?sqrt(k*(1+k)):(mode==1?1-c:1+c)*.5;
   b1=mode==0?0:mode==1?1-c:-1-c;
   b2=mode==0?-b0:b0;
   a1=-2*c/(1+k);a2=(1-k)/(1+k);
   b0/=1+k;b1/=1+k;b2/=1+k;
 }
 double operator()(double x){
   double v=b0*x+z1;z1=b1*x-a1*v+z2;z2=b2*x-a2*v;return v;
 }
};
struct Field{
 double vol[2],frac[2],room;
 int delay[2];
 Field(double x,double wet):room(wet){
   x=clamp(x,-1.,1.);
   for(int c=0;c<2;c++){
     double v=x*(c?1.:-1.);
     vol[c]=sqrt(1+.82*v);
     double dt=rate*.000302*(1.-v);
     delay[c]=int(dt);
     frac[c]=dt-delay[c];
   }
 }
 void mix(int i, double sample){
   for(int c=0;c<2;c++){
     int j=i+delay[c];
     if(j>=0&&j<len-1){
       dry[c][j]+=sample*vol[c]*(1-frac[c]);
       dry[c][j+1]+=sample*vol[c]*frac[c];
       late[c][j]+=sample*room*vol[c];
     }
   }
 }
};
// Slow undulations, dark low air and a very brief rustle on each outside edge.
void wind(double x,double shift,double amount){
 Field air(x,.16);
 Filter valley(91,1.54),open(176,.87), low(69,1.7),mid(312,1.38), reed(1310,2.11),detail(3125,2.84);
 for(int i=0;i<len;i++){
   double t=i/double(rate), e=t+shift;
   double gust=.21+.21*fog((e-.45)/1.19)+.45*fog((e-2.21)/.87)+.51*fog((e-6.67)/1.5)+.42*fog((e-10.31)/1.43);
   double breath=.35+.17*sin(1.64*e+1.13)+.11*cos(5.03*t+2.3*shift)+.07*cos(6.89*e);
   double surf=.51*fog((e-.7)/.7)+.29*fog((e-2.65)/.42)+.11*fog((e-5.37)/.86);
   double a=(.48*valley(white())+.33*low(white())+.24*open(white()))*gust;
   double b=(.18*mid(white())+.036*reed(white()))*breath+.022*detail(white())*surf;
   air.mix(i,amount*(a+b*(1-.68*ramp(4.65,9.0,t))));
 }
}
// Unrelated colonies, each with its own slowly shifting microstructure.
void banks(int n){
 for(int k=0;k<n;k++){
   double hz=rnd(2800,5200);
   Filter wing(hz,rnd(31.,70.)), swarm(hz*.953,rnd(7.,25.));
   double x=rnd(-1.,1.);Field s(x,.87);
   double p=rnd(0.,tau),q=rnd(0,tau),pulse=rnd(18,55),speed=rnd(1.4,4.9),vol=rnd(.00011,.00028);
   for(int i=0;i<len;i++){
     double t=i/double(rate);
     double e=.46+.27*sin(t*speed+p)+.21*cos(t*7.24+q)+.132*cos(t*2.36+q);
     e*=.54+.14*cos(tau*pulse*t+p)+.20*sin(tau*pulse*1.62*t+q);
     double breathe=1.-.55*fog((t-3.71)/.63)-.86*ramp(4.25,7.5,t);
     double grain=.86*wing(white())+.56*swarm(white());
     s.mix(i,vol*grain*breathe*e*ramp(10.8,8.,t));
   }
 }
}
void cricket(double start,double x,double hz,double gain,int count,double gap,double wet){
 Field s(x,wet);
 double carrier=rnd(0,tau);
 Filter rustle(hz*1.027,24.);
 for(int k=0;k<count;k++){
   double duration=gap*rnd(.56,.81);
   double amp=.508*gain*rnd(.68,1.04)*(1.-.18*cos(tau*k/count+.17));
   double freq=hz*rnd(.993,1.007),ph=rnd(0,tau);
   for(int i=0;i<int(duration*rate);i++){
     double t=i/double(rate),r=t/duration;
     double env=ramp(0,.18,r)*ramp(1,.43,r)*(.74+.15*sin(401*t+ph)+.11*cos(921*t+ph));
     carrier+=tau*freq/rate*(1.+.014*sin(tau*.76*r-.3)-.007*r)+.029*white();
     double wing=sin(carrier)+.17*sin(carrier*1.021+ph)+.12*sin(carrier*2.007)+.24*rustle(white());
     s.mix(int(start*rate)+i,amp*wing*env);
   }
   start+=gap*rnd(.92,1.08);
 }
}
void dusk(){
 banks(14);
 // Sporadic near and distant answers with irregular attack lengths.
 cricket(.07, .81,4522,.0013,4,.043,1.05);
 cricket(.36,-.68,3314,.0040,3,.051,.81);
 cricket(.83,-.52,3211,.0022,2,.050,.92);
 cricket(1.31,.50,3963,.0030,4,.063,.89);
 cricket(1.74,.83,4605,.0013,6,.039,1.12);
 cricket(2.17,-.71,3371,.0036,3,.053,.77);
 cricket(2.51,-.67,3377,.0020,2,.055,.89);
 cricket(2.86, .36,3932,.0021,3,.054,1.07);
 cricket(4.52,-.54,3357,.0019,3,.049,1.17);
 cricket(5.18, .63,3840,.0016,4,.059,1.29);
 cricket(6.24,-.61,3277,.0010,3,.058,1.33);
 cricket(7.78, .74,3888,.0006,3,.064,1.37);
}
// Water catching briefly against timber. Most reflections are in the first 20 ms.
void particle(double start,double x,double f,double amp,double decay,double rise,double wet){
 Field s(x,wet);double phase=rnd(0,tau),drift=rnd(.0011,.0052);
 Filter turbulence(f,3.25);
 for(int j=0;j<int(6.*decay*rate);j++){
   double t=j/double(rate);
   double envelope=(1.-exp(-t/.00069))*exp(-t/decay);
   phase+=tau*f/rate*(1+rise*(1.-exp(-t/drift)))+.024*white();
   s.mix(int(start*rate)+j,amp*envelope*(.66*sin(phase)+.219*turbulence(white())+.081*sin(phase*1.99)));
 }
}
void lap(double start,double x,double dur,double size,double vol,double wet=.43){
 Field s(x,wet);
 Filter skin(180*size,1.04),spread(411*size,1.04),mid(896*size,1.14),edge(1991*size,1.72),mist(3880*size,1.7);
 double pos=rnd(.22,.58),ph=rnd(0,tau),gh=rnd(0,tau);
 auto env=[&](double rt){return ramp(0,pos,rt)*ramp(1,pos,rt);};
 for(int i=0;i<int(dur*rate);i++){
   double t=i/double(rate);
   double a=.57+.17*sin(22*t+ph)+.113*sin(47.*t+gh)+.058*sin(107*t+gh);
   double b=.45+.17*cos(39.1*t+ph)+.11*sin(76.2*t+gh)+.107*cos(108.*t+ph);
   double lo=.48*skin(white())+.39*spread(white());
   double hi=.177*mid(white())+.127*edge(white())+.04*mist(white());
   s.mix(int(start*rate)+i,vol*env(t/dur)*(a*lo+b*hi));
 }
 int n=int(dur*116.)+16;
 for(int k=0;k<n;k++){
   double rt=rnd(0,1),q=rnd(0,1),hz=361.*size*pow(8.,q);
   double amp=vol*env(rt)*rnd(.17,1.24)*(1.26-.64*q);
   particle(start+rt*dur,x+rnd(-.07,.07),hz,amp,rnd(.003,.011)*(1.13-.51*q),rnd(.08,.24),wet);
 }
}
void plank(double start,double x,double dur,double gain){
 Field s(x,.21);
 Filter wood(173.,7.3),hollow(288.,8.5),husk(744.,4.1),grain(1623.,2.);
 double p=rnd(0,tau);
 for(int i=0;i<int(dur*rate);i++){
   double t=i/double(rate),r=t/dur;
   double e=ramp(.01,.29,r)*ramp(1.,.35,r);
   double rub=.31+.61*sq(sin(t*59+p))+.09*cos(151*t);
   double v=.71*wood(white())+.56*hollow(white())+.23*husk(white())+.08*grain(white());
   s.mix(int(start*rate)+i,gain*e*rub*v);
 }
}
// A quiet disruption of the meniscus. No large entrained air pockets.
void finger(double t,double x){
 Field s(x,.28);
 Filter body(487,1.42),shiver(1065,2.3),tick(2340,2.91),fizz(4540,3.1);
 for(int i=0;i<int(.23*rate);i++){
   double u=i/double(rate);
   double base=(1.-exp(-u/.011))*exp(-u/.045);
   double snap=(1.-exp(-u/.005))*exp(-u/.016);
   double tail=fog((u-.042)/.019)+.38*fog((u-.086)/.024);
   double wet=.00091*base*body(white())+.00084*(base+.61*tail)*shiver(white());
   double hi=.00088*(snap+.36*tail)*tick(white())+.00073*snap*fizz(white());
   s.mix(int(t*rate)+i,wet+hi);
 }
 particle(t+.019,x,584,.0031,.016,.31,.37);
 particle(t+.025,x+.01,878,.0067,.019,.38,.40);
 particle(t+.033,x-.01,1636,.0053,.013,.29,.47);
 particle(t+.040,x+.011,2182,.0031,.009,.26,.46);
 particle(t+.086,x-.009,1379,.0034,.012,.24,.52);
 particle(t+.109,x-.01,1131,.0021,.012,.29,.54);
 particle(t+.189,x+.01,1811,.0014,.014,.15,.51);
 lap(t-.037,x-.02,.40,1.04,.0024,.47);
 lap(t+.119,x+.13,.49,1.05,.0015,.50);
}
// A few early reflected paths above an open lake and two long diffuse fields.
void space(){
 for(int c=0;c<2;c++){
   Filter dull(4980,.77,1), clear(184,.7,-1);
   for(int i=0;i<len;i++)late[c][i]=dull(clear(late[c][i]));
 }
 for(int tap=0;tap<195;tap++){
   int d=int(rate*(.034+.013*tap+rnd(-.004,.004)));
   double k=(rnd()<.5?-1.:1.)*exp(-.018*tap)*.089;
   double pan=rnd(-.95,.95);
   for(int c=0;c<2;c++){
     int in=int(rnd(0.,2.)),lag=d+int(rnd(-62,62));
     double level=k*sqrt(1+pan*(c?1.:-1.));
     for(int i=lag;i<len;i++){
       double t=i/double(rate);
       dry[c][i]+=level*late[in][i-lag]*(1.+1.12*ramp(4.65,7.91,t));
     }
   }
 }
}
void write24(double gain){
 FILE* f=fopen("lake.wav","wb");if(!f){perror("lake.wav");exit(1);}
 auto wr=[&](int32_t a,int bytes=4){for(int i=0;i<bytes;i++)fputc((a>>(8*i))&255,f);};
 fwrite("RIFF",1,4,f);wr(36+6*len);fwrite("WAVEfmt ",1,8,f);wr(16);wr(1,2);wr(2,2);wr(rate);wr(rate*6);wr(6,2);wr(24,2);
 fwrite("data",1,4,f);wr(6*len);
 Filter hp[2]={{52,.71,-1},{52,.71,-1}},lp[2]={{11370,.76,1},{11370,.76,1}};
 double powSum=0,peak=0;
 for(int i=0;i<len;i++){
   double t=i/double(rate);
   double v=ramp(0,.225,t)*(1.-.58*ramp(5.23,9.6,t))*ramp(11.99,9.90,t);
   for(int c=0;c<2;c++){
     double a=gain*v*lp[c](hp[c](dry[c][i]));
     powSum+=a*a;peak=max(peak,abs(a));
     wr(int32_t(round(clamp(a,-1.,1.)*8388607.+rnd()-rnd())),3);
   }
 }
 fclose(f);printf("Peak %.2f dBFS, RMS %.2f dBFS\n",20*log10(peak),10*log10(powSum/(2*len)));
}
int main(int argc,char** argv){
 double gain=argc>1?atof(argv[1]):15.15, t=argc>2?atof(argv[2]):3.65, pan=argc>3?atof(argv[3]):-.035;
 rng.seed(20453);wind(-.9,.49,.00344);wind(.91,-.72,.00351);wind(.1,.12,.00266);
 rng.seed(2381);dusk();
 rng.seed(3332);
 lap(-.27,-.67,1.17,.91,.00282);lap(.22,.69,.91,1.02,.0027);
 lap(.94,-.48,.82,.96,.00293);lap(1.36,.42,1.24,1.07,.00287);
 plank(1.62,.49,.47,.00102);
 lap(2.11,.64,.63,1.18,.00215);lap(2.34,-.68,.87,.89,.0036);
 lap(2.84,.56,.86,1.15,.00176);
 plank(3.02,-.15,.38,.00068);
 rng.seed(68);finger(t,pan);
 rng.seed(897);lap(4.09,-.58,.94,.98,.00226,.62);lap(4.48,.61,.74,1.19,.00287,.69);
 lap(5.08,.52,1.16,1.02,.00218,.66);lap(5.65,-.63,.93,.91,.00210,.78);
 lap(6.62,.76,1.09,1.12,.00135,.82);lap(7.64,-.71,1.19,.91,.00096,.91);
 lap(8.85,.48,1.45,.83,.00067,1.08);lap(9.38,-.81,1.74,1.04,.00075,.89);
 rng.seed(117);space();write24(gain);
}
