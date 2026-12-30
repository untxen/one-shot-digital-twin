// Run against the local dist server. EASYTWIN_TEST_SHOTS optionally stores visual checks.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const base=new URL(process.env.EASYTWIN_TEST_URL||'http://127.0.0.1:4294/?demo=empty')
const shots=process.env.EASYTWIN_TEST_SHOTS

;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:[
  '--enable-unsafe-swiftshader','--disable-background-networking'
 ]})
 const context=await browser.newContext({viewport:{width:1480,height:940},serviceWorkers:'block'})
 const page=await context.newPage()
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',message=>{
  if(message.type()==='error'||/shader error|invalid_operation/i.test(message.text()))errors.push(message.text().slice(0,800))
 })
 await context.route('**/*',route=>{
  const u=new URL(route.request().url())
  if(u.origin===base.origin||['blob:','data:'].includes(u.protocol))return route.continue()
  errors.push('Unexpected request '+u.origin)
  return route.abort()
 })
 page.setDefaultTimeout(18000)
 const action=name=>page.locator('#inspector [data-act="'+name+'"]')
 const behavior=page.locator('#behavior')
 const stop=page.locator('.sim [data-act="simulate"].running')
 const input=key=>page.locator('#medium-'+key)
 const shot=async label=>{if(shots)await page.screenshot({path:path.join(shots,'media-'+label+'.jpg'),quality:92})}
 async function open(type,lang='es'){
  const url=new URL(base)
  url.searchParams.set('demo','empty')
  url.searchParams.set('lang',lang)
  await page.goto(url.href,{waitUntil:'domcontentloaded'})
  await action('add-'+type).click()
  await behavior.waitFor()
 }
 async function checkType(type){
  await page.waitForFunction(t=>document.querySelector('#behavior')?.value===t,type)
  assert.equal(await behavior.inputValue(),type)
 }
 async function simulate(type){
  const count=await input('count').inputValue()
  const canvas=await page.locator('#stage').boundingBox()
  if(type==='water'){
   await page.mouse.move(canvas.x+canvas.width/2,canvas.y+canvas.height/2)
   await page.mouse.wheel(0,320)
  }
  await action('simObject').click()
  await stop.waitFor()
  const clip={x:canvas.x+.18*canvas.width,y:canvas.y+.12*canvas.height,width:.64*canvas.width,height:.76*canvas.height}
  const frame=()=>page.screenshot({clip})
  const before=await frame()
  // Sample actual animation frames. Avoid depending on the machine's FPS.
  await page.evaluate(frames=>new Promise(resolve=>{
   let n=0
   function next(){if(++n<frames)requestAnimationFrame(next);else resolve()}
   requestAnimationFrame(next)
  }),type==='smoke'?105:32)
  const after=await frame()
  assert.ok(!before.equals(after),'Expected a moving '+type+' simulation')
  await shot(type)
  await stop.click()
  await stop.waitFor({state:'hidden'})
  await checkType(type)
  assert.equal(await input('count').inputValue(),count)
  assert.deepEqual(errors,[])
 }
 try{
  for(const [type,lang,label] of [['water','es','Agua'],['smoke','en','Smoke'],['particles','es','Partículas']]){
   await open(type,lang)
   await checkType(type)
   assert.equal((await behavior.locator('option:checked').textContent()).trim(),label)
   for(const key of ['count','rate','speed','size','spread','life','color'])await input(key).waitFor()
   const count=type==='water'?'768':'300'
   await input('count').fill(count)
   await input('count').press('Tab')
   assert.equal(await input('count').inputValue(),count)
   await simulate(type)
   console.log(type,'in the main viewer OK')
  }
  await open('cube','en')
  for(const type of ['rigid','soft','water','particles','smoke','rigid','none']){
   await behavior.selectOption(type)
   await checkType(type)
   const medium=['smoke','particles','water'].includes(type)
   assert.equal(await input('count').count(),medium?1:0)
   assert.equal(await page.locator('#stiffness').count(),type==='soft'?1:0)
  }
  assert.deepEqual(errors,[])
  assert.equal(context.pages().length,1)
  console.log('Converted a selected cube between rigid, soft and media types OK')
 }catch(err){
  await shot('failed').catch(()=>{})
  console.error(errors,await page.evaluate(()=>document.querySelector('#inspector')?.innerText.slice(0,650)).catch(()=>null))
  throw err
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
