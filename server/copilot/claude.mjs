import {spawn} from 'node:child_process'
import {randomBytes,randomUUID} from 'node:crypto'
import {mkdtempSync,rmdirSync,writeFileSync,unlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createInterface} from 'node:readline'
import {findCli,roleInstructions,turnInput} from './codex.mjs'

// Claude Code resolves aliases for the signed-in account. Listing an alias is
// not a claim that the account has access or quota for that family.
const families=[
 {id:'sonnet',name:'Claude Sonnet',default:true,vision:true,efforts:['low','medium','high'],effort:'medium'},
 {id:'opus',name:'Claude Opus',default:false,vision:true,efforts:['low','medium','high'],effort:'medium'},
 {id:'haiku',name:'Claude Haiku',default:false,vision:true,efforts:['default'],effort:'default'}
]
const loginError='Claude Code no tiene una sesión disponible. Comprueba claude auth status en tu PC.'
const cliError='No se pudo iniciar Claude Code. Comprueba su instalación, la sesión y la compatibilidad con --restricted (2.1.248 o posterior).'
const mcpError='Claude Code no pudo conectarse al MCP de esta pestaña. Revisa las restricciones locales y vuelve a conectar.'

function environment(){
 // Do not inherit unrelated credentials, shell startup flags or other CLI
 // configuration overrides from the parent server process.
 const env={}
 const keep=/^(HOME|USER|USERPROFILE|USERNAME|HOMEDRIVE|HOMEPATH|APPDATA|LOCALAPPDATA|PROGRAMDATA|PROGRAMFILES(?:\(x86\))?|PATH|PATHEXT|SYSTEMROOT|WINDIR|COMSPEC|TEMP|TMP|TMPDIR|LANG|LC_ALL|XDG_CONFIG_HOME|XDG_RUNTIME_DIR|DBUS_SESSION_BUS_ADDRESS|HTTPS?_PROXY|SSL_CERT_FILE|NODE_EXTRA_CA_CERTS|CLAUDE_CONFIG_DIR|CLAUDE_CODE_OAUTH_TOKEN|ANTHROPIC_API_KEY)$/i
 for(const [name,value] of Object.entries(process.env))if(keep.test(name))env[name]=value
 return {...env,NO_PROXY:'127.0.0.1,localhost,::1',
  CLAUDE_CODE_RESTRICTED:'1',CLAUDE_CODE_SKIP_PROMPT_HISTORY:'1',CLAUDE_CODE_DISABLE_CLAUDE_MDS:'1',
  CLAUDE_CODE_DISABLE_AUTO_MEMORY:'1',CLAUDE_CODE_DISABLE_BACKGROUND_TASKS:'1',CLAUDE_CODE_DISABLE_TERMINAL_TITLE:'1',
  CLAUDE_CODE_DISABLE_SHELL_HEAD_START:'1',CLAUDE_CODE_DISABLE_ARTIFACT:'1',CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:'1',
  ENABLE_CLAUDEAI_MCP_SERVERS:'false',ENABLE_TOOL_SEARCH:'false'}
}

function launch(program,args,cwd,env,stdio){
 return spawn(program.file,[...program.args,...args],{cwd,env,stdio,shell:false,windowsHide:true})
}

function contentBlocks(text,image,view){
 // Shares the bounds, canonical JPEG verification, and separation of user
 // intent from untrusted scene data with the Codex provider.
 return turnInput(text,image,view,true).map(item=>item.type==='image'?
  {type:'image',source:{type:'base64',media_type:'image/jpeg',data:item.url.slice(item.url.indexOf(',')+1)}}:
  {type:'text',text:item.text})
}

