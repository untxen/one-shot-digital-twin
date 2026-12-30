import {lookupTool} from '../catalog/effectors.js'
import {obtainTool} from '../catalog/effector-download.js'
import {nativeGrip} from './native-grip.js'
import {loadUSDTool,cloneUSDTool} from './usd-effector.js'

export async function prepareTool(id,progress,signal){
 const item=lookupTool(id)
 if(!item)return
 await loadUSDTool(id,()=>obtainTool(item,progress,signal))
 signal?.throwIfAborted()
}
export function originalTool(id,options){
 const item=lookupTool(id),model=cloneUSDTool(id)
 if(item.axis&&item.axis!=='auto')model.userData.approach=item.axis
 if(item.roll)model.userData.roll=item.roll
 return nativeGrip(id,options,model)
}
