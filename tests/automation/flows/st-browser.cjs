// Offline smoke test of the current dist, including compact touch layouts.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const base='https://untxen.github.io/one-shot-digital-twin/'
const shots=process.env.EASYTWIN_TEST_SHOTS

;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 try{
  for(const [width,height] of [[390,844],[1366,768]]){
   const mobile=width<600
   const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,offline:true,serviceWorkers:'block'})
   const page=await ctx.newPage(),errors=[]
   page.setDefaultTimeout(7500)
   page.on('pageerror',error=>errors.push(error.message))
   await ctx.route('**/*',route=>{
    const url=route.request().url(),file=new URL(url).pathname.slice(new URL(base).pathname.length)||'index.html'
    if(url.startsWith(base)&&/^(?:effectors\/)?[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(file))
     return route.fulfill({path:path.resolve(__dirname,'../../../dist',file),headers:{'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}})
    return route.abort()
   })
   const shot=async label=>{if(shots)await page.screenshot({path:path.join(shots,'st-'+width+'-'+label+'.jpg'),quality:92})}
   const click=selector=>mobile?page.tap(selector):page.click(selector)
   const summary=async()=>console.log(width,await page.evaluate(()=>Object.fromEntries(
    ['html','#openST','#flow','#stLab','#stCode','#stInputs','#stOutputs','#stRun','#stCycle'].map(s=>{
     const el=document.querySelector(s)
     if(!el)return [s,null]
     const {x,y,width,height}=el.getBoundingClientRect()
     return [s,[x,y,width,height,el.scrollWidth,el.scrollHeight].map(Math.round)]
    }))))
   try{
    await page.goto(base+'?demo=empty&lang=en',{waitUntil:'domcontentloaded'})
    await page.waitForSelector('#stage')
    await shot('intro')
    await click('#openST')
    await page.waitForSelector('#stCode')
    assert.equal(await page.inputValue('#stExample'),'block')
    await page.selectOption('#stExample','simple')
    await summary();await shot('open')
    await click('#stRun')
    assert.match(await page.innerText('#stOutputs'),/fill = TRUE/)
    await page.fill('#stInputs','{"level":75,"target":60}')
    await click('#stRun')
    assert.match(await page.innerText('#stOutputs'),/gap = -15\nfill = FALSE/)
    const source='// ST\nresult := level + 5;'
    await page.fill('#stCode',source)
    await click('#stRun')
    assert.match(await page.innerText('#stOutputs'),/result = 80/)
    await shot('edited')
    await click('#stClose')
    await click('#openST')
    assert.equal(await page.inputValue('#stCode'),source)
    assert.equal(await page.inputValue('#stInputs'),'{"level":75,"target":60}')
    await page.fill('#stCode','result := ;')
    await page.waitForSelector('#stIssue:visible')
    await click('#stIssue')
    assert.equal(await page.evaluate(()=>document.activeElement.id),'stCode')
    await shot('issue')
    page.once('dialog',d=>d.accept())
    await page.selectOption('#stExample','block')
    assert.equal(await page.locator('#stMonitor tbody tr').count(),16)
    for(let i=0;i<3;i++)await click('#stRun')
    assert.match(await page.innerText('#stOutputs'),/motorA = TRUE/)
    await shot('block')
    await click('#stMax');await click('#stExpandWatch')
    await shot('monitor')
    await click('#stReset')
    assert.match(await page.innerText('#stCycle'),/Scan 0/)
    assert.deepEqual(errors,[])
    console.log(width,'ST open, input, edit, scan, diagnostics, draft and reset OK')
   }catch(error){await summary();await shot('failed');console.error(errors);throw error}
   finally{await ctx.close()}
  }
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
