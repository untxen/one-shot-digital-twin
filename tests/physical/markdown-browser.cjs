// Exercise the published UI against dist only. Nothing leaves the browser.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const base='https://untxen.github.io/one-shot-digital-twin/'
const connector='http://127.0.0.1:4296/api/'
const guide='https://example.invalid/guide'
const prompt='**Keep this literal** <b>camera</b> [guide]('+guide+')'
const parts=[
 'Found **blue',
 ' cube*',
 '*\n\n- Center\n- Pick\n\n```js\nif (x < 2) pick(1)\n```\n\n',
 '| ID | Color |\n| --- | --- |\n| 1 | Blue |\n\n[Guide]('+guide+')\n\n',
 '## Path\n\n> _Approach_ `**slow**`\n\n[Ignored](javascript:alert(1))\n\n',
 '![photo](https://example.invalid/p.png)\n\n',
 '<img src="https://example.invalid/i" onerror="window.unsafeTag=1"><script>window.unsafeTag=1</script>'
]
const headers={
 'Access-Control-Allow-Origin':new URL(base).origin,'Access-Control-Allow-Private-Network':'true',
 'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, X-Easy-Twin, Authorization'
}

async function checkMarkdown(page,selector){
 const message=page.locator(selector)
 await message.locator('table').waitFor({state:'visible'})
 assert.deepEqual(await message.locator('strong').allTextContents(),['blue cube'])
 assert.deepEqual(await message.locator('li').allTextContents(),['Center','Pick'])
 assert.equal(await message.locator('h2').textContent(),'Path')
 assert.equal(await message.locator('blockquote em').textContent(),'Approach')
 assert.equal(await message.locator('blockquote code').textContent(),'**slow**')
 assert.equal(await message.locator('a').count(),1)
 assert.equal((await message.locator('pre code').textContent()).trim(),'if (x < 2) pick(1)')
 assert.deepEqual(await message.locator('table th').allTextContents(),['ID','Color'])
 assert.deepEqual(await message.locator('table td').allTextContents(),['1','Blue'])
 const link=message.getByRole('link',{name:'Guide',exact:true})
 assert.equal(await link.getAttribute('href'),guide)
 assert.equal(await link.getAttribute('target'),'_blank')
 assert.match(await link.getAttribute('rel'),/\bnoopener\b/)
 assert.equal(await message.locator('img,script,iframe,object,[onerror]').count(),0)
 assert.equal(await page.evaluate(()=>window.unsafeTag),undefined)
}

;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 try{
  const context=await browser.newContext({viewport:{width:1440,height:920},serviceWorkers:'block',offline:true})
  const errors=[],keys={editor:'editor_'.padEnd(43,'x'),vision:'vision_'.padEnd(43,'x')}
  context.setDefaultTimeout(20000)
  await context.addInitScript(streamUrl=>{
   // Custom protocols bypass routing. Never open the Windows handler.
   const click=HTMLAnchorElement.prototype.click
   HTMLAnchorElement.prototype.click=function(){
    if(this.protocol==='easytwin-codex:')throw Error('Unexpected connector launch blocked by test')
    return click.call(this)
   }
   // route.fulfill buffers the whole body. Supply a live stream so the editor
   // receives separate deltas only after the user has submitted the message.
   const fetch=window.fetch.bind(window)
   window.fetch=async (url,options)=>{
    if(url!==streamUrl)return fetch(url,options)
    const body=new ReadableStream({start(controller){
     window.pushEvent=event=>controller.enqueue(new TextEncoder().encode(JSON.stringify(event)+'\n'))
     options.signal.addEventListener('abort',()=>controller.close(),{once:true})
    }})
    return new Response(body,{headers:{'Content-Type':'application/x-ndjson'}})
   }
  },connector+'stream')
  await context.route('**/*',async route=>{
   const req=route.request(),url=req.url()
   if(url.startsWith(connector)){
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers})
    const send=json=>route.fulfill({headers,json})
    try{
     const data=req.postDataJSON(),endpoint=url.slice(connector.length)
     if(endpoint==='connect'){
      assert.ok(['editor','vision'].includes(data.scope))
      return send({scope:data.scope,key:keys[data.scope]})
     }
     if(endpoint==='disconnect')return send({ok:true})
     assert.equal(req.headers().authorization,'Bearer '+keys[endpoint==='physical'?'vision':'editor'])
     if(endpoint==='models')return send({models:[{id:'sample',name:'Sample',default:true,efforts:['low'],effort:'low'}]})
     if(endpoint==='ask'){
      assert.equal(data.text,prompt)
      return send({ok:true})
     }
     assert.equal(endpoint,'physical')
     assert.ok(data.image.startsWith('data:image/jpeg;base64,'))
     return send({ids:[1],answer:parts.join(''),model:'sample'})
    }catch(error){
     errors.push(error.message)
     return route.fulfill({status:403,headers,json:{}})
    }
   }
   if(req.method()==='GET'&&url.startsWith(base)){
    const file=new URL(url).pathname.slice(new URL(base).pathname.length)||'index.html'
    if(/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(file))
     return route.fulfill({path:path.resolve(__dirname,'../../dist',file)})
   }
   errors.push('Unexpected request '+url)
   return route.abort()
  })

  const p=await context.newPage()
  p.on('pageerror',err=>errors.push(err.message))
  await p.goto(base+'?demo=robot&play=0&lang=en&panel=copilot')
  await p.click('#cpConnect')
  await p.waitForSelector('#cpModels:visible')
  await p.uncheck('#cpView')
  await p.fill('#cpInput',prompt)
  await Promise.all([p.waitForResponse(connector+'ask'),p.click('#cpSubmit')])
  const send=event=>p.evaluate(e=>window.pushEvent(e),event)
  await send({type:'delta',text:parts[0]})
  await p.waitForFunction(()=>document.querySelector('.cpMsg.assistant')?.textContent.includes('Found'))
  for(const text of parts.slice(1))await send({type:'delta',text})
  await send({type:'done'})
  await checkMarkdown(p,'.cpMsg.assistant')
  assert.equal(await p.textContent('.cpMsg.user'),prompt)
  assert.equal(await p.locator('.cpMsg.user :is(b,strong,a)').count(),0)
  assert.deepEqual(errors,[])
  await p.click('#cpConnect')
  await p.click('#cpDisconnect')

  await p.goto(base+'physical.html?demo=color&lang=en')
  await p.waitForSelector('#run:enabled')
  await p.click('#linkCodex')
  await p.waitForSelector('#linkCodex.connected')
  await p.selectOption('#speed','4')
  await p.click('#run')
  await p.waitForFunction(()=>['Completed','Check workflow'].includes(document.querySelector('#status').textContent),null,{timeout:50000})
  assert.equal(await p.innerText('#status'),'Completed',await p.innerText('#toast'))
  await checkMarkdown(p,'#answer')
  assert.match(await p.innerText('#answer .coord'),/#1 blue/i)
  assert.deepEqual(errors,[])
  console.log('Offline Markdown · streamed editor response, literal user text, Physical AI, semantic markup and blocked HTML/images OK')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
