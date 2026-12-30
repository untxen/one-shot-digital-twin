// Browser integration smoke test. Use the actual built editor and assets,
// no network, credentials, custom protocol launch or artificial detections.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const base='https://untxen.github.io/one-shot-digital-twin/'
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 const errors=[]
 const c=await b.newContext({viewport:{width:1540,height:940},offline:true,serviceWorkers:'block'})
 const p=await c.newPage()
 p.setDefaultTimeout(30000)
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 await c.route('**/*',r=>{
  const req=r.request(),url=req.url(),file=new URL(url).pathname.slice(new URL(base).pathname.length)||'index.html'
  if(req.method()==='GET'&&url.startsWith(base)&&/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(file))
   return r.fulfill({path:path.resolve(__dirname,'../../dist',file)})
  errors.push('Unexpected request '+url.slice(0,90));return r.abort()
 })
 const flow=k=>p.locator('#flow [data-f="'+k+'"]').first().click()
 const shot=async n=>{if(process.env.EASYTWIN_TEST_SHOTS)await p.screenshot({path:path.join(process.env.EASYTWIN_TEST_SHOTS,'editor-'+n+'.jpg'),quality:90})}
 async function step(n){
  await flow('step')
  await p.waitForFunction(n=>new RegExp('^(Paso|Step) '+n+' ·').test(document.querySelector('#flowResult .resultBar strong')?.textContent)||/Error en|Error at/.test(document.querySelector('#flowStatus').textContent),n)
  assert.doesNotMatch(await p.locator('#flowStatus').innerText(),/Error en|Error at/)
 }
 try{
  for(const mode of (process.argv.length>2?process.argv.slice(2):['soft','station','mezcla','formas','color'])){
   const lang=mode==='formas'?'en':'es'
   const url=base+'?panel='+(['station','soft'].includes(mode)?mode:'panda')+'&mode='+(mode==='soft'?'ball':mode)+'&lang='+lang+'&play=0'+(mode==='mezcla'?'':'&demo=arm')
   await p.goto(url,{waitUntil:'domcontentloaded'})
   if(mode==='soft'){
    const act=k=>p.locator('[data-soft="'+k+'"]').click()
    await act('peak')
    assert.ok(parseFloat(await p.innerText('#soft-peak'))>15)
    await act('heat');await act('pin');await act('foam')
    assert.equal(await p.locator('.softRef').count(),1)
    await act('bumper')
    assert.equal(await p.locator('#soft-object option').count(),2)
    for(const [cmd,n] of [['undo',1],['redo',2]]){
     await p.locator('header [data-act="'+cmd+'"]').click()
     assert.equal(await p.locator('#soft-object option').count(),n)
    }
    await p.locator('#openFlow').click()
    assert.ok(await p.locator('#softDock').isHidden())
    await flow('menu');await flow('impact')
    const nodes=await p.locator('#boxes .node').count()
    assert.ok(nodes===2||nodes===3)
    for(let n=1;n<=nodes;n++)await step(n)
    assert.match(await p.innerText('#flowResult'),/Compresión máxima/)
    await shot('impact')
    await act('close')
    await flow('menu');await flow('camera')
    await step(1)
    await p.waitForSelector('#flowResult img')
    await p.waitForSelector('[data-vision="cosmos"]')
   }else if(mode==='station'){
    await p.locator('#r03Dock [data-r="line"]').click()
    await step(1);await step(2)
    await p.waitForSelector('#flowResult img')
    await p.waitForSelector('#r03Dock [data-r=connect]')
   }else{
    await p.waitForSelector('#pandaFeed')
    await step(1);await step(2)
    await p.waitForSelector('#flowResult img')
    await step(3)
    await p.waitForSelector('#flowResult .resultPrompt')
    assert.ok((await p.innerText('#flowResult .resultPrompt')).trim())
    assert.ok((await p.innerText('#flowResult .resultResponse')).trim())
    assert.ok((await p.innerText('#flowResult .resultMeta')).includes('ms'))
    await shot(mode+'-analysis')
    await p.locator('#flowResult .resultBar button').first().click()
    await p.waitForSelector('#flowResult img')
    assert.match(await p.innerText('#flowResult .resultBar strong'),/^(Paso|Step) 2/)
    await p.locator('#flowResult .resultBar button').last().click()
    await step(4);await shot(mode+'-plan');await step(5);await step(6)
    assert.equal(await p.locator('#flow .flowEye').count(),6)
   }
   await shot(mode)
   assert.ok(p.url().startsWith(base+'?'))
   assert.equal(c.pages().length,1)
   assert.deepEqual(errors,[])
   console.log('Editor integration OK',mode)
  }
 }catch(e){
  await shot('failed')
  console.error((await p.locator('body').innerText()).slice(-720));throw e
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
