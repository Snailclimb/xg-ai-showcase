import * as T from 'three'
import type {Box} from './interface'

// Cache support points in each part's local space. The two spinning rings
// use their full swept envelopes so that rotation never pumps the camera.
export function assemblyFraming(parts:T.Group[],batches:T.Mesh[][]) {
 const matrix=new T.Matrix4(),point=new T.Vector3(),axis=new T.Matrix4()
 const vertices=batches.map((group,i)=>{
  const local=parts[i].matrixWorld.clone().invert(),points:T.Vector3[]=[]
  for(const obj of group){
   if(!(obj instanceof T.InstancedMesh))continue
   if(!obj.boundingBox)obj.computeBoundingBox()
   const box=obj.boundingBox!
   matrix.multiplyMatrices(local,obj.matrixWorld)
   for(let j=0;j<8;j++)points.push(new T.Vector3(j&1?box.max.x:box.min.x,j&2?box.max.y:box.min.y,j&4?box.max.z:box.min.z).applyMatrix4(matrix))
  }
  if(i!==1&&i!==2)return points
  const extent=new T.Box3().setFromPoints(points),steps=32
  const radius=points.reduce((r,p)=>Math.max(r,Math.hypot(p.y,p.z)),0)/Math.cos(Math.PI/steps)
  const ring:T.Vector3[]=[]
  for(let j=0;j<steps;j++){
   const angle=j*Math.PI*2/steps
   for(const x of [extent.min.x,extent.max.x])ring.push(new T.Vector3(x,radius*Math.cos(angle),radius*Math.sin(angle)))
  }
  return ring
 })
 const shift=new T.Vector3()
 return (camera:T.PerspectiveCamera,target:T.Vector3,area:Box)=>{
  if(area.w<=0||area.h<=0)return
  const proj=camera.projectionMatrix.elements
  const left=(2*area.x/innerWidth-1)/proj[0],right=(2*(area.x+area.w)/innerWidth-1)/proj[0]
  const top=(1-2*area.y/innerHeight)/proj[5],bottom=(1-2*(area.y+area.h)/innerHeight)/proj[5]
  // Each point at depth d imposes x-right*d <= panX <= x-left*d.
  // Find the smallest dolly-out that makes both intersecting ranges feasible.
  let minX=-Infinity,maxX=Infinity,minY=-Infinity,maxY=Infinity,back=0
  for(let i=0;i<vertices.length;i++){
   const part=parts[i]
   if(i===1||i===2){
    axis.makeTranslation(part.position.x,part.position.y,part.position.z).premultiply(part.parent!.matrixWorld)
   }else axis.copy(part.matrixWorld)
   matrix.multiplyMatrices(camera.matrixWorldInverse,axis)
   for(const v of vertices[i]){
    const {x,y,z}=point.copy(v).applyMatrix4(matrix)
    minX=Math.max(minX,x+right*z);maxX=Math.min(maxX,x+left*z)
    minY=Math.max(minY,y+top*z);maxY=Math.min(maxY,y+bottom*z)
    back=Math.max(back,z+camera.near+.05)
   }
  }
  back=Math.max(back,(minX-maxX)/(right-left),(minY-maxY)/(top-bottom))
  const dx=T.MathUtils.clamp(0,minX-right*back,maxX-left*back)
  const dy=T.MathUtils.clamp(0,minY-top*back,maxY-bottom*back)
  if(back+Math.abs(dx)+Math.abs(dy)<1e-6)return
  shift.set(dx,dy,0).applyQuaternion(camera.quaternion)
  target.add(shift)
  camera.position.add(shift).add(point.set(0,0,back).applyQuaternion(camera.quaternion))
  camera.updateMatrixWorld()
 }
}
