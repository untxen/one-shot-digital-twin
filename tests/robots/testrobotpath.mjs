import '../openusd/node-usd.mjs'
import assert from 'node:assert/strict'
import {Object3D,Quaternion,Vector3} from 'three'
import {pathMotion,inspectMotion} from '../../src/robots/path-motion.js'
import {strToU8,unzipSync} from 'fflate'
import {assembly} from '../../src/robots/robot.js'
import {maxPathPoints,samplePath,sanitizePath,localPath,worldPath} from '../../src/robots/robot-path.js'
import {restoreObjectSettings,writeObjectSettings} from '../../src/openusd/object-settings.js'

const points=[[0,0,0],[1,0,0],[1,3,0],[1,3,-4]]
const path={mode:'linear',speed:.25,points}
const clean=sanitizePath({...path,preview:true})
assert.deepEqual(clean,path)
clean.points[0][0]=42
assert.equal(points[0][0],0)
for(const bad of [null,{},'linear',{...path,mode:'unknown'},...[-1,0,null,'1',Infinity].map(speed=>({...path,speed})),
 ...[[],[[0,0,0]],[[1,2],points[0]],[null,points[0]],[[NaN,2,3],points[0]],[[1,2,3,4],points[0]],[[1e50,0,0],points[0]],
  new Array(maxPathPoints+1).fill(points[0])].map(points=>({...path,points}))])assert.equal(sanitizePath(bad),null)
const line=samplePath(points,'linear')
assert.equal(line.length,8)
assert.deepEqual(line.fractions,[0,.125,.5,1])
assert.deepEqual(line.at(.25).toArray(),[1,1,0])
assert.deepEqual(line.at(.875).toArray(),[1,3,-3])
assert.deepEqual(line.at(-1).toArray(),points[0])
assert.deepEqual(line.at(2).toArray(),points.at(-1))
line.at(.125).setScalar(10)
assert.deepEqual(line.at(.125).toArray(),points[1])

for(const mode of ['linear','spline']){
 for(const draft of [[],[points[1]],[points[1],points[1]]]){
  const p=samplePath(draft,mode)
  assert.equal(p.length,0)
  assert.deepEqual(p.at(.4).toArray(),draft[0]||[0,0,0])
 }
 const repeated=[points[0],...points,points.at(-1),points[0]]
 const p=samplePath(repeated,mode)
 assert.equal(p.fractions.length,repeated.length)
 for(const [i,pnt] of repeated.entries())assert.deepEqual(p.at(p.fractions[i]).toArray(),pnt)
 assert.equal(p.fractions[0],p.fractions[1])
 assert.equal(p.fractions[4],p.fractions[5])
}
const curve=samplePath(points,'spline')
assert.ok(curve.length>line.length&&curve.length<9)
assert.ok(curve.samples.length>points.length)
for(const point of points)assert.ok(curve.samples.some(s=>s.equals(new Vector3(...point))))
for(let i=1;i<=200;i++){
 const step=curve.at(i/200).distanceTo(curve.at((i-1)/200))
 assert.ok(Math.abs(step-curve.length/200)<.002)
}
for(const bad of [{},[],[0,0,0],[0,0,0,0],[1,2,3,Infinity]])
 assert.equal(sanitizePath({...path,orientations:[bad,null,null,null]}),null)
assert.equal(sanitizePath({...path,orientations:[null]}),null)
const body=new Object3D(),parent=new Object3D()
parent.add(body)
parent.rotation.set(.5,.2,.3);body.rotation.set(-.6,.5,-.4);body.position.set(1,2,3)
const placed=worldPath({...path,orientations:[[0,0,0,2],null,null,[0,0,1,0]]},body)
const round=localPath(placed,body.matrixWorld,body.getWorldQuaternion(new Quaternion()))
for(const [i,p] of points.entries())assert.ok(new Vector3(...round.points[i]).distanceTo(new Vector3(...p))<1e-10)
assert.ok(new Quaternion(...round.orientations[3]).angleTo(new Quaternion(0,0,1,0))<1e-7)
assert.equal(round.orientations[1],null)
assert.equal(pathMotion(worldPath(path,body)).pose(.7).rotation,null)
const yaw=d=>new Quaternion().setFromAxisAngle(new Vector3(0,0,1),d*Math.PI/180)
const spin=pathMotion({...path,points:[new Vector3(),new Vector3()],orientations:[yaw(170),yaw(-170)]})
assert.equal(spin.length,0)
assert.ok(Math.abs(spin.duration-20/90)<1e-9)
assert.ok(spin.pose(.5).rotation.angleTo(yaw(180))<1e-7)
let pos=new Vector3(-.05,0,0),rot=yaw(170)
const rig={axes:[],tcp:()=>pos,orientation:()=>rot,snapshot:()=>[pos,rot],restore:([p,r])=>{pos=p;rot=r},
 reset(){pos=new Vector3();rot=yaw(170)},move(p,q){pos=p;rot=q||yaw(170)}}
