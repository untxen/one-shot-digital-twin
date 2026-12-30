const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base='http://127.0.0.1:4288'
const start=base+'/physical.html?demo=mezcla&lang=en'
const names=['Move robot','Take photo','Copilot','Plan motion','Pick part','Place part']
const custom='Please select the blue frame closest to the center of the image.'
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 const p=await b.newPage({viewport:{width:1440,height:940}})
 p.setDefaultTimeout(11000)
 const errors=[],blocked=[],issues=[]
 const click=q=>p.locator(q).click()
 const text=q=>p.locator(q).innerText()
 const val=q=>p.locator(q).inputValue()
 const select=(q,v)=>p.selectOption(q,v)
 const ready=async()=>{
  await p.waitForSelector('#loading',{state:'hidden',timeout:30000})
  await p.waitForSelector('#run:enabled')
 }
 const language=async next=>{
  await Promise.all([p.waitForURL(u=>u.searchParams.get('lang')===next),select('#lang',next)])
  await ready()
  assert.equal(await val('#engine'),'local')
  assert.equal(await val('#prompt'),custom)
  assert.equal(await p.locator('html').getAttribute('lang'),next)
  console.log('Language persistence:',next,await text('#run'),await text('#nodes .node:nth-child(5)'))
 }
 p.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
 p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,110))})
 await p.route('**/*',async r=>{
  const req=r.request(),url=new URL(req.url())
  if(url.origin===base&&url.pathname==='/api/physical/profiles'&&req.postDataJSON().action==='list')return r.fulfill({json:{profiles:{}}})
  if(url.origin!==base||req.method()!=='GET'||url.pathname.startsWith('/api/')){
   blocked.push(url.pathname);return r.abort()
  }
  return r.continue()
 })
 async function modal(title){
  await p.locator('#modal').waitFor({state:'visible'})
  const displayed=await text('#modalTitle'),body=await text('#content')
  console.log('Dialogue',displayed,body.split('\n').join(' | ').slice(0,350))
  if(displayed!==title)issues.push({expected:title,displayed})
  if(/[áéíóúñ¿¡]|\b(?:Ejecutar|Modelo|Guardar|caja|Paso|Crear|piezas|Bandeja|segundos|Cerrar|cámara|foto)\b/.test(body.replaceAll('$foto.handle','')))issues.push({displayed,body})
 }
 async function step(n){
  assert.equal(await val('#engine'),'local')
  await click('#step')
  await p.waitForFunction(n=>{
   const text=document.querySelector('#status').textContent
   return text==='Check workflow'||text===(n===6?'Completed':'Paused · '+n+'/6')
  },n,{timeout:35000})
  const status=await text('#status'),pose=await text('#xyz'),route=await text('#route'),count=await text('#count')
  console.log({status,pose,route,count})
  assert.notEqual(status,'Check workflow',await text('#toast'))
  assert.equal(await p.locator('#nodes button.done').count(),n)
  return {status,pose,route,count}
 }
 try{
  await p.goto(start)
  await ready()
  await select('#engine','local')
  assert.equal(await val('#engine'),'local')
  assert.match(await text('#privacy'),/Offline pixel analysis/)
  assert.equal(await p.locator('#nodes .node').count(),6)
  console.log('Initial UI:',await text('body'))
  for(const [q,title] of [['#help','Try Physical AI'],['#settings','RealSense D405 · RGB'],['#config','Vision model'],['#files','Physical AI workflows'],['#add','Add node']]){
   await click(q);await modal(title)
   if(q==='#add'){
    await click('[data-cmd="flow.wait"]')
    await modal('Add · Wait')
    await p.fill('#sec','0.3')
    await click('#editForm .primary')
    await p.locator('#nodes .node').nth(6).click()
    await modal('Node 7 · Wait')
    await click('#del')
   }else await click('#close')
  }
  for(const [i,name] of names.entries()){
   await p.locator('#nodes .node').nth(i).click()
   await modal('Node '+(i+1)+' · '+name)
   if(i===2){
    assert.equal(await val('#eEngine'),'local')
    assert.ok(await p.locator('#modelLabel').isHidden())
    await p.fill('#ePrompt',custom)
   }
   if(i===4)assert.equal(await val('#height'),'180')
   await click('#editForm .primary')
   assert.ok(await p.locator('#modal').isHidden())
  }
  await language('es')
  await language('en')
  await select('#speed','4')
  await step(1);await step(2);await step(3)
  console.log('Local selection:',await text('#answer'))
  assert.match(await text('#answer'),/blue frame/i)
  const plan=await step(4)
  assert.ok(await p.locator('#route').isVisible())
  const yaw=plan.route.match(/Yaw\s*(-?\d+)°/)[1]
  assert.ok(Number.isFinite(Number(yaw)))
  const lift=await step(5)
  assert.match(lift.pose,/Z\s*180\s*mm/)
  assert.ok(lift.pose.includes('Yaw '+yaw+'°'))
  assert.equal(lift.count,'Tray 0/3')
  const place=await step(6)
  assert.equal(place.count,'Tray 1/3')
  assert.match(await text('#toast'),/Part placed on the tray/)
  await click('#photos');await modal('Session photos');await click('#close')
  await click('#zoom');await modal('Photo 1 · D405');await click('#clean');await click('#close')
  const before=await p.locator('#frame').getAttribute('src')
  await click('#shuffle')
  assert.equal(await text('#count'),'Tray 0/3')
  assert.equal(await text('#status'),'Ready')
  assert.match(await text('#toast'),/shuffled/)
  assert.equal(await val('#engine'),'local')
  await click('#run')
  await p.waitForFunction(()=>['Completed','Check workflow'].includes(document.querySelector('#status').textContent),null,{timeout:50000})
  assert.equal(await text('#status'),'Completed',await text('#toast'))
  assert.equal(await text('#count'),'Tray 1/3')
  assert.equal(await text('#num'),'2')
  assert.notEqual(await p.locator('#frame').getAttribute('src'),before)
  console.log('After shuffle:',await text('#answer'))
  console.log({issues,errors,blocked})
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);assert.deepEqual(issues,[])
 }catch(err){
  console.error({issues,errors,blocked,last:(await text('body')).slice(-1100)})
  throw err
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
