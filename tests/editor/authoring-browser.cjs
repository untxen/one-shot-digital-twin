// Run from the repository after building dist. Requires Chrome and Playwright.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const base='https://untxen.github.io/one-shot-digital-twin/'
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 const errors=[]
 const c=await b.newContext({viewport:{width:1540,height:940},offline:true,serviceWorkers:'block'})
 const p=await c.newPage()
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,350))})
 p.setDefaultTimeout(15000)
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack?.slice(0,300))})
 await c.route('**/*',r=>{
  const url=r.request().url(),file=new URL(url).pathname.slice(new URL(base).pathname.length)||'index.html'
  if(url.startsWith('https://nvidia-simready-central.hf.space/search?'))return r.fulfill({json:[],headers:{'Access-Control-Allow-Origin':'*'}})
  if(url.startsWith(base)&&/^(?:effectors\/)?[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(file))
   return r.fulfill({path:path.resolve(__dirname,'../../dist',file),headers:{'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}})
  return r.abort()
 })
 const shot=async n=>{if(process.env.EASYTWIN_TEST_SHOTS)await p.screenshot({path:path.join(process.env.EASYTWIN_TEST_SHOTS,'author-'+n+'.jpg'),quality:90})}
 const click=(action,panel='#inspector')=>p.click(panel+' [data-act="'+action+'"]')
 const add=async type=>{await click('add','#left');await click(type,'#popup')}
 const load=async args=>{await p.goto(base+'?lang=es&play=0&demo='+args,{waitUntil:'domcontentloaded'});await p.waitForSelector('#tree .row');await p.waitForSelector('#flow',{state:'attached'})}
 const row=name=>p.locator('#tree .row').filter({hasText:name}).first()
 const stop=async()=>{await p.click('.sim .running');await p.waitForSelector('.sim .running',{state:'hidden'})}
 const run=async()=>{await click('simObject');await p.waitForSelector('.sim .running')}
 const val=id=>p.inputValue('#'+id)
 try{
 for(const test of (process.argv.length>2?process.argv.slice(2):['ball','joints','arm','impact','factory'])){
  if(test==='ball'){
   await load('empty')
   assert.equal(await p.locator('#tree .row').count(),1)
   await click('add','#left');await shot('empty');await click('add-ball','#popup')
   assert.equal(await p.locator('#tree .row').count(),2)
   assert.equal(await val('behavior'),'soft')
   assert.equal(await val('shape'),'ball')
   await p.fill('#tf02','1.65');await p.press('#tf02','Enter')
   await p.fill('#stiffness','0.35');await p.press('#stiffness','Enter')
   await p.locator('#tf02').blur()
   await shot('ball');await run()
   await p.waitForFunction(()=>+document.getElementById('tf02').value<.65)
   await stop()
   assert.equal(+await val('tf02'),1.65)
   await p.selectOption('#behavior','rigid')
   assert.equal(await p.locator('#stiffness').count(),0)
   await p.selectOption('#behavior','smoke');await p.waitForSelector('#medium-rate')
   await p.selectOption('#behavior','none')
   await p.keyboard.press('Control+z')
   assert.equal(await val('behavior'),'smoke')
   await p.selectOption('#language','en')
   assert.match(await p.innerText('#inspector'),/Behavior/)
   await p.selectOption('#language','es')
   assert.match(await p.innerText('#inspector'),/Comportamiento/)
  }else if(test==='joints'){
   await load('empty');await add('add-cube');await p.selectOption('#behavior','rigid');await p.selectOption('#mode','fixed')
   await add('add-sphere')
   await row('Cubo').click();await row('Esfera').click({modifiers:['Control']})
   assert.equal(await p.locator('#tree .row.sel').count(),2)
   await shot('pair')
   await row('Cubo').click({button:'right'});await click('joint','#popup')
   assert.equal(await p.textContent('#newa option:checked'),'Cubo')
   assert.equal(await p.textContent('#newb option:checked'),'Esfera')
   assert.equal(await val('newanchor'),'mid')
   for(const type of ['fixed','prismatic','spherical','revolute']){
    await p.selectOption('#newtype',type)
    assert.equal(await p.isVisible('#jointLimits'),['prismatic','revolute'].includes(type))
   }
   await p.selectOption('#newaxis','Y');await shot('joint')
   await click('ok','#modal')
   await p.waitForSelector('#jtype')
   assert.equal(await val('jaxis'),'Y')
   await click('simulate','#inspector');await p.waitForSelector('.sim .running');await stop()
   await click('undo','header')
   assert.equal(await p.locator('#tree .row.sel').count(),2)
   await click('delete')
   assert.equal(await p.locator('#tree .row').count(),1)
   await click('undo','header')
   await add('add-xform');await row('Grupo').click({button:'right'})
   await click('addHere','#popup');await click('add-ball','#popup')
   assert.ok(parseInt(await row('Pelota').evaluate(el=>el.style.paddingLeft))>parseInt(await row('Grupo').evaluate(el=>el.style.paddingLeft)))
  }else if(test==='arm'){
   await load('empty');await add('addArm')
   await click('robotFlow')
   await p.waitForSelector('#flow:not([hidden])')
   await shot('arm')
   assert.match(await p.innerText('#flow'),/IA|AI/)
  }else if(test==='impact'){
   await load('factory&impact=all&slow=1');await p.waitForSelector('#wallPanel [data-index]')
   await p.waitForFunction(()=>[...document.querySelectorAll('#wallPanel .peak')].every(el=>/[1-9]/.test(el.textContent))&&/^(?:1,[6-9]|[2-9]|Fin)/.test(document.querySelector('#impactTime')?.textContent),null,{timeout:80000})
   await shot('impact')
   await p.click('#wallPanel [data-index="1"]');await shot('wall')
   await p.click('#wallPanel [data-repeat]');await p.waitForFunction(()=>document.querySelectorAll('#wallPanel .peak').length===3&&[...document.querySelectorAll('#wallPanel .peak')].every(el=>/ 0 %/.test(el.textContent)))
   await p.selectOption('#language','en')
   assert.match(await p.innerText('#wallPanel'),/Peak compression/)
  }else if(test==='factory'){
   await load('factory')
   await p.waitForFunction(()=>document.getElementById('tour').hidden===false)
   await add('add-ball');await p.waitForSelector('#behavior');await shot('factory');await run();await stop()
  }
  console.log('OK',test)
  assert.deepEqual(errors,[])
 }
 }catch(e){await shot('error');console.error(await p.locator('#toast').textContent());throw e}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
