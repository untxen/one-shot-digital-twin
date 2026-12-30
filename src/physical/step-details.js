// Private inspection data is never part of graph variables, JSON or tool output.
const details=new WeakMap()
export function rememberStep(result,detail){
 details.set(result,detail)
 return result
}
export const inspectStep=result=>details.get(result)||null
