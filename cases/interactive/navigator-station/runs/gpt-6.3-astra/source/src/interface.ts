import {cuts,burnDuration} from './score'
import * as T from 'three'
export const el=(id:string)=>document.getElementById(id)!
const icon=(s:string)=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+s+'</svg>'
const icons=[
 '<ellipse cx="12" cy="12" rx="11" ry="4.5" transform="rotate(-32 12 12)"/><circle cx="12" cy="12" r="3.2"/>',
 '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/><circle cx="12" cy="12" r="3.5"/>',
 '<circle cx="12" cy="12" r="7.5"/><path d="M4.5 12Q-2 22 12 15T20 9"/><path d="M18 1v4m-2-2h4"/>',
 '<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
 '<path d="M13 2c1.2 5-2.3 7.4-4.1 9.2-1.4-1.2-1.9-2.5-1.8-4.1C4.8 10 4 12.1 4 14.5a8 8 0 1 0 16 0C20 9 16.6 5 13 2Z"/><path d="M9 20c-1-3.2 2.3-5.3 3.8-7.7 1.7 2.3 3.2 4.7 2.2 7.7"/>'
]
const lensNames=['旋转舷窗','穿梭机','燃料球','MOSS 红眼']
export const shots=['windows','shuttle','fuel','moss']
const scenes=['木星洛希极限','领航低轨极光','太阳氦闪警报']
const stages=['MOSS 红眼急闪','聚变喷口增亮','光束沿气流推进','金色冲击波扩张']
const glyphs=['<path d="M5 13Q19 22 50 15M6 20Q24 29 50 22M6 31Q27 39 50 32M6 39Q30 45 50 37"/><ellipse cx="34" cy="31" rx="6" ry="2.4"/>','<ellipse cx="28" cy="28" rx="10" ry="20"/><path d="M28 8v40M7 28h42M9 18h38M9 38h38"/>','<circle cx="28" cy="28" r="12"/><path d="M28 9v5m0 28v6M9 28h5m28 0h6M14 14l4 4m19 19 5 5M14 42l4-4m20-20 5-5"/>']
export const modules=[
 ['指令舱','COMMAND','MOSS 550W 位于指令舱前端。红色镜头在收到点火指令后连续闪动三次。'],
 ['外重力环','HABITAT','暖色舷窗沿居住舱排列，六台电梯沿辐条在轮毂与外环之间往返。'],
 ['内休眠环','CRYOGENICS','冰蓝色休眠舱沿内环分布，与居住环共轴反向旋转。'],
 ['主桁架与燃料舱','TRUSS & FUEL','钛合金桁架支撑中央舱体，金色隔热箔包覆前段的球形燃料舱。'],
 ['四向停泊舱','DOCKING','四个对接口面向不同方向，穿梭机与拖船沿四条弧线进出港。'],
 ['太阳能帆板','SOLAR ARRAY','四对深蓝色帆板向主轴两侧展开，板面分布着成排的光伏电池。'],
 ['散热翼','RADIATORS','六片散热翼围绕聚变装置布置，氦闪警报期间，翼面温度升高。'],
 ['聚变推进器','FUSION','尾部喷口从暗青色逐渐升至青白色，点火后喷流向木星方向延伸。']
]
export type Mode='panorama'|'closeup'|'exploded'
export type HUDState={mode:Mode,env:number,t:number,age:number,stage:number,held:boolean,reveal:number,manual:boolean,hidden:boolean,sound:boolean,lens:number,locked:boolean,selection:number}
export const rect=(e:Element)=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}}
export type Box=ReturnType<typeof rect>
export const overlap=(a:Box,b:Box)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y
export function ui(action:(key:string)=>void,select:(i:number)=>void,jump:(i:number)=>void){
 const buttons=['全景','特写','氛围','拆解','点燃木星'].map((title,i)=>{
  const key=i===4?' ':String(i+1),b=document.createElement('button')
  b.className='tool';b.title=title+' ('+(i===4?'Space':key)+')';b.setAttribute('aria-label',title)
  b.innerHTML=icon(icons[i])+'<span>'+title+'</span><kbd>'+(i===4?'SPACE':key)+'</kbd>'
  if(i===4)b.id='ignite';b.onclick=()=>action(key);el('commands').append(b);return b
 })
 el('environment').onclick=()=>action('3')
 el('visibility').innerHTML=icon('<path d="M2 12S5 5 12 5s10 7 10 7-3 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>')+'<kbd>H</kbd>'
 el('full').innerHTML=icon('<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>')
 el('full').onclick=()=>{if(document.fullscreenElement)void document.exitFullscreen();else void document.documentElement.requestFullscreen().catch(()=>{})}
 el('visibility').onclick=el('show').onclick=()=>action('h')
 el('audio').onclick=()=>action('m')
 const lensBtns=lensNames.map((s,i)=>{const b=document.createElement('button');b.textContent=s;b.onclick=()=>jump(i);return b})
 const control=(name:string,actionKey:string,label:string)=>{
  const b=document.createElement('button')
  b.type='button';b.title=label;b.setAttribute('aria-label',label)
  b.innerHTML=name;b.onclick=()=>action(actionKey)
  return b
 }
 const tour=control('巡览','tour','恢复自动巡览')
 const reset=control('复位视角','reset','复位拆解视角')
 reset.id='reset';el('inspector').append(reset)
 const exitBurn=control(icon('<path d="M5 5l14 14M19 5 5 19"/>'),'escape','退出点火')
 exitBurn.id='exitBurn';el('inspector').append(exitBurn)
 const phases=['红眼','喷口','光束','冲击波'].map((name,i)=>{
  const b=control(name,['red','thrust','beam','shock'][i],'回看'+name)
  b.className='phase'
  return b
 })
 const tags=modules.map(([name,code],i)=>{
  const tag=document.createElement('button');tag.className='tag';tag.setAttribute('aria-label',name)
  tag.innerHTML='<i>0'+(i+1)+'</i><b>'+name+'</b><small>'+code+'</small>';tag.onclick=()=>select(i);el('labels').append(tag)
  const n='http://www.w3.org/2000/svg',line=document.createElementNS(n,'path'),dot=document.createElementNS(n,'circle');dot.setAttribute('r','3')
  el('lines').append(line,dot);return {tag,line,dot}
 })
 let hovered=-1
 function hover(id:number){
  if(id===hovered)return
  hovered=id
  el('sky').classList.toggle('pickable',id>=0)
  tags.forEach(({tag,line,dot},i)=>{
   for(const part of [tag,line,dot])part.classList.toggle('hovered',id===i)
  })
 }
 tags.forEach(({tag},i)=>{
  tag.onpointerenter=()=>hover(i)
  tag.onpointerleave=()=>hover(-1)
 })
 let safeArea:Box|undefined
 let last='',lastTick='',lastLayout='',locations:{x:number,y:number,dir:number}[]=[]
 function frame(s:HUDState,camera:T.PerspectiveCamera,pts:T.Vector3[]){
  const {t,mode,age,stage,env,selection:ix,manual,lens}=s,ex=mode==='exploded',close=mode==='closeup',burn=age>=0
  const ready=ex&&s.reveal>0
  const key=[mode,env,s.hidden,stage,s.held,ready,s.sound,close?lens:-1,s.locked,manual,ix].join(':')
  if(last!==key){
   if(!ready||s.hidden)hover(-1)
   last=key;el('hud').hidden=s.hidden;el('show').hidden=!s.hidden
   document.body.classList.toggle('exploded',ex);document.body.classList.toggle('detail',close||burn)
   el('labels').hidden=!ready;el('lines').style.display=ready?'':'none';
   reset.hidden=!(ex&&manual);exitBurn.hidden=!burn
   document.body.classList.toggle('ignition',burn)
   el('inspector').hidden=!ex&&!close&&!burn;el('readout').hidden=ex||close||burn
   el('number').textContent='0'+(env+1)+' / 03';el('weather').innerHTML=glyphs[env];el('envName').textContent=scenes[env]
   Array.from(el('segments').children).forEach((n,i)=>n.classList.toggle('lit',i===env))
   el('audio').innerHTML=icon('<path d="M3 9h4l5-4v14l-5-4H3z"/>'+(s.sound?'<path d="M15 8q4 4 0 8m3-11q7 7 0 14"/>':'<path d="m16 9 5 6m0-6-5 6"/>'))+'<kbd>M</kbd>'
   el('audio').classList.toggle('active',s.sound);el('audio').setAttribute('aria-pressed',String(s.sound))
   buttons.forEach((b,i)=>{const active=i===(burn?4:ex?3:close?1:0);b.classList.toggle('active',active);if(i!==2)b.setAttribute('aria-pressed',String(active))})
   const playLabel=burn?(s.held?'继续点火':'暂停点火'):'点燃木星'
   const play=buttons[4]
   play.querySelector('span')!.textContent=playLabel
   play.title=playLabel+' (Space)';play.setAttribute('aria-label',playLabel)
   play.querySelector('svg')!.innerHTML=burn?(s.held?'<path d="M7 4l13 8-13 8Z" fill="currentColor"/>':'<path d="M8 4v16M16 4v16" stroke-width="3.5"/>'):icons[4]
   el('help').textContent=burn?(s.held?'点击阶段查看关键帧　 ·　 空格继续　 ·　 Esc 退出':'点击阶段回看　 ·　 Esc 退出点火　 ·　 H 隐藏界面'):ex?'点击部件或标注　 ·　 ← → 切换　 ·　 Esc '+(ix>=0?'取消选择':manual?'复位视角':'返回全景'):close?(s.locked?'← → 切换镜头　 ·　 Esc 恢复巡览':'按 2 切换镜头　 ·　 点击镜头名称可锁定观察'):manual?'自由观察　 ·　 按 1 恢复全景环绕':'拖动旋转　 ·　 滚轮缩放　 ·　 右拖平移'
   el('cameraName').textContent=burn?(s.held?'点火已暂停':'木星点火'):manual?'自由观察':close?(s.locked?'镜头锁定':'特写巡览'):'全景环绕'
   el('camCode').textContent=burn?'IGNITION':manual?'FREE CAM':close?'CAM 0'+(lens+1)+' / 04':'ORBITAL CAM'
   const rail=el('lenses')
   const children=burn?phases:close?[...lensBtns,tour]:[]
   if(children.length!==rail.childElementCount||children[0]!==rail.children[0])rail.replaceChildren(...children)
   lensBtns.forEach((b,i)=>{b.classList.toggle('active',i===lens);b.setAttribute('aria-pressed',String(i===lens))})
   tour.classList.toggle('auto',!s.locked)
   tour.textContent=s.locked?'巡览':'巡览中'
   tour.disabled=!s.locked
   phases.forEach((b,i)=>{b.classList.toggle('active',i===stage);b.setAttribute('aria-current',i===stage?'step':'false')})
   el('section').textContent=ex?'NAVIGATOR　 /　 系统拆解'+(ix<0?'':'　 0'+(ix+1)+' / 08'):burn?'JUPITER IGNITION　 /　 0'+(stage+1)+' OF 04':'DETAIL　 /　 0'+(lens+1)+' OF 04'
   el('subject').textContent=ex?(ix<0?'领航员号国际空间站':modules[ix][0]):burn?stages[stage]:lensNames[lens]
   el('caption').textContent=ex?(ix<0?'点选部件，查看它在空间站中的作用。':modules[ix][2]):''
   tags.forEach(({tag,line,dot},i)=>{tag.setAttribute('aria-pressed',String(i===ix));tag.classList.toggle('active',i===ix);line.classList.toggle('tracked',i===ix);dot.classList.toggle('tracked',i===ix)})
  }
  if(s.hidden)return
  if(burn)el('ignite').style.setProperty('--progress',String(age/burnDuration));else el('ignite').style.removeProperty('--progress')
  const tick=new Date(Math.max(t,0)*1000).toISOString().slice(11,19);if(tick!==lastTick){el('time').textContent='T+ '+tick;lastTick=tick}
  if(burn){
   el('camCode').textContent='T+ '+age.toFixed(1)+' s'
   phases.forEach((b,i)=>b.style.setProperty('--phase',String(T.MathUtils.clamp((age-cuts[i])/(cuts[i+1]-cuts[i]),0,1))))
  }
  el('azimuth').style.transform='rotate('+(Math.atan2(camera.position.x,camera.position.z)*180/Math.PI)+'deg)'
  if(!ready)return
  el('labels').style.opacity=el('lines').style.opacity=String(s.reveal)
  const layout=[innerWidth,innerHeight,ix].join('/')
  if(layout!==lastLayout){
   lastLayout=layout
   const margin=parseFloat(getComputedStyle(el('identity')).left),compact=innerWidth<=790&&innerHeight>540
   const top=Math.max(...['inspector','environment'].map(id=>el(id).getBoundingClientRect().bottom))+(innerHeight<=540?7:16)
   const bottom=el('bar').getBoundingClientRect().top-14
   const w=tags[0].tag.offsetWidth,h=tags[0].tag.offsetHeight
   // Tall layouts reserve rows above and below the exhibit. Wider
   // layouts reserve two side columns, sized by the actual card geometry.
   const pad=compact?10:margin+w+12
   const inset=compact?2*(h+5)+6:0
   safeArea={x:pad,y:top+inset,w:innerWidth-2*pad,h:bottom-top-2*inset}
   ;[[2,1,0,3],[5,6,4,7]].forEach((side,j)=>side.forEach((id,k)=>{
    const x=j?innerWidth-margin-w:margin,y=compact?(k<2?top+k*(h+5):bottom-h-(3-k)*(h+5)):top+(bottom-top-h)*k/3
    const tag=tags[id].tag;tag.style.left=x+'px';tag.style.top=y+'px';locations[id]={x:j?x:x+w,y:y+h/2,dir:j?-1:1}
   }))
  }
  pts.forEach((p,i)=>{const {line,dot}=tags[i],a=locations[i]
   const dx=i===2&&innerWidth>790?(p.x-a.x)*.78:a.dir*16
   line.setAttribute('d','M'+a.x+' '+a.y+'h'+dx+'L'+p.x+' '+p.y)
   dot.setAttribute('cx',String(p.x));dot.setAttribute('cy',String(p.y))})
 }
 function metrics(bounds:Box[]){
  const boxes=el('labels').hidden||el('hud').hidden?[]:tags.map(({tag})=>rect(tag))
  const blocks=['inspector','environment','usage','bar'].map(id=>rect(el(id)))
  return {count:boxes.length,left:boxes.filter(b=>b.x<innerWidth/2).length,right:boxes.filter(b=>b.x>innerWidth/2).length,
   outside:boxes.filter(b=>b.x<0||b.x+b.w>innerWidth||b.y<0||b.y+b.h>innerHeight).length,
   overlaps:boxes.reduce((n,b,i)=>n+boxes.slice(i+1).filter(a=>overlap(a,b)).length,0),
   uiOverlaps:boxes.reduce((n,b)=>n+blocks.filter(a=>overlap(a,b)).length,0),
   modelBoxIntersections:boxes.reduce((n,b)=>n+bounds.filter(a=>overlap(a,b)).length,0),boxes}
 }
 return {frame,metrics,hover,assemblyArea:()=>safeArea}
}
