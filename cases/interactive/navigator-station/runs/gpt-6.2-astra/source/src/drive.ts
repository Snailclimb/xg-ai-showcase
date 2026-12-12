import * as T from 'three';
// A recessed plasma disc in the black throat. The existing metal lip remains
// visible at peak thrust, and changing incidence reveals the nozzle depth.
export function combustion(part:T.Group){
 const uni={power:{value:0},clock:{value:0}};
 const disc=new T.Mesh(new T.CircleGeometry(.53,72),new T.ShaderMaterial({uniforms:uni,vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
 varying vec2 v;uniform float power,clock;void main(){float r=length(v),a=atan(v.y,v.x);
 float swirl=.5+.5*sin(15.*a-19.*r+clock*3.7);float ridges=pow(.5+.5*cos(r*34.-clock*2.5),3.);
 float inside=(1.-smoothstep(.78,1.,r));vec3 low=vec3(.025,.044,.059)+vec3(.018,.054,.071)*ridges;
 vec3 hot=mix(vec3(.035,.31,.52),vec3(.62,.85,.94),.84*(1.-r)+.15*swirl+.12*ridges);
 gl_FragColor=vec4(low+hot*power*inside*.90+vec3(.18,.55,.73)*power*exp(-abs(r-.84)*27.),1.);}`}));
 disc.rotation.y=Math.PI/2;disc.position.x=12.527;part.add(disc);
 const lamp=new T.PointLight(0x9aeaff,0,9);lamp.position.set(13.35,.1,.2);part.add(lamp);
 return (power:number,t:number)=>{uni.power.value=power;uni.clock.value=t;lamp.intensity=power*5}
}
