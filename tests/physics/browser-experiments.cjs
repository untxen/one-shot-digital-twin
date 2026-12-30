// Run against an existing dist build, with Chrome offline. Optional screenshots
// are written only when EASYTWIN_TEST_SHOTS points at an output directory.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {text}=require('node:stream/consumers')
const base='https://untxen.github.io/one-shot-digital-twin/'
const tests={
 stack:{field:'count',reference:3,setting:4,metric:'compression_%',peak:'peakCompression',result:'Compresión máxima'},
 isolation:{field:'stiffness',reference:20,setting:80,metric:'travel_mm',peak:'peakTravel',result:'Desplazamiento máximo'}
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 try{
  const errors=[]
  const context=await browser.newContext({viewport:{width:1540,height:960},offline:true,serviceWorkers:'block'})
  await context.route('**/*',route=>{
   const req=route.request(),url=req.url(),file=new URL(url).pathname.slice(new URL(base).pathname.length)||'index.html'
   if(req.method()==='GET'&&url.startsWith(base)&&/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(file))
    return route.fulfill({path:path.resolve(__dirname,'../../dist',file)})
   errors.push('Unexpected request '+url.slice(0,90));return route.abort()
  })
  const p=await context.newPage()
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  const act=k=>p.locator('[data-soft="'+k+'"]').click()
  const flow=k=>p.locator('#flow [data-f="'+k+'"]').first().click()
  const value=async selector=>parseFloat((await p.innerText(selector)).replace(',','.'))
  const chart=p.locator('#soft-plot')
  const at=async()=>Number(await chart.getAttribute('aria-valuenow'))
  // The dashed comparison must be present in the plotted pixels, not just its tag.
  const cyan=()=>chart.evaluate(canvas=>{
   const {data}=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height)
   let pixels=0
   for(let i=0;i<data.length;i+=4)if(data[i+3]>100&&data[i+1]-data[i]>65&&data[i+2]>180)pixels++
   return pixels
  })
  async function step(n){
   await flow('step')
   await p.waitForFunction(n=>new RegExp('^(Paso|Step) '+n+' ·').test(document.querySelector('#flowResult .resultBar strong')?.textContent)||/Error en|Error at/.test(document.querySelector('#flowStatus').textContent),n)
   assert.doesNotMatch(await p.locator('#flowStatus').innerText(),/Error en|Error at/)
  }
  for(const [mode,{field,reference,setting,metric,peak,result}] of Object.entries(tests)){
   await p.goto(base+'?demo=arm&panel=soft&mode='+mode+'&lang=es&play=0',{waitUntil:'domcontentloaded'})
   const slider=p.locator('#softPanel [data-field="'+field+'"]')
   assert.equal(await slider.inputValue(),String(setting))
   await slider.fill(String(reference))
   await act('peak')
   const first=await value('#soft-'+peak)
   await act('pin')
   await slider.fill(String(setting))
   assert.equal(await p.locator('.softRef').count(),1)
   assert.ok((await p.innerText('.softRef')).includes(String(reference)))
   await act('focus')
   await act('heat')
   await act('peak')
   const second=await value('#soft-'+peak)
   assert.ok(second>first,mode+' peak responds to edited settings')
   assert.ok(await cyan()>50)
   const [download]=await Promise.all([p.waitForEvent('download'),act('csv')])
   assert.match(download.suggestedFilename(),/\.csv$/)
   const [header,...lines]=(await text(await download.createReadStream())).trim().split(/\r?\n/)
   const keys=header.split(','),column=keys.indexOf(metric)
   assert.equal(keys[0],'time_s')
   assert.ok(column>0)
   assert.equal(lines.length,361)
   const rows=lines.map(line=>line.split(',').map(Number))
   rows.forEach((row,i)=>{
    assert.equal(row.length,keys.length)
    assert.ok(row.every(Number.isFinite))
    assert.ok(Math.abs(row[0]-i/120)<1e-6)
   })
   const max=rows.reduce((a,b)=>a[column]>=b[column]?a:b)
   assert.ok(Math.abs(max[0]-await at())<.001)
   assert.ok(Math.abs(max[column]-await value('#soft-value'))<.051)
   assert.ok(await at()>0&&await at()<3)
   if(process.env.EASYTWIN_TEST_SHOTS){
    // Hide the sample arm through its regular scene-tree visibility button.
    // Centre the compressed stack over the chart, leaving the pallet clear.
    await p.locator('#tree .row').filter({hasText:/Brazo_rob[oó]tico/i}).locator('.eye').click()
    if(mode==='stack'){
     await p.mouse.move(930,440)
     await p.keyboard.down('Shift')
     await p.mouse.down()
     await p.mouse.move(930,382,{steps:5})
     await p.mouse.up()
     await p.keyboard.up('Shift')
    }
    await p.mouse.move(0,0)
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    await p.screenshot({path:path.join(process.env.EASYTWIN_TEST_SHOTS,mode+'.jpg'),quality:94})
   }
   await chart.press('Home');assert.equal(await at(),0)
   await chart.press('ArrowRight');assert.equal(await at(),.008)
   await chart.press('End');assert.equal(await at(),3)
   await act('pin')
   assert.equal(await p.locator('.softRef').count(),0)
   assert.equal(await cyan(),0)
   await p.locator('#openFlow').click()
   await flow('menu');await flow('impact')
   assert.equal(await p.locator('#boxes .node').count(),2)
   for(let i=1;i<=2;i++){
    await step(i)
    const report=await p.innerText('#flowResult')
    assert.ok(report.includes(result),report)
   }
   assert.equal(context.pages().length,1)
   assert.deepEqual(errors,[])
   console.log(mode+' · peak '+first+' → '+second+', CSV, pinned chart, timeline and two flow steps OK')
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
