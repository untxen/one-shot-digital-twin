import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {initialLanguage,languageKey,setLanguage} from '../../src/physical/language.js'
import {translate} from '../../src/editor/language.js'
import {displayName,markSample} from '../../src/editor/scene-names.js'
const store=new Map([['easy-twin.lang','es']])
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k)}})
assert.equal(initialLanguage(''),'en')
assert.equal(initialLanguage('?lang=es'),'es')
assert.equal(initialLanguage(''),'en')
setLanguage('es')
assert.equal(initialLanguage('?demo=empty'),'es')
assert.equal(initialLanguage('?lang=en'),'en')
assert.equal(store.get(languageKey),'es')
setLanguage('en')
assert.equal(initialLanguage(''),'en')
assert.equal(translate('1 mallas · 2976 triángulos'),'1 mesh · 2,976 triangles')
assert.equal(translate('Guardar como (Ctrl+S)'),'Save as (Ctrl+S)')
assert.equal(translate('Código'),'Code')
assert.equal(translate('62 L · En reposo'),'62 L · Idle')
const fixture={name:'Pinza',userData:{},traverse(fn){fn(this)}}
assert.equal(displayName(fixture),'Pinza')
markSample(fixture)
assert.equal(displayName(fixture),'Gripper')
assert.equal(fixture.name,'Pinza')
fixture.userData.label='Pinza'
assert.equal(displayName(fixture),'Pinza')
const html=readFileSync('src/editor/index.html','utf8')
for(const id of ['workspaceBar','toolIndex','openTools','openGuide','openST','openFlow','openModels','openSignals','openSafety'])
 assert.equal(html.split('id="'+id+'"').length,2,id)
console.log('Language defaults, explicit preference, dynamic labels, original prim names and workspace toolbar OK')
