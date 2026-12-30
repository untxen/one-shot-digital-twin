import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {unzipSync,zipSync,strToU8,strFromU8} from 'fflate'
import originals from '../../assets/nvidia/effectors/index.json' with {type:'json'}
import {axes,cachedTools,central,discoverTools,downloadLink,graspTools,
 isTool,lookupTool,mountID,publisher} from '../../src/catalog/effectors.js'
import {obtainTool,unpackTool} from '../../src/catalog/effector-download.js'

const rev='c74182d26508a5dcc5fffe8c0915d95f01a19947'
const hub='https://huggingface.co/datasets/'
const example=hub+'onrobot/example/blob/'+rev+'/Tool/simready_usd/sm_Test.usda'
const asset=name=>new URL('../../assets/nvidia/effectors/'+name,import.meta.url)
const factoryTools=Object.keys(originals).map(lookupTool)
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const readJSON=bytes=>JSON.parse(strFromU8(bytes))
const json=value=>strToU8(JSON.stringify(value))
const manifestName='com.nvidia.simready.packaging.json'
const bomName='com.nvidia.simready.packaging.bom.json'
const bomPath='.metadata/'+bomName
const signal=()=>new AbortController().signal
function replace(t,name,value){
 const desc=Object.getOwnPropertyDescriptor(globalThis,name)
 Object.defineProperty(globalThis,name,{value,configurable:true})
 t.after(()=>{if(desc)Object.defineProperty(globalThis,name,desc);else delete globalThis[name]})
}

test('NVIDIA packages · original layers, BOM, licenses, checksums and thumbnails',async()=>{
 const hashes=new Map(readFileSync(asset('SHA256SUMS'),'utf8').trim().split(/\r?\n/).map(line=>{
  const [digest,path]=line.split('  ')
  return [path,digest]
 }))
 assert.equal(factoryTools.length,14)
 assert.equal(new Set(factoryTools.map(t=>t.id)).size,14)
 assert.deepEqual(factoryTools.filter(t=>t.remote).map(t=>t.id).sort(),['svh-left','svh-right'])
 assert.deepEqual(graspTools,['hand-e','2f-85','2f-140'])
 for(const item of factoryTools){
  const {id,root,folder,path,license}=item
  assert.equal(lookupTool(id),item)
  assert.equal(publisher(item),'NVIDIA')
  assert.equal(item.rev,rev)
  assert.equal(path,folder+'/'+root)
  assert.equal(item.url,hub+'nvidia/isaacsim-assets/blob/'+rev+'/'+path)
  assert.equal(license,id==='allegro'?'BSD-2-Clause':'CC-BY-4.0')
  assert.match(item.sha256,/^[a-f0-9]{64}$/)
  const image=readFileSync(asset(id+'.png'))
  assert.equal(image.readUInt32BE(),0x89504e47)
  assert.equal(sha(image),hashes.get(folder+'/.thumbs/256x256/'+root+'.png'))
  assert.equal(sha(readFileSync(asset('licenses/'+license+'.txt'))),hashes.get(folder+'/.metadata/license.txt'))
  assert.equal(sha(readFileSync(asset('licenses/NVIDIA-MDL.txt'))),hashes.get(folder+'/materials/mdl/license.txt'))
  const zip=asset(id+'.zip')
  if(item.remote){assert.equal(existsSync(zip),false);continue}
  const bytes=readFileSync(zip)
  assert.equal(sha(bytes),item.sha256,id)
  const files=unzipSync(bytes)
  const manifest=readJSON(files[manifestName])
  assert.equal(manifest.license,license)
  assert.deepEqual(readJSON(files['.metadata/com.nvidia.simready.root_usds.json']).entries,[root])
  for(const entry of manifest.metadata)assert.equal(sha(files['.metadata/'+entry.name]),entry.hash.sha256)
  for(const entry of readJSON(files[bomPath]).items){
   const data=files[entry.relative_path]
   assert.equal(data?.length,entry.size,id+' · '+entry.relative_path)
   assert.equal(sha(data),entry.hash.sha256)
  }
  const expected=[...hashes.keys()].filter(p=>p.startsWith(folder+'/')).sort()
  assert.deepEqual(Object.keys(files).map(name=>folder+'/'+name).sort(),expected)
  for(const [name,file] of Object.entries(files))assert.equal(sha(file),hashes.get(folder+'/'+name))
  // The download service wraps the original contents in a dataset folder.
  if(id==='hand-e'){
   const wrapped=Object.fromEntries(Object.entries(files).map(([name,data])=>[folder+'/'+name,data]))
   const pkg=await unpackTool(item,zipSync(wrapped,{level:0}))
   assert.equal(pkg.path,path)
   assert.equal(pkg.license,license)
   assert.equal(sha(pkg.files[path]),sha(files[root]))
  }
 }
})

