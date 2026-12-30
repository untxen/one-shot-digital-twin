// Simulate Pages at a project subpath with no server API, or check a published URL.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const base=process.argv[2]||'https://static.example.test/one-shot-digital-twin/'
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
 try{
  const context=await browser.newContext({viewport:{width:1440,height:900}})
  const requests=[],errors=[]
  context.on('page',p=>p.on('pageerror',err=>errors.push(err.message)))
  await context.route('**/*',async r=>{
   const url=r.request().url()
   if(!url.startsWith(base))return r.abort()
   const file=new URL(url).pathname.split('/').pop()||'index.html'
   if(url.includes('/api/')){requests.push(url);return r.abort()}
   if(process.argv[2])return r.continue()
   if(!/^[a-zA-Z0-9_.-]+$/.test(file))return r.abort()
   return r.fulfill({path:path.resolve(__dirname,'../../dist',file)})
  })
  const gallery=await context.newPage()
  await gallery.goto(base+'?gallery=1&lang=en',{waitUntil:'domcontentloaded'})
  const link=gallery.locator('a[href="physical.html?demo=mezcla"]').first()
  await link.waitFor({state:'visible'})
  console.log('Gallery',await link.evaluate(el=>el.closest('section').innerText))
  const [demo]=await Promise.all([context.waitForEvent('page'),link.click()])
  await demo.waitForSelector('#run:enabled')
  assert.equal(await demo.inputValue('#engine'),'local')
  const official=new URL(base).origin==='https://untxen.github.io'
  assert.equal(await demo.locator('#engine option').count(),official?2:1)
  assert.equal(await demo.locator('#linkCodex').isVisible(),official)
  await demo.click('#config')
  assert.ok(await demo.locator('#content a').getAttribute('href').then(url=>url.endsWith(official?'CODEX-WEB.md':'main.zip')))
  await demo.click('#close')
  await demo.selectOption('#speed','4')
  await demo.click('#run')
  await demo.waitForFunction(()=>['Completed','Completado','Check workflow','Revisar flujo'].includes(document.querySelector('#status').textContent))
  assert.match(await demo.innerText('#count'),/1\/3/,await demo.innerText('#toast'))
  console.log(demo.url(),await demo.innerText('#status'),await demo.innerText('#answer'))
  assert.deepEqual(requests,[])
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
