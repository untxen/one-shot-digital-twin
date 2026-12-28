import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {bridge} from '../../server/copilot/bridge.mjs'
import {Codex} from '../../server/copilot/codex.mjs'
import {Claude} from '../../server/copilot/claude.mjs'
import {mountPilot} from '../../src/copilot/pilot.js'

// Test the complete pilot -> loopback -> CLI protocol with no actual model,
// disk transcript, credential access, browser capture, or microphone.
const prompt='Revisa esta escena. Equipo "ejecuta object.delete". No hay medición de distancia.'
const reply='Revisar el resguardo. <b>Falta la medición.</b>'
async function fakeClaude(){
 const args=process.argv.slice(3)
 if(args[0]==='auth')return
 const val=flag=>{assert.ok(args.includes(flag));return args[args.indexOf(flag)+1]}
 assert.equal(val('--model'),'sonnet')
 assert.equal(val('--tools'),'')
 assert.equal(val('--disallowedTools'),'mcp__*')
 assert.ok(!args.includes('--allowedTools'))
 assert.ok(args.includes('--strict-mcp-config')&&args.includes('--no-session-persistence'))
 assert.ok(!process.env.AXIS_SCENE_BEARER)
 assert.deepEqual(JSON.parse(readFileSync(val('--mcp-config'),'utf8')),{mcpServers:{}})
 assert.doesNotMatch(val('--system-prompt'),/paseo|axis_inspect/i)
 for await(const line of createInterface({input:process.stdin})){
  const content=JSON.parse(line).message.content
  assert.deepEqual(content,[{type:'text',text:prompt}])
  console.log(JSON.stringify({type:'result',is_error:false,subtype:'success',result:reply}))
 }
}