test('Attachment IDs retain the immutable revision, approach axis and roll',()=>{
 assert.deepEqual([...axes].sort(),['auto','+Z','-Z','+Y','-Y','+X','-X'].sort())
 const ids=new Set()
 for(const axis of axes)for(const roll of [0,90,180,270]){
  const id=mountID({url:example},axis,roll),item=lookupTool(id)
  assert.equal(id,'simready:'+axis+':'+roll+':onrobot/example/'+rev+'/Tool/simready_usd/sm_Test.usda')
  assert.equal(isTool(id),true)
  assert.equal(item.axis,axis);assert.equal(item.roll,roll)
  assert.equal(item.url,example)
  assert.equal(item.rev,rev)
  assert.equal(item.folder,'Tool')
  assert.equal(item.path,'Tool/simready_usd/sm_Test.usda')
  assert.equal(publisher(item),'OnRobot')
  assert.equal(mountID(item,axis,roll),id)
  ids.add(id)
 }
 assert.equal(ids.size,28)
 for(const [axis,roll] of [['X',0],['+Y',-90],['-Z',360],['auto','90']])
  assert.equal(mountID({url:example},axis,roll),undefined)
 for(const id of ['pad4','pad6','parallel','flex','vacuum'])assert.ok(isTool(id))
 for(const id of ['constructor','__proto__',null,'','simready:+X:45:whatever'])assert.ok(!isTool(id))
 for(const url of [
  example.replace(rev,'main'),example.replace(rev,rev.slice(0,12)),
  example.replace('/blob/','/resolve/'),example.replace('huggingface.co','example.org'),
  example.replace('Tool/','../'),example.replace('Tool/','%2e%2e/'),example.replace('Tool/','Tool%5C/'),
  example.replace('Tool/','__proto__/'),example.replace('Tool/','%00/'),example+'?signature=x'
 ])assert.equal(mountID({url},'auto',0),undefined,url)
})

test('Discovery paginates, de-duplicates and replaces the cache only on a complete refresh',async t=>{
 let data='invalid JSON',calls=[],repeated=false,revision=rev
 replace(t,'localStorage',{getItem:()=>data,setItem:(key,v)=>{data=v}})
 assert.deepEqual(cachedTools(),factoryTools)
 const first=Array.from({length:64},(_,i)=>({url:example.replace('Tool/','Tool'+i+'/')}))
 replace(t,'fetch',async(url,options)=>{
  const u=new URL(url),q=u.searchParams,offset=Number(q.get('offset'))
  assert.equal(u.origin+u.pathname,central+'/search')
  assert.equal(options.cache,'no-store')
  assert.equal(options.credentials,'omit')
  assert.equal(q.get('limit'),'64')
  assert.match(q.get('filter_by_properties_include_any'),/Robot-Gripper/)
  calls.push(offset)
  if(revision!==rev)return Response.json([{url:example.replace(rev,revision)}])
  return Response.json(!offset||repeated?first:[first[0],{url:factoryTools[0].url},{url:example},{url:'invalid'}])
 })
 const items=await discoverTools(signal())
 assert.deepEqual(calls,[0,64])
 assert.equal(items.length,factoryTools.length+65)
 assert.deepEqual(cachedTools(),items)
 const old=items.at(-1),snapshot=data
 repeated=true
 await assert.rejects(discoverTools(signal()),/SimReady Central/)
 assert.equal(data,snapshot)
 calls=[];revision='b'.repeat(40)
 const fresh=await discoverTools(signal())
 assert.deepEqual(calls,[0])
 assert.deepEqual(fresh,cachedTools())
 assert.equal(fresh.length,factoryTools.length+1)
 assert.equal(fresh.at(-1).rev,revision)
 assert.equal(lookupTool(old.id).url,example)
 assert.notEqual(fresh.at(-1).id,old.id)
})

