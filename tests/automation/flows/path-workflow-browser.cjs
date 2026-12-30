// Run with Chrome and Playwright after building dist. Test the real path
// executor on the demo arm and R03 without calling an inference provider.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const base='https://untxen.github.io/one-shot-digital-twin/'
const dist=path.resolve(__dirname,'../../../dist'),shots=process.env.EASYTWIN_TEST_SHOTS

;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,
  args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 try{
  if(shots)fs.mkdirSync(shots,{recursive:true})
  const c=await browser.newContext({viewport:{width:1540,height:940},offline:true,serviceWorkers:'block'})
  await c.route('**/*',r=>{
   const url=r.request().url(),file=new URL(url).pathname.slice(new URL(base).pathname.length)||'index.html'
   if(url.startsWith('https://nvidia-simready-central.hf.space/search?'))
    return r.fulfill({json:[],headers:{'Access-Control-Allow-Origin':'*'}})
   if(url.startsWith(base)&&/^(?:effectors\/)?[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(file)&&fs.existsSync(path.join(dist,file)))
    return r.fulfill({path:path.join(dist,file),headers:{
     'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}})
   return r.abort()
  })
  const p=await c.newPage(),errors=[]
  p.setDefaultTimeout(45000)
  p.on('pageerror',err=>errors.push(err.stack||err.message))
  const flow=k=>p.locator('#flow [data-f="'+k+'"]').first().click()
  const act=k=>p.click('#inspector [data-act="'+k+'"]')
  const nodes=p.locator('#boxes .node')
  const rate=p.locator('#nodeForm [data-param="factor"]')
  async function shot(name){
   if(!shots)return
   await p.mouse.move(1,1)
   await p.evaluate(async()=>{
    await document.fonts.ready
    for(let i=0;i<3;i++)await new Promise(resolve=>requestAnimationFrame(resolve))
   })
   await p.screenshot({path:path.join(shots,'path-workflow-'+name+'.jpg'),quality:93})
  }
  async function load(demo){
   await p.goto(base+'?demo='+demo+'&panel=path&example=1&play=0&lang=en',{waitUntil:'domcontentloaded'})
   await p.waitForSelector('#rpSave:enabled')
   assert.equal(await p.locator('#rpList button').count(),5)
  }
  async function checkNode(){
   await p.waitForSelector('#boxes [data-node="path"]')
   assert.equal(await nodes.count(),1)
   assert.equal(await nodes.locator('strong').innerText(),'Follow robot path')
   assert.match(await nodes.locator('small').innerText(),/5 points/)
  }
  async function editRate(value){
   await nodes.locator('strong').click()
   assert.equal(await p.locator('#nodeForm [data-param="id"]').count(),0)
   await rate.fill(value)
   await flow('apply')
  }
  async function step(demo){
   await flow('step')
   await p.waitForFunction(()=>document.querySelector('#flowResult .resultBar strong')||
    /Error at|Error en/.test(document.querySelector('#flowStatus').textContent))
   assert.doesNotMatch(await p.innerText('#flowStatus'),/Error at|Error en/)
   const result=await p.innerText('#flowResult')
   assert.match(result,/Step 1 · Follow robot path/)
   for(const label of ['Waypoints','Length','Duration','Approach time','Max TCP error','Collisions','Final TCP XYZ','Orientation XYZW'])assert.ok(result.includes(label),result)
   assert.match(await nodes.locator('small').innerText(),/m · .* s/)
   await shot(demo)
   assert.deepEqual(errors,[])
  }
  try{
   // Opening the path shortcut must never replace a linked AI workflow.
   await load('arm')
   await p.click('#rpSave')
   await act('robotFlow')
   await flow('bind')
   await p.fill('#flowName','Prior AI sequence')
   await p.locator('#flowName').blur()
   const initialCount=await nodes.count()
   assert.ok(initialCount>1)
   await flow('hide')
   await act('pathFlow')
   await checkNode()
   assert.equal(await p.innerText('#flowRobot small'),'Preview')
   await editRate('5')
   assert.match(await p.innerText('#nodeErr'),/0\.1.*4/)
   await rate.fill('0.5')
   await flow('apply')
   await flow('run')
   await p.waitForSelector('#boxes .executing')
   await flow('stop')
   await p.waitForSelector('#boxes .executing',{state:'detached'})
   assert.match(await p.innerText('#flowStatus'),/Stopped/)
   assert.equal(await p.locator('#boxes .flowEye').count(),0)
   await editRate('4')
   await step('arm')
   await flow('run')
   await p.waitForSelector('#pathRunHud')
   await flow('stop')
   await p.waitForSelector('#pathRunHud',{state:'detached'})
   assert.equal(await p.locator('#boxes .flowEye').count(),0)
   assert.ok(await p.isHidden('#flowResult'))
   await flow('linked')
   assert.equal(await p.inputValue('#flowName'),'Prior AI sequence')
   assert.equal(await nodes.count(),initialCount)
   await flow('add')
   await p.fill('#filterNode','Follow robot path')
   await p.click('#flowPop [data-new="robot.path"]')
   assert.equal(await rate.inputValue(),'1')
   await flow('apply')
   assert.equal(await nodes.count(),initialCount+1)
   await flow('hide')
   await act('robotFlow')
   assert.equal(await nodes.count(),initialCount+1)
   assert.equal(await nodes.last().locator('strong').innerText(),'Follow robot path')
   await flow('general')
   await flow('add')
   await p.click('#flowPop [data-new="robot.path"]')
   const target=await p.inputValue('#nodeForm [data-param="id"]')
   assert.match(target,/^\/World\/Brazo_robotico$/)
   assert.equal(await p.locator('#nodeRobots option').first().getAttribute('value'),target)
   await flow('apply')
   await flow('hide')
   console.log('Robot path workflow · preview, cancellation, validation, results and linked AI graph OK')

   await load('factory')
   assert.match(await p.innerText('#pathHud'),/R03/)
   await p.click('#rpWorkflow')
   await checkNode()
   await flow('bind')
   await editRate('4')
   await step('r03')
   await flow('hide')
   await act('robotFlow')
   assert.equal(await nodes.count(),1)
   await nodes.locator('strong').click()
   assert.equal(await rate.inputValue(),'4')
   assert.deepEqual(errors,[])
   console.log('R03 path workflow · direct shortcut, saved speed and execution OK')
  }catch(error){
   console.error('Flow status:',await p.locator('#flowStatus').textContent({timeout:1500}).catch(()=>''),errors)
   await shot('failure')
   throw error
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
