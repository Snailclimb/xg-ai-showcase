import * as T from 'three'

// A sphere centered on the lens encloses the near plane, including all four
// corners. Resolve candidate boxes down to triangles, including both faces
// and every instance. This diagnostic runs only when metrics are requested.
export function lensProbe(root:T.Object3D){
 const sphere=new T.Sphere(),box=new T.Box3(),instance=new T.Matrix4(),matrix=new T.Matrix4()
 const tri=new T.Triangle(),point=new T.Vector3()
 function touches(geo:T.BufferGeometry,world:T.Matrix4){
  if(!geo.boundingBox)geo.computeBoundingBox()
  if(!box.copy(geo.boundingBox!).applyMatrix4(world).intersectsSphere(sphere))return false
  const pos=geo.getAttribute('position'),index=geo.index,count=index?.count??pos.count
  const get=(v:T.Vector3,i:number)=>v.fromBufferAttribute(pos,index?index.getX(i):i).applyMatrix4(world)
  for(let i=0;i<count;i+=3){
   get(tri.a,i);get(tri.b,i+1);get(tri.c,i+2)
   if(sphere.containsPoint(tri.closestPointToPoint(sphere.center,point)))return true
  }
  return false
 }
 return (camera:T.PerspectiveCamera)=>{
  const e=camera.projectionMatrix.elements
  sphere.center.copy(camera.position)
  sphere.radius=camera.near*Math.hypot(1,1/e[0],1/e[5])
  let contacts=0
  root.traverseVisible(o=>{
   if(!(o instanceof T.Mesh)||o.material.depthWrite===false)return
   if(o instanceof T.InstancedMesh){
    if(!o.boundingBox)o.computeBoundingBox()
    if(!box.copy(o.boundingBox!).applyMatrix4(o.matrixWorld).intersectsSphere(sphere))return
    for(let i=0;i<o.count;i++){
     o.getMatrixAt(i,instance)
     if(touches(o.geometry,matrix.multiplyMatrices(o.matrixWorld,instance)))contacts++
    }
   }else if(touches(o.geometry,o.matrixWorld))contacts++
  })
  return contacts
 }
}
