const profiles={
 ball:{height:.65,mass:.45,stiffness:.48,damping:.18},
 bumper:{height:.42,mass:2,stiffness:.55,damping:.55}
}
export const limits={height:[.1,1.2],mass:[.2,3],stiffness:[0,1],damping:[0,1]}
export function configuration(input={}){
 const mode=input?.mode==='bumper'?'bumper':'ball'
 const data={mode,bench:input?.bench!==false}
 for(const [name,[min,max]] of Object.entries(limits)){
  const value=input?.[name]
  data[name]=Number.isFinite(value)?Math.min(max,Math.max(min,value)):profiles[mode][name]
 }
 return data
}
export function readSoft(value){
 if(typeof value!=='string'||value.length>1024)return
 try{
  const c=JSON.parse(value)
  if(c&&(c.mode==='ball'||c.mode==='bumper'))return configuration(c)
 }catch{}
}
