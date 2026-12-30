import {stackSpec} from './stack-spec.js'
import {isolationSpec} from './isolation-spec.js'
export const experiments={stack:stackSpec,isolation:isolationSpec}
const profiles={
 ball:{height:.65,mass:.45,stiffness:.48,damping:.18},
 bumper:{height:.42,mass:2,stiffness:.55,damping:.55}
}
export const limits={height:[.1,1.2],mass:[.2,3],stiffness:[0,1],damping:[0,1]}
export const isSoftMode=mode=>typeof mode==='string'&&(Object.hasOwn(profiles,mode)||Object.hasOwn(experiments,mode))
export function configuration(input={}){
 const mode=isSoftMode(input?.mode)?input.mode:'ball'
 const spec=experiments[mode]
 const data={mode,bench:input?.bench!==false}
 for(const [name,[min,max]] of Object.entries(spec?.limits||limits)){
  const value=input?.[name]
  data[name]=Number.isFinite(value)?Math.min(max,Math.max(min,name==='count'?Math.round(value):value)):(spec?.defaults||profiles[mode])[name]
 }
 return data
}
export function readSoft(value){
 if(typeof value!=='string'||value.length>1024)return
 try{
  const c=JSON.parse(value)
  if(isSoftMode(c?.mode))return configuration(c)
 }catch{}
}
