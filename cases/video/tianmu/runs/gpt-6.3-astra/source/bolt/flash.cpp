// Atmospheric forked lightning plate, scene-referred source rolled off to a black plate.
// Build with clang++ -O3 -std=c++17 -I/opt/homebrew/include flash.cpp -L/opt/homebrew/lib -lpng -o flash
// ./flash [seed]
#include <png.h>
#include <cstdio>
#include <cmath>
#include <random>
#include <algorithm>
#include <vector>
using namespace std;
constexpr int W=3072, H=1440;
using Mat=vector<float>;
Mat energy(W*H), heat(W*H);
mt19937 gen;
float rnd(){return uniform_real_distribution<float>(0,1)(gen);}
float between(float a,float b){return a+(b-a)*rnd();}
float normal(){return clamp(normal_distribution<float>(0,1)(gen),-1.97f,1.97f);}
struct Pt{
 float x,y;
 Pt operator+(Pt a)const{return{x+a.x,y+a.y};} Pt operator-(Pt a)const{return{x-a.x,y-a.y};}
 Pt operator*(float a)const{return{x*a,y*a};}
 float len()const{return hypotf(x,y);}
 Pt dir()const{return *this*(1.f/max(.001f,len()));}
 Pt normal()const{return{-y,x};}
 Pt rotate(float a)const{return {x*cosf(a)-y*sinf(a),x*sinf(a)+y*cosf(a)};}
};
using Path=vector<Pt>;
void split(Path& p, Pt a, Pt b,float k){
 Pt d=b-a;
 float s=d.len();
 if(s<2.9f){p.push_back(b);return;}
 Pt c=a+d*between(.34f,.66f)+d.normal()*(k*normal()*(s<8?.72f:1.f));
 split(p,a,c,k); split(p,c,b,k);
}
void line(Pt a,Pt b,float width,float light){
 float sigma=max(.46f,width*.31f), range=sigma*3.2f;
 Pt d=b-a; float il=1.f/max(.00001f,d.x*d.x+d.y*d.y);
 int xmin=max(0,(int)floorf(min(a.x,b.x)-range)),xmax=min(W-1,(int)ceilf(max(a.x,b.x)+range));
 int ymin=max(0,(int)floorf(min(a.y,b.y)-range)),ymax=min(H-1,(int)ceilf(max(a.y,b.y)+range));
 for(int y=ymin;y<=ymax;y++)for(int x=xmin;x<=xmax;x++){
   Pt v={(float)x-a.x,(float)y-a.y}; Pt r=v-d*clamp((v.x*d.x+v.y*d.y)*il,0.f,1.f);
   float h=light*expf(-.5f*(r.x*r.x+r.y*r.y)/(sigma*sigma));
   int i=y*W+x; energy[i]=max(energy[i],h);heat[i]=max(heat[i],h*width);
 }
}
void fractal(Path knots,float width,float light, int level){
 Path p{knots.front()};
 for(int i=1;i<knots.size();i++)split(p,knots[i-1],knots[i],.136f + .005f*level);
 float var=0, position=0;
 float next=between(.4f,1.2f)*(level==0?30:level==1?55:72);
 for(int i=1;i<p.size();i++){
  float f=i/(p.size()-1.f);
  float taper=level?powf(1.01f-f,.45f):(.97f-.27f*f+.25f*expf(-60*(1-f)));
  float radius=width*taper;
  var=.91f*var+.042f*normal();
  float intensity=light*(level?powf(1.01f-f,.67f):1)*clamp(1.f+var,.52f,1.32f);
  line(p[i-1],p[i],radius*between(.93f,1.05f),intensity);
  position+=(p[i]-p[i-1]).len();
  if(position>next && level<3 && (level==0|| f<.92f)){
   next=position+between(7.f,level==0?48.f:level==1?74.f:96.f);
   Pt u=(p[min(int(p.size()-1),i+13)]-p[max(0,i-13)]).dir();
   Pt h=(knots.back()-knots.front()).dir();
   u=(h*.44f+u*.56f).dir().rotate((rnd()<.5f?1.f:-1.f)*between(.48f,1.53f));
   float len=between(.35f,.95f)*min(500.f,(knots.back()-knots.front()).len()*(1.02f-f));
   len=(level==0?26.f:10.f)+len*powf(rnd(),1.6f)*(level?.87f:.74f);
   Pt c=p[i]+u*(len*.38f);
   Pt e=c+u.rotate(normal()*.56f)*(.62f*len);
   fractal({p[i],c,e},radius*between(.25f,.53f),intensity*between(.098f,.56f),level+1);
  }
 }
}
void blurPass(const Mat& p, Mat& q,int w,int h,int r){
 for(int y=0;y<h;y++){
  double s=0; const float *row=&p[y*w];
  for(int x=-r;x<=r;x++)s+=row[max(x,0)];
  for(int x=0;x<w;x++){
   q[x*h+y]=max(0.,s/(2*r+1));
   s+=row[min(x+r+1,w-1)]-row[max(0,x-r)];
  }
 }
}
void halo(const Mat& src,Mat& dst,int rad,float gain){
 Mat a=src,b(W*H);
 for(int i=0;i<3;i++){blurPass(a,b,W,H,rad);blurPass(b,a,H,W,rad);}
 for(int i=0;i<a.size();i++)dst[i]+=a[i]*gain;
}
int main(int argc,char**argv){
 gen.seed(argc>1?atoi(argv[1]):771);
 fractal({{859,-56},{893,70},{1009,125},{1043,192},{1026,238},{1112,340},{1214,386},{1235,478},{1346,512},{1411,595},{1514,628},{1536,691.2f}},7.7f,1.f,0);
 fractal({{893,70},{802,158},{701,162},{648,266},{514,305},{439,419},{290,467},{203,546}},3.7f,.74f,1);
 fractal({{1009,125},{1126,91},{1239,143},{1425,122},{1490,171},{1635,177},{1752,270},{1944,271},{2082,212}},3.35f,.557f,1);
 fractal({{1026,238},{900,307},{882,392},{724,523},{693,603},{600,664},{566,812}},3.68f,.82f,1);
 fractal({{1112,340},{1259,317},{1396,351},{1505,286},{1651,339}},2.36f,.46f,1);
 fractal({{1235,478},{1176,565},{1182,642},{1061,739},{1038,855}},2.72f,.56f,1);
 fractal({{1346,512},{1455,481},{1490,515},{1644,503},{1858,599}},2.7f,.61f,1);
 fractal({{701,162},{577,113},{462,156},{271,114},{102,177}},1.96f,.38f,1);
 fractal({{900,307},{767,315},{698,368},{579,378},{457,529}},1.5f,.39f,1);
 fractal({{1425,122},{1510,29},{1626,-52}},2.3f,.36f,1);
 Mat glow(W*H);
 halo(energy,glow,2,1.3f);
 halo(energy,glow,5,.96f);
 halo(energy,glow,14,.66f);
 halo(energy,glow,32,.43f);
 halo(heat,glow,76,.048f);
 vector<unsigned char> out(W*H*3);
 for(int k=0;k<W*H;k++){
  float e=energy[k],g=glow[k];
  auto roll=[](float a){return (unsigned char)lroundf(255.f*(1-expf(-a)));};
  out[k*3+0]=roll(4.7f*e+.58f*g);
  out[k*3+1]=roll(5.4f*e+.85f*g);
  out[k*3+2]=roll(6.8f*e+1.47f*g);
 }
 png_image img{}; img.version=PNG_IMAGE_VERSION;img.width=W;img.height=H; img.format=PNG_FORMAT_RGB;
 return !png_image_write_to_file(&img,"bolt.png",0,out.data(),0,nullptr);
}
