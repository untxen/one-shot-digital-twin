import assert from 'node:assert/strict'
import * as T from 'three'
import {collect} from '../../src/rendering/cpu.js'
import {cpuRender} from '../../src/rendering/cpu-worker.js'

// A tilted slab displaces a sharp colour boundary by a known distance.
// The orthographic camera makes every incoming ray parallel to -Z.
const width=201,theta=Math.PI/4,thickness=.46,ior=1.333
const camera=new T.OrthographicCamera(-.5,.5,.005,-.005,.01,8)
camera.position.z=2
const root=new T.Group()
const off=new T.DirectionalLight(0,0)
const view={camera,root,draw(){},host:{clientWidth:width,clientHeight:2},
 doc:{lighting:{shadows:false,background:'#000000'}},key:off,rim:off,fill:off,
 lighting:{units:new Map()},scene:{environmentIntensity:0},renderer:{toneMappingExposure:1},size:4}
function target(x,emissive){
 const o=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshStandardMaterial({emissive}))
 o.position.set(x,0,-1.6);root.add(o)
}
target(-.5,0xff0000);target(.5,0x00ff00)
function pixels(quality){
 const data=collect(view,width,quality)
 let line
 cpuRender(data,r=>{line=r.pixels.slice(0,width*4)})
 return line
}
function boundary(line){
 for(let i=0;i<width;i++)if(line[4*i+1]>line[4*i])return i
 throw Error('Missing green target')
}
const baseline=pixels('normal')
const material=new T.MeshStandardMaterial({transparent:true,opacity:.48})
material.userData.waterIOR=ior
const slab=new T.Mesh(new T.BoxGeometry(3,1,thickness),material)
slab.rotation.y=theta
root.add(slab)
const thetaOut=Math.asin(Math.sin(theta)/ior)
const predicted=thickness*Math.sin(theta-thetaOut)/Math.cos(thetaOut)
for(const quality of ['draft','normal','fine']){
 const line=pixels(quality)
 const shift=Math.abs(boundary(line)-boundary(baseline))/width
 assert.ok(Math.abs(predicted-shift)<1.5/width,quality+' displacement '+shift)
 assert.ok(line[0]>0&&line[0]<baseline[0],'Red absorption')
 assert.ok(line[0]<line[4*(width-1)+1],'Wavelength dependence')
}
// Very low opacity must not discard the two container skins.
for(const kind of ['pet','body','wave','jet','window']){
 const m=new T.MeshStandardMaterial({transparent:true,opacity:.09})
 if(kind==='window')m.name='Visor_policarbonato'
 else m.userData.bottleOptics=kind
 const o=new T.Mesh(new T.PlaneGeometry(1,1),m)
 o.position.z=.95;root.add(o)
 const data=collect(view,width)
 assert.equal(data.materials.length,4)
 const optics=data.materials.at(-1).optics
 assert.ok(optics.ior>1)
 assert.equal(!!optics.sheet,kind==='pet'||kind==='window')
 assert.ok(Math.abs(boundary(pixels('normal'))-boundary(baseline))>10)
 root.remove(o)
}
console.log('CPU · Snell displacement',Math.round(predicted*1000),'mm · attenuation and PET/window transmission OK')
