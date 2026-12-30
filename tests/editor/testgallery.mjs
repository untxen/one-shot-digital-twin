import {readFileSync as file} from 'node:fs'
import {resolve,relative} from 'node:path'
import {gallery,mountGallery} from '../../src/editor/gallery.js'
import {guideSteps} from '../../src/editor/onboarding.js'
import {strict as assert} from 'node:assert'
import {catalog,check} from '../../src/copilot/commands.js'
const readme=file('README.md','utf8'),manual=file('docs/LEEME.md','utf8')
const home='https://untxen.github.io/one-shot-digital-twin/'
const header=file('src/editor/index.html','utf8')
for(const [id,action,title] of [['openDemos','gallery','Demos'],['openSafety','safety','Análisis de seguridad']]){
 const button=header.match(new RegExp('<button[^>]*id="'+id+'"[^>]*>.*?</button>'))?.[0]
 assert.ok(button?.includes('data-act="'+action+'"')&&button.includes('aria-label="'+title+'"'),id)
 assert.ok(guideSteps.some(s=>s.targets?.includes('#'+id)),'Guide target · '+id)
}
for(const body of [readme,manual]){
 for(const tool of ['Demos',body===readme?'Safety review':'Análisis de seguridad','Alt+S'])assert.ok(body.includes('**'+tool+'**'),'Header shortcut · '+tool)
 assert.ok(body.includes(home+'?guide=1'),'Missing guide URL')
 assert.ok(body.includes(home+'?gallery=1'),'Missing gallery URL')
 assert.ok(body.includes(home+'?demo=factory&program=operario'),'Missing people workflow URL')
 assert.ok(body.includes(home+'?panel=safety&profile=robots'),'Missing safety review URL')
 assert.ok(body.includes(home+'?panel=wiring&sample=1'),'Missing wiring demo URL')
 assert.ok(body.includes(home+'?demo=conveyor'),'Missing conveyor demo URL')
 assert.ok(body.includes(home+'?reach=1'),'Missing robot reach URL')
 assert.ok(body.includes(body===readme?'Help → Quick guide':'Ayuda → Guía rápida'),'Guide menu')
 assert.ok(body.includes(guideSteps.length+' ' + (body===readme?'steps':'tarjetas')),'Guide count')
 assert.ok(body.includes(gallery.length+' demos'),'Gallery count')
}
const media=[...new Set(Array.from(readme.matchAll(/!\[[^\]]*\]\((examples\/[^)]+)\)/g),m=>m[1]))]
const pictures=media.filter(path=>!path.endsWith('.gif'))
assert.ok(media.includes('examples/tanque-mir.gif'))
assert.ok(readme.includes('](examples/tanque-mir.gif)]('+home+'?demo=factory&process=tank&lang=en)'))
for(const path of media.filter(path=>path.endsWith('.gif'))){
 const bytes=file(path)
 assert.match(bytes.toString('ascii',0,6),/^GIF8[79]a$/)
 assert.ok(bytes.includes('NETSCAPE'))
 assert.equal(bytes.at(-1),0x3b)
}
for(const path of media){
 assert.ok(!relative(resolve('examples'),resolve(path)).startsWith('..'))
 const bytes=file(path)
 assert.ok(bytes.length>3000,path)
}
assert.ok(readme.includes(pictures.length+' screenshots'),'README picture count')
const names=new Set()
const details=new Map([
 ['robot-path','?demo=arm&panel=path&example=1&play=0'],
 ['robot-path-blocked','?demo=arm&panel=path&example=blocked&play=0'],
 ['replan-gpu-factory','?demo=factory&panel=path&example=blocked&play=0'],
 ['robot-path-r03','?demo=factory&panel=path&example=1&play=0'],
 ['ao-loads-on','?demo=factory&detailView=loads&play=0&ao=1'],
 ['physical-ai','?panel=panda&mode=mezcla'],
 ['pinza-flexible','?panel=panda&mode=formas&tool=flex&detail=1'],
 ['apilado-cajas','?panel=soft&mode=stack'],
 ['amortiguadores','?panel=soft&mode=isolation'],
 ['cuerpos-blandos','?panel=soft&mode=ball'],
 ['guia-voz','?walk=1&guide=1'],
 ['visita','?share=1'],
 ['operaria-linea','?operator=production'],
 ['operario-calidad','?operator=quality'],
 ['operario-cnc','?operator=cnc'],
 ['operario-almacen','?operator=warehouse'],
 ['transporte','?demo=conveyor'],
 ['eplan','?panel=wiring&sample=1'],
 ['alcance','?reach=1'],
 ['seguridad','?panel=safety&profile=robots'],
 ['seguridad-local','?panel=safety&profile=all&run=1'],
 ['seguridad-3d','?panel=safety&profile=robots&locate=2'],
 ['flujo-persona','?demo=factory&program=operario'],
 ['personas','?people=1'],
 ['vision','?panel=copilot&play=0'],
 ['modelo-remoto','?panel=signals&remote=1'],
 ['llenado-optica','?demo=factory&process=fill&slow=1'],
 ['pet-in','?petin=1'],
 ['madera','?pallet=1&play=0'],
 ['apilador','?forklift=1&play=0'],
 ['resguardo','?guard=1&play=0']
])
for(const [group,id,label,note,url] of gallery){
 assert.ok(group&&label&&note)
 assert.match(id,/^[a-z0-9-]+$/)
 if(details.has(id)){
  assert.equal(url,details.get(id))
  for(const body of [readme,manual])assert.ok(body.includes(home+url),'Missing detail URL · '+id)
 }
 assert.ok(!names.has(id));names.add(id)
 assert.ok(url.startsWith('?'))
 assert.ok(pictures.includes('examples/'+id+'.jpg'),'Falta imagen en README · '+id)
 const input=file('examples/'+id+'.jpg')
 assert.equal(input.readUInt16BE(0),0xffd8)
 assert.equal(input.readUInt16BE(input.length-2),0xffd9)
 assert.ok(input.equals(file('dist/gallery-'+id+'.jpg')),id)
}
const host={showModal(){this.open=true}}
const openGallery=mountGallery({host,esc:x=>x,icon:()=>''})
openGallery('Seguridad')
assert.ok(host.innerHTML.includes('4 de '+gallery.length))
assert.equal((host.innerHTML.match(/<section>/g)||[]).length,4)
openGallery()
assert.ok(host.open)
const factoryTab=host.innerHTML.indexOf('data-filter="Fábrica"')
const safetyTab=host.innerHTML.indexOf('data-filter="Seguridad"')
assert.ok(factoryTab>=0&&safetyTab>factoryTab&&safetyTab<host.innerHTML.indexOf('data-filter="Física"'))
for(const id of ['alcance','seguridad','seguridad-3d','seguridad-local'])assert.equal(gallery.find(entry=>entry[1]===id)?.[0],'Seguridad')
for(const url of ['?share=1','?panel=clamp','?viewer=cpu'])assert.ok(host.innerHTML.includes('href="'+url+'"'))
assert.ok(host.innerHTML.includes('https://github.com/untxen/one-shot-digital-twin/blob/main/docs/VISITAS.md'))
const click=dataset=>host.onclick({target:{closest:()=>({dataset,hasAttribute:()=>false})}})
for(const group of new Set(gallery.map(card=>card[0]))){
 click({filter:group})
 const rendered=host.innerHTML
 for(const [index,[category,id,title,,url]] of gallery.entries()){
  const image='src="./gallery-'+id+'.jpg"'
  assert.equal(rendered.includes(image),category===group,'Filter · '+id)
  if(category!==group)continue
  click({gallery:String(index)})
  assert.ok(host.innerHTML.includes(image)&&host.innerHTML.includes('<h3>'+title+'</h3>'),'Details · '+id)
  assert.ok(host.innerHTML.includes('href="'+url+'"'),'Launch · '+id)
  click({gallery:'-1'})
  assert.equal(host.innerHTML,rendered,'Back to filter · '+id)
 }
}
for(const id of ['visita','workflow','copilot','senales','protocolos','modelos','fmu','catalogo','cables','cortina','paseo','rodillos','agibot',...details.keys()])assert.ok(names.has(id),id)
for(const id of ['luz-paseo','modelo-copilot','editor-personas'])assert.ok(pictures.includes('examples/'+id+'.jpg'),id)
for(const action of ['quickguide','gallery','safety','clamp','wiring','conveyor'])check('ui.action',{action})
const results={},counter={}
host.querySelector=s=>s==='.galleryList'?results:counter
const search=value=>host.oninput({target:{type:'search',value}})
click({filter:'Todo'})
search('Safety')
assert.equal(counter.textContent,'5 de '+gallery.length)
assert.ok(results.innerHTML.includes('gallery-resguardo.jpg'),'English gallery search includes the safety gate')
results.scrollTop=42
click({gallery:String(gallery.findIndex(row=>row[1]==='seguridad-3d'))})
click({gallery:'-1'})
assert.ok(host.innerHTML.includes('value="Safety"'))
assert.equal(results.scrollTop,42)
search('cupulas R02')
assert.ok(results.innerHTML.includes('gallery-alcance.jpg'))
assert.equal(counter.textContent,'1 de '+gallery.length)
search('xxyyzz')
assert.ok(results.innerHTML.includes('Ver todas las demos'))
click({filter:'Todo',reset:'1'})
assert.ok(host.innerHTML.includes('value=""'))
const examples=new Set()
for(const [,name,json] of manual.matchAll(/^\/([a-z0-9.]+) (\{[^\n]*\})/gm)){
 check(name,JSON.parse(json))
 examples.add(name)
}
for(const command of ['person.create','person.set','person.status','person.task','person.animate','clamp.attach','clamp.release','clamp.list','safety.audit','safety.report','safety.locate','wiring.filter','wiring.list','conveyor.demo','conveyor.list','conveyor.set','robot.reach','robot.reaches'])assert.ok(examples.has(command),command)
for(const [k,v] of Object.entries(catalog))if(/^(?:model|person|clamp|safety|wiring|conveyor)\./.test(k)||k==='factory.walk')check(k,v.sample)
console.log('Gallery ·',names.size,'interactive entries,',pictures.length,'README stills,',media.length-pictures.length,'animation(s) and',Object.keys(catalog).length,'commands in catalog')
