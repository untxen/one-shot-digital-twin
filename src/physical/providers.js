import {t,lang} from './language.js'
import {$,dialog,close,toast} from './ui.js'

let profiles={}
export const providerName=engine=>({codex:'Codex',local:t('Visión local','Local vision'),nvidia:'NVIDIA Cosmos',remote:t('Otro servidor','Other server')})[engine]
const options=[
 ['codex','Codex'],['nvidia','NVIDIA Cosmos'],['remote',providerName('remote')]
]
const localBase='http://127.0.0.1:8000/v1'
const presets=[
 [t('Cosmos 3 Nano Reasoner · NIM local','Cosmos 3 Nano Reasoner · local NIM'),localBase,'nvidia/cosmos3-nano-reasoner'],
 [t('Cosmos Reason 2 · NIM local','Cosmos Reason 2 · local NIM'),localBase,'nvidia/cosmos-reason2-8b'],
 [t('Catálogo de NVIDIA · consultar modelos','NVIDIA catalog · fetch models'),'https://integrate.api.nvidia.com/v1','']
]
export const defaultModel=key=>profiles[key]?.model||''
async function request(data,signal){
 const r=await fetch('./api/physical/profiles',{method:'POST',signal,headers:{'Content-Type':'application/json','X-Easy-Twin':'physical'},body:JSON.stringify({...data,language:lang})})
 if(r.status===404)throw Error(t('Inicia el servidor de Physical AI.','Start the Physical AI server.'))
 const result=await r.json()
 if(!r.ok)throw Error(result.error||t('No se pudo acceder al servidor.','Unable to access the server.'))
 if(result.profiles)profiles=result.profiles
 return result
}
export const refreshProfiles=()=>request({action:'list'})
export const needsProfile=k=>['nvidia','remote'].includes(k)&&!profiles[k]
export function disclosure(key,model){
 const profile=profiles[key]
 if(needsProfile(key))return t('Configura el servidor y el modelo con el botón de ajustes.','Use settings to configure the server and model.')
 const host=profile?.base?new URL(profile.base).host:providerName(key)
 return t('La foto numerada y el prompt se envían a ','The numbered photo and prompt go to ')+host+
  ((model||profile?.model)?' · '+(model||profile.model):'.')
}

