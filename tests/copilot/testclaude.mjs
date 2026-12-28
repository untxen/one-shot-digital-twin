import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import {createInterface} from 'node:readline'
import {Readable} from 'node:stream'
import {bridge} from '../../server/copilot/bridge.mjs'
import {Claude} from '../../server/copilot/claude.mjs'
import {findCli} from '../../server/copilot/codex.mjs'

// Keep the yellow arm and green straps at the size sent by the viewport.
// The documentation gallery can change resolution and camera independently.
const photo=readFileSync(new URL('./fixtures/palletizer-vision.jpg',import.meta.url)).toString('base64')
const image='data:image/jpeg;base64,'+photo
const emit=m=>console.log(JSON.stringify(m))
const prompt='¿Qué hay delante?'
const view='Cámara A17'
async function fakeCLI(args){
 if(args[0]==='auth'){
  assert.deepEqual(args,['auth','status'])
  assert.equal(process.env.CLAUDE_CODE_RESTRICTED,'1')
  return
 }
 const val=flag=>{assert.ok(args.includes(flag));return args[args.indexOf(flag)+1]}
 for(const flag of ['-p','--restricted','--verbose','--include-partial-messages','--no-session-persistence',
  '--disable-slash-commands','--strict-mcp-config'])assert.ok(args.includes(flag))
 for(const flag of ['--dangerously-skip-permissions','--allow-dangerously-skip-permissions','--plugin-dir','--add-dir'])assert.ok(!args.includes(flag))
 assert.equal(val('--input-format'),'stream-json')
 assert.equal(val('--output-format'),'stream-json')
 assert.equal(val('--tools'),'')
 assert.equal(val('--permission-mode'),'dontAsk')
 assert.ok(JSON.parse(val('--settings')).disableAllHooks)
 assert.equal(process.env.CLAUDE_CODE_SKIP_PROMPT_HISTORY,'1')
 assert.equal(process.env.CLAUDE_CODE_DISABLE_ARTIFACT,'1')
 assert.equal(process.env.ENABLE_CLAUDEAI_MCP_SERVERS,'false')
 const key=process.env.AXIS_SCENE_BEARER
 assert.ok(key&&key.length>=40)
 const config=readFileSync(val('--mcp-config'),'utf8')
 for(const v of [key,prompt,view,photo.slice(0,200)]){
  assert.ok(!config.includes(v))
  assert.ok(!args.join(' ').includes(v))
 }
 const mcp=JSON.parse(config).mcpServers
 assert.deepEqual(Object.keys(mcp),['axis'])
 assert.equal(mcp.axis.type,'http')
 assert.match(mcp.axis.url,/^http:\/\/127\.0\.0\.1:\d+\/mcp$/)
 const token=mcp.axis.headers.Authorization.replace('${AXIS_SCENE_BEARER}',key)
 assert.equal(token,'Bearer '+key)
 let id=0
 const call=async(method,params={})=>{
  const response=await fetch(mcp.axis.url,{method:'POST',headers:{Authorization:token,'Content-Type':'application/json','MCP-Protocol-Version':'2025-11-25'},
   body:JSON.stringify({jsonrpc:'2.0',id:++id,method,params}),signal:AbortSignal.timeout(6000)})
  assert.equal(response.status,200)
  return response.json()
 }
 const init=(await call('initialize',{protocolVersion:'2025-11-25'})).result
 assert.equal(init.serverInfo.name,'axis-openusd')
 const names=(await call('tools/list')).result.tools.map(t=>t.name)
 const walk=names.length===1
 const allowed=args.slice(args.indexOf('--allowedTools')+1,args.indexOf('--strict-mcp-config'))
 assert.deepEqual(allowed,names.map(name=>'mcp__axis__'+name))
 if(walk){
  assert.deepEqual(names,['axis_inspect'])
  assert.match(val('--system-prompt'),/solo lectura/)
  assert.match(init.instructions,/solo lectura/)
 }else assert.deepEqual(names,['axis_inspect','axis_commands','axis_run'])
 if(val('--model')==='haiku')assert.ok(!args.includes('--effort'))
 else assert.ok(['low','medium','high'].includes(val('--effort')))
 emit({type:'system',subtype:'init',mcp_servers:[{name:'axis',status:'connected'}]})
 let n=0
 for await(const line of createInterface({input:process.stdin})){
  const turn=JSON.parse(line),blocks=turn.message.content
  assert.equal(turn.type,'user')
  assert.equal(turn.session_id,val('--session-id'))
  assert.equal(turn.message.role,'user')
  assert.equal(turn.parent_tool_use_id,null)
  n++
  if(blocks[0].text==='pause')continue
  if(blocks[0].text==='error'){
   emit({type:'result',is_error:true,subtype:'error_during_execution',errors:['rate limit '+key+' '+image]})
   continue
  }
  if(blocks[0].text==='result'){
   emit({type:'result',is_error:false,subtype:'success',result:'Resultado breve '+n})
   continue
  }
  assert.equal(blocks[0].text,prompt)
  assert.deepEqual(blocks.map(o=>o.type),['text','text','image'])
  assert.match(blocks[1].text,/no fiable/)
  assert.ok(blocks[1].text.includes(view))
  assert.equal(blocks[2].source.media_type,'image/jpeg')
  assert.equal(blocks[2].source.type,'base64')
  assert.ok(blocks[2].source.data===photo)
  const info=(await call('tools/call',{name:'axis_inspect',arguments:{}})).result
  assert.equal(JSON.parse(info.content[0].text).zone,'A17')
  const edit=await call('tools/call',{name:'axis_run',arguments:{command:'object.create',params:'{"name":"Caja"}'}})
  if(walk)assert.equal(edit.error.code,-32602)
  else assert.equal(JSON.parse(edit.result.content[0].text).name,'Caja')
  emit({type:'stream_event',event:{type:'message_start'}})
  for(const text of ['Vista ','A17'])emit({type:'stream_event',event:{type:'content_block_delta',delta:{type:'text_delta',text}}})
  emit({type:'stream_event',event:{type:'content_block_delta',delta:{type:'input_json_delta',partial_json:'internal'}}})
  emit({type:'assistant',message:{content:[{type:'text',text:'Vista A17'},{type:'thinking',thinking:'internal'}]}})
  emit({type:'result',is_error:false,subtype:'success',result:'Vista A17'})
 }
}

