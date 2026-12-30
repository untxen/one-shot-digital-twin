import '../openusd/node-usd.mjs'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {strToU8,unzipSync} from 'fflate'
import {assembly} from '../../src/robots/robot.js'
import {maxPathPoints,samplePath,sanitizePath} from '../../src/robots/robot-path.js'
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
const arm=assembly(),name='Brazo_robotico',owner=doc=>doc.root.getObjectByName(name)
// Keep the real five joints and transforms. The decorative meshes are not
// needed for exercising the layer stack and both readers.
for(const child of owner(arm).children)child.clear()
const local={mode:'spline',speed:.175,points:Array.from({length:80},(_,i)=>[Math.cos(i/25),Math.sin(i/25),1+i/80])}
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
