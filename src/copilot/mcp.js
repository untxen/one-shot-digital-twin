export const mcpTools=[
 {name:'axis_inspect',description:'Lee el estado actual de la escena, selección, simulación y robot de la pestaña de Axis.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
 {name:'axis_commands',description:'Lista los comandos con sus argumentos y ejemplos. Filtra por prefijo opcional, p. ej. robot o workflow. Sin prefijo devuelve el catálogo completo.',inputSchema:{type:'object',properties:{prefix:{type:'string'}},additionalProperties:false}},
 {name:'axis_run',description:'Ejecuta un comando de Axis. Usa axis_commands para consultar reglas. Pasa params como una cadena JSON de objeto. Ejemplo: command="robot.axis", params="{\"index\":1,\"value\":30,\"seconds\":1}".',inputSchema:{type:'object',properties:{command:{type:'string'},params:{type:'string',description:'Objeto JSON serializado. Usa {} sin argumentos.'}},required:['command','params'],additionalProperties:false}}
]
export function routeTool(name,args={}){
 const tool=mcpTools.find(t=>t.name===name)
 if(!tool||!args||typeof args!=='object'||Array.isArray(args)||Object.keys(args).some(k=>!Object.hasOwn(tool.inputSchema.properties,k)||typeof args[k]!=='string'))throw Error('Herramienta o parámetros MCP no válidos.')
 if(name==='axis_commands')return ['help',{prefix:args.prefix||''}]
 if(name==='axis_inspect')return ['scene.info',{}]
 if(!args.command||typeof args.params!=='string')throw Error('Indica command y params.')
 const params=JSON.parse(args.params)
 if(!params||Array.isArray(params)||typeof params!=='object')throw Error('params debe ser un objeto JSON.')
 return [args.command,params]
}
export const asResult=(value,isError=false)=>({content:[{type:'text',text:typeof value==='string'?value:JSON.stringify(value)}],isError})
export function createMCP(run){
 return async function rpc(m){
  const id=m?.id??null
  const error=(code,message)=>({jsonrpc:'2.0',id,error:{code,message}})
  if(!m||m.jsonrpc!=='2.0'||typeof m.method!=='string')return error(-32600,'Petición JSON-RPC no válida')
  if(id===null)return null
  let result
  switch(m.method){
   case 'initialize':{
    const v=m.params?.protocolVersion
    result={protocolVersion:['2025-03-26','2025-06-18','2025-11-25'].includes(v)?v:'2025-11-25',serverInfo:{name:'axis-openusd',version:'1.0.0'},capabilities:{tools:{listChanged:false}},instructions:'Usa axis_commands para consultar el lenguaje de la escena abierta.'};break
   }
   case 'ping':result={};break
   case 'tools/list':result={tools:mcpTools};break
   case 'tools/call':{
    const name=m.params?.name
    if(!mcpTools.some(t=>t.name===name))return error(-32602,'Herramienta desconocida')
    try{result=asResult(await run(...routeTool(name,m.params.arguments)))}
    catch(e){result=asResult(e.message,true)}
    break
   }
   default:return error(-32601,'Método no disponible')
  }
  return {jsonrpc:'2.0',id,result}
 }
}
