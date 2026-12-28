import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {BoxGeometry,Group,Mesh,MeshBasicMaterial,OrthographicCamera,PerspectiveCamera,Scene} from 'three'
import {buildPlant,views} from '../../src/factory/factory.js'
import {g2Camera} from '../../src/factory/logistics/pallets.js'
import {hall,stops} from '../../src/visits/walk.js'
import {inspectView} from '../../src/copilot/view-target.js'

const doc=buildPlant(readFileSync('assets/plant/plant.bin')),scene=new Scene()
const camera=new PerspectiveCamera(45,1.43,.04,350)
camera.up.set(0,0,1)
scene.add(doc.root)
function look([,eye,aim,fov],options={}){
 camera.position.fromArray(eye)
 camera.lookAt(...aim)
 camera.fov=fov
 camera.updateProjectionMatrix()
 const result=inspectView({camera,doc,scene,...options})
 assert.equal(typeof result.label,'string')
 assert.ok(result.description.length<=1900)
 return result
}
function walk(index,options){
 const [name,x,y,h,p]=stops[index],u=h*Math.PI/180,v=p*Math.PI/180
 return look([name,[x,y,1.64],[x+Math.sin(u)*Math.cos(v),y+Math.cos(u)*Math.cos(v),1.64+Math.sin(v)],65],{walking:true,...options})
}
function seek(frame){
 doc.root.traverse(o=>{
  const k=o.userData.keys?.find(k=>k.frame===frame)
  if(k?.p)o.position.fromArray(k.p)
  if(k?.q)o.quaternion.fromArray(k.q)
  if(k?.s)o.scale.fromArray(k.s)
 })
}

const selected=doc.root.getObjectByName('R04_Preformas_FANUC_M710iC_50E')
assert.ok(selected)
const editor=look(views[3],{selected})
assert.match(editor.label,/R02.*FANUC.*paletizado/)
assert.match(editor.description,/En la mira: Palé de cajas · R02 a [\d.]+ m/)
assert.match(editor.description,/Robot en primer plano.*ventosas.*D02/)
assert.match(editor.description,/Selección del editor.*R04/)
assert.match(look(views[12]).label,/R02.*FANUC/)
assert.match(look(views[17]).label,/R04.*PET/)
assert.match(look(views[18]).label,/R01.*cartón/)
assert.match(look(views[11]).label,/Addverb Syncro10/)
assert.match(look(views[24]).label,/HMI.*Llenadora/)
assert.match(look(views[22]).label,/Rodillos de paletizado/)
assert.match(look(views[13]).description,/MiR 100.*62 L/)
const shell=hall(doc.root)
scene.add(shell)
const first=walk(3,{selected})
assert.match(first.label,/R03.*FANUC.*paletizado/)
assert.match(first.description,/En la mira: R03.*D03/)
assert.match(first.description,/izquierda.*R02/)
assert.doesNotMatch(first.description,/Selección del editor/)
assert.match(walk(1).label,/Llenadora/)
for(const frame of [50,240,526,730,1080]){
 seek(frame)
 camera.aspect=frame===50?.8:1.75
 const p={frame,software:frame===240}
 assert.match(look(views[3],p).label,/R02.*FANUC/)
 assert.match(look(views[12],p).label,/R02.*FANUC/)
 assert.match(walk(3,p).label,/R03.*FANUC/)
 const truck=look(['G2',...g2Camera(frame),38],p)
 assert.match(truck.label,/AGIBOT.*AP03/)
 assert.ok(truck.description.includes(doc.logistics.at(frame).trucks[0].phase))
}

// A wall that blocks the arm must also block off-axis joint probes.
const obstacle=new Mesh(new BoxGeometry(5,5,.01),new MeshBasicMaterial())
obstacle.name='Tabique de prueba'
look(views[3])
obstacle.quaternion.copy(camera.quaternion)
obstacle.position.copy(camera.position)
obstacle.translateZ(-.5)
doc.root.add(obstacle)
assert.doesNotMatch(look(views[3]).description,/FANUC/)
assert.equal(look(views[3]).label,obstacle.name)
obstacle.visible=false
assert.match(look(views[3]).label,/R02.*FANUC/)

// Generic stages, correct unit conversion and clipping, user labels,
// software transparency, and the separate impact demonstration root.
const root=new Group(),other=new Scene(),trialRoot=new Group()
const ortho=new OrthographicCamera(-1,1,1,-1,.1,500)
other.add(root,trialRoot)
const check=(params={})=>inspectView({camera:ortho,scene:other,doc:{root,unit:.01},...params})
assert.match(check().description,/ninguna malla/)
const object=new Mesh(new BoxGeometry(6,6,2),new MeshBasicMaterial())
object.position.z=-151;object.name='Caja_01';object.userData.label='Objeto de ensayo'
root.add(object)
assert.match(check().description,/Objeto de ensayo a 1.50 m.*\/Caja_01/)
const glass=new Mesh(new BoxGeometry(4,4,1),new MeshBasicMaterial({transparent:true,opacity:.18}))
glass.name='Vidrio';glass.position.z=-55
root.add(glass)
assert.equal(check().label,'Vidrio')
assert.equal(check({software:true}).label,'Objeto de ensayo')
glass.userData.flexible=true
assert.equal(check({software:true}).label,'Vidrio')
glass.material.visible=false
assert.equal(check().label,'Objeto de ensayo')
object.position.z=-551
assert.match(check().description,/ninguna malla/)
const trial=object.clone();trial.position.z=-10;trial.userData.label='Muro de impacto'
trialRoot.add(trial)
assert.equal(check({trialRoot}).label,'Muro de impacto')
trial.layers.set(2)
assert.match(check({trialRoot}).description,/ninguna malla/)
assert.match(inspectView().description,/Cámara/)
console.log('Copilot view · R01–R04, Addverb, AGIBOT, 5 poses, line of sight, orthographic CPU, scale and clipping OK')
