import * as T from 'three';

export const captions=[
 '前端的红色镜头属于 MOSS 550W。点火序列从这里的急闪开始。',
 '暖色舷窗沿环排列。六台电梯在辐条上往返，随整座外环转动。',
 '冰蓝色舱段沿内环分布。它与外环共轴，旋转方向相反。',
 '钛合金桁架沿主轴连接各舱段。相邻球形燃料舱覆有金色隔热箔。',
 '四个对接口从舱体伸出。穿梭机与拖船沿各自的弧线进出停泊区。',
 '四对深蓝色帆板分列主轴两侧。靠近观察，可以看见板面的电池格栅。',
 '六片散热翼环绕尾段展开。太阳氦闪警报下，翼面会变得更亮。',
 '尾端的聚变喷口在点火第二阶段增亮，随后青白色光束射向木星。'
] as const;

// Keep selection changes local even when several assemblies share a material.
// The highlight is mixed into a separate material for the selected meshes only.
export function assemblySelection(parts:T.Group[],camera:T.Camera,canvas:HTMLCanvasElement){
 const highlighted=new WeakMap<T.MeshStandardMaterial,T.MeshStandardMaterial>();
 const owners=new Map<T.Object3D,number>();
 const meshes=parts.map((group,i)=>{const out:T.Mesh[]=[];group.traverse(o=>{if(o instanceof T.InstancedMesh){out.push(o);owners.set(o,i)}});return out});
 let active=-1;const saved=new Map<T.Mesh,T.Material|T.Material[]>();
 const pairs=new Map<T.MeshStandardMaterial,T.MeshStandardMaterial>();const amber=new T.Color(0x59402a),tint=new T.Color(0xf8cd92);
 function highlight(m:T.Material){if(!(m instanceof T.MeshStandardMaterial))return m;let h=highlighted.get(m);if(!h){h=m.clone();h.color.lerp(tint,.16);highlighted.set(m,h)}pairs.set(m,h);return h}
 function update(){for(const [original,lit] of pairs){lit.emissive.copy(original.emissive).multiplyScalar(original.emissiveIntensity).add(amber);lit.emissiveIntensity=1}}
 const ray=new T.Raycaster(),ndc=new T.Vector2();
 function pick(x:number,y:number){
  const b=canvas.getBoundingClientRect();ndc.set((x-b.x)/b.width*2-1,1-(y-b.y)/b.height*2);ray.setFromCamera(ndc,camera);
  const hits=ray.intersectObjects(meshes.flat(),false);return hits.length?(owners.get(hits[0].object)??-1):-1
 }
 function select(i:number){if(i===active)return;for(const [o,m] of saved)o.material=m;saved.clear();pairs.clear();active=i;
  if(i>=0)for(const o of meshes[i]){saved.set(o,o.material);o.material=Array.isArray(o.material)?o.material.map(highlight):highlight(o.material)}
 }
 return {select,pick,update,get active(){return active}}
}