async function suite(real){
 if(real&&!findCli('claude')){console.log('Claude Code no detectado. Prueba real omitida.');return}
 const original=Claude.prototype.start
 let assistant
 if(!real)Claude.prototype.start=function(){
  assistant=this
  this.program={file:process.execPath,args:[fileURLToPath(import.meta.url),'--simulate']}
  return original.call(this)
 }
 const server=createServer((req,res)=>bridge(req,res,port)).listen(0,'127.0.0.1')
 await once(server,'listening')
 const port=server.address().port,origin='http://127.0.0.1:'+port
 let key='',reader
 const post=async(path,data={},opts={})=>{
  const r=await fetch(origin+path,{method:'POST',headers:{Origin:opts.origin??origin,Authorization:'Bearer '+(opts.key??key),'Content-Type':'application/json'},
   body:JSON.stringify(data),signal:AbortSignal.timeout(real?130000:16000)})
  if(path==='/api/stream')return r
  assert.equal(r.status,opts.status||200,path)
  return r.json()
 }
 const api=(path,data,opts)=>post('/api/'+path,data,opts)
 const rpc=(key,status)=>post('/mcp',{jsonrpc:'2.0',method:'tools/call',id:1,params:{name:'axis_inspect',arguments:{}}},{key,status})
 const end=async()=>{
  if(key)await api('disconnect')
  key='';reader?.close();reader=null
 }
 async function connect(walk){
  key=(await api('connect',{provider:'claude',walk})).key
  assert.ok(key)
  const stream=await api('stream')
  reader=createInterface({input:Readable.fromWeb(stream.body)})
  const lines=reader[Symbol.asyncIterator]()
  const next=async()=>JSON.parse((await lines.next()).value)
  assert.equal((await next()).type,'ready')
  const {models}=await api('models')
  assert.deepEqual(models.map(m=>m.id),['sonnet','opus','haiku'])
  assert.ok(models.every(m=>m.vision))
  assert.ok(models[0].default)
  return async()=>{
   let text='',calls=[]
   for(;;){
    const event=await next()
    if(event.type==='done')return {...event,text,calls}
    if(event.type==='delta')text+=event.text
    if(event.type==='call'){
     calls.push(event.command)
     if(event.command==='scene.info')await api('result',{id:event.id,value:{zone:'A17',weightKg:72.4}})
     else{
      assert.equal(event.command,'object.create')
      assert.equal(walk,false)
      assert.deepEqual(event.params,{name:'Caja'})
      await api('result',{id:event.id,value:{name:'Caja'}})
     }
    }
   }
  }
 }
 const ask=(text,extra={},status=200)=>api('ask',{text,model:'sonnet',...extra},{status})
 try{
  const {providers}=await api('providers')
  assert.deepEqual(providers.map(p=>p.id),['codex','claude'])
  assert.ok(providers.every(p=>typeof p.available==='boolean'&&Object.keys(p).length===3))
  await api('providers',{},{origin:'https://example.invalid',status:403})
  await api('connect',{provider:'other'},{status:400})
  await api('connect',{provider:'claude',walk:'true'},{status:400})
  if(real){
   const answer=await connect(true)
   await ask('Consulta axis_inspect e indica el peso en kg, el color del brazo visible y el color de los flejes finos que ciñen las cajas.',{image,view})
   const result=await answer()
   if(result.error)throw Error(result.error)
   assert.ok(result.calls.includes('scene.info')&&/72[.,]4/.test(result.text)&&/amarill/i.test(result.text)&&/verde/i.test(result.text))
   console.log('Claude Code real · MCP de solo lectura y dos colores de la captura verificados.')
   return
  }
  for(const walk of [false,true]){
   const answer=await connect(walk)
   if(walk)await api('access',{enable:true},{status:403})
   await ask(prompt,{model:'--tools'},400)
   await ask(prompt,{effort:'max'},400)
   await ask(prompt,{image:'file:///image.jpg'},400)
   await ask(prompt,{view:'x'.repeat(2201)},400)
   await ask(prompt,{image,view})
   const result=await answer()
   assert.ok(!result.error,result.error)
   assert.deepEqual(result.calls,walk?['scene.info']:['scene.info','object.create'])
   assert.equal(result.text,'Vista A17')
   const privateKey=assistant.mcpKey
   assert.ok(privateKey&&privateKey!==key)
   await rpc(privateKey,401)
   await api('models',{},{key:privateKey,status:401})
   await ask('result')
   assert.equal((await answer()).text,'Resultado breve 2')
   assert.ok(assistant.mcpKey===privateKey)
   await api('reset')
   await rpc(privateKey,401)
   await ask('result')
   assert.equal((await answer()).text,'Resultado breve 1')
   await ask('result',{model:'haiku'})
   assert.equal((await answer()).text,'Resultado breve 1')
   await ask('pause',{model:'haiku'})
   await ask(prompt,{},400)
   await api('reset',{},{status:400})
   const prior=assistant.mcpKey
   await api('stop')
   assert.ok((await answer()).stopped)
   await rpc(prior,401)
   await ask('error',{model:'opus'})
   const failed=await answer()
   assert.match(failed.error,/límite/)
   assert.ok(!failed.error.includes('base64'))
   assistant.timeoutMs=120
   await ask('pause')
   const expired=assistant.mcpKey
   assert.match((await answer()).error,/tiempo/)
   await rpc(expired,401)
   await end()
  }
  console.log('Claude Code simulado · entrada multimodal, streaming, MCP del editor y solo lectura, credencial efímera, detención y reinicio.')
 }finally{
  try{await end()}finally{server.close();server.closeAllConnections();Claude.prototype.start=original}
 }
}

if(process.argv[2]==='--simulate')await fakeCLI(process.argv.slice(3))
else{
 await suite(false)
 if(process.argv.includes('--claude'))await suite(true)
}
