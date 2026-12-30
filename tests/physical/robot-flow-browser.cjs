// Real editor, offline with the isolation headers needed by OpenUSD.
// No inference provider is contacted. Only the Panda runs through placement.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {readFile}=require('node:fs/promises')
const path=require('node:path')
const base='https://untxen.github.io/one-shot-digital-twin/'

;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 try{
  const context=await browser.newContext({viewport:{width:1540,height:940},offline:true,serviceWorkers:'block'})
  const page=await context.newPage(),errors=[]
  page.setDefaultTimeout(30000)
  page.on('pageerror',e=>errors.push(e.message))
  await context.route('**/*',route=>{
   const url=route.request().url(),file=new URL(url).pathname.slice(new URL(base).pathname.length)||'index.html'
   if(url.startsWith(base)&&/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(file))
    return route.fulfill({path:path.resolve(__dirname,'../../dist',file),headers:{
     'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}})
   errors.push('Unexpected request '+url.slice(0,100))
   return route.abort()
  })
  const click=key=>page.locator('#flow [data-f="'+key+'"]').first().click()
  const act=key=>page.locator('[data-act="'+key+'"]').first().click()
  async function find(name){
   await page.fill('#filter',name)
   await page.locator('#tree .row span').filter({hasText:name==='Brazo_robotico'?/Robot arm|Brazo_robotico/:name}).first().click()
   await act('robotFlow')
  }
  async function step(n){
   await click('step')
   await page.waitForFunction(n=>new RegExp('^(Paso|Step) '+n+' ·').test(document.querySelector('#flowResult .resultBar strong')?.textContent)||
    /Error en|Error at/.test(document.querySelector('#flowStatus').textContent),n)
   assert.doesNotMatch(await page.innerText('#flowStatus'),/Error en|Error at/)
  }
  async function reopen(name){
   await page.locator('header [data-act="save"]').click()
   await page.fill('#savename','Flow-QA')
   await page.selectOption('#format','usda')
   const [file]=await Promise.all([page.waitForEvent('download'),page.locator('#modal [data-act=ok]').click()])
   const buffer=await readFile(await file.path())
   assert.ok(buffer.includes('easyTwin:robotFlow'))
   assert.ok(!buffer.includes('data:image/'))
   await page.goto(base+'?demo=empty&play=0&lang=es',{waitUntil:'domcontentloaded'})
   await page.waitForSelector('#filename')
   await page.setInputFiles('#files',{name:file.suggestedFilename(),mimeType:'application/octet-stream',buffer})
   await page.locator('#filename').filter({hasText:'Flow-QA'}).waitFor()
   await find(name)
   await page.locator('#flowRobot small').waitFor()
  }
  for(const name of (process.argv.length>2?process.argv.slice(2):['arm','panda','station'])){
   const arm=name==='arm',panda=name==='panda'
   const query=arm?'demo=arm':'demo=empty&panel='+name+'&mode=mezcla'
   await page.goto(base+'?'+query+'&lang=en&play=0',{waitUntil:'domcontentloaded'})
   const marker=arm?'Brazo_robotico':panda?'Panda_mezcla':'FANUC_R03'
   if(arm){
    await page.locator('#tree .row').first().waitFor()
    await find(marker)
   }else if(!panda)await page.locator('#r03Dock [data-r=line]').click()
   await page.waitForSelector('#flowRobot strong')
   await click('bind')
   await page.locator('#flowRobot small').waitFor()
   if(!arm&&!panda){
    // Saving a station graph must preserve the camera session.
    await page.locator('#r03Dock [data-r=close]').click()
    await find(marker)
   }
   const title='Inspección · '+name
   await page.fill('#flowName',title)
   await page.locator('#flowName').blur()
   await click('blank')
   assert.equal(await page.locator('#boxes .node').count(),0)
   await page.locator('#flowEmpty [data-new]').click()
   await click('apply')
   assert.equal(await page.locator('#boxes .node').count(),1)
   await act('undo')
   assert.equal(await page.locator('#boxes .node').count(),0)
   await act('undo')
   assert.equal(await page.inputValue('#flowName'),title)
   await act('redo')
   assert.equal(await page.locator('#boxes .node').count(),0)
   await act('undo')
   await click('general')
   await act('robotFlow')
   assert.equal(await page.inputValue('#flowName'),title)
   await reopen(marker)
   assert.equal(await page.inputValue('#flowName'),title)
   for(let i=1;i<=(panda?6:arm?3:2);i++){
    await step(i)
    if(i===(arm?3:2))await page.waitForSelector('#flowResult img')
   }
   if(!panda)await click('stop')
   assert.deepEqual(errors,[])
   console.log('Robot workflow · edit, undo, USDA, load and step OK',name)
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