export function settings(initial,model,onApply){
 const root=dialog(t('Modelo de visión','Vision model'),'<form id="providerForm" autocomplete="off">'+
  '<label>'+t('Proveedor','Provider')+'<select id="provider"></select></label>'+
  '<div id="service"><label id="presetLabel">'+t('Configuración rápida','Quick setup')+'<select id="preset"></select></label>'+
  '<label>'+t('URL base de la API','API base URL')+'<input id="base" type="url" autocomplete="off" placeholder="https://…/v1"></label>'+
  '<label>'+t('Clave de API · opcional','API key · optional')+'<input type="password" id="token" autocomplete="new-password" maxlength="4096"></label>'+
  '<p id="security"></p></div>'+
  '<label>'+t('Identificador del modelo','Model ID')+'<input id="modelId" autocomplete="off" maxlength="150" spellcheck="false"></label>'+
  '<div class="row"><button id="discover" type="button">'+t('Consultar modelos','List models')+'</button><select id="available" hidden aria-label="Models"></select></div>'+
  '<p id="hint"></p><div id="result" role="status"></div><div class="row dialogActions">'+
  '<button class="danger" id="forget" type="button">'+t('Borrar perfil','Clear profile')+'</button><span class="grow"></span>'+
  '<button class="primary" id="apply">'+t('Guardar y usar','Save and use')+'</button></div></form>')
 const get=id=>root.querySelector('#'+id)
 const provider=get('provider'),base=get('base'),token=get('token'),id=get('modelId'),preset=get('preset')
 const result=get('result'),available=get('available')
 const ac=new AbortController(),form=get('providerForm')
 $('#modal').addEventListener('close',()=>{ac.abort();token.value='';form.remove()},{once:true})
 for(const [k,label] of options)provider.add(new Option(label,k))
 provider.value=initial==='local'?'codex':initial
 preset.add(new Option(t('Personalizado','Custom'),''))
 presets.forEach(([label],i)=>preset.add(new Option(label,String(i))))
 function updateKey(){
  const retained=profiles[provider.value]?.hasKey&&base.value.trim()===profiles[provider.value]?.base
  token.placeholder=retained?t('En memoria · deja en blanco para conservar','In memory · leave blank to keep'):''
  get('security').textContent=t('La clave solo se guarda en memoria hasta cerrar el servidor. Nunca se exporta.','Keys stay in server memory until shutdown. They are never exported.')
 }
 function load(){
  const k=provider.value,profile=profiles[k],codex=k==='codex'
  get('service').hidden=codex;get('presetLabel').hidden=k!=='nvidia'
  get('forget').disabled=!profile||codex&&!profile.model
  base.value=profile?.base||(k==='nvidia'?localBase:'')
  token.value=''
  id.value=(k===initial&&model)||profile?.model||(k==='nvidia'?presets[0][2]:'')
  id.placeholder=codex?t('Automático','Automatic'):t('Nombre del modelo con visión','Vision model ID')
  id.required=!codex;base.required=!codex
  preset.value=String(presets.findIndex(([,b,m])=>base.value===b&&id.value===m))
  if(preset.selectedIndex<0)preset.value=''
  result.textContent='';available.hidden=true
  get('hint').textContent=codex?t('Usa tu sesión de Codex. Si dejas este campo vacío, se usa el modelo de visión predeterminado.','Use your Codex sign-in. Leave blank for the default vision model.'):
   t('Se necesita un modelo visual compatible con Chat Completions. Consulta los modelos del servidor o introduce el ID exacto. Consultar no envía fotos.',
    'Use a vision model compatible with Chat Completions. List models or enter its exact ID. Listing does not send photos.')
  updateKey()
 }
 function values(){
  const engine=provider.value,out={engine}
  if(engine!=='codex'){
   out.base=base.value.trim().replace(/\/chat\/completions\/?$/,'').replace(/\/$/,'')
   if(token.value.trim())out.apiKey=token.value.trim()
  }
  return out
 }
 function lock(on){
  for(const name of ['apply','discover','provider','base','token','modelId','preset','available'])get(name).disabled=on
  get('forget').disabled=on||!profiles[provider.value]
 }
 async function run(action){
  const payload=action==='delete'?{engine:provider.value}:values()
  if(action==='save')payload.model=id.value.trim()
  lock(true);result.textContent=t('Conectando…','Connecting…')
  try{
   const data=await request({action,...payload},ac.signal)
   if(ac.signal.aborted)return
   if(action==='delete'){load();id.value='';result.textContent=t('Perfil eliminado.','Profile cleared.')}
   else if(action==='models'){
    available.replaceChildren(new Option(t('Elegir…','Choose…'),''))
    for(const m of data.models)available.add(new Option(m,m))
    available.hidden=!data.models.length
    result.textContent=data.models.length+t(' modelos disponibles. Selecciona uno que admita imágenes.',' models available. Select one with image support.')
   }else{
    onApply(provider.value,payload.model)
    close();toast(t('Perfil listo para esta sesión.','Profile ready for this session.'))
   }
  }catch(e){if(!ac.signal.aborted)result.textContent=e.message}
  finally{if(!ac.signal.aborted)lock(false)}
 }
 available.onchange=()=>{if(available.value)id.value=available.value}
 provider.onchange=load
 preset.onchange=()=>{
  if(preset.value==='')return
  const [,b,m]=presets[Number(preset.value)]
  if(b!==base.value)token.value=''
  base.value=b;id.value=m;available.hidden=true;updateKey()
 }
 base.oninput=()=>{token.value='';preset.value='';available.hidden=true;updateKey()}
 get('discover').onclick=()=>run('models')
 get('forget').onclick=()=>run('delete')
 get('providerForm').onsubmit=e=>{e.preventDefault();run('save')}
 load()
}
