import * as T from 'three'

// Operate in the same display space as the procedural sky. Prefilter the
// resolved image once at half resolution and diffuse highlights over two radii.
export function lens(renderer:T.WebGLRenderer){
 const size=new T.Vector2()
 const scene=new T.Scene(),camera=new T.Camera()
 let copy=new T.FramebufferTexture(1,1)
 const blur=new T.WebGLRenderTarget(1,1,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
 const uniforms={screenMap:{value:copy},spread:{value:blur.texture},texel:{value:new T.Vector2()}}
 const pass=(fragmentShader:string)=>new T.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:'varying vec2 p;uniform sampler2D screenMap,spread;uniform vec2 texel;'+fragmentShader
 })
 const prefilter=pass(`
  vec3 extract(vec2 uv){
   vec3 c=texture2D(screenMap,uv).rgb;
   float l=max(c.r,max(c.g,c.b));
   float k=smoothstep(.785,.997,l)*(.38+.62*smoothstep(.14,.68,l-min(c.r,min(c.g,c.b))));
   return c*c*k;
  }
  void main(){
   vec2 d=texel*.5;
   gl_FragColor=vec4(.25*(extract(p+d)+extract(p-d)+extract(p+vec2(d.x,-d.y))+extract(p+vec2(-d.x,d.y))),1.);
  }`)
 const composite=pass(`
  vec3 scatter(float lod){
   vec2 h=texel*exp2(lod);
   return .25*(textureLod(spread,p+h,lod).rgb+textureLod(spread,p-h,lod).rgb+
     textureLod(spread,p+vec2(h.x,-h.y),lod).rgb+textureLod(spread,p+vec2(-h.x,h.y),lod).rgb);
  }
  void main(){
   vec3 c=texture2D(screenMap,p).rgb;
   float density=clamp(log2(1./(810.*texel.y)),-.5,1.5);
   vec3 glow=scatter(1.18+density)*.42+scatter(3.27+density)*.36;
   c+=(1.-c)*glow;
   gl_FragColor=vec4(c,1.);
  }`)
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),prefilter)
 quad.frustumCulled=false;scene.add(quad)
 return ()=>{
  renderer.getDrawingBufferSize(size)
  if(size.x!==copy.image.width||size.y!==copy.image.height){
   copy.dispose();copy=new T.FramebufferTexture(size.x,size.y)
   uniforms.screenMap.value=copy
   uniforms.texel.value.set(1/size.x,1/size.y)
   blur.setSize(Math.max(1,Math.floor(size.x/2)),Math.max(1,Math.floor(size.y/2)))
  }
  renderer.copyFramebufferToTexture(copy)
  quad.material=prefilter;renderer.setRenderTarget(blur);renderer.render(scene,camera)
  quad.material=composite;renderer.setRenderTarget(null);renderer.render(scene,camera)
 }
}
