import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { station,partNames } from './station';
import { sky } from './sky';
import { Sound } from './sound';
import {burn,burnCue,beatNames,beatText,beatEn,ramp,strike} from './ignition';
import {combustion} from './drive';
import {assemblySelection,captions} from './assembly';
import {shots,indexOfShot} from './inspection';
import './style.css';
const $=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const renderer=new T.WebGLRenderer({canvas:$<HTMLCanvasElement>('space'),antialias:true,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.autoClear=false;renderer.info.autoReset=false;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.96;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.035,1200),control=new OrbitControls(camera,renderer.domElement);
control.enableDamping=false;control.minDistance=1.55;control.maxDistance=105;
const pm=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),envmap=pm.fromScene(room,.025);
scene.environment=envmap.texture;scene.environmentIntensity=.35;room.dispose();pm.dispose();
const hemi=new T.HemisphereLight(0xc9d8e8,0x3b3845,.63);scene.add(hemi);
const key=new T.DirectionalLight(0xffe1bc,2.1),rim=new T.DirectionalLight(0xd0e9ff,2.05),fill=new T.DirectionalLight(0xb2c8da,.40);key.position.set(-9,13,8);rim.position.set(7,5,-9);fill.position.set(-12,-5,4);scene.add(key,rim,fill);key.castShadow=true;key.shadow.mapSize.set(2048,2048);Object.assign(key.shadow.camera,{left:-25,right:25,top:16,bottom:-16,near:.2,far:85});key.position.multiplyScalar(2.3);key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.018;key.shadow.bias=-.00024;
const st=station();scene.add(st.root);st.root.rotation.z=.065;st.root.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true}});
function glow(color:number){let c=document.createElement('canvas');c.width=c.height=128;let x=c.getContext('2d')!,g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,.92)');g.addColorStop(.14,'rgba(255,255,255,.61)');g.addColorStop(.4,'rgba(255,255,255,.14)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),color,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}))}
const eyeGlow=glow(0xff3622),driveGlow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:eyeGlow.material.map,color:0x91dafa,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));driveGlow.rotation.y=Math.PI/2;eyeGlow.position.set(-12.441,.005,0);st.parts[0].add(eyeGlow);driveGlow.position.set(12.56,0,0);st.parts[7].add(driveGlow);
const plume=new T.Mesh(new T.ConeGeometry(.77,2.7,32,1,true),new T.ShaderMaterial({vertexShader:'varying vec2 v;varying vec3 n,eye; void main(){v=uv;vec4 mv=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;eye=-mv.xyz;gl_Position=projectionMatrix*mv;}',fragmentShader:'varying vec2 v;varying vec3 n,eye; uniform float gain;uniform float time;void main(){float y=v.y;float f=.5+.5*sin(v.x*75.4+y*14.-time*4.);float knots=pow(.5+.5*cos(y*27.-time*2.2),3.);float a=pow(1.-y,1.4)*(.17+.40*f*f+.43*knots)*smoothstep(0.,.12,y);gl_FragColor=vec4(mix(vec3(.18,.63,.94),vec3(.80,.97,1.),(1.-y)*(.43+.46*knots)),gain*a*smoothstep(.015,.46,abs(dot(normalize(n),normalize(eye)))));}',uniforms:{gain:{value:.23},time:{value:0}},side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));plume.rotation.z=-Math.PI/2;st.parts[7].add(plume);
const updateDrive=combustion(st.parts[7]);
const alert=new T.PointLight(0xff3019,0,13);alert.position.set(-5,2,2);st.root.add(alert);
const bg=sky(renderer),sound=new Sound(),pickPart=assemblySelection(st.parts,camera,renderer.domElement);
const moods=[['木星洛希极限','JOVIAN ROCHE LIMIT'],['领航低轨极光','LOW ORBIT AURORA'],['太阳氦闪警报','SOLAR FLASH ALERT']];
const icon=(path:string)=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>';
const symbols=['<ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-30 12 12)"/><circle cx="12" cy="12" r="3"/>','<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/><circle cx="12" cy="12" r="3"/>','<circle cx="12" cy="12" r="7"/><path d="M3 17q4 3 12-3t6-6"/>','<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>'];
const nav=$('nav');['全景','特写','氛围','拆解'].forEach((s,i)=>{let b=document.createElement('button');b.innerHTML=icon(symbols[i])+s+'<kbd>'+(i+1)+'</kbd>';b.title=s+' ('+(i+1)+')';b.onclick=()=>action(String(i+1));nav.append(b)});
$('hide').innerHTML=icon('<path d="M2 12s3-6 10-6 10 6 10 6-3 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>');
function audioUI(){$('audio').innerHTML=icon('<path d="M3 9h4l5-4v14l-5-4H3z"/>'+(sound.enabled?'<path d="M15 8q4 4 0 8m3-11q7 7 0 14"/>':'<path d="m16 9 5 6m0-6-5 6"/>'));$('audio').setAttribute('aria-pressed',String(sound.enabled))}
type Mode='panorama'|'closeup'|'exploded';
let env=0,time=0,mode:Mode='panorama',paused=false,manual=false,hidden=false,start=0,igniteAt=-100,exp=0,fromExp=0,expStart=-10,focus='',last=performance.now(),inTransition=false;
let pos0=V(),look0=V(),transTime=0,gesturing=false;
let uiStamp='',oldClock='',oldPhase='';
const shotIndex=()=>focus?Math.max(0,indexOfShot(focus)):Math.floor((((time-start)%40)+40)%40/10);
const shotButtons=shots.map((shot,i)=>{const b=document.createElement('button');b.textContent=shot.label;b.onclick=()=>jumpShot(i,true);$('shotChoices').append(b);return b});
function jumpShot(index:number,hold:boolean){
 setMode('closeup');start=time-index*10;focus=hold?shots[index].id:'';paint()
}
function statusUI(){
 const stage=burnCue(ignition()).stage,j=shotIndex(),stamp=[mode,manual,focus,j,stage].join('-');if(stamp===uiStamp)return;uiStamp=stamp;
 const seq=stage>=0;document.body.classList.toggle('igniting',seq);$('sequence').hidden=!seq;if(seq){$('seqCaption').textContent=beatText[stage];document.querySelectorAll('.seq-steps span').forEach((el,i)=>{el.classList.toggle('now',i===stage);el.classList.toggle('done',i<stage)})}const close=mode==='closeup';document.body.classList.toggle('inspection-mode',close);$('inspection').hidden=!close;
 $('camLabel').textContent=seq&&!manual?beatEn[stage]:manual?'FREE CAM':close?shots[j].en:mode==='exploded'?'ASSEMBLY CAM':'ORBIT CAM';
 $('shotCount').textContent='0'+(j+1)+' / 04';$('shotState').textContent=manual?'自由观察':focus?'镜头已锁定':'自动巡览';
 shotButtons.forEach((b,i)=>{b.setAttribute('aria-pressed',String(i===j))});
 $('tips').textContent=seq?'点火记录　·　Esc 结束放映　·　H 隐藏展签':mode==='exploded'?'点选部件　·　← → 切换　·　Esc 取消':manual?'自由观察　·　按 1 恢复全景环绕':close?'按 2 切到下一镜　·　点击镜头名可持续观察':'拖动旋转　·　滚轮缩放　·　右拖平移';
}

const smooth=(x:number)=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
function setEnv(i:number){env=(i%3+3)%3;$('sceneName').textContent=moods[env][0];$('sceneEn').textContent=moods[env][1];$('idx').textContent='0'+(env+1)+' / 03';document.querySelectorAll('.ticks i').forEach((x,j)=>x.classList.toggle('on',env===j));key.color.set([0xffd7ae,0xb7dbff,0xffa074][env]);rim.color.set([0xcde7ff,0x9ce6ff,0xffcb9a][env]);}
function setMode(m:Mode,animate=true){if(document.activeElement instanceof HTMLElement&&document.activeElement.matches('.tag'))document.activeElement.blur();selectPart(-1);tagLayout=[];pos0.copy(camera.position);look0.copy(control.target);transTime=time;inTransition=animate;fromExp=exp;expStart=animate?time:time-4;mode=m;start=time;focus='';manual=false;document.body.classList.toggle('exploded',m==='exploded');[...nav.children].forEach((x,i)=>{let on=i===(m==='panorama'?0:m==='closeup'?1:3);x.classList.toggle('active',on);if(i!==2)x.setAttribute('aria-pressed',String(on))});}
function hide(v:boolean){hidden=v;document.body.classList.toggle('hidden',v);$('restore').hidden=!v}
function cancelIgnition(){igniteAt=-100;sound.stopIgnition()}
function action(k:string){if(['1','2','3','4'].includes(k)&&ignition()>=0)cancelIgnition();if(k==='1')setMode('panorama');if(k==='2'){if(mode==='closeup')jumpShot((shotIndex()+1)%shots.length,false);else setMode('closeup')}if(k==='3'){setEnv(env+1);igniteAt=-100}if(k==='4')setMode(mode==='exploded'?'panorama':'exploded');if(k===' '&&ignition()<0){setEnv(0);setMode('panorama',false);igniteAt=time;sound.ignition()}if(k==='m')void sound.toggle().then(audioUI);if(k==='h')hide(!hidden);paint()}
$('ignite').onclick=()=>action(' ');$('audio').onclick=()=>action('m');$('hide').onclick=()=>action('h');$('restore').onclick=()=>action('h');
addEventListener('keydown',e=>{if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;let k=e.key.toLowerCase();if(k==='escape'&&ignition()>=0){e.preventDefault();cancelIgnition();setMode('panorama');paint();return}if(mode==='exploded'&&!hidden&&['escape','arrowleft','arrowright'].includes(k)){e.preventDefault();let n=pickPart.active;selectPart(k==='escape'?-1:n<0?(k==='arrowleft'?7:0):(n+(k==='arrowleft'?7:1))%8);if((e.target as Element)?.closest('.tag')&&pickPart.active>=0)tags[pickPart.active].focus({preventScroll:true});paint();return}if(['1','2','3','4',' ','m','h'].includes(k)){e.preventDefault();action(k)}});
control.addEventListener('start',()=>{gesturing=true});
control.addEventListener('end',()=>{gesturing=false});
control.addEventListener('change',()=>{if(gesturing){manual=true;inTransition=false;statusUI()}});
const world=(v:T.Vector3)=>v.applyMatrix4(st.root.matrixWorld);
function closePose(name:string){
 let p:T.Vector3,a:T.Vector3;
 if(name==='moss'){p=V(-16.2,1.23,2.03);a=V(-11.65,0,0)}
 else if(name==='fuel'){p=V(-10.3,3.7,4.6);a=V(-6.6,.12,.42)}
 else if(name==='shuttle'){let v=st.shipPose(7,time);a=v.clone();p=v.clone().add(V(-2.10,1.25,1.20))}
 else {let angle=time*.063+.61;a=V(-3.65,5.45*Math.cos(angle),5.45*Math.sin(angle));p=a.clone().add(V(-5.4,2.45*Math.cos(angle),2.45*Math.sin(angle)))}
 return [world(p),world(a)]
}
function cameraStep(){
 if(manual||gesturing)return;
 const t=time-start;let p:T.Vector3,a:T.Vector3;const fit=Math.max(1,1.65/camera.aspect);
 if(mode==='closeup'){let names=['windows','shuttle','fuel','moss'],slot=((t%40)+40)%40,j=Math.floor(slot/10);[p,a]=closePose(focus||names[j]);if(!focus){let [p2,a2]=closePose(names[(j+1)%4]),f=smooth((slot%10-6)/4);p.lerp(p2,f);p.addScaledVector(V(-1.2,4.4,5.2),Math.sin(f*Math.PI));p.z+=.21*Math.sin(slot*2*Math.PI/10);a.lerp(a2,f)}}
 else if(mode==='exploded'){a=V(-.35,-1.4,0);p=V(-15.5,12.5,57).multiplyScalar(fit*(innerWidth>760&&innerWidth<=1100?1.09:1))}
 else{let phase=-.58+t*.012;a=V(.0,-.14,0);p=V(Math.sin(phase)*33.5,9.3+1.4*Math.sin(t*.047),Math.cos(phase)*33.5).multiplyScalar(fit)}
 const age=ignition();
 if(age>=0&&mode==='panorama'){
  const nearFit=Math.max(1,1.14/camera.aspect);
  if(age<burn.engine){a=world(V(-11.92,-.04,.08));p=world(V(-16.45+.34*ramp(.1,2.6,age),1.18,2.10));p.sub(a).multiplyScalar(nearFit).add(a)}
  else if(age<burn.wide){const power=burnCue(age).power;a=world(V(12.88+.55*power,0,0));p=world(V(18.3+.68*power,2.28,5.42+.76*power));p.sub(a).multiplyScalar(nearFit).add(a)}
  else {const back=ramp(burn.return,burn.end,age),target=V(15.4,.4,0),wide=target.clone().addScaledVector(V(29.5,10.2,34.4),Math.max(1,1.55/camera.aspect));
   p=wide.lerp(p,back);a=target.lerp(a,back)}
 }
 if(inTransition){let f=smooth((time-transTime)/1.35);const u=pos0.clone().sub(look0),v=p.clone().sub(a),r0=u.length(),r1=v.length();a=look0.clone().lerp(a,f);
 if(r0>.01&&r1>.01){u.normalize();v.normalize();const turn=new T.Quaternion().setFromUnitVectors(u,v);u.applyQuaternion(new T.Quaternion().slerp(turn,f));p=a.clone().addScaledVector(u,T.MathUtils.lerp(r0,r1,f))}
 else p=pos0.clone().lerp(p,f);if(f>=1)inTransition=false}
 camera.position.copy(p);control.target.copy(a);control.update()
}
const anchors=[V(-11.6,.5,0),V(-3.65,5.3,0),V(.88,3.85,0),V(-6.6,0,1),V(3.35,1.3,1.3),V(7.2,0,4.5),V(10.65,2.65,.6),V(12.48,0,0)];
const tags=partNames.map(([cn,en],i)=>{let d=document.createElement('button');d.className='tag';d.type='button';d.setAttribute('aria-pressed','false');d.setAttribute('aria-controls','partInfo');d.setAttribute('aria-label',cn);d.title='查看'+cn;d.onclick=()=>{selectPart(i===pickPart.active?-1:i);paint()};d.innerHTML='<i>0'+(i+1)+'</i><b>'+cn+'</b><small>'+en+'</small>';$('tags').append(d);return d});
const svgNS='http://www.w3.org/2000/svg';const leaders=partNames.map(()=>{let p=document.createElementNS(svgNS,'path'),c=document.createElementNS(svgNS,'circle');c.setAttribute('r','2.4');$('leaders').append(p,c);return [p,c]});
function selectPart(i:number){
 if(i===pickPart.active)return;pickPart.select(i);tagLayout=[];
 document.body.classList.toggle('has-selection',i>=0);
 tags.forEach((tag,j)=>{tag.setAttribute('aria-pressed',String(j===i));leaders[j].forEach(el=>el.classList.toggle('tracked',j===i))});
 $('partHeading').textContent=i<0?'空间站结构拆解':partNames[i][0];$('partIndex').textContent=i<0?'00 / 08':'0'+(i+1)+' / 08';
 $('partDescription').textContent=i<0?'点击模型或两侧标注，查看八个分系统。':captions[i]
}
let press:{id:number,x:number,y:number,dragged:boolean}|null=null;
const surface=renderer.domElement,canPick=()=>mode==='exploded'&&!hidden;
surface.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0||!canPick()){press=null;return}press={id:e.pointerId,x:e.clientX,y:e.clientY,dragged:false}});
surface.addEventListener('pointermove',e=>{if(press&&press.id===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>4)press.dragged=true});
surface.addEventListener('pointercancel',()=>{press=null});
surface.addEventListener('pointerup',e=>{const p=press;press=null;if(!canPick()||!p||p.dragged||p.id!==e.pointerId||Math.hypot(e.clientX-p.x,e.clientY-p.y)>4)return;
 const hit=pickPart.pick(e.clientX,e.clientY);selectPart(hit);paint()
});
function project(v:T.Vector3){v.project(camera);return {x:(v.x+1)*innerWidth*.5,y:(1-v.y)*innerHeight*.5,z:v.z}}
let tagLayout:{side:number,x:number,y:number,w:number,h:number,row:number}[]=[];
function labels(){let show=mode==='exploded'&&!hidden;$('tags').style.display=$('leaders').style.display=show?'block':'none';if(!show)return;
 if(!tagLayout.length){
 const pad=parseFloat(getComputedStyle($('title')).left),top=Math.max($('atmo').getBoundingClientRect().bottom,$('partInfo').getBoundingClientRect().bottom)+14,bottom=document.querySelector('footer')!.getBoundingClientRect().top-12;
 for(let side=0;side<2;side++){const ids=side?[6,5,4,7]:[1,2,0,3];ids.forEach((i,j)=>{const d=tags[i],w=d.offsetWidth,h=d.offsetHeight,y=innerWidth<=760?(j<2?top+j*(h+6):bottom-(4-j)*h-(3-j)*6):top+j*(bottom-top-h)/3,x=side?innerWidth-pad-w:pad;
 tagLayout[i]={side,x,y,w,h,row:j};d.style.left=x+'px';d.style.top=y+'px'})}}
 anchors.forEach((anchor,i)=>{const p=project(world(anchor.clone().add(st.parts[i].position))),g=tagLayout[i],sx=g.side?g.x:g.x+g.w,sy=g.y+g.h/2;
 leaders[i][0].setAttribute('d','M'+sx+' '+sy+' H'+(sx+(g.side?-1:1)*(18+g.row*4))+' L'+p.x+' '+p.y);leaders[i][1].setAttribute('cx',String(p.x));leaders[i][1].setAttribute('cy',String(p.y))})}
