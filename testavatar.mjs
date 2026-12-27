import assert from 'node:assert/strict'
import {BoxGeometry,Group,Mesh,PerspectiveCamera,Vector3} from 'three'
import {visitorAvatar} from './src/avatar.js'
import {visitClock,peerTrack,startVisit,visitName,nameTag} from './src/visit.js'
import {walkSpace,walkPlayer} from './src/walk.js'

// Move forward, reverse, strafe and turn. Verify segment lengths, joint
// transforms and alternating ground contact for both colourways.
for(const slot of [1,2]){
 const robot=visitorAvatar(slot,slot===1),scene=new Group()
 const part=n=>robot.root.getObjectByName(n)
 scene.add(robot.root)
 let raised=0,steps=[false,false]
 for(let i=0;i<360;i++){
  const t=i/60
  robot.pose({x:1.55+t*.24,y:-8.92+Math.sin(t*3)*.52,yaw:i,pitch:Math.sin(t)*45},1/60,t)
  robot.root.updateMatrixWorld(true)
  const hand=part('Mano_1').getWorldPosition(new Vector3())
  raised=Math.max(raised,hand.z)
  assert.ok(Number.isFinite(hand.x+hand.y+hand.z))
  const z=[]
  for(const s of [-1,1]){
   const hip=part('Muslo_'+s).position,knee=part('Pierna_'+s).position,foot=part('Pie_'+s).position
   assert.ok(Math.abs(hip.distanceTo(knee)-.431)<1e-5)
   assert.ok(Math.abs(knee.distanceTo(foot)-.431)<1e-5)
   assert.ok(foot.z>=.094)
   if(foot.z>.145)steps[s===1?0:1]=true
   z.push(foot.z)
  }
  assert.ok(Math.min(...z)<.095)
  assert.ok(part('Pie_1').position.x-part('Pie_-1').position.x>.142)
 }
 assert.ok(raised>1.585&&steps.every(Boolean))
 robot.dispose();assert.equal(scene.children.length,0)
}

// Clock wraps at the 50 second loop and angle interpolation follows the
// short arc. A change of viewing zone never draws a line through the plant.
const clock=visitClock(),path=peerTrack()
assert.equal(clock.frame(0),null)
clock.update(1199,1000,1020)
assert.ok(Math.abs(clock.frame(1110)-1.4)<1e-8)
clock.update(1.4,1100,1120)
assert.ok(Math.abs(clock.frame(1210)-3.8)<1e-8)
path.push({x:1,y:0,yaw:358,pitch:-5},0)
path.push({x:1.25,y:0,yaw:2,pitch:5},100)
assert.deepEqual(path.sample(150),{x:1.125,y:0,yaw:360,pitch:0})
path.push({x:-10,y:2,yaw:42,pitch:3},200)
assert.equal(path.sample(201).x,-10)
path.push(null,300)
assert.equal(path.sample(300),null)
const nav=walkSpace(new Group()),p={x:0,y:-4}
nav.setVisitor({x:0,y:-.25},{x:0,y:-.45})
nav.move(p,0,9)
assert.ok(p.y< -1.03&&p.y> -1.1)
p.y=-.31
assert.ok(nav.recover(p));assert.ok(nav.clear(p.x,p.y))
nav.setVisitor(null)
assert.ok(nav.clear(0,0))
assert.equal(visitName('  Jose\u0301    Álvarez  '),'José Álvarez')
assert.equal(visitName('🤖'.repeat(28)),'🤖'.repeat(28))
assert.equal(visitName('   '),'')
for(const bad of ['A\u202eB','B\nC','bad\u0000','x'.repeat(29),{}])assert.equal(visitName(bad),null)
const pointOfView=new PerspectiveCamera(65,1.66,.028,85)
pointOfView.position.set(0,0,1.64);pointOfView.up.set(0,0,1)
pointOfView.lookAt(0,1,1.64);pointOfView.updateMatrixWorld(true)
const shell=new Group(),wall=new Mesh(new BoxGeometry(1,.08,4))
wall.position.set(5,1.5,2);shell.add(wall);shell.updateMatrixWorld(true)
const tag={hidden:true,style:{}},placeName=nameTag({root:shell,camera:pointOfView},tag)
placeName({x:0,y:3},0)
assert.equal(tag.hidden,false);assert.equal(parseFloat(tag.style.left),50)
assert.ok(parseFloat(tag.style.top)<50)
wall.position.x=0;wall.updateMatrixWorld(true)
placeName({x:0,y:3},180)
assert.ok(tag.hidden)
placeName({x:0,y:-3},300)
assert.ok(tag.hidden)
console.log('Visitantes · pies apoyados, IK, saludo, colisión de cápsulas y sincronización al pasar por el fotograma 0')

