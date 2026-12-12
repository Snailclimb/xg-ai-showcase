// Offscreen render driver. macOS Metal, libpng.
#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#include <png.h>
#include <vector>
#include <random>
#include <cstdio>
#include <string>
#include <cmath>
using namespace std;
id<MTLDevice> gpu;
id<MTLCommandQueue> cmds;
id<MTLTexture> surface(int w, int h, MTLPixelFormat fmt, bool mips, int count=1) {
    auto spec=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:fmt width:w height:h mipmapped:mips];
    spec.storageMode=MTLStorageModeShared;spec.usage=MTLTextureUsageShaderRead|MTLTextureUsageShaderWrite;
    if(count>1){spec.textureType=MTLTextureType2DArray;spec.arrayLength=count;}
    return [gpu newTextureWithDescriptor:spec];
}
void mips(id<MTLTexture> tx,id<MTLCommandBuffer> cmd){
    auto blit=[cmd blitCommandEncoder];[blit generateMipmapsForTexture:tx];[blit endEncoding];
}
id<MTLTexture> loadTex(const char* name, int count=1, bool fallback=false){
    id<MTLTexture> tx=nil;
    for(int i=0;i<count;i++) {
        char f[768]; snprintf(f,sizeof(f),name,i);
        png_image im{};im.version=PNG_IMAGE_VERSION;
        if(!png_image_begin_read_from_file(&im,f)){
            if(fallback) { fprintf(stderr,"Missing %s - using test placeholder\n",f);return loadTex("assets/realm.png"); }
            fprintf(stderr,"couldn't load %s\n",f); exit(1);
        }
        im.format=PNG_FORMAT_RGBA;
        int w=im.width, h=im.height;
        vector<unsigned char> px(PNG_IMAGE_SIZE(im)); if(!png_image_finish_read(&im,NULL,px.data(),0,NULL))abort();
        for(int j=0;j<w*h*4;j+=4) {
            if(px[j+3]==255)continue;
            for(int k=0;k<3;k++)px[j+k]=(px[j+k]*px[j+3]+127)/255;
        }
        if(!tx)tx=surface(w,h,MTLPixelFormatRGBA8Unorm,true,count);
        [tx replaceRegion:MTLRegionMake2D(0,0,w,h) mipmapLevel:0 slice:i withBytes:px.data() bytesPerRow:w*4 bytesPerImage:w*h*4];
        png_image_free(&im);
    }
    auto cmd=[cmds commandBuffer];mips(tx,cmd);[cmd commit];
    fprintf(stderr,"Loaded %s: %lux%lux%d\n",name,(unsigned long)tx.width,(unsigned long)tx.height,count);
    return tx;
}
id<MTLTexture> fractals(){
    int n=128; auto spec=[[MTLTextureDescriptor alloc] init];
    spec.textureType=MTLTextureType3D;spec.pixelFormat=MTLPixelFormatR8Unorm;spec.width=spec.height=spec.depth=n;
    spec.storageMode=MTLStorageModeShared;spec.usage=MTLTextureUsageShaderRead;
    auto tx=[gpu newTextureWithDescriptor:spec];
    mt19937 gen(13227);
    vector<unsigned char> vals(n*n*n);for(auto &c:vals)c=gen()&255;
    [tx replaceRegion:MTLRegionMake3D(0,0,0,n,n,n) mipmapLevel:0 slice:0 withBytes:vals.data() bytesPerRow:n bytesPerImage:n*n];return tx;
}
id<MTLComputePipelineState> pipeline(id<MTLLibrary> lib,NSString *name){
    NSError *err=nil;auto func=[lib newFunctionWithName:name];if(!func){NSLog(@"No kernel %@",name);exit(1);}
    auto p=[gpu newComputePipelineStateWithFunction:func error:&err]; if(!p){NSLog(@"%@",err);exit(1);}return p;
}
void dispatch(id<MTLComputeCommandEncoder> enc,int w,int h) {
    [enc dispatchThreads:MTLSizeMake(w,h,1) threadsPerThreadgroup:MTLSizeMake(16,8,1)];[enc endEncoding];
}
struct Params { int w,h,frame,sampleIdx,samples; float t; int filler,seed; };
int main(int argc,char **argv){ @autoreleasepool {
    gpu=MTLCreateSystemDefaultDevice();if(!gpu){fprintf(stderr,"Metal unavailable\n");return 1;}
    cmds=[gpu newCommandQueue]; NSError *err=nil;
    auto src=[NSString stringWithContentsOfFile:@"tianmu.metal" encoding:NSUTF8StringEncoding error:&err];
    auto lib=[gpu newLibraryWithSource:src options:nil error:&err];
    if(err)NSLog(@"%@",err);if(!lib)return 1;
    auto mainps=pipeline(lib,@"journey"), finalps=pipeline(lib,@"develop");
    if(argc==1)return 0;
    const int H=atoi(argv[1]),W=H*21/10;const int samples=atoi(argv[2]);bool raw=strcmp(argv[3],"film")==0;
    fprintf(stderr,"Rendering %dx%d %d sample(s) per frame\n",W,H,samples);
    auto img=surface(W,H,MTLPixelFormatRGBA16Float,true);
    auto out=surface(W,H,MTLPixelFormatRGBA8Unorm,false);
    auto mist=fractals();
    id<MTLTexture> texs[]={loadTex("assets/storm.png"),loadTex("assets/realm.png"),loadTex("assets/sky.png"),
        loadTex("assets/hero.png"),loadTex("assets/cliff.png"),loadTex("assets/isle.png"),loadTex("bolt/bolt.png"),
        loadTex("crane/%04d.png",48),mist,loadTex("assets/spire.png"),loadTex("heroFlight/%04d.png",96)};
    vector<unsigned char> bytes(W*H*4);
    vector<int> frames;
    if(raw){for(int i=argc>4?atoi(argv[4]):0;i<(argc>5?atoi(argv[5]):360);i++)frames.push_back(i);}
    else for(int k=3;k<argc;k++)frames.push_back(atoi(argv[k]));
    double start=NSDate.timeIntervalSinceReferenceDate;
    for(int frame:frames) @autoreleasepool {
        auto cmd=[cmds commandBuffer];
        int n=(samples>0?samples:((frame<96)?5:(frame<121)?14:(frame<192)?6:(frame<205)?10:(frame<236)?19:(frame<279)?8:(frame<343)?15:10));
        Params p={W,H,frame,0,n,0,0,0};
        for(int i=0;i<n;i++) {
            p.sampleIdx=i;p.t=fmax(0,(frame+((i+.5f)/n-.5f)*(frame>=242?.196f:.414f))/24.0f);p.seed=frame*32+i;
            auto enc=[cmd computeCommandEncoder];[enc setComputePipelineState:mainps];
            [enc setTexture:img atIndex:0];int idx=1;for(auto tex:texs)[enc setTexture:tex atIndex:idx++];
            [enc setBytes:&p length:sizeof(p) atIndex:0];dispatch(enc,W,H);
        }
        mips(img,cmd);
        auto enc=[cmd computeCommandEncoder];[enc setComputePipelineState:finalps];[enc setTexture:img atIndex:0];[enc setTexture:out atIndex:1];
        [enc setBytes:&p length:sizeof(p) atIndex:0];dispatch(enc,W,H);
        [cmd commit];[cmd waitUntilCompleted];
        if(cmd.error){NSLog(@"%@",cmd.error);return 1;}
        [out getBytes:bytes.data() bytesPerRow:4*W fromRegion:MTLRegionMake2D(0,0,W,H) mipmapLevel:0];
        if(raw) {
            if(fwrite(bytes.data(),1,bytes.size(),stdout)!=bytes.size())return 2;
        } else {
            png_image im{};im.version=PNG_IMAGE_VERSION;im.width=W;im.height=H;im.format=PNG_FORMAT_RGBA;
            char fn[120];snprintf(fn,sizeof(fn),"previews/%03d.png",frame);png_image_write_to_file(&im,fn,0,bytes.data(),0,NULL);
        }
        if(!raw||frame%12==0||frame==359)fprintf(stderr,"Frame %d / 359  %.2fs\n",frame,NSDate.timeIntervalSinceReferenceDate-start);
    }
    return 0;
}}