function ignition(){let t=time-igniteAt;return t>=0&&t<burn.end?t:-1}
function paint(){
 syncViewport();const ig=ignition();exp=T.MathUtils.lerp(fromExp,mode==='exploded'?1:0,smooth((time-expStart)/1.8));st.move(time,exp,ig,env);pickPart.update();st.root.updateMatrixWorld(true);cameraStep();camera.updateMatrixWorld();
 const cue=burnCue(ig),boost=cue.power;updateDrive(boost,time);
 eyeGlow.scale.setScalar(cue.stage===0?.23+.79*cue.pulse:.41+.08*Math.sin(time*2.4));eyeGlow.material.opacity=cue.stage===0?.16+.73*cue.pulse:.48;
 driveGlow.scale.setScalar(1.25+1.75*boost);driveGlow.material.opacity=.06+.20*boost;
 let scale=.43+1.04*boost;plume.scale.y=scale;plume.position.x=12.52+1.35*scale;plume.material.uniforms.gain.value=.23+.60*boost;plume.material.uniforms.time.value=time;alert.intensity=env===2?4+4*Math.sin(time*5):0;
 renderer.info.reset();const nozzle=project(driveGlow.getWorldPosition(V()));const ahead=project(st.parts[7].localToWorld(V(14.5,0,0))),slope=-(ahead.y-nozzle.y)/((ahead.x-nozzle.x)||1)*camera.aspect;bg(env,time,ig,nozzle.x/innerWidth,1-nozzle.y/innerHeight,slope);renderer.render(scene,camera);statusUI();labels();
 const clock=new Date((time%86400)*1000).toISOString().slice(11,19);if(oldClock!==clock){$('timecode').textContent='T+ '+clock;oldClock=clock}
 const phase=ig<0?'点燃木星':beatNames[cue.stage];if(ig>=0){const elapsed='T + '+ig.toFixed(1)+' s';if($('seqAge').textContent!==elapsed)$('seqAge').textContent=elapsed}
 if(oldPhase!==phase){const button=$<HTMLButtonElement>('ignite');button.querySelector('span')!.textContent=phase;button.setAttribute('aria-disabled',String(ig>=0));button.title=ig>=0?'点火进行中，序列结束后可重播':'启动木星点火序列（空格）';oldPhase=phase}
 $('ignite').style.setProperty('--burn',String(ig<0?0:ig/burn.end));

}
const rect=(e:Element)=>{let r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}};
const overlap=(a:ReturnType<typeof rect>,b:ReturnType<typeof rect>)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
function screenBounds(group:T.Group){
 const lo=V(Infinity,Infinity,Infinity),hi=V(-Infinity,-Infinity,-Infinity),pt=V(),inst=new T.Matrix4(),wm=new T.Matrix4();
 group.traverse(o=>{if(!(o instanceof T.InstancedMesh))return;const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();const b=g.boundingBox!;for(let i=0;i<o.count;i++){o.getMatrixAt(i,inst);wm.multiplyMatrices(o.matrixWorld,inst);for(let j=0;j<8;j++){pt.set(j&1?b.max.x:b.min.x,j&2?b.max.y:b.min.y,j&4?b.max.z:b.min.z).applyMatrix4(wm).project(camera);lo.min(pt);hi.max(pt)}}});
 return {x:(lo.x+1)*innerWidth*.5,y:(1-hi.y)*innerHeight*.5,w:(hi.x-lo.x)*innerWidth*.5,h:(hi.y-lo.y)*innerHeight*.5}
}
function metrics(){
 const cards=mode==='exploded'&&!hidden?tags.map(rect):[],ui=[mode==='exploded'?'partInfo':'title','atmo','nav','ignite','footnote'].map(x=>rect($(x))).concat([rect(document.querySelector('header')!)]);
 const bounds=st.parts.map(screenBounds);
 const gl=renderer.getContext(),dbg=gl.getExtension('WEBGL_debug_renderer_info');
 return {time,mode,selectedPart:pickPart.active,environment:env,subject:mode==='closeup'?shots[shotIndex()].id:null,manualCamera:manual,paused,explosion:exp,ignitionTime:ignition(),ignitionCue:{...burnCue(ignition()),eyeScreen:project(eyeGlow.getWorldPosition(V())),nozzleScreen:project(driveGlow.getWorldPosition(V())),impactScreen:{x:innerWidth*strike.x,y:innerHeight*(1-strike.y)}},camera:{position:camera.position.toArray(),target:control.target.toArray(),fov:camera.fov},viewport:[innerWidth,innerHeight],renderer:dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,fleetBoundingSphereGapKm:st.fleetGap(time)*.1,ships:st.ships.length,lifts:st.lifts.length,rotationRadians:[st.parts[1].rotation.x,st.parts[2].rotation.x],ringAxialBounds:st.ringBounds,ringAxialGapKm:(st.ringBounds[1][0]+st.parts[2].position.x-st.ringBounds[0][1]-st.parts[1].position.x)*.1,
 componentBounds:bounds,componentBoundsType:"conservative projected instance boxes",
 labels:{modelBoxIntersections:cards.reduce((n,a)=>n+bounds.filter(b=>overlap(a,b)).length,0),count:cards.length,left:cards.filter(r=>r.x<innerWidth/2).length,right:cards.filter(r=>r.x>innerWidth/2).length,overlaps:cards.reduce((n,a,i)=>n+cards.slice(i+1).filter(b=>overlap(a,b)).length,0),outside:cards.filter(a=>a.x<0||a.y<0||a.x+a.w>innerWidth+.1||a.y+a.h>innerHeight+.1).length,uiOverlaps:cards.reduce((n,a)=>n+ui.filter(b=>overlap(a,b)).length,0),boxes:cards},uiHidden:hidden,audioEnabled:sound.enabled};
}
Object.assign(window,{
 __setDioramaState(s:{time?:number,mode?:Mode,environment?:number|string,focus?:string,paused?:boolean,modeTime?:number,ignitionTime?:number,uiHidden?:boolean,selectedPart?:number}={}){time=s.time??time;paused=s.paused??true;const names=['jupiter','aurora','solar'];if(s.environment!==undefined){let n=typeof s.environment==='number'?s.environment:names.indexOf(s.environment);if(Number.isInteger(n)&&n>=0&&n<3)setEnv(n)}if(s.mode){setMode(s.mode,false);start=time-(s.modeTime??0)}if(s.focus)focus=s.focus;if(mode==='exploded'&&Number.isInteger(s.selectedPart)&&s.selectedPart!>=-1&&s.selectedPart!<8)selectPart(s.selectedPart!);if(s.ignitionTime!==undefined)igniteAt=s.ignitionTime<0?-100:time-s.ignitionTime;if(s.uiHidden!==undefined)hide(s.uiHidden);last=performance.now();paint();return metrics()},
 __advanceSimulation(seconds=1/60){paused=true;time+=seconds;paint();return metrics()},
 __setCameraPose(s:{position:number[],target:number[],fov?:number}){manual=true;inTransition=false;camera.position.fromArray(s.position);control.target.fromArray(s.target);camera.fov=s.fov??32;camera.updateProjectionMatrix();control.update();paint();return metrics()},
 __getDioramaMetrics:metrics});
let viewportW=0,viewportH=0;
function syncViewport(){const w=innerWidth,h=innerHeight;if(w===viewportW&&h===viewportH)return;
 viewportW=w;viewportH=h;tagLayout=[];renderer.setSize(w,h,false);camera.aspect=w/h;control.maxDistance=105*Math.max(1,1.65/camera.aspect);camera.updateProjectionMatrix()}
function resize(){paint()}
audioUI();setEnv(0);setMode('panorama',false);resize();addEventListener('resize',resize);control.addEventListener('change',()=>{if(paused&&manual)requestAnimationFrame(paint)});
function tick(now:number){if(!paused){const dt=Math.max(0,(now-last)/1000);time+=ignition()>=0?dt:Math.min(.09,dt);paint()}last=now;requestAnimationFrame(tick)}requestAnimationFrame(tick);
