import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {mock} from 'node:test'
import {Codex} from '../../server/copilot/codex.mjs'
import {askVision,hasVision} from '../../server/copilot/physical.mjs'

// Stub the app-server boundary. No CLI process, account or network is used.
const image='data:image/jpeg;base64,'+readFileSync(new URL('../../assets/textures/pbr-coat-diff.jpg',import.meta.url)).toString('base64')
const prompt='¿Dónde están las piezas azules?'
const ask=options=>askVision({image,prompt,...options})
const vision={id:'vision',vision:true,efforts:['high','low'],effort:'high'}
const other={...vision,id:'text',vision:false,default:true}
const answer='Veo dos piezas azules a la izquierda.'
let models=[other,vision],response=JSON.stringify({answer,ids:[4,2]})
let mode='',starts=0,closes=0,holding
const threads=[],turns=[]
const close=Codex.prototype.close
mock.method(Codex.prototype,'close',function(...args){
 closes++
 close.apply(this,args)
})
mock.method(Codex.prototype,'start',async function(){
 starts++
 assert.equal(this.safety,true)
 assert.equal(this.call,null)
 assert.deepEqual(this.tools,[])
 this.request=async(method,params)=>{
  if(method==='thread/start'){
   threads.push(params)
   return {thread:{id:'probe'}}
  }
  assert.equal(method,'turn/start')
  turns.push(params)
  if(mode==='hold'){holding.resolve();return {turn:{id:'waiting'}}}
  const notify=(method,values)=>this.incoming({method,params:{threadId:'probe',...values}})
  await notify('item/completed',{item:{type:'agentMessage',text:'Analizando la foto…'}})
  for(const delta of [response.slice(0,12),response.slice(12)])await notify('item/agentMessage/delta',{delta})
  await notify('item/completed',{item:{type:'agentMessage',text:response}})
  const turn=mode==='error'?{status:'failed',error:{message:'Error de prueba'}}:{status:'completed'}
  await notify('turn/completed',{turn})
  return {turn:{id:'done'}}
 }
 return this.models=models
})

try{
 assert.equal(typeof hasVision(),'boolean')
 for(const args of [{prompt:''},{prompt:' '.repeat(5)},{prompt:4},{prompt:'a'.repeat(1601)},
  {image:null},{image:'https://example.test/a.jpg'},{image:'data:image/jpeg;base64,AAAA'}])
  await assert.rejects(ask(args))
 await assert.rejects(ask({signal:AbortSignal.abort()}),{name:'AbortError'})
 assert.equal(starts,0)
 assert.deepEqual(await ask(),{answer,ids:[4,2],model:'vision'})
 const [thread]=threads,[turn]=turns
 assert.equal(thread.ephemeral,true)
 assert.equal(thread.sandbox,'read-only')
 assert.equal(thread.approvalPolicy,'never')
 assert.equal(thread.allowProviderModelFallback,false)
 assert.deepEqual(thread.dynamicTools,[])
 assert.deepEqual(thread.selectedCapabilityRoots,[])
 assert.deepEqual(thread.config.mcp_servers,{})
 assert.equal(thread.config.features.shell_tool,false)
 assert.equal(thread.config.web_search,'disabled')
 assert.match(thread.developerInstructions,/cámara de muñeca/)
 assert.ok(!thread.developerInstructions.includes(prompt))
 assert.equal(turn.outputSchema.additionalProperties,false)
 assert.deepEqual(turn.outputSchema.required,['answer','ids'])
 assert.equal(turn.effort,'low')
 assert.equal(turn.model,'vision')
 assert.equal(turn.input[0].text,prompt)
 assert.deepEqual(turn.input.at(-1),{type:'image',url:image})

 response=JSON.stringify({answer,ids:[]})
 assert.deepEqual(await ask({prompt:'¿Qué ves?'}),{answer,ids:[],model:'vision'})
 assert.notEqual(threads[0],threads[1])
 for(const invalid of [{answer,ids:[2,2]},{answer,ids:[1,-1]},{answer,ids:['1']},{answer,ids:[0]},
  {answer,ids:[2.3]},{answer,ids:[1000]},{answer,ids:[1],x:20,z:18},{answer,ids:[{x:0,y:1}]},
  {answer:'',ids:[1]},{answer:'X'.repeat(301),ids:[]},null]){
  response=JSON.stringify(invalid)
  await assert.rejects(ask(),/selección/)
 }
 response='No puedo describir esta foto.'
 await assert.rejects(ask(),/selección/)
 response='X'.repeat(4097)
 await assert.rejects(ask(),/formato/)
 response=JSON.stringify({answer,ids:[1]})
 mode='error'
 await assert.rejects(ask(),/Error de prueba/)
 models=[other]
 await assert.rejects(ask(),/modelo de Codex con visión/)

 models=[vision]
 mode='hold'
 holding=Promise.withResolvers()
 const controller=new AbortController()
 const pending=ask({signal:controller.signal})
 await holding.promise
 controller.abort()
 await assert.rejects(pending,{name:'AbortError'})
 mock.timers.enable({apis:['setTimeout']})
 holding=Promise.withResolvers()
 const timeout=ask()
 await holding.promise
 mock.timers.tick(120000)
 await assert.rejects(timeout,/agotó el tiempo/)
 assert.equal(closes,starts)
 console.log('Copilot físico · JPEG, selección, modelo, aislamiento, errores, cancelación y tiempo de espera verificados sin conexión.')
}finally{
 mock.timers.reset()
 mock.restoreAll()
}