function failure(message){
 // Never echo raw stderr, prompts, MCP credentials or account metadata.
 if(/authenticat|not logged|login|api key|401/i.test(message))return loginError
 if(/rate.limit|quota|usage limit|429/i.test(message))return 'Claude Code ha alcanzado un límite de uso. Revisa la cuota de tu cuenta.'
 if(/model|access|403/i.test(message))return 'Modelo de Claude no disponible para esta cuenta. Elige otro modelo.'
 if(/max.turns/i.test(message))return 'Claude Code alcanzó el límite de pasos de esta consulta. Comprueba el estado antes de continuar.'
 return 'Claude Code no completó la respuesta. Revisa tu conexión y la disponibilidad del modelo.'
}

export class Claude {
 constructor(tools,port,emit,walk=false,safety=false){
  this.tools=safety?[]:tools;this.port=port;this.emit=emit;this.walk=walk;this.safety=safety
  this.models=[];this.proc=null;this.mcpKey=null;this.running=false;this.timeoutMs=180000
  this.program=findCli('claude')
 }
 async start(){
  if(this.closed)throw Error('Conexión cerrada.')
  if(this.models.length)return this.models
  if(!this.program)throw Error('No se encontró Claude Code. Comprueba que claude esté instalado y en el PATH de este PC.')
  if(this.pending)return this.pending
  // The documented status exit code suffices. Do not retain or print stdout
  // (it can include the account email) and never initiate an interactive login.
  this.pending=new Promise((resolve,reject)=>{
   const cwd=mkdtempSync(join(tmpdir(),'axis-auth-'))
   const p=this.probe=launch(this.program,['auth','status'],cwd,environment(),'ignore')
   const timer=setTimeout(()=>p.kill(),9000)
   p.on('error',()=>reject(Error(cliError)))
   p.once('close',code=>{
    clearTimeout(timer)
    try{rmdirSync(cwd)}catch{}
    this.probe=null
    if(this.closed||code!==0){reject(Error(code===1?loginError:cliError));return}
    this.models=families
    resolve(this.models)
   })
  })
  try{return await this.pending}finally{this.pending=null}
 }
 open(model,effort){
  const dir=mkdtempSync(join(tmpdir(),'axis-claude-'))
  const config=join(dir,'.mcp.json')
  const cleanup=()=>{try{unlinkSync(config)}catch{}try{rmdirSync(dir)}catch{}}
  const key=this.safety?null:randomBytes(32).toString('base64url'),session=randomUUID()
  const settings={disableAllHooks:true,disableClaudeAiConnectors:true,enableArtifact:false,autoMemoryEnabled:false}
  const names=this.tools.map(tool=>'mcp__axis__'+tool.name)
  const prompt=roleInstructions(this.walk,this.safety)+(names.length?'\nLos nombres de las herramientas disponibles en esta sesión son '+names.join(', ')+'.':'')
  // --restricted loads only managed settings and the settings below, and
  // preserves subscription login. --tools "" removes all built-in tools.
  // The only MCP server receives a per-process token via environment
  // expansion. It never appears in argv, the file, the browser, or logs.
  const args=['-p','--restricted','--verbose','--input-format','stream-json','--output-format','stream-json',
   '--include-partial-messages','--no-session-persistence','--session-id',session,'--max-turns','32',
   '--disable-slash-commands','--tools','','--permission-mode','dontAsk',...(this.safety?['--disallowedTools','mcp__*']:['--allowedTools',...names]),
   '--strict-mcp-config','--mcp-config',config,'--settings',JSON.stringify(settings),
   '--system-prompt',prompt,'--model',model]
  if(effort!=='default')args.push('--effort',effort)
  let child
  try{
   const mcpServers=this.safety?{}:{axis:{type:'http',url:'http://127.0.0.1:'+this.port+'/mcp',headers:{Authorization:'Bearer ${AXIS_SCENE_BEARER}'}}}
   writeFileSync(config,JSON.stringify({mcpServers}),{flag:'wx',mode:0o600})
   const env=environment()
   if(key)env.AXIS_SCENE_BEARER=key
   child=launch(this.program,args,dir,env,['pipe','pipe','ignore'])
  }catch{cleanup();throw Error(cliError)}
  this.proc=child;this.session=session;this.mcpKey=key
  this.model=model;this.effort=effort
  const fail=()=>{if(child===this.proc)this.abort(cliError)}
  child.stdin.on('error',fail);child.stdout.on('error',fail);child.once('error',fail)
  child.once('close',()=>{cleanup();fail()})
  createInterface({input:child.stdout}).on('line',line=>{
   if(child!==this.proc||!this.running)return
   try{this.incoming(JSON.parse(line))}catch{this.abort('Claude Code devolvió una respuesta de formato inesperado.')}
  })
 }
 incoming(event){
  if(event.parent_tool_use_id)return
  if(event.type==='system'&&event.subtype==='init'){
   const available=event.mcp_servers?.find(s=>s.name==='axis')
   if(available&&available.status==='failed')this.abort(mcpError)
   return
  }
  if(event.type==='stream_event'){
   const e=event.event
   if(e?.type==='message_start')this.streamed=false
   if(e?.type==='content_block_delta'&&e.delta?.type==='text_delta'){
    this.streamed=true;this.delta(e.delta.text)
   }
  }else if(event.type==='assistant'){
   if(event.error){this.abort(failure(event.error));return}
   if(!this.streamed)for(const block of event.message?.content||[])if(block.type==='text')this.delta(block.text)
   // Do not replay the full assistant message after its text deltas.
   this.boundary=this.sent
   this.streamed=false
  }else if(event.type==='result'){
   if(event.is_error||event.subtype!=='success'){
    this.abort(failure([event.subtype,event.result,...(Array.isArray(event.errors)?event.errors:[])].join(' ')))
    return
   }
   if(!this.sent)this.delta(event.result)
   this.finish(this.sent?undefined:'Claude Code no devolvió texto.')
  }
 }
 delta(text){
  if(typeof text!=='string'||!text)return
  if(this.boundary){this.boundary=false;this.emit({type:'break'})}
  this.sent=true;this.emit({type:'delta',text})
 }
 async ask({text,model,effort,image,view}){
  if(this.running)throw Error('Claude Code está ocupado.')
  const choice=this.models.find(m=>m.id===model)
  if(this.closed||!choice||effort!=null&&!choice.efforts.includes(effort))throw Error('Modelo o nivel de razonamiento no disponible.')
  effort??=choice.effort
  const content=contentBlocks(text,image,view)
  if(this.proc&&(this.model!==model||this.effort!==effort))this.reset()
  if(!this.proc)this.open(model,effort)
  this.running=true;this.sent=this.streamed=this.boundary=false
  this.timer=setTimeout(()=>this.abort('Se agotó el tiempo de respuesta de Claude Code.'),this.timeoutMs)
  const turn={type:'user',session_id:this.session,uuid:randomUUID(),parent_tool_use_id:null,message:{role:'user',content}}
  this.proc.stdin.write(JSON.stringify(turn)+'\n')
 }
 finish(error,stopped=false){
  if(!this.running)return
  clearTimeout(this.timer);this.running=false
  this.emit({type:'done',error,stopped})
 }
 dispose(){
  const p=this.proc
  this.proc=null;this.mcpKey=null;this.session=null
  if(p){
   p.stdin.end();p.kill()
   setTimeout(()=>{if(p.exitCode===null&&p.signalCode===null)p.kill('SIGKILL')},1500).unref()
  }
 }
 abort(message){
  this.dispose();this.finish(message)
 }
 async stop(){
  if(!this.running)return
  this.dispose();this.finish(undefined,true)
 }
 reset(){
  if(this.running)throw Error('Detén primero la respuesta.')
  this.dispose()
 }
 close(){
  this.closed=true;this.probe?.kill();this.dispose()
  clearTimeout(this.timer);this.running=false;this.models=[]
 }
}