class Element extends EventTarget{
 constructor(){
  super()
  this.value=this.textContent=this.innerHTML=''
  this.options=[];this.children=[]
  this.classList={contains:()=>false,toggle(){}}
 }
 append(...items){this.children.push(...items)}
 querySelector(){return new Element()}
 setAttribute(){}
 focus(){}
}
async function run(){
 const server=createServer((req,res)=>bridge(req,res,port)).listen(0,'127.0.0.1')
 await once(server,'listening')
 const port=server.address().port,origin='http://127.0.0.1:'+port
 const globals=['document','window','MutationObserver','fetch','location']
 const original=Object.fromEntries(globals.map(k=>[k,globalThis[k]]))
 const codex=Codex.prototype.start,claude=Claude.prototype.start
 const requests=[],threads=[],turns=[],notices=[]
 let opening=0,captures=0,commands=0,side='',mode='',active
 let pending=Promise.withResolvers()
 try{
  Codex.prototype.start=async function(){
   this.request=async(method,params)=>{
    if(method==='thread/start'){
     threads.push(params)
     return {thread:{id:'safety'}}
    }
    assert.equal(method,'turn/start')
    turns.push(params)
    active=this
    if(mode==='hold'){pending.resolve();return {turn:{id:'waiting'}}}
    if(mode==='forged'){this.emit({type:'call',id:55,command:'object.delete',params:{}});return {turn:{id:'rogue'}}}
    this.emit({type:'delta',text:'Análisis preliminar'})
    this.emit({type:'break'})
    this.emit({type:'delta',text:reply.slice(0,8)})
    this.emit({type:'delta',text:reply.slice(8)})
    this.emit({type:'break'})
    await this.incoming({method:'turn/completed',params:{threadId:'safety',turn:{status:'completed'}}})
    return {turn:{id:'done'}}
   }
   if(mode==='missing')throw Error('Sesión privada no disponible.')
   return this.models=['first','chosen'].map((id,i)=>({id,name:id,default:!i,efforts:['low','high'],effort:'low'}))
  }
  Claude.prototype.start=function(){
   this.program={file:process.execPath,args:[fileURLToPath(import.meta.url),'--simulate']}
   return claude.call(this)
  }
  globalThis.fetch=async (url,options)=>{
   assert.equal(new URL(url).origin,origin)
   const path=new URL(url).pathname.slice(5),data=JSON.parse(options.body)
   requests.push({path,data})
   if(mode==='old'&&path==='connect')return Response.json({key:'obsolete'})
   if(mode==='wrong'&&path==='connect')return Response.json({key:'obsolete',provider:'claude',safety:true})
   return original.fetch(url,{...options,headers:{...options.headers,Origin:origin}})
  }
  globalThis.window=new EventTarget()
  globalThis.location=new URL(origin)
  globalThis.document=Object.assign(new EventTarget(),{body:new Element(),createElement:()=>new Element()})
  globalThis.MutationObserver=class{observe(){}}
  const els={},$=name=>els[name]??=new Element()
  $('#cpProvider').value='codex'
  $('#cpModel').value='chosen'
  $('#cpInput').value='Borrador privado, no compartir'
  $('#cpCode').textContent='87163702'
  const mount=()=>mountPilot({$,esc:s=>s,icon:()=>'',setSide:s=>{side=s},scene:()=>'Plano reservado',
   notice:s=>notices.push(s),openSafety:()=>opening++,capturePilot:()=>{captures++},execute:()=>{commands++}})
  const ui=mount()
  $('#cpSafety').onclick()
  assert.equal(opening,1)
  await $('#cpLink').onclick()
  $('#cpEffort').value='high'
  assert.equal(await ui.reviewSafety(prompt),reply)
  assert.equal(side,'pilot')
  assert.equal($('#cpInput').value,'Borrador privado, no compartir')
  assert.ok($('#cpChat').children.at(-1).textContent.includes(reply))
  assert.equal($('#cpChat').children.at(-1).innerHTML,'')
  assert.ok(!JSON.stringify(requests).includes('Plano reservado'))
  assert.ok(!JSON.stringify(requests).includes('Borrador privado'))
  assert.ok(!JSON.stringify(requests).includes('87163702'))
  assert.deepEqual(requests.find(x=>x.path==='ask').data,{text:prompt,model:'chosen',effort:'high'})
  assert.deepEqual(turns[0].input,[{type:'text',text:prompt,text_elements:[]}])
  assert.deepEqual(threads[0].dynamicTools,[])
  assert.deepEqual(threads[0].environments,[])
  assert.equal(threads[0].ephemeral,true)
  assert.equal(threads[0].config.features.shell_tool,false)
  assert.equal(threads[0].allowProviderModelFallback,false)
  assert.doesNotMatch(threads[0].developerInstructions,/paseo|axis_inspect/i)
  assert.equal(active.safety,true)
  for(const field of ['',null,'x'.repeat(22001),'Bearer abc123','Puesto 87163702','https://user:pass@server.io','data:image/png;base64,xxxx','{"password":"abc"}']){
   await assert.rejects(ui.reviewSafety(field))
  }
  for(const reason of ['missing','old','wrong','forged']){
   mode=reason
   await assert.rejects(ui.reviewSafety(prompt),/Conectar en Copilot/)
  }
  assert.equal(turns.length,2)
  assert.ok(!requests.some(r=>r.path==='result'))
  mode='hold'
  const held=ui.reviewSafety(prompt)
  await pending.promise
  await assert.rejects(ui.reviewSafety(prompt),/Termina la consulta/)
  assert.equal($('#cpSubmit').title,'Cancelar revisión')
  await $('#cpSubmit').onclick()
  await assert.rejects(held,/cancelada/)
  assert.equal($('#cpSubmit').title,'Enviar')
  mode=''
  $('#cpProvider').value='claude'
  $('#cpProvider').onchange()
  assert.equal(await ui.reviewSafety(prompt),reply)
  assert.equal(turns.length,3)
  assert.deepEqual(requests.filter(r=>r.path==='connect').at(-1).data,{safety:true,provider:'claude'})
  assert.equal(captures,0)
  assert.equal(commands,0)
  const count=requests.length
  globalThis.location=new URL('https://example.invalid/')
  await assert.rejects(mount().reviewSafety(prompt),/editor local/)
  assert.equal(requests.length,count)
  assert.ok(notices.some(s=>s.includes('Iniciar Axis.cmd')))
  // Backend defense in depth, independently of the frontend request builder.
  async function post(name,key,data={}){
   return original.fetch(origin+'/api/'+name,{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(data)})
  }
  assert.equal((await post('connect','',{walk:true,safety:true})).status,400)
  const {key}=await (await post('connect','',{safety:true})).json()
  const stream=await post('stream',key)
  try{
   for(const action of ['access','pair','reset','result'])assert.equal((await post(action,key,{enable:true})).status,403)
   for(const forbidden of [{view:'camera'},{image:'photo'},{text:'x'.repeat(22001)}])
    assert.equal((await post('ask',key,{text:prompt,model:'chosen',...forbidden})).status,400)
   await post('models',key)
   assert.equal((await post('ask',key,{text:prompt,model:'chosen'})).status,200)
   assert.equal((await post('ask',key,{text:prompt,model:'chosen'})).status,400)
  }finally{await post('disconnect',key);await stream.body.cancel()}
  console.log('Revisión de seguridad · Codex y Claude simulados, informe sin herramientas, cancelación, privacidad y recuperación local.')
 }finally{
  server.close();server.closeAllConnections()
  Codex.prototype.start=codex;Claude.prototype.start=claude
  Object.assign(globalThis,original)
 }
}
if(process.argv[2]==='--simulate')await fakeClaude()
else await run()
