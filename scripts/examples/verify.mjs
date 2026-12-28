import '../../tests/openusd/node-usd.mjs'
import {assembly} from '../../src/robots/robot.js'
import {generate,packageUSD} from '../../src/openusd/write.js'
const {processUSD}=await import('../../src/openusd/usd-worker.js')
import fs from 'node:fs'
const {buildUSDScene}=await import('@openusd-wasm/three-loader')
import {simulate} from '../../src/physics/physics.js'
fs.mkdirSync('examples',{recursive:true})
const doc=assembly(),file=generate(doc),path='robo.usda',files={[path]:file}
fs.writeFileSync('examples/'+path,file);fs.writeFileSync('examples/robo.usdz',packageUSD(path,file,{}))
const data=await processUSD({files,path})
console.log('Native',data.stage,data.view.prims.length,data.elements.length,data.physics.rigidBodies.length,data.physics.colliders.length,data.joints.length,data.materials.length,data.animations.length,data.unit,data.joints[0])
const built=buildUSDScene(data,{convertZUp:false,loadTextures:false})
console.log('mesh',built.index.objectsByPath.get('/World/Brazo_robotico/Antebrazo/Malla_Naranja').material.color.getHexString(),built.scene.animations.length)
let binary=await processUSD({files,path,op:'binary'})
fs.writeFileSync('examples/robo.usdc',binary)
let map=new Map();doc.root.traverse(o=>map.set(o.uuid,o))
const sim=await simulate(doc,map)
for(let i=0;i<60;i++)sim.step(1/60)
console.log('sim pose',doc.selected.position);sim.stop()
console.log('reset pose',doc.selected.position)
process.exit(0)
