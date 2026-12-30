import {normalize} from '../automation/flows/flow-engine.js'
import {deformation} from '../physics/deformable.js'
import {mediaConfig,readMedium} from '../physics/media/config.js'
import {pathJSONLimit,sanitizePath} from '../robots/robot-path.js'

const limit=1024*1024
const utf8=new TextEncoder()
function checked(text){
 if(text.length>limit||utf8.encode(text).length>limit)throw Error('El flujo de un objeto supera 1 MiB de JSON.')
 return text
}
// A single ASCII token survives nested quotes, newlines and Unicode prompts
// in the compatibility reader as well as native USDA/USDC. Never run on load.
function encodeFlow(graph){
 checked(JSON.stringify(graph))
 const bytes=utf8.encode(checked(JSON.stringify(normalize(graph))))
 let binary=''
 for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384))
 return 'base64:'+btoa(binary)
}
function decodeFlow(text){
 if(typeof text!=='string'||text.length>4*Math.ceil(limit/3)+7||!text.startsWith('base64:'))return
 const bytes=Uint8Array.from(atob(text.slice(7)),c=>c.charCodeAt(0))
 if(bytes.length>limit)return
 const graph=normalize(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)))
 checked(JSON.stringify(graph))
 return graph
}

export function restoreObjectSettings(o,props){
 const u=o.userData
 if(u.kind==='Mesh'||u.kind==='Xform'){
  const medium=readMedium(props.medium)
  if(medium){
   delete u.body
   u.medium=medium
   u.mediumOriginal=JSON.stringify(medium)
  }else if(u.body?.mode==='dynamic'&&typeof props.deformable==='string'&&props.deformable.length<=1024){
   try{
    const raw=JSON.parse(props.deformable)
    if(Number.isFinite(raw?.stiffness)&&Number.isFinite(raw?.damping)){
     u.deformable=deformation(raw)
     u.deformableOriginal=JSON.stringify(u.deformable)
    }
   }catch{}
  }
 }
 if(props.robotFlow)try{
  const graph=decodeFlow(props.robotFlow)
  if(graph){u.robotFlow=graph;u.robotFlowOriginal=encodeFlow(graph)}
 }catch{}
 if(typeof props.robotPath==='string'&&props.robotPath.length<=pathJSONLimit)try{
  const path=sanitizePath(JSON.parse(props.robotPath))
  if(path){u.robotPath=path;u.robotPathOriginal=JSON.stringify(path)}
 }catch{}
}

export function writeObjectSettings(u,orig,attributes){
 const write=(key,value)=>{
  const before=orig?u[key+'Original']:undefined
  if(before!==value)attributes.push('custom string easyTwin:'+key+' = '+(value?JSON.stringify(value):'None'))
 }
 if(u.deformable||u.deformableOriginal)
  write('deformable',u.deformable&&u.body?.mode==='dynamic'?JSON.stringify(deformation(u.deformable)):undefined)
 if(u.medium||u.mediumOriginal){
  const medium=!u.body&&mediaConfig(u.medium)
  write('medium',medium?JSON.stringify(medium):undefined)
 }
 if(u.robotFlow||u.robotFlowOriginal)write('robotFlow',u.robotFlow?encodeFlow(u.robotFlow):undefined)
 if(u.robotPath||u.robotPathOriginal){
  const path=sanitizePath(u.robotPath)
  write('robotPath',path?JSON.stringify(path):undefined)
 }
}
