#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#import <ImageIO/ImageIO.h>
#import <CoreGraphics/CoreGraphics.h>
#include <algorithm>
#include <vector>
#include <map>
#include <cmath>
#include <cstdio>
using namespace std;
struct Params {float t,w,h,dx,dy,weight,frame; int sample,layer,nx,ny,mirror;};
id<MTLDevice> device;
id<MTLCommandQueue> queueGPU;
id<MTLLibrary> library;
constexpr auto rgba=MTLPixelFormatRGBA16Float;
constexpr auto depthFmt=MTLPixelFormatDepth32Float;
void check(NSError *error){if(error){NSLog(@"%@",error);exit(2);}}
id<MTLTexture> image(int w,int h,MTLPixelFormat fmt,bool shared=false,bool mip=false){
 auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:fmt width:w height:h mipmapped:mip];
 d.storageMode=shared?MTLStorageModeShared:MTLStorageModePrivate;
 d.usage=fmt==depthFmt?MTLTextureUsageRenderTarget:MTLTextureUsageRenderTarget|MTLTextureUsageShaderRead|MTLTextureUsageShaderWrite;
 return [device newTextureWithDescriptor:d];
}
void mips(id<MTLCommandBuffer>cmd,id<MTLTexture>tx){
 auto e=[cmd blitCommandEncoder];[e generateMipmapsForTexture:tx];[e endEncoding];
}
id<MTLTexture> loadPicture(NSString *path){
 auto src=CGImageSourceCreateWithURL((__bridge CFURLRef)[NSURL fileURLWithPath:path],NULL);
 if(!src){NSLog(@"Missing %@",path);exit(2);}
 auto cg=CGImageSourceCreateImageAtIndex(src,0,NULL);
 size_t w=CGImageGetWidth(cg),h=CGImageGetHeight(cg);
 vector<unsigned char>buf(w*h*4);auto col=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
 auto ctx=CGBitmapContextCreate(buf.data(),w,h,8,4*w,col,(CGBitmapInfo)kCGImageAlphaPremultipliedLast|kCGBitmapByteOrder32Big);
 CGContextDrawImage(ctx,CGRectMake(0,0,w,h),cg);
 CGContextRelease(ctx);CGImageRelease(cg);CFRelease(src);CGColorSpaceRelease(col);
 auto tx=image(w,h,MTLPixelFormatRGBA8Unorm,true,true);
 [tx replaceRegion:MTLRegionMake2D(0,0,w,h) mipmapLevel:0 withBytes:buf.data() bytesPerRow:4*w];
 auto c=[queueGPU commandBuffer];mips(c,tx);[c commit];return tx;
}
id<MTLTexture> makeTurbulence(){
 int n=128;auto d=[MTLTextureDescriptor new];d.textureType=MTLTextureType3D;d.pixelFormat=MTLPixelFormatR8Unorm;
 d.storageMode=MTLStorageModeShared;d.width=d.height=d.depth=n;d.usage=MTLTextureUsageShaderRead;
 auto tx=[device newTextureWithDescriptor:d];vector<unsigned char>data(n*n*n);
 unsigned int z=7856347;for(auto &u:data){z^=z<<13;z^=z>>17;z^=z<<5;u=(z>>10)&255;}
 [tx replaceRegion:MTLRegionMake3D(0,0,0,n,n,n) mipmapLevel:0 slice:0 withBytes:data.data() bytesPerRow:n bytesPerImage:n*n];return tx;
}
id<MTLRenderPipelineState> makeMesh(){
 NSError *err=nil;auto plan=[MTLRenderPipelineDescriptor new];
 plan.vertexFunction=[library newFunctionWithName:@"project"];
 plan.fragmentFunction=[library newFunctionWithName:@"silk"];
 plan.colorAttachments[0].pixelFormat=rgba;plan.depthAttachmentPixelFormat=depthFmt;
 auto res=[device newRenderPipelineStateWithDescriptor:plan error:&err];check(err);return res;
}
id<MTLComputePipelineState> program(NSString *name){
 NSError *err=nil;auto pl=[device newComputePipelineStateWithFunction:[library newFunctionWithName:name] error:&err];check(err);return pl;
}
int main(int argc,char**argv){@autoreleasepool{
 if(argc<6){fprintf(stderr,"lake WIDTH SAMPLES FPS START COUNT [specific frames ...]\n");return 2;}
 int w=atoi(argv[1]),h=w*9/16,samples=atoi(argv[2]),fps=atoi(argv[3]),start=atoi(argv[4]),count=atoi(argv[5]);
 device=MTLCreateSystemDefaultDevice();if(!device){fprintf(stderr,"Metal unavailable\n");return 3;}
 NSError *err=nil;queueGPU=[device newCommandQueue];
 auto code=[NSString stringWithContentsOfFile:@"src/lake.metal" encoding:NSUTF8StringEncoding error:&err];check(err);
 library=[device newLibraryWithSource:code options:nil error:&err];if(!library)check(err);
 auto mesh=makeMesh();auto environment=program(@"flow"),finish=program(@"printFilm");
 auto dd=[MTLDepthStencilDescriptor new];dd.depthCompareFunction=MTLCompareFunctionLessEqual;dd.depthWriteEnabled=YES;
 auto depthTest=[device newDepthStencilStateWithDescriptor:dd];
 auto poet=loadPicture(@"art/boat.png"),galaxy=loadPicture(@"art/galaxy.png"),lake=loadPicture(@"art/lake.png"),noise=makeTurbulence();
 auto hull=image(w,h,rgba),echo=image(w,h,rgba),zbuf=image(w,h,depthFmt),sum=image(w,h,rgba,false,true);
 map<pair<int,int>,id<MTLBuffer>>geom;
 id<MTLTexture> out[3];for(auto &r:out)r=image(w,h,MTLPixelFormatRGBA8Unorm,true);
 id<MTLCommandBuffer> pending[3]={nil};vector<unsigned char>buf(w*h*4);
 auto emit=[&](int i){
 int k=i%3;[pending[k] waitUntilCompleted];check(pending[k].error);
 [out[k] getBytes:buf.data() bytesPerRow:w*4 fromRegion:MTLRegionMake2D(0,0,w,h) mipmapLevel:0];
 if(fwrite(buf.data(),1,buf.size(),stdout)!=buf.size())exit(1);
 };
 auto begin=[NSDate timeIntervalSinceReferenceDate];MTLSize dims=MTLSizeMake(w,h,1),block=MTLSizeMake(16,16,1);
 for(int i=0;i<count;i++){@autoreleasepool{
 if(i>=3)emit(i-3);
 int f=argc>6?atoi(argv[6+i]):i+start;int k=i%3;
 id<MTLCommandBuffer>cmd=[queueGPU commandBuffer];pending[k]=cmd;
 float ft=(f+.5f)/fps;
 int ns=samples>0?samples:((ft>4.36f&&ft<9.72f)?17:8);
 Params par={};par.w=w;par.h=h;par.weight=1.f/ns;par.frame=f;
 for(int j=0;j<ns;j++){
 float a=(j+.5f)/ns-.5f;
 par.t=(f+.5f+a*.325f)/fps;par.dx=ns==1?0:a;
 par.dy=ns==1?0:((j*(ns==17?7:ns==8?3:ns-1)+ns/3)%ns+.5f)/ns-.5f;
 par.sample=j;
 for(int mir=0;mir<2;mir++){
 par.mirror=mir;
 auto pass=[MTLRenderPassDescriptor renderPassDescriptor];auto ca=pass.colorAttachments[0];
 ca.texture=mir?echo:hull;ca.loadAction=MTLLoadActionClear;ca.storeAction=MTLStoreActionStore;ca.clearColor=MTLClearColorMake(0,0,0,0);
 auto z=pass.depthAttachment;z.texture=zbuf;z.loadAction=MTLLoadActionClear;z.storeAction=MTLStoreActionDontCare;z.clearDepth=1;
 auto e=[cmd renderCommandEncoderWithDescriptor:pass];
 [e setDepthStencilState:depthTest];[e setRenderPipelineState:mesh];
 [e setFragmentTexture:poet atIndex:0];
 auto draw=[&](int layer,int nx,int ny){
 par.layer=layer;par.nx=nx;par.ny=ny;
 [e setVertexBytes:&par length:sizeof(par) atIndex:0];[e setFragmentBytes:&par length:sizeof(par) atIndex:0];
 auto &ibo=geom[{nx,ny}];if(!ibo){
 vector<unsigned>idx;idx.reserve(6*nx*ny);
 for(int y=0;y<ny;y++)for(int x=0;x<nx;x++){unsigned u=y*(nx+1)+x,v=u+nx+1;idx.insert(idx.end(),{u,v,u+1,u+1,v,v+1});}
 ibo=[device newBufferWithBytes:idx.data() length:4*idx.size() options:MTLResourceStorageModeShared];}
 [e drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:6*nx*ny indexType:MTLIndexTypeUInt32 indexBuffer:ibo indexBufferOffset:0];
 };
 if(!mir || par.t<7.35f){draw(0,427,173);draw(1,92,144);}
 [e endEncoding];
 }
 auto ce=[cmd computeCommandEncoder];[ce setComputePipelineState:environment];
 [ce setTexture:hull atIndex:0];[ce setTexture:echo atIndex:1];[ce setTexture:galaxy atIndex:2];[ce setTexture:lake atIndex:3];[ce setTexture:noise atIndex:4];[ce setTexture:sum atIndex:5];
 [ce setBytes:&par length:sizeof(par) atIndex:0];[ce dispatchThreads:dims threadsPerThreadgroup:block];[ce endEncoding];
 }
 mips(cmd,sum);auto ce=[cmd computeCommandEncoder];[ce setComputePipelineState:finish];
 [ce setTexture:sum atIndex:0];[ce setTexture:out[k] atIndex:1];[ce setBytes:&par length:sizeof(par) atIndex:0];
 [ce dispatchThreads:dims threadsPerThreadgroup:block];[ce endEncoding];[cmd commit];
 if(i%12==0)fprintf(stderr,"Frame %d/%d   %.2f s\n",i,count,[NSDate timeIntervalSinceReferenceDate]-begin);
 }}
 for(int i=max(0,count-3);i<count;i++)emit(i);
 fprintf(stderr,"Rendered %d frames in %.2f s\n",count,[NSDate timeIntervalSinceReferenceDate]-begin);
}return 0;}