function fixture(){
 const item=lookupTool(mountID({url:example},'+X',90))
 const layer='simready_usd/sm_Test.usda',payload='payloads/base.usda'
 const files={[layer]:strToU8('#usda 1.0\n( subLayers = [@../payloads/base.usda@] )\n'),
  [payload]:strToU8('#usda 1.0\ndef Xform "Gripper" {}\n')}
 files[bomPath]=json({items:Object.entries(files).map(([relative_path,data])=>({
  relative_path,size:data.length,hash:{sha256:sha(data)}
 }))})
 files[manifestName]=json({license:'CC-BY-4.0',metadata:[{name:bomName,hash:{sha256:sha(files[bomPath])}}]})
 const pack=(source=files)=>zipSync(Object.fromEntries(Object.entries(source).map(([k,v])=>['Tool/'+k,v])))
 return {item,files,pack,layer,payload}
}

test('Downloaded ZIP rejects unsafe paths, missing layers and altered content',async()=>{
 const {item,files,pack,layer,payload}=fixture()
 const valid=await unpackTool(item,pack())
 assert.equal(valid.path,item.path)
 assert.equal(valid.license,'CC-BY-4.0')
 for(const bad of ['../bad','bad\\path','__proto__','constructor/x','bad//name','./x']){
  await assert.rejects(unpackTool(item,pack({...files,[bad]:strToU8('x')})))
 }
 for(const path of [layer,payload,bomPath]){
  const partial={...files}
  delete partial[path]
  await assert.rejects(unpackTool(item,pack(partial)))
 }
 const damaged=files[payload].slice()
 damaged[0]^=1
 await assert.rejects(unpackTool(item,pack({...files,[payload]:damaged})))
 await assert.rejects(unpackTool(item,pack({...files,[bomPath]:json({items:[]})})))
 const manifest=readJSON(files[manifestName])
 delete manifest.metadata[0].hash
 await assert.rejects(unpackTool(item,pack({...files,[manifestName]:json(manifest)})))
 const {items}=readJSON(files[bomPath])
 for(const altered of [items.slice(1),[items[0],{...items[1],size:99}],[items[0],{...items[1],hash:{}}]]){
  const bom=json({items:altered})
  manifest.metadata[0].hash={sha256:sha(bom)}
  await assert.rejects(unpackTool(item,pack({...files,[manifestName]:json(manifest),[bomPath]:bom})))
 }
})

test('Download cache revalidates the bytes and discards a corrupt copy',async t=>{
 const {item,files,pack,payload}=fixture()
 const url=downloadLink(item)
 assert.equal(new URL(url).searchParams.get('asset_url'),item.url)
 const cache=new Map()
 let requests=0
 replace(t,'caches',{async open(){return {
  match:key=>cache.get(key)?.clone(),put:(key,r)=>cache.set(key,r),delete:key=>cache.delete(key)
 }}})
 replace(t,'fetch',async(key,options)=>{
  assert.equal(key,url)
  assert.equal(options.credentials,'omit')
  requests++
  return new Response(pack())
 })
 const first=await obtainTool(item),second=await obtainTool(item)
 assert.deepEqual(first,second)
 assert.equal(requests,1)
 cache.set(url,new Response(pack({...files,[payload]:strToU8('incomplete')})))
 await assert.rejects(obtainTool(item))
 assert.equal(cache.size,0)
 assert.deepEqual(await obtainTool(item),first)
 assert.equal(requests,2)
 await assert.rejects(obtainTool(item,()=>{},AbortSignal.abort()),{name:'AbortError'})
})

test('A Central outage falls back to the same pinned revision, never to the default branch',async t=>{
 const {item,files,layer,payload}=fixture()
 const tree='https://huggingface.co/api/datasets/onrobot/example/tree/'+rev+'/Tool?recursive=true'
 const resolve=hub+'onrobot/example/resolve/'+rev+'/Tool/'
 const listing=Object.entries(files).map(([name,data])=>({
  path:'Tool/'+name,type:'file',oid:sha(data),size:data.length
 }))
 const calls=[]
 replace(t,'caches',undefined)
 replace(t,'fetch',async(url,options)=>{
  calls.push(url)
  assert.equal(options.credentials,'omit')
  if(url===downloadLink(item))return new Response(null,{status:503})
  if(url===tree)return Response.json(listing)
  assert.ok(url.startsWith(resolve))
  const data=files[url.slice(resolve.length)]
  assert.ok(data)
  return new Response(data)
 })
 const pkg=await obtainTool(item)
 assert.deepEqual(calls.slice(0,2),[downloadLink(item),tree])
 assert.equal(pkg.license,'CC-BY-4.0')
 assert.equal(pkg.path,item.path)
 for(const name of [layer,payload])assert.deepEqual(pkg.files['Tool/'+name],files[name])
 listing.find(row=>row.path===item.path).size++
 await assert.rejects(obtainTool(item))
})
