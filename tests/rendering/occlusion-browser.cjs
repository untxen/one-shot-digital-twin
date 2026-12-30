// Run from the repository after building dist, with Chrome and Playwright.
// Set EASYTWIN_TEST_SHOTS to keep the six lossless viewport images.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const base='https://untxen.github.io/one-shot-digital-twin/'
const dist=path.resolve(__dirname,'../../dist')
const shots=process.env.EASYTWIN_TEST_SHOTS
const scenes=[
 ['arm','demo=arm'],
 ['loads','demo=factory&detailView=loads&play=0'],
 ['snap','demo=snap']
]

// Decode the actual composited frames in Chromium. Reading pixels from a
// non-preserved WebGL drawing buffer between renders can give a blank image.
async function compare(page,images){
 return page.evaluate(async list=>{
  const frames=[]
  let width,height
  for(const entry of list){
   const blob=new Blob([Uint8Array.from(atob(entry),c=>c.charCodeAt(0))],{type:'image/png'})
   const img=await createImageBitmap(blob)
   if(width&&(width!==img.width||height!==img.height))throw Error('Viewport resized during the comparison')
   width=img.width;height=img.height
   const c=document.createElement('canvas')
   c.width=width;c.height=height
   const ctx=c.getContext('2d')
   ctx.drawImage(img,0,0)
   img.close()
   frames.push(ctx.getImageData(0,0,width,height).data)
  }
  const [off,on,back]=frames
  const pixels=width*height
  let darkened=0,lightened=0,total=0,difference=0,drift=0,drop=0
  for(let i=0;i<off.length;i+=4){
   const a=off[i]+off[i+1]+off[i+2],b=on[i]+on[i+1]+on[i+2]
   total+=a
   drop+=a-b
   if(a-b>=6)darkened++
   if(b-a>=6)lightened++
   for(let c=i;c<i+3;c++){
    difference+=Math.abs(off[c]-on[c])
    drift+=Math.abs(off[c]-back[c])
   }
  }
  return {width,height,pixels,darkened,lightened,mean:total/(3*pixels),
   delta:difference/(3*pixels),drift:drift/(3*pixels),drop:drop/(3*pixels)}
 },images.map(image=>image.toString('base64')))
}

;(async()=>{
 if(shots)fs.mkdirSync(shots,{recursive:true})
 const browser=await chromium.launch({channel:'chrome',headless:true,
  args:['--enable-unsafe-swiftshader','--disable-background-networking']})
 try{
  const c=await browser.newContext({viewport:{width:1540,height:940},deviceScaleFactor:1,
   offline:true,serviceWorkers:'block'})
  const errors=[]
  await c.route('**/*',r=>{
   const url=r.request().url(),file=new URL(url).pathname.slice(new URL(base).pathname.length)||'index.html'
   if(url.startsWith('https://nvidia-simready-central.hf.space/search?'))return r.fulfill({json:[],headers:{'Access-Control-Allow-Origin':'*'}})
   if(url.startsWith(base)&&/^(?:effectors\/)?[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(file)&&fs.existsSync(path.join(dist,file)))
    return r.fulfill({path:path.join(dist,file),headers:{'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}})
   return r.abort()
  })
  const p=await c.newPage()
  p.setDefaultTimeout(45000)
  const report=text=>{errors.push(text);console.error(text)}
  p.on('pageerror',e=>report(e.stack||e.message))
  p.on('console',m=>{
   if(['error','warning'].includes(m.type())&&/shader|WebGLProgram|INVALID_(?:OPERATION|ENUM|VALUE|FRAMEBUFFER)|GL_INVALID|framebuffer incomplete|context lost|webglcontextlost|SSAO|occlusion|oclusión/i.test(m.text()))
    report(m.text().slice(0,1000))
  })
  await p.addInitScript(()=>document.addEventListener('webglcontextlost',()=>console.error('webglcontextlost'),true))
  const stage=p.locator('#stage'),toggle=p.locator('#aoEnabled')
  const settle=()=>p.evaluate(async()=>{
   await document.fonts.ready
   for(let i=0;i<3;i++)await new Promise(resolve=>requestAnimationFrame(resolve))
  })
  const health=async()=>{
   const code=await stage.evaluate(el=>{
    const gl=el.getContext('webgl2')
    return !gl||gl.isContextLost()?-1:gl.getError()
   })
   assert.equal(code,0,'Missing WebGL2 context or GL error '+code)
   assert.deepEqual(errors,[])
  }
  const capture=async (enabled,name)=>{
   if(!await toggle.isVisible())await p.click('#openAO')
   await toggle.setChecked(enabled)
   await p.mouse.move(1,1)
   await settle()
   assert.equal(await toggle.isChecked(),enabled)
   const image=await stage.screenshot({type:'png',style:'#view > :not(#stage), #toast { visibility:hidden !important }'})
   if(shots&&name)fs.writeFileSync(path.join(shots,'ao-'+name+'.png'),image)
   await health()
   return image
  }
  for(const [name,query] of scenes){
   await p.goto(base+'?'+query,{waitUntil:'domcontentloaded'})
   await p.waitForSelector('html:not([data-starting])')
   await p.waitForSelector('#tree .row')
   if(name==='snap')await p.waitForSelector('#snapApply:enabled')
   if(name==='loads'){
    await p.waitForFunction(()=>document.querySelector('#frame').value==='26'&&document.querySelector('#station').options.length>33)
    await p.waitForLoadState('networkidle')
   }
   await settle()
   await health()
   const frame=await p.inputValue('#frame')
   const off=await capture(false,name+'-off')
   const on=await capture(true,name+'-on')
   const back=await capture(false)
   assert.equal(await p.inputValue('#frame'),frame,'The timeline moved during '+name)
   const s=await compare(p,[off,on,back])
   console.log(name,s)
   assert.ok(s.pixels>100000&&s.mean>5,'Empty viewport for '+name)
   assert.ok(s.darkened>s.pixels*.0005&&s.drop>.003,'AO did not darken enough pixels in '+name)
   assert.ok(s.lightened<s.darkened*.05,'AO unexpectedly brightened the image in '+name)
   assert.ok(s.drop<s.mean*.4,'Unexpected global dimming in '+name)
   assert.ok(s.drift<Math.max(.03,s.delta*.1),'Disabling AO changed the baseline in '+name)
   if(name==='arm'){
    const strength=p.locator('#aoStrength'),radius=p.locator('#aoRadius')
    assert.ok(await strength.isDisabled()&&await radius.isDisabled())
    await toggle.check()
    const initial=[await strength.inputValue(),await radius.inputValue()]
    await strength.press('Home')
    assert.equal(await strength.inputValue(),'0')
    const zero=await capture(true)
    assert.ok((await compare(p,[off,on,zero])).drift<.03,'Zero strength must match the unshaded baseline')
    await radius.press('End')
    assert.notEqual(await radius.inputValue(),initial[1])
    await p.click('#aoReset')
    assert.deepEqual([await strength.inputValue(),await radius.inputValue()],initial)
    const rays=p.locator('[data-act="rays"]')
    await rays.click()
    const liveOff=await capture(false),liveOn=await capture(true),liveBack=await capture(false)
    const live=await compare(p,[liveOff,liveOn,liveBack])
    assert.ok(live.drop>.003&&live.darkened>live.pixels*.0005,'AO was missing with live reflections')
    assert.equal(await rays.getAttribute('aria-pressed'),'true','Live reflections switched off')
    await rays.click()
    await capture(false)
   }
  }
  assert.deepEqual(errors,[])
  console.log('Ambient occlusion · WebGL2, scene comparisons, live reflections and toggle recovery OK')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
