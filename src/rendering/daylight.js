import {InstancedMesh,BoxGeometry,MeshBasicMaterial,Matrix4,Vector3,DoubleSide} from 'three'

// For the walk and the cutaway view use the same apertures. The casters
// affect the existing key shadow map only, with no additional render pass.
export function clerestory(view){
 const {key}=view,old=key.position.clone(),sun=new Vector3(-.43,-1,.71)
 const oldRadius=key.shadow.radius,oldBias=key.shadow.normalBias
 const mat=new MeshBasicMaterial({colorWrite:false,depthWrite:false,depthTest:false,side:DoubleSide})
 const mask=new InstancedMesh(new BoxGeometry(),mat,52)
 mask.name='Daylight apertures';mask.castShadow=true;mask.count=0
 function wall(x,z,w,h){
  mask.setMatrixAt(mask.count++,new Matrix4().makeScale(w,.055,h).setPosition(x,-10.01,z))
 }
 wall(0,-2.61,65,15);wall(0,18.558,65,23)
 wall(0,5.98,65,.093)
 const gap=4.32/5
 for(let i=0;i<7;i++){
  const c=(i-2.5)*4.9
  for(let j=1;j<5;j++)wall(c+(j-2.5)*gap,5.98,.067,2.18)
 }
 for(let i=0;i<=7;i++)wall((i-3)*4.9,5.98,.63,2.18)
 for(const x of [-23.5,28.5])wall(x,5.98,17.1,2.18)
 mask.instanceMatrix.needsUpdate=true
 view.scene.add(mask)
 function update(){
  const profile=view.previewLighting||view.doc.lighting
  const on=profile.preset==='plant'
  mask.visible=on&&profile.shadows&&!view.low&&view.shade!=='wire'
  if(on){
   key.position.copy(sun).normalize().multiplyScalar(view.size*1.7).add(key.target.position)
   key.shadow.radius=3.25;key.shadow.normalBias=.018
  }else{
   key.position.copy(old);key.shadow.radius=oldRadius;key.shadow.normalBias=oldBias
  }
 }
 return {update,dispose(){
  mask.removeFromParent();mask.dispose();mask.geometry.dispose();mat.dispose()
  key.position.copy(old);key.shadow.radius=oldRadius;key.shadow.normalBias=oldBias
 }}
}
