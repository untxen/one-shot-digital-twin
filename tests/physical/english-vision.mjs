import assert from 'node:assert/strict'
import {Worker,isMainThread,workerData} from 'node:worker_threads'
import {once} from 'node:events'

// Each worker has a fresh module graph, as when navigating between demos.
// The request boundary is stubbed. No camera, browser or network is needed.
if(isMainThread){
 for(const lang of ['en','es'])for(const demo of ['color','formas']){
  const worker=new Worker(new URL(import.meta.url),{workerData:{lang,demo}})
  assert.deepEqual(await once(worker,'exit'),[0])
 }
 console.log('Vision · English and Spanish · colors and shapes OK')
}else{
 const {lang,demo}=workerData,en=lang==='en',shapes=demo==='formas'
 globalThis.location={search:'?lang='+lang+'&demo='+demo}
 const {ask,validateSelection}=await import('../../src/physical/perception.js')
 const {examples,inspectionPrompt,promptLimit}=await import('../../src/physical/mode.js')
 const labels=shapes?['anillo','círculo','cruz','triángulo','anillo','cuadrado']:['azul','roja','verde','amarilla','azul']
 const words=shapes?['ring','circle','cross','triangle','ring','square']:['blue','red','green','yellow','blue']
 const coords=[[40,200],[120,44],[320,240],[500,420],[585,270],[370,151]]
 const items=labels.map((value,i)=>({id:i+1,u:coords[i][0],v:coords[i][1],[shapes?'form':'color']:value}))
 const original=structuredClone(items),photo={items,labeled:'data:image/jpeg;base64,TEST'}
 async function verify(prompt,ids){
  const result=await ask(photo,prompt,'local')
  assert.equal(result.model,en?'Local vision':'Visión local')
  assert.deepEqual(result.ids,ids,prompt)
  assert.deepEqual(validateSelection(photo,result,prompt),ids.map(id=>items[id-1]))
  for(const id of ids)assert.ok(result.answer.includes((en?words:labels)[id-1]))
  return result.answer
 }
 const description=await verify(inspectionPrompt,[])
 for(const word of en?words:labels)assert.ok(description.includes(word))
 for(const [i,[,prompt]] of examples.entries())await verify(prompt,(shapes?[[1],[3],[4]]:[[1],[2],[4]])[i])
 for(const [word,id] of [['leftmost',1],['right',5],['rightmost',5],['top',2],['uppermost',2],
  ['bottom',4],['lowest',4],['center',3],['centre',3],['middle',3],['izquierda',1],['derecha',5],
  ['arriba',2],['superior',2],['abajo',4],['inferior',4],['centro',3]])await verify(word,[id])
 if(shapes){
  await verify('Select the hollow circles',[1,5])
  await verify('Select the solid circle',[2])
  await verify('Pick the triangular part',[4])
  await verify('Find all squares',[6])
  await verify('Find all crosses',[3])
  await verify('Anillo derecho',[5])
  await verify('Encuentra los triángulos',[4])
 }else{
  await verify('Find all blue parts',[1,5])
  await verify('Find the colored parts',[])
  await verify('Pick the GREEN part',[3])
  await verify('Dime la posición de las piezas azules',[1,5])
 }
 assert.match(await verify('Except the '+words[0],[]),en?/exclusions/:/exclusiones/)
 assert.match((await ask({items:[]},words[0],'local')).answer,en?/No complete parts/:/No se distinguen/)
 const invalid=(ids,prompt)=>()=>validateSelection(photo,{ids},prompt)
 assert.throws(invalid([1,1],words[0]),en?/ambiguous/:/ambigua/)
 assert.throws(invalid([99],words[0]),en?/photo/:/foto/)
 assert.throws(invalid([2],words[0]),en?/requested (shape|color)/:/silueta|color solicitado/)
 await assert.rejects(ask(photo,'  ','local'),en?/Enter a question/:/Escribe una pregunta/)
 await assert.rejects(ask(photo,'a'.repeat(promptLimit+1),'local'),new RegExp(String(promptLimit)))
 assert.deepEqual(items,original)

 const prompt=examples[0][1]
 globalThis.fetch=async (url,{method,body})=>{
  assert.equal(url,'./api/physical')
  assert.equal(method,'POST')
  const sent=JSON.parse(body)
  assert.equal(sent.image,photo.labeled)
  assert.equal(sent.language,lang)
  assert.ok(sent.prompt.endsWith(prompt))
  if(shapes)assert.match(sent.prompt,en?/solid circles/:/círculos sólidos/)
  else assert.equal(sent.prompt,prompt)
  return {ok:false,json:async()=>({})}
 }
 await assert.rejects(ask(photo,prompt,'codex'),en?/unavailable/:/disponible/)
}
