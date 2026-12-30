// The default smoke tests stay offline. Explicit "central" and "franka"
// runs query SimReady Central and download a real OEM model in the browser.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const base='https://untxen.github.io/one-shot-digital-twin/'
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 const errors=[]
 const live=process.argv.some(v=>['central','franka'].includes(v))
 const c=await b.newContext({viewport:{width:1540,height:940},offline:!live,serviceWorkers:'block'})
 const p=await c.newPage()
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,350))})
 p.setDefaultTimeout(30000)
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 await c.route('**/*',r=>{
  const req=r.request(),url=req.url(),file=new URL(url).pathname.slice(new URL(base).pathname.length)||'index.html'
  if(live&&req.method()==='GET'&&url.startsWith('https://nvidia-simready-central.hf.space/'))return r.continue()
  if(url.startsWith('https://nvidia-simready-central.hf.space/search?'))return r.fulfill({json:[],headers:{'Access-Control-Allow-Origin':'*'}})
  if(req.method()==='GET'&&url.startsWith(base)&&/^(?:effectors\/)?[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(file))
   return r.fulfill({path:path.resolve(__dirname,'../../dist',file),headers:{'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}})
  errors.push('Unexpected request '+url.slice(0,90));return r.abort()
 })
 const flow=k=>p.locator('#flow [data-f="'+k+'"]').first().click()
 const shot=async n=>{if(process.env.EASYTWIN_TEST_SHOTS)await p.screenshot({path:path.join(process.env.EASYTWIN_TEST_SHOTS,'editor-'+n+'.jpg'),quality:90})}
 async function step(n){
  await flow('step')
  await p.waitForFunction(n=>new RegExp('^(Paso|Step) '+n+' ·').test(document.querySelector('#flowResult .resultBar strong')?.textContent)||/Error en|Error at/.test(document.querySelector('#flowStatus').textContent),n)
  assert.doesNotMatch(await p.locator('#flowStatus').innerText(),/Error en|Error at/)
 }

 const open=()=>p.locator('#inspector [data-act="effectors"]').click()
 const local=()=>p.locator('[data-tab=local]').click()
 async function mount(id){
  await p.locator('[data-tool="'+id+'"]').click()
  await p.locator('#modal [data-act="ok"]').click()
  await p.waitForFunction(()=>!document.querySelector('#modal[open] #effectorPicker')||document.querySelector('#modal .effStatus.warn'))
  assert.equal(await p.locator('#modal[open] #effectorPicker').count(),0,await p.innerText('.effStatus'))
 }
 const mounted=async name=>p.locator('.endToolButton').filter({hasText:name}).waitFor()
 const thumbs=async n=>p.waitForFunction(n=>[...document.querySelectorAll('.effImage img')].filter(o=>o.naturalWidth>0).length===n,n)
 try{
  for(const test of (process.argv.length>2?process.argv.slice(2):['panda','arm','station','line','hand-e','vacuum','flow'])){
   if(test==='central'||test==='franka'){
    const isFranka=test==='franka',mode=isFranka?'mezcla':'formas'
    await p.goto(base+'?demo=arm&panel=panda&mode='+mode+'&play=0&lang=es&tool=catalog',{waitUntil:'domcontentloaded'})
    await p.locator('.effStatus').filter({hasText:'actualizado'}).waitFor()
    await p.locator('#effRefresh').click()
    await p.locator('.effStatus').filter({hasText:'actualizado'}).waitFor()
    await p.fill('#effQuery',isFranka?'Franka hand':'OnRobot 2FG7')
    const id=await p.locator('.effOptions [data-tool]').first().getAttribute('data-tool')
    assert.match(id,/^simready:auto:0:/)
    await shot('central-'+test)
    await mount(id)
    await p.locator('#pandaToolState').filter({hasText:'correderas'}).waitFor()
    await p.locator('[data-act=followTool]').click()
    for(let i=1;i<=5;i++)await step(i)
    await shot('pick-'+test)
    await step(6)
    await open()
    assert.equal(await p.getAttribute('.effOptions [aria-pressed=true]','data-tool'),id)
    console.log('Live USD, two slides, full workflow OK',id)
   }else if(test==='arm'){
    await p.goto(base+'?demo=arm&play=0&lang=en',{waitUntil:'domcontentloaded'})
    await open();await mount('hand-e')
    await mounted('Hand-E');await shot('tool-arm')
    await p.locator('header [data-act=undo]').click()
    await mounted('Parallel gripper')
    await p.locator('header [data-act=redo]').click()
    await mounted('Hand-E')
    await open();await local();await mount('parallel');await mounted('Parallel gripper')
   }else if(test==='flange'||test==='rig'){
    const port=test==='flange'
    await p.goto(base+(port?'?demo=arm&panel=station':'?demo=factory&panel=r03')+'&play=0&lang=en',{waitUntil:'domcontentloaded'})
    const button=p.locator('#r03Panel [data-r=tools]')
    await button.click();await mount('2f-140')
    await mounted('2F-140')
    await shot('wrist-'+test)
    await open();await local();await mount('pad6')
    await mounted('Suction cups ×6')
    await p.locator('#inspector [data-act="r03"]').first().click()
    await button.waitFor()
    await p.locator('#r03Dock [data-r=step]').click()
    await p.waitForFunction(()=>document.querySelector('#r03Panel img')?.naturalWidth===640)
   }else if(test==='station'||test==='line'){
    await p.goto(base+(test==='station'?'?demo=arm&panel=station':'?demo=factory&panel=r03')+'&play=0&lang=es',{waitUntil:'domcontentloaded'})
    const button=p.locator('#r03Panel [data-r=tools]')
    await button.click();await local();await thumbs(2);await shot('heads-'+test)
    await mount('pad6');await button.waitFor()
    await button.click();await local()
    assert.equal(await p.locator('[data-tool=pad6]').getAttribute('aria-pressed'),'true')
    await p.locator('#modal [data-act=close]').first().click()
    await p.locator('#r03Dock [data-r=step]').click()
    await p.waitForFunction(()=>document.querySelector('#r03Panel img')?.naturalWidth===640)
    await shot('pad6-'+test)
   }else{
    const mode=test==='hand-e'||test==='vacuum'?'formas':'mezcla'
    await p.goto(base+'?demo=arm&panel=panda&mode='+mode+'&play=0&lang=es&tool='+(test==='panda'?'catalog':test),{waitUntil:'domcontentloaded'})
    await p.waitForSelector('#pandaFeed')
    if(test==='panda'){
     await p.waitForSelector('[data-tool="2f-140"]')
     assert.equal(await p.locator('.effOptions [data-tool]').count(),14)
     await p.locator('[data-tool="2f-140"]').click();await shot('tool-catalog')
     await local();await thumbs(3);await p.locator('[data-tool=flex]').click()
     await mount('flex');await mounted('Pinza flexible')
     await p.locator('header [data-act=undo]').click()
     await mounted('Pinza paralela')
     await p.locator('header [data-act=redo]').click()
     await mounted('Pinza flexible')
    }else if(test==='flow'){
     await p.locator('#boxes [data-node=n1] strong').click()
     await p.selectOption('#changeKind','panda.tool')
     await p.selectOption('[data-param=tool]','flex')
     await flow('apply');await step(1)
     await mounted('Pinza flexible')
     assert.match(await p.innerText('#flowResult'),/flex/)
     console.log('Tool workflow node OK');continue
    }else await mounted(test==='hand-e'?'Hand-E':test==='vacuum'?'Ventosa doble':test.toUpperCase())
    await p.locator('[data-act=followTool]').click()
    for(let i=1;i<=5;i++)await step(i)
    await shot('picked-'+test)
    await step(6)
    await p.locator('[data-act=followTool]').click()
    assert.equal(await p.locator('#boxes .flowEye').count(),6)
   }
   assert.deepEqual(errors,[])
   assert.equal(c.pages().length,1)
   console.log('Tool swap OK',test)
  }
 }catch(e){await shot('tool-failed');console.error((await p.locator('body').innerText()).slice(-540));throw e}
 finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
