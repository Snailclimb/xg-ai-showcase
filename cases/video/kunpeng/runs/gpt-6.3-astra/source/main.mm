#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#import <CoreGraphics/CoreGraphics.h>
#import <ImageIO/ImageIO.h>
#include <vector>
#include <cstdlib>
#include <map>
#include <cmath>
#include <string>
#include <algorithm>
using namespace std;
struct Para {float t,sx,sy,width; int layer,nx,ny,idx; float rnd,shutter,h,pad;};
id<MTLDevice> gpu;
id<MTLCommandQueue> q;
id<MTLLibrary> lib;
id<MTLTexture> tex[11];
MTLPixelFormat HDR=MTLPixelFormatRGBA16Float;
void die(NSError *error){if(error){NSLog(@"%@",error);exit(2);}}
id<MTLTexture> surface(int w,int h,MTLPixelFormat fmt, bool shared=false, bool mip=false){
 auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:fmt width:w height:h mipmapped:mip];
 d.storageMode=shared?MTLStorageModeShared:MTLStorageModePrivate;
 d.usage=MTLTextureUsageRenderTarget|MTLTextureUsageShaderRead|MTLTextureUsageShaderWrite;
 return [gpu newTextureWithDescriptor:d];
}
id<MTLTexture> pic(NSString *s){
 NSURL *url=[NSURL fileURLWithPath:s];
 auto src=CGImageSourceCreateWithURL((__bridge CFURLRef)url,NULL);
 if(!src){NSLog(@"missing %@",s);exit(2);}
 auto img=CGImageSourceCreateImageAtIndex(src,0,NULL);
 size_t w=CGImageGetWidth(img),h=CGImageGetHeight(img);
 vector<unsigned char> b(w*h*4);auto col=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
 auto ctx=CGBitmapContextCreate(b.data(),w,h,8,4*w,col,(CGBitmapInfo)kCGImageAlphaPremultipliedLast|kCGBitmapByteOrder32Big);
 CGContextDrawImage(ctx,CGRectMake(0,0,w,h),img);CGContextRelease(ctx);CGImageRelease(img);CFRelease(src);CGColorSpaceRelease(col);
 auto a=surface(w,h,MTLPixelFormatRGBA8Unorm,true,true);
 [a replaceRegion:MTLRegionMake2D(0,0,w,h) mipmapLevel:0 withBytes:b.data() bytesPerRow:w*4];
 auto cmd=[q commandBuffer];auto be=[cmd blitCommandEncoder]; [be generateMipmapsForTexture:a];[be endEncoding];[cmd commit];
 return a;
}
id<MTLTexture> noise3(){
 int n=128; auto d=[MTLTextureDescriptor new];d.textureType=MTLTextureType3D; d.pixelFormat=MTLPixelFormatR8Unorm;d.storageMode=MTLStorageModeShared;
 d.width=d.height=d.depth=n;d.usage=MTLTextureUsageShaderRead;auto a=[gpu newTextureWithDescriptor:d];
 vector<unsigned char>b(n*n*n);unsigned int r=14159;for(auto &v:b){r^=r<<13;r^=r>>17;r^=r<<5;v=r&255;}
 [a replaceRegion:MTLRegionMake3D(0,0,0,n,n,n) mipmapLevel:0 slice:0 withBytes:b.data() bytesPerRow:n bytesPerImage:n*n];return a;
}
id<MTLRenderPipelineState> pipe(NSString *v,NSString *f){
 NSError *err=nil;auto desc=[MTLRenderPipelineDescriptor new];
 desc.vertexFunction=[lib newFunctionWithName:v];desc.fragmentFunction=[lib newFunctionWithName:f];
 auto a=desc.colorAttachments[0];a.pixelFormat=HDR; a.blendingEnabled=YES;
 a.sourceRGBBlendFactor=MTLBlendFactorOne;a.destinationRGBBlendFactor=MTLBlendFactorOneMinusSourceAlpha;
 a.sourceAlphaBlendFactor=MTLBlendFactorOne;a.destinationAlphaBlendFactor=MTLBlendFactorOneMinusSourceAlpha;
 auto res=[gpu newRenderPipelineStateWithDescriptor:desc error:&err];die(err);return res;
}
id<MTLComputePipelineState> comp(NSString *fn){
 NSError *err=nil;auto p=[gpu newComputePipelineStateWithFunction:[lib newFunctionWithName:fn] error:&err];die(err);return p;
}
int main(int argc,char**argv){@autoreleasepool{
 if(argc<6){fprintf(stderr,"film width nsamples fps start count [list of frame numbers]\n");return 2;}
 int W=atoi(argv[1]),H=W*9/16,ns=atoi(argv[2]),fps=atoi(argv[3]),start=atoi(argv[4]),count=atoi(argv[5]);
 gpu=MTLCreateSystemDefaultDevice();if(!gpu){fprintf(stderr,"no gpu!\n");return 3;} q=[gpu newCommandQueue];
 NSError *err=nil;NSString *code=[NSString stringWithContentsOfFile:@"film.metal" encoding:NSUTF8StringEncoding error:&err];die(err);lib=[gpu newLibraryWithSource:code options:nil error:&err];if(!lib)die(err);
 auto bg=pipe(@"full",@"background"),air=pipe(@"full",@"air"),skin=pipe(@"anatomy",@"surface"),part=pipe(@"emitter",@"droplet"),mist=pipe(@"full",@"vapor"),seaFX=pipe(@"full",@"breaker");
 auto acc=comp(@"accum"),post=comp(@"resolve");auto brand=pic(@"JavaGuide.png");
 tex[0]=pic(@"eye.png");tex[1]=pic(@"sea.png");tex[2]=pic(@"dawn.png");tex[3]=pic(@"whale.png");tex[4]=pic(@"kun.png");tex[5]=pic(@"breach.png");tex[6]=pic(@"front.png");tex[7]=pic(@"back.png");tex[8]=pic(@"spray.png");tex[9]=noise3();tex[10]=pic(@"surface.png");
 auto frame=surface(W,H,HDR),sum=surface(W,H,HDR,false,true);
 id<MTLTexture> dst[3];for(auto &a:dst)a=surface(W,H,MTLPixelFormatRGBA8Unorm,true);
 vector<unsigned char> b(W*H*4);id<MTLCommandBuffer> cmds[3]={nil};
 map<pair<int,int>,id<MTLBuffer>> grid;
 auto write=[&](int i){int k=i%3;[cmds[k] waitUntilCompleted];if(cmds[k].error)die(cmds[k].error);
 [dst[k] getBytes:b.data() bytesPerRow:4*W fromRegion:MTLRegionMake2D(0,0,W,H) mipmapLevel:0];fwrite(b.data(),1,b.size(),stdout);};
 auto begin=[NSDate timeIntervalSinceReferenceDate];
 for(int i=0;i<count;i++){@autoreleasepool{
 if(i>=3)write(i-3);
 int f=argc>6?atoi(argv[i+6]):start+i;int k=i%3;auto cmd=[q commandBuffer];cmds[k]=cmd;
 Para p={};p.width=W;p.h=H;p.shutter=1.0f/ns;
 for(int j=0;j<ns;j++){
 p.t=(f+0.5f+((j+.5f)/ns-.5f)*.445f)/fps;p.rnd=f*7+j*53;p.idx=j;
 p.sx=ns==1?0:((j+.5f)/ns-.5f);p.sy=ns==1?0:(((j*(ns-1)+ns/2)%ns+.5f)/ns-.5f);
 auto pass=[MTLRenderPassDescriptor renderPassDescriptor]; auto at=pass.colorAttachments[0];at.texture=frame;at.loadAction=MTLLoadActionDontCare;at.storeAction=MTLStoreActionStore;
 auto e=[cmd renderCommandEncoderWithDescriptor:pass];
 for(int n=0;n<11;n++) [e setFragmentTexture:tex[n] atIndex:n];
 auto draw=[&](id<MTLRenderPipelineState> pl,int layer=0,int nx=0,int ny=0,int cnt=1){
 p.layer=layer;p.nx=nx;p.ny=ny;
 [e setVertexBytes:&p length:sizeof(p) atIndex:0];[e setFragmentBytes:&p length:sizeof(p) atIndex:0]; [e setRenderPipelineState:pl];
 if(nx==0){ [e drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:cnt>1?6:3 instanceCount:cnt];return;}
 auto &ind=grid[{nx,ny}];if(!ind){
 vector<unsigned int>data;for(int y=0;y<ny;y++)for(int x=0;x<nx;x++){unsigned u=y*(nx+1)+x,v=u+nx+1; data.insert(data.end(),{u,v,u+1,u+1,v,v+1});}
 ind=[gpu newBufferWithBytes:data.data() length:data.size()*4 options:MTLResourceStorageModeShared];}
 [e drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:6*nx*ny indexType:MTLIndexTypeUInt32 indexBuffer:ind indexBufferOffset:0 instanceCount:cnt];
 };
 draw(bg);
 if(p.t<3.625){draw(skin,0,80,24,7); draw(air,0); draw(part,0,0,0,3800);}
 else if(p.t<5.66667){draw(skin,1,200,220);draw(air,1);draw(part,1,0,0,15500);}
 else if(p.t<10.75){draw(seaFX,0);if(p.t>6.55&&p.t<10.6)draw(skin,5,224,94,2);if(p.t>9.48)draw(part,4,0,0,62000);if(p.t<7.45)draw(skin,2,170,100);if(p.t>6.42)draw(skin,3,280,120);draw(seaFX,1);draw(part,2,0,0,47000);draw(part,3,0,0,26000);draw(air,2);}
 else {if(p.t<13.38)draw(mist,0);draw(skin,4,268,110);if(p.t<13.9)draw(mist,1);draw(air,3);}
 [e endEncoding];
 auto ce=[cmd computeCommandEncoder]; [ce setComputePipelineState:acc];[ce setTexture:frame atIndex:0];[ce setTexture:sum atIndex:1];[ce setBytes:&p length:sizeof(p) atIndex:0];[ce dispatchThreads:MTLSizeMake(W,H,1) threadsPerThreadgroup:MTLSizeMake(16,16,1)];[ce endEncoding];
 }
 auto be=[cmd blitCommandEncoder];[be generateMipmapsForTexture:sum];[be endEncoding];
 auto ce=[cmd computeCommandEncoder]; [ce setComputePipelineState:post];[ce setTexture:sum atIndex:0];[ce setTexture:dst[k] atIndex:1];[ce setTexture:brand atIndex:2];[ce setBytes:&p length:sizeof(p) atIndex:0];[ce dispatchThreads:MTLSizeMake(W,H,1) threadsPerThreadgroup:MTLSizeMake(16,16,1)];[ce endEncoding];[cmd commit];
 if(i%12==0)fprintf(stderr,"frame %d/%d @ %.1fs\n",i,count,[NSDate timeIntervalSinceReferenceDate]-begin);
 }}
 for(int i=max(count-3,0);i<count;i++)write(i);
 fprintf(stderr,"GPU time %.2f\n",[NSDate timeIntervalSinceReferenceDate]-begin);
}return 0;}
