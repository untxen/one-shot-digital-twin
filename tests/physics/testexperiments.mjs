import test from 'node:test'
import assert from 'node:assert/strict'
import {configuration,experiments,isSoftMode,readSoft} from '../../src/physics/soft/config.js'
import {makeMotion,hz,duration,count} from '../../src/physics/soft/motion.js'

for(const mode of ['stack','isolation']){
 const spec=experiments[mode]
 test(mode+' configuration preserves units and constrains loaded parameters',()=>{
  assert.ok(isSoftMode(mode))
  assert.deepEqual(configuration({mode}),{mode,bench:true,...spec.defaults})
  const saved=configuration({mode,bench:false,...(mode==='stack'?{count:4.7,mass:13}:{rpm:810,damping:15})})
  assert.deepEqual(readSoft(JSON.stringify(saved)),saved)
  if(mode==='stack')assert.equal(saved.count,5)
  for(const [field,[min,max]] of Object.entries(spec.limits)){
   assert.equal(configuration({mode,[field]:min-1})[field],min)
   assert.equal(configuration({mode,[field]:max+1})[field],max)
   assert.equal(configuration({mode,[field]:NaN})[field],spec.defaults[field])
  }
 })
 test(mode+' chart follows the editor timeline through pause, rewind and replay',()=>{
  const config=configuration({mode})
  const {display,seek,curve}=makeMotion(config)
  seek(1)
  const snapshot=display.read(),trial=display.trial
  const points=curve()
  assert.equal(points.length,count+1)
  assert.equal(points.length,361)
  assert.equal(display.trial,trial)
  assert.deepEqual(display.read(),snapshot)
  assert.deepEqual(snapshot,points[hz])
  assert.equal(seek(1+.4/hz),false)
  assert.equal(seek(NaN),false)
  assert.equal(seek(-1),true)
  assert.notEqual(display.trial,trial)
  for(const [i,point] of points.entries()){
   assert.ok(Math.abs(point.time-i/hz)<1e-8)
   for(const key of [...spec.curves,...spec.summary])assert.ok(Number.isFinite(point[key]),key)
   assert.equal(seek(i/hz),i!==0)
   assert.deepEqual(display.read(),point)
  }
  assert.equal(seek(duration+5),false)
  assert.equal(seek(.5),true)
  assert.deepEqual(display.read(),points[hz/2])
  assert.deepEqual(makeMotion({...config,bench:false}).curve(),points)
 })
}

test('parameter changes produce independent stack and isolation comparison curves',()=>{
 const chart=(mode,params)=>makeMotion(configuration({mode,...params})).curve()
 const light=chart('stack',{count:2}),heavy=chart('stack',{count:6})
 assert.ok(heavy.at(-1).peakCompression>light.at(-1).peakCompression)
 assert.ok(heavy.at(-1).settlement>light.at(-1).settlement)
 const stiff=chart('isolation',{stiffness:80}),soft=chart('isolation',{stiffness:20})
 assert.ok(soft.at(-1).peakTransmitted<stiff.at(-1).peakTransmitted)
 assert.ok(stiff.at(-1).transmissibility>100&&soft.at(-1).transmissibility<100)
 assert.equal(stiff[0].naturalHz,2*soft[0].naturalHz)
})
