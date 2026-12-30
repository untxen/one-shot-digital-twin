// Use the editor's actual exporters on throwaway examples. Neither reference
// needs the active scene, its timeline or the user's FMI model.
import {Group} from 'three'
import {strFromU8,unzipSync} from 'fflate'
import {compileModel} from '../automation/models/model-engine.js'
import {exportFMU} from '../automation/models/fmu.js'
import {generate} from '../openusd/write.js'

export function referenceCode(topic,value){
 if(!Number.isFinite(value))throw new TypeError('Invalid sample value')
 if(topic==='usda'){
  const root=new Group(),probe=new Group()
  probe.name='Probe'
  probe.position.z=value
  root.add(probe)
  const source=generate({root,axis:'Z',unit:1,start:0,end:24,fps:24})
  return {source,output:'Probe · Z = '+value+' m'}
 }
 if(topic!=='c-source')throw new Error('Unknown reference')
 const model={version:1,name:'Tank',step:.01,variables:[
  {name:'level',role:'input',start:value},
  {name:'target',role:'parameter',start:60},
  {name:'gap',role:'output',expr:'target - level'}
 ]}
 const gap=compileModel(model).read().values.gap
 const source=strFromU8(unzipSync(exportFMU(model))['sources/model.c'])
 return {source,output:'gap = '+gap}
}

export function showReference(host,topic,en){
 const t=(es,english)=>en?english:es
 const c=topic==='c-source'
 const name=c?'sources/model.c':'probe.usda'
 host.innerHTML=`
  <section class="guideCode" aria-label="${name}">
   <div class="guideFile">
    <span>${c?'C':'USD'}</span><b>${name}</b>
    ${c?`<button type="button" id="guideEntire"></button>`:''}
   </div>
   <textarea id="guideSource" wrap="off" readonly spellcheck="false" aria-label="${name}"></textarea>
   <div class="guideRun">
    <label>${c?'level':t('Altura Z (m)','Z height (m)')}
     <input id="guideValue" type="number" step="${c?1:0.1}" min="0" max="100" required value="${c?35:0.2}">
    </label>
    <button type="button" id="guideRun">${c?t('Probar modelo','Test model'):t('Actualizar USDA','Update USDA')}</button>
    <output id="guideOutput" for="guideValue" aria-live="polite"></output>
   </div>
  </section>`
 const find=id=>host.querySelector('#guide'+id)
 const input=find('Value'),code=find('Source'),toggle=find('Entire')
 let entire=false,source
 function display(){
  const start=source.indexOf('static int evaluate(')
  const end=source.indexOf('const char *fmi2GetTypesPlatform(')
  const excerpt=c&&start>=0&&end>start
  code.value=excerpt&&!entire?source.slice(start,end).trimEnd():source
  code.scrollTop=code.scrollLeft=0
  if(c){
   toggle.hidden=!excerpt
   toggle.textContent=entire?t('Ver ecuación','Show equation'):t('Ver archivo completo','Show full file')
  }
 }
 function update(){
  if(!input.reportValidity())return
  const sample=referenceCode(topic,input.valueAsNumber)
  source=sample.source
  display()
  find('Output').textContent=sample.output
 }
 if(c)toggle.onclick=()=>{entire=!entire;display()}
 find('Run').onclick=update
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();update()}}
 update()
}
