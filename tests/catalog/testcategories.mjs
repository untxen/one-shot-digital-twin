import assert from 'node:assert/strict'
import {makeCategories,loadCategories,identify,search} from '../../src/catalog/catalog.js'
import {check} from '../../src/copilot/commands.js'

const path=[['folder:Industrial','Industrial'],['folder:Industrial/Warehouse','Warehouse'],['leaf:Industrial/Warehouse/pallet','Pallet']]
const h=makeCategories([['Q1',2,path],['Q2',3,path],['Q1',2,path],['bad,filter',8,path]])
const group=h.nodes.get('folder:Industrial')
assert.equal(h.root.count,5)
assert.equal(group.children[0].children.length,1)
assert.deepEqual(group.codes,['Q1','Q2'])
assert.equal(group.children[0].count,5)
assert.equal(identify({url:'https://example.com/fake.usda'}),null)
check('catalog.categories',{})
check('catalog.search',{category:group.id})
const ctrl=new AbortController()
const real=globalThis.fetch
try{
 let call
 globalThis.fetch=async(url,params)=>{
  call={url,params}
  return Response.json(Array.from({length:17},(_,i)=>({url:'https://huggingface.co/datasets/nvidia/example/blob/abcd/prop'+i+'/simready_usd/sm_item.usda'})))
 }
 const rows=await search('cinta transportadora',2,ctrl.signal,group)
 assert.equal(rows.length,16)
 assert.equal(rows.hasMore,true)
 assert.equal(call.params.method,'POST')
 assert.equal(JSON.parse(call.params.body).description,'belt conveyor')
 assert.equal(JSON.parse(call.params.body).offset,32)
 assert.equal(JSON.parse(call.params.body).filter_by_properties_include_any,'central:category=Q1,central:category=Q2')
 assert.equal(new URL(rows[0].image).searchParams.get('asset_url'),rows[0].url)
 await search('',0,ctrl.signal)
 assert.equal(new URL(call.url).searchParams.has('description'),false)
 assert.equal(call.params.credentials,'omit')
}finally{globalThis.fetch=real}
console.log('Taxonomía, paginación, miniaturas y filtros de SimReady OK')
if(process.argv.includes('--live')){
 const {root,nodes}=await loadCategories(true)
 console.log(root.children.map(n=>[n.name,n.count]),root.count,'activos')
 assert.ok(root.count&&nodes.get('folder:Industrial'))
 const branch=nodes.get('leaf:Industrial/Warehouse/Equipment/roller conveyor')
 assert.ok(branch?.count>16)
 const first=await search('',0,ctrl.signal,branch)
 const next=await search('',1,ctrl.signal,branch)
 assert.equal(first.length,16)
 assert.equal(first.hasMore,true)
 assert.ok(next.length>0&&first.every(a=>next.every(b=>a.url!==b.url)))
 const thumb=await fetch(first[0].image)
 assert.ok(thumb.ok&&thumb.headers.get('content-type').startsWith('image/'))
 const robots=await search('robot',0,ctrl.signal,nodes.get('oem:FANUC-CORPORATION'))
 assert.ok(robots.length>0)
 console.log('NVIDIA en directo',first.length,next.length,'transportadores y',robots.length,'robots de FANUC')
}
