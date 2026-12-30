import originals from '../../assets/nvidia/effectors/index.json' with {type:'json'}
import {identify} from './catalog.js'

export const central='https://nvidia-simready-central.hf.space'
const repo='https://huggingface.co/datasets/'
const revision='c74182d26508a5dcc5fffe8c0915d95f01a19947'
const filter='isaac:robotType=End Effector,simready_metadata_validation__profile=Robot-Gripper,central:category=Q1340324,central:category=Q1545507,simready_metadata_qcode=Q1340324,simready_metadata_qcode=Q1545507'
const tr=(es,en)=>globalThis.document?.documentElement?.lang==='en'?en:es
const names={
 'hand-e':'Robotiq Hand-E','2f-85':'Robotiq 2F-85','2f-140':'Robotiq 2F-140',
 'egk-25':'SCHUNK EGK 25','egu-50':'SCHUNK EGU 50','ezu-35':'SCHUNK EZU 35',
 'svh-left':'SCHUNK SVH · L','svh-right':'SCHUNK SVH · R',
 'inspire-rh56':'Inspire RH56DFX','allegro':'Wonik Allegro Hand',
 'ability-left-large':'PSYONIC Ability · L / Large','ability-left-small':'PSYONIC Ability · L / Small',
 'ability-right-large':'PSYONIC Ability · R / Large','ability-right-small':'PSYONIC Ability · R / Small'
}
export const graspTools=['hand-e','2f-85','2f-140']
export const axes=['auto','+Z','-Z','+Y','-Y','+X','-X']
const baseTools=['parallel','flex','vacuum','pad4','pad6']
export const factoryTools=Object.entries(originals).map(([id,entry])=>{
 const url=repo+'nvidia/isaacsim-assets/blob/'+revision+'/'+entry.folder+'/'+entry.root
 return {...identify({url}),id,name:names[id]||id,image:'effectors/'+id+'.png',...entry}
})
// Store an immutable dataset, revision, root layer and rigid attachment frame.
// Never store a signed CDN link or silently move an existing scene to a newer file.
function fromURL(url,axis='auto',roll=0){
 if(typeof url!=='string'||url.length>2048||!axes.includes(axis)||![0,90,180,270].includes(roll))return
 const item=identify({url})
 if(!item||!item.folder||!/^[a-f0-9]{40}$/.test(item.rev)||/[\u0000-\u001f]/.test(item.path))return
 const key=item.dataset+'/'+item.rev+'/'+item.path.split('/').map(encodeURIComponent).join('/')
 const source=repo+item.dataset+'/blob/'+key.slice(item.dataset.length+1)
 if(source!==url)return
 const id='simready:'+axis+':'+roll+':'+key
 if(item.dataset.startsWith('onrobot/'))item.name=item.name.toUpperCase().replace(/^ONROBOT /,'OnRobot ')
 return {...item,id,axis,roll,remote:true}
}
export function lookupTool(id){
 if(typeof id!=='string')return
 if(Object.hasOwn(originals,id))return factoryTools.find(v=>v.id===id)
 if(!id.startsWith('simready:')||id.length>2100)return
 const m=/^simready:(auto|[+-][XYZ]):(0|90|180|270):([\w.-]+\/[\w.-]+)\/(.+)$/.exec(id)
 if(!m)return
 return fromURL(repo+m[3]+'/blob/'+m[4],m[1],+m[2])
}
export const isTool=id=>baseTools.includes(id)||!!lookupTool(id)
export function mountID(item,axis,roll){
 return fromURL(item.url,axis,roll)?.id
}
const cacheKey='easy-twin.simready.effectors.v1'
function combine(urls){
 const seen=new Set(factoryTools.map(i=>i.url)),all=[...factoryTools]
 for(const url of urls){
  if(seen.has(url))continue
  const item=fromURL(url)
  if(item){all.push(item);seen.add(url)}
 }
 return all
}
export function cachedTools(){
 try{
  const cache=JSON.parse(globalThis.localStorage?.getItem(cacheKey)||'[]')
  if(Array.isArray(cache))return combine(cache)
 }catch{}
 return [...factoryTools]
}
// Filter on the publisher's metadata. A similarity query for “gripper” also
// returns entire robots, factory cells and unrelated hand tools.
export async function discoverTools(signal){
 const urls=[],size=64,seen=new Set()
 for(let offset=0;;offset+=size){
  const params=new URLSearchParams({filter_by_properties_include_any:filter,limit:size,offset,return_images:false})
  const response=await fetch(central+'/search?'+params,{signal:AbortSignal.any([signal,AbortSignal.timeout(18000)]),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})
  if(!response.ok)throw Error('SimReady Central · '+response.status)
  const rows=await response.json()
  if(!Array.isArray(rows))throw Error('SimReady Central')
  const count=seen.size
  for(const row of rows){
   if(!seen.has(row?.url)&&fromURL(row?.url)){urls.push(row.url);seen.add(row.url)}
  }
  if(rows.length<size)break
  if(count===seen.size)throw Error('SimReady Central · '+tr('página repetida','repeated page'))
 }
 signal.throwIfAborted()
 if(!urls.length)throw Error('SimReady Central')
 try{globalThis.localStorage?.setItem(cacheKey,JSON.stringify(urls))}catch{}
 return combine(urls)
}
export const downloadLink=item=>central+'/download/asset?asset_url='+encodeURIComponent(item.url)
export function publisher(item){
 const org=item.dataset.split('/')[0]
 const publishers={nvidia:'NVIDIA',onrobot:'OnRobot','Robotiq-Official':'Robotiq',frankarobotics:'Franka Robotics'}
 return Object.hasOwn(publishers,org)?publishers[org]:org
}