const mixed=pathMotion({...path,rig,points:[new Vector3(),new Vector3(1,0,0)],orientations:[null,yaw(-170)]})
assert.equal(mixed.pose(0).rotation,null)
assert.ok(mixed.pose(.5).rotation.angleTo(yaw(180))<1e-7)
const checked=await inspectMotion({motion:spin,rig,unit:1,detector:{check:()=>null},retain:true})
assert.equal(checked.issue,null)
assert.equal(checked.approachSeconds,.2)
for(let i=1;i<checked.frames.length;i++){
 const [a,b]=checked.frames.slice(i-1,i+1)
 assert.ok(a.rotation.angleTo(b.rotation)<=Math.PI/120+1e-7&&a.target.distanceTo(b.target)<=.010001)
}
const hit=await inspectMotion({motion:spin,rig,unit:1,detector:{check:()=>pos.x>-.03&&pos.x<-.01}})
assert.ok(hit.issue.approach&&hit.issue.collision)
assert.equal(pos.x,-.05)
const arm=assembly(),name='Brazo_robotico',owner=doc=>doc.root.getObjectByName(name)
// Keep the real five joints and transforms. The decorative meshes are not
// needed for exercising the layer stack and both readers.
for(const child of owner(arm).children)child.clear()
const local={mode:'spline',speed:.175,points:Array.from({length:80},(_,i)=>[Math.cos(i/25),Math.sin(i/25),1+i/80])}
local.orientations=local.points.map((_,i)=>i%2?[0,0,Math.sin(i/50),Math.cos(i/50)]:null)
owner(arm).userData.robotPath=local
const attrs=[]
writeObjectSettings(owner(arm).userData,false,attrs)
assert.ok(attrs[0].length>1024)
for(const bad of ['{','null','x'.repeat(100000),JSON.stringify({...path,speed:0})]){
 const o={userData:{}}
 restoreObjectSettings(o,{robotPath:bad})
 assert.equal(o.userData.robotPath,undefined)
}
const {processUSD}=await import('../../src/openusd/usd-worker.js')
const {nativeScene,readStage,writeStage}=await import('../../src/openusd/io.js')
const source=(path,value,extra={})=>({path,files:{...extra,[path]:typeof value==='string'?strToU8(value):value}})
async function both(input,expected){
 const compatible=await readStage(input)
 const native=nativeScene(await processUSD(input),input)
 for(const doc of [compatible,native])assert.deepEqual(owner(doc).userData.robotPath,expected)
 return compatible
}
const text=await writeStage(arm,'usda')
assert.match(text,/custom string easyTwin:robotPath = /)
const base=source('Arm.usda',text)
const edited=await both(base,local)
await both(source('Arm.usdc',await processUSD({...base,op:'binary'})),local)
assert.doesNotMatch(await writeStage(edited,'layer'),/easyTwin:robotPath/)
owner(edited).userData.robotPath=path
await both(source('Edit.usda',await writeStage(edited,'layer'),base.files),path)
const files=unzipSync(await writeStage(edited,'usdz'))
await both({path:Object.keys(files)[0],files},path)
delete owner(edited).userData.robotPath
const layer=await writeStage(edited,'layer')
assert.match(layer,/easyTwin:robotPath = None/)
await both(source('Clear.usda',layer,base.files),undefined)
console.log('Robot paths · linear and centripetal traversal, draft points, duplicate knots and OpenUSD round trips OK')
process.exit(0)
