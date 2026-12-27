import {readFileSync as file} from 'node:fs'
import {resolve,relative} from 'node:path'
import {gallery} from './src/gallery.js'
import {strict as assert} from 'node:assert'
import {catalog,check} from './src/commands.js'
const readme=file('README.md','utf8')
const pictures=[...new Set(Array.from(readme.matchAll(/!\[[^\]]*\]\((examples\/[^)]+)\)/g),m=>m[1]))]
for(const path of pictures){
 assert.ok(!relative(resolve('examples'),resolve(path)).startsWith('..'))
 const bytes=file(path)
 assert.ok(bytes.length>3000,path)
}
const names=new Set()
for(const [group,id,label,note,url] of gallery){
 assert.ok(group&&label&&note)
 assert.ok(!names.has(id));names.add(id)
 assert.ok(url.startsWith('?')||url==='https://github.com/untxen/one-shot-digital-twin/blob/main/VISITAS.md')
 assert.ok(pictures.includes('examples/'+id+'.jpg'),'Falta imagen en README · '+id)
 const input=file('examples/'+id+'.jpg')
 assert.equal(input.readUInt16BE(0),0xffd8)
 assert.equal(input.readUInt16BE(input.length-2),0xffd9)
 assert.ok(input.equals(file('dist/gallery-'+id+'.jpg')),id)
}
for(const id of ['visita','workflow','copilot','senales','protocolos','modelos','fmu','catalogo','cables','cortina','paseo','rodillos','agibot'])assert.ok(names.has(id))
for(const [k,v] of Object.entries(catalog))if(k.startsWith('model.')||k==='factory.walk')check(k,v.sample)
console.log('Gallery ·',names.size,'interactive entries,',pictures.length,'README pictures and',Object.keys(catalog).length,'commands in catalog')