// Optional, network-local end-to-end test. Two real clients join a fresh
// process-local room, exchange poses and gestures, then dispose every avatar.
if(process.argv.includes('--room')){
 const {startVisit:serve}=await import('./visita.mjs')
 const room=await serve({port:0})
 const token=new URL(room.url).hash.slice(7)
 const realFetch=globalThis.fetch
 const original={document:globalThis.document,location:globalThis.location}
 const clients=[]
 class Element{
  constructor(){this.style={};this.nodes={};this.classList={toggle(){}}}
  append(...nodes){for(const node of nodes)this.nodes['#'+node.id]=node}
  prepend(...nodes){this.append(...nodes)}
  remove(){}
  close(){this.open=false}
  showModal(){this.open=true}
  focus(){}
  select(){}
  setAttribute(){}
  querySelector(k){return this.nodes[k]??=new Element()}
 }
 try{
  globalThis.document={createElement:()=>new Element()}
  globalThis.location={origin:room.local}
  let count=0
  globalThis.fetch=(path,init)=>{
   assert.equal(path,'/visit');assert.equal(init.method,'POST')
   assert.equal(init.redirect,'error');assert.equal(init.credentials,'omit')
   const data=JSON.parse(init.body)
   assert.ok(!data.voice&&!data.audio)
   count++
   return realFetch(room.local+path,{...init,headers:{...init.headers,Origin:room.local}})
  }
  for(let i=0;i<2;i++){
   const nav=walkSpace(new Group()),player=walkPlayer(nav),view={software:true,walkRoot:new Group(),invalidate(){}}
   const hud=new Element(),client={nav,player,view,hud}
   client.session=startVisit({token,nav,view,player,hud,icon:()=>'',change(){},finish:reason=>{client.error=reason}})
   clients.push(client)
  }
  const [a,b]=clients
  async function until(condition){
   const expiry=performance.now()+4000
   while(performance.now()<expiry){
    for(const c of clients){assert.equal(c.error,undefined);if(!c.closed)c.session.tick(.02,performance.now())}
    if(condition())return
    await new Promise(resolve=>setTimeout(resolve,20))
   }
   assert.fail('No se recibió la actualización de la sala local.')
  }
  await until(()=>a.nav.visitor&&b.nav.visitor)
  assert.ok(Math.abs(a.player.pos.x-b.player.pos.x)>2.6)
  assert.ok(Math.abs(a.session.frame()-b.session.frame())<1)
  const editor=a.hud.querySelector('#visitEditor'),name=editor.querySelector('#visitInput')
  const open=a.hud.querySelector('#walkTop').querySelector('#visitIdentity')
  const visible=b.hud.querySelector('#visitLabel').querySelector('bdi')
  const def=visible.textContent
  assert.match(def,/^Visitante [12]$/)
  open.onclick();assert.ok(editor.open)
  name.value='x'.repeat(29);editor.querySelector('#visitSave').onclick();assert.ok(editor.open)
  name.value='  Anto\u0301n <b>   07  ';editor.querySelector('#visitSave').onclick()
  await until(()=>visible.textContent==='Antón <b> 07')
  assert.equal(open.querySelector('bdi').textContent,visible.textContent)
  open.onclick();name.value='';editor.querySelector('#visitSave').onclick()
  await until(()=>visible.textContent===def)
  a.player.pos.y+=.36;a.session.wave()
  await until(()=>Math.abs(b.nav.visitor.y-a.player.pos.y)<.01)
  await until(()=>{
   const arm=b.view.walkRoot.getObjectByName('Hombro_1')
   return arm&&arm.rotation.y<-.93
  })
  a.closed=true;a.session.close()
  await until(()=>!b.nav.visitor)
  assert.ok(!a.view.walkRoot.children.length&&count>=4)
  console.log('Sala local · dos clientes, reloj, nombre como texto, voz desactivada, desplazamiento, saludo y salida verificados')
 }finally{
  for(const c of clients)c.session.close()
  globalThis.fetch=realFetch
  Object.assign(globalThis,original)
  await room.close()
 }
}
