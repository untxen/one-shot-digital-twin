const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base='http://127.0.0.1:4288'
async function editor(browser,query){
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 page.setDefaultTimeout(11000)
 const errors=[],blocked=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error('pageerror',e.message)})
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,200))})
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url())
  if(url.origin===base&&url.pathname==='/api/providers')
   return route.fulfill({json:{providers:[]}})
  if(url.origin!==base||url.pathname.startsWith('/api/')||url.pathname.includes('physical.html')){
   blocked.push(url.pathname)
   return route.abort()
  }
  return route.continue()
 })
 const click=q=>page.locator(q).click()
 const camera=async act=>{
  await click('.topview [data-act="camera"]')
  await click('#popup [data-act="'+act+'"]')
 }
 async function inspect(){
  const panel=page.locator('#scenePhoto')
  await panel.waitFor({state:'visible'})
  const details=await panel.evaluate(async el=>{
   const img=el.querySelector('img')
   await img.decode()
   const test=document.createElement('canvas'),ctx=test.getContext('2d')
   test.width=160;test.height=120
   ctx.drawImage(img,0,0,160,120)
   let colors=new Set(),bright=0
   const data=ctx.getImageData(0,0,160,120).data
   for(let i=0;i<data.length;i+=4){
    colors.add((data[i]<<16)+(data[i+1]<<8)+data[i+2])
    if(Math.max(data[i],data[i+1],data[i+2])>95)bright++
   }
   return {name:el.querySelector('strong').textContent,w:img.naturalWidth,h:img.naturalHeight,colors:colors.size,bright,download:el.querySelector('a').download,format:img.src.slice(0,23)}
  })
  console.log(query||'webgl',details)
  assert.equal(details.w,640)
  assert.equal(details.h,480)
  assert.equal(details.format,'data:image/jpeg;base64,')
  assert.ok(details.colors>100)
  assert.ok(details.bright>50)
  return details
 }
 try{
  await page.goto(base+'/index.html?demo=robot&play=0'+query)
  await page.locator('#stage').waitFor({state:'visible'})
  await page.locator('#scenePhoto').waitFor({state:'attached'})
  await click('#nav [data-act="Archivo"]')
  assert.match(await page.locator('#popup [data-act="physical"]').innerText(),/Physical AI · Cámara y robot/)
  await page.keyboard.press('Escape')
  await camera('takePhoto')
  assert.equal((await inspect()).name,'Vista actual')
  await click('#scenePhoto [aria-label="Cerrar foto"]')
  await click('#nav [data-act="Añadir"]')
  await click('#popup [data-act="add-camera"]')
  const name=await page.locator('#tree .row.sel>span').innerText()
  assert.match(name,/camara/i)
  await camera('takePhoto')
  assert.equal((await inspect()).name,name)
  const [download]=await Promise.all([page.waitForEvent('download'),click('#scenePhoto a')])
  assert.equal(download.suggestedFilename(),'foto-2.jpg')
  assert.equal(await download.failure(),null)
  await click('#scenePhoto [aria-label="Cerrar foto"]')
  await camera('lastPhoto')
  await click('#scenePhoto button[aria-pressed]')
  await page.locator('#photoPending').waitFor({state:'visible'})
  assert.match(await page.locator('#photoPending').innerText(),/Foto adjunta/)
  assert.equal(await page.locator('#cpInput').evaluate(el=>document.activeElement===el),true)
  await click('#photoPending')
  assert.equal(await page.locator('#photoPending').isVisible(),false)
  await click('#cpClose')
  await click('.topview [data-act="simulate"]')
  await page.locator('.topview [data-act="simulate"].running').waitFor()
  await camera('takePhoto')
  assert.equal((await inspect()).download,'foto-3.jpg')
  await click('#openPilot')
  await page.fill('#cpInput','/camera.capture '+JSON.stringify({id:name,fov:55}))
  await click('#cpSubmit')
  await page.locator('#cpChat .cpAction pre').waitFor({state:'visible'})
  const log=await page.locator('#cpChat .cpAction pre').innerText()
  console.log(log)
  assert.match(log,/"simulating": true/)
  assert.match(log,/"fov": 55/)
  assert.match(log,/"handle": "foto-4"/)
  assert.doesNotMatch(log,/base64|data:image/)
  const graph={name:'Mover y fotografiar',version:1,start:'mover',nodes:[
   {id:'mover',command:'robot.axis',params:{index:1,value:35,seconds:0.1},next:'ver'},
   {id:'ver',command:'camera.capture',params:{id:name,fov:44},as:'foto',next:'resumen'},
   {id:'resumen',command:'flow.set',params:{name:'resultado',value:'$foto.handle'}}
  ]}
  await page.fill('#cpInput','/workflow.set '+JSON.stringify({graph}))
  await click('#cpSubmit')
  await page.locator('#flow [data-f="run"]').click()
  await page.locator('#flowStatus').filter({hasText:'foto-5 · 3 pasos'}).waitFor()
  assert.equal((await inspect()).download,'foto-5.jpg')
  assert.equal(await page.locator('#cpChat .cpAction.fail').count(),0)
  assert.deepEqual(errors,[])
  assert.deepEqual(blocked,[])
  console.log('Validación del editor completada. Sin conexiones al asistente.')
 }catch(e){
  console.error((await page.locator('body').innerText()).slice(-1800))
  throw e
 }finally{await page.close()}
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
  await editor(browser,'')
  await editor(browser,'&viewer=cpu')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
