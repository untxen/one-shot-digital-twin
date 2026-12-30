// The official origin is virtual. All assets come from dist and every connector
// response is a fixture. No Windows handler, account or running server required.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const origin='https://untxen.github.io',base=origin+'/one-shot-digital-twin/'
const connector='http://127.0.0.1:4296'
const key='mock_vision_'.padEnd(43,'x'),model='mock-vision',answer='The left blue cube is part 1.'
const headers={
 'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Private-Network':'true',
 'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, X-Easy-Twin, Authorization'
}

;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 try{
  const context=await browser.newContext({viewport:{width:1440,height:920},serviceWorkers:'block',offline:true})
  const errors=[],calls=[]
  let gpuAttempts=0
  context.setDefaultTimeout(20000)
  context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)))
  // Custom protocols don't go through route(). Stop even programmatic clicks
  // on detached anchors if the fetch is ever blocked by browser policy.
  await context.addInitScript(()=>{
   const click=HTMLAnchorElement.prototype.click
   HTMLAnchorElement.prototype.click=function(){
    if(this.protocol==='easytwin-codex:')throw Error('Unexpected connector launch blocked by test')
    return click.call(this)
   }
  })
  await context.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url())
   if(url.origin===connector){
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers})
    try{
     const data=req.postDataJSON(),h=req.headers()
     assert.equal(req.method(),'POST')
     assert.equal(h['x-easy-twin'],'codex-web')
     assert.equal(h.referer,undefined)
     assert.equal(h.cookie,undefined)
     calls.push(url.pathname)
     if(url.pathname==='/api/connect'){
      assert.equal(h.authorization,undefined)
      if(data.scope==='r03'){
       assert.deepEqual(data,{scope:'r03',language:'en'})
       if(++gpuAttempts===1)return route.fulfill({status:403,headers,json:{reason:'denied'}})
       return route.fulfill({headers,json:{key,scope:'r03'}})
      }
      if(data.scope==='editor'){
       assert.deepEqual(data,{scope:'editor',language:'es'})
       return route.fulfill({status:403,headers,json:{reason:'denied'}})
      }
      assert.deepEqual(data,{scope:'vision',language:'en'})
      return route.fulfill({headers,json:{key,scope:'vision'}})
     }
     assert.equal(h.authorization,'Bearer '+key)
     if(url.pathname==='/api/r03/status')return route.fulfill({headers,json:{ok:true,data:{vision:{ok:true},planning:{available:true}}}})
     if(url.pathname==='/api/r03/vision'){
      assert.match(data.image,/^data:image\/(png|jpeg);base64,/)
      assert.match(data.prompt,/cardboard box/i)
      return route.fulfill({status:401,headers,json:{error:'R03_SESSION_EXPIRED'}})
     }
     if(url.pathname==='/api/models')return route.fulfill({headers,json:{models:['mock-default',model]}})
     if(url.pathname==='/api/physical'){
      assert.equal(data.engine,'codex')
      assert.equal(data.language,'en')
      assert.equal(data.model,model)
      assert.match(data.prompt,/blue parts.*left/i)
      assert.ok(data.image.startsWith('data:image/jpeg;base64,/9j/')&&data.image.length>10000)
      return route.fulfill({headers,json:{ids:[1],answer,model}})
     }
     assert.equal(url.pathname,'/api/disconnect')
     return route.fulfill({headers,json:{ok:true}})
    }catch(e){
     errors.push(e.message)
     return route.fulfill({status:403,headers,json:{reason:'test failure'}})
    }
   }
   if(req.method()==='GET'&&req.url().startsWith(base)){
    const file=url.pathname.slice(new URL(base).pathname.length)||'index.html'
    if(/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(file))
     return route.fulfill({path:path.resolve(__dirname,'../../dist',file)})
   }
   errors.push('Unexpected request '+url.origin+url.pathname)
   return route.abort()
  })
  const p=await context.newPage()
  const checkStorage=async()=>{
   const values=await p.evaluate(()=>JSON.stringify([localStorage,sessionStorage,document.cookie,location.href]))
   assert.ok(!values.includes(key))
   assert.ok(!JSON.stringify(await context.storageState({indexedDB:true})).includes(key))
  }
  await p.goto(base+'physical.html?demo=color&lang=en')
  await p.waitForSelector('#run:enabled')
  assert.equal(await p.inputValue('#engine'),'local')
  assert.equal(await p.innerText('#linkCodex'),'Connect my Codex')
  assert.deepEqual(calls,[])
  await p.click('#linkCodex')
  await p.waitForSelector('#linkCodex.connected,#linkInfo a')
  assert.equal(await p.innerText('#linkCodex'),'Disconnect Codex',await p.textContent('#linkInfo'))
  assert.equal(await p.inputValue('#engine'),'codex')
  await p.click('#config')
  await p.click('#webAction')
  await p.selectOption('#content select',model)
  await p.click('#webAction')
  await p.locator('#nodes .node').nth(2).click()
  assert.equal(await p.inputValue('#nodeModel'),model)
  assert.equal(await p.inputValue('#eEngine'),'codex')
  await p.click('#close')
  await p.selectOption('#speed','4')
  await p.click('#run')
  await p.waitForFunction(()=>['Completed','Check workflow'].includes(document.querySelector('#status').textContent),null,{timeout:50000})
  assert.equal(await p.innerText('#status'),'Completed',await p.innerText('#toast'))
  assert.equal(await p.locator('#nodes button.done').count(),6)
  assert.equal(await p.innerText('#count'),'Tray 1/3')
  assert.ok((await p.innerText('#answer')).includes(answer))
  assert.match(await p.innerText('#answer .coord'),/#1 blue/i)
  await checkStorage()
  await Promise.all([p.waitForResponse(connector+'/api/disconnect'),p.click('#linkCodex')])
  assert.equal(await p.inputValue('#engine'),'local')
  assert.equal(await p.innerText('#linkCodex'),'Connect my Codex')
  await checkStorage()
  assert.deepEqual(calls,['/api/connect','/api/models','/api/physical','/api/disconnect'])

  await p.goto(base+'?demo=robot&play=0&lang=es&panel=copilot')
  await p.waitForSelector('#cpConnect:visible')
  assert.equal(await p.innerText('#cpConnect'),'Conectar mi Codex')
  assert.equal(await p.locator('#cpPin,#cpPair,#cpAccess,#cpCopy,#cpKey,#cpProvider option[value="claude"]').count(),0)
  await p.click('#cpConnect')
  await p.waitForSelector('#cpProblem:visible')
  assert.equal(await p.innerText('#cpProblem'),'Conexión no autorizada.')
  assert.match(await p.getAttribute('#cpSettings a','href'),/CODEX-WEB\.md$/)
  await checkStorage()
  assert.deepEqual(calls,['/api/connect','/api/models','/api/physical','/api/disconnect','/api/connect'])
  calls.length=0
  await p.goto(base+'?demo=factory&panel=r03&play=0&lang=en')
  const action=k=>p.locator('#r03Dock [data-r="'+k+'"]')
  await action('step').click()
  await p.waitForSelector('#r03Panel img')
  assert.deepEqual(calls,[])
  assert.equal(await action('connect').innerText(),'Connect GPU')
  await action('connect').click()
  await p.waitForSelector('#r03Panel .r03Error')
  assert.match(await p.innerText('#r03Panel .r03Error'),/not authorized/i)
  await action('connect').click()
  await action('disconnect').waitFor()
  assert.equal(await p.locator('#r03Panel .r03Health .yes').count(),2)
  await checkStorage()
  await action('step').click()
  await action('connect').waitFor()
  assert.match(await p.innerText('#r03Panel .r03Error'),/Connect GPU/)
  await action('connect').click()
  await action('disconnect').waitFor()
  await Promise.all([p.waitForResponse(connector+'/api/disconnect'),action('close').click()])
  await checkStorage()
  assert.deepEqual(calls,['/api/connect','/api/connect','/api/r03/status','/api/r03/vision','/api/connect','/api/r03/status','/api/disconnect'])
  assert.deepEqual(errors,[])
  console.log('Offline Pages · R03 camera without authorization, refusal, session expiry, reconnect and close OK')
  console.log('Offline Pages · mock Codex, selected model, photo, six nodes, tray 1/3, disconnect and editor denial OK')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
