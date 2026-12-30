// Run against the local Easy Twin server. Pass --gpu for real cuRobo.
// Optional screenshots go to EASYTWIN_TEST_SHOTS.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const base=process.env.EASYTWIN_TEST_ORIGIN||'http://127.0.0.1:4173/'
const gpu=process.argv.includes('--gpu')
const shots=process.env.EASYTWIN_TEST_SHOTS

;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 const c=await b.newContext({viewport:{width:1540,height:940},serviceWorkers:'block'})
 const p=await c.newPage(),errors=[]
 const rp=id=>p.locator('#rp'+id),click=id=>rp(id).click()
 const shot=async name=>{
  if(!shots)return
  await p.mouse.move(1,1)
  await p.evaluate(async()=>{await document.fonts.ready;for(let i=0;i<3;i++)await new Promise(r=>requestAnimationFrame(r))})
  await p.screenshot({path:path.join(shots,name+'.jpg'),quality:92})
 }
 try{
  let requests=0
  await c.route('**/*',r=>{
   const url=r.request().url()
   if(url.includes('/api/r03/replan'))requests++
   return url.startsWith(base)?r.continue():r.abort()
  })
  p.setDefaultTimeout(45000)
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  for(const name of ['arm','factory']){
   await p.goto(base+'?demo='+name+'&panel=path&example=blocked&play=0&lang=en',{waitUntil:'domcontentloaded'})
   const blocked=()=>p.waitForFunction(()=>/Collision.*Post/.test(document.querySelector('#rpCheckResult')?.textContent))
   await blocked()
   if(name==='arm'){
    await click('Workflow')
    await p.click('#flow [data-f="step"]')
    await p.click('#flowReviewPath')
    await blocked()
   }
   const original=await rp('List').innerText()
   await shot('replan-before-'+name)
   if(!gpu)await rp('Planner').selectOption('browser')
   const ready=async()=>{
    await p.waitForSelector('#rpReview:visible,#rpPlanError:visible',{timeout:240000})
    assert.equal(await rp('PlanError').isVisible(),false,await rp('PlanError').textContent())
    assert.equal(await rp('Source').innerText(),gpu?'cuRobo':'Browser')
    assert.match(await rp('Verified').innerText(),/No collisions/)
    assert.equal(await rp('Save').isVisible(),false)
    const trace=id=>p.getAttribute('#pathOverlay [data-path="'+id+'"]','d')
    const before=await trace('original')
    assert.ok(before.includes('L'))
    assert.notEqual(before,await trace('route'))
    assert.equal(await rp('List').textContent(),originalText)
    console.log(name,await rp('Segment').innerText(),await rp('PlanInfo').innerText(),await rp('Verified').innerText())
   }
   const originalText=await rp('List').textContent()
   await click('Replan')
   await ready()
   await shot('replan-'+(gpu?'gpu-':'browser-')+name)
   await click('Start')
   await click('Play')
   await p.waitForFunction(()=>+document.querySelector('#rpSeek').value>700)
   await click('Reject')
   await blocked()
   assert.equal(await rp('List').innerText(),original)
   await click('Auto')
   await ready()
   await click('Accept')
   assert.ok(await p.locator('#rpList button').count()>5)
   const count=await p.locator('#rpList button').count()
   await click('Undo')
   assert.equal(await rp('List').innerText(),original)
   await click('Redo')
   assert.equal(await p.locator('#rpList button').count(),count)
   await click('Check')
   await p.waitForFunction(()=>document.querySelector('#rpCheckResult')?.textContent.includes('No collisions'))
   await click('Workflow')
   await p.click('#flow [data-f="step"]')
   await p.waitForFunction(()=>document.querySelector('#flowResult .resultBar strong')||/Error at/.test(document.querySelector('#flowStatus').textContent))
   assert.doesNotMatch(await p.innerText('#flowStatus'),/Error at/)
   assert.match(await p.innerText('#flowResult'),/Collisions\s+0/)
   assert.deepEqual(errors,[])
   console.log(name,'accepted, undo/redo, save, preflight, workflow OK')
  }
  assert.equal(requests,gpu?4:0)
 }catch(e){await shot('replan-failure');throw e}
 finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
