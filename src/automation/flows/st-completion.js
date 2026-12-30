// Partial-source fallback for editing between valid parses. Parsed symbols
// supply authoritative scopes and member types once the program is valid.
const blocks={
 TON:['IN BOOL','PT TIME','>Q BOOL','>ET TIME'],
 TOF:['IN BOOL','PT TIME','>Q BOOL','>ET TIME'],
 R_TRIG:['CLK BOOL','>Q BOOL'],F_TRIG:['CLK BOOL','>Q BOOL'],
 CTU:['CU BOOL','R BOOL','PV INT','>Q BOOL','>CV INT']
}
const keywords='IF THEN ELSIF ELSE END_IF CASE OF END_CASE OR XOR AND MOD NOT TRUE FALSE END_VAR END_PROGRAM END_FUNCTION_BLOCK'.split(' ')
const snippets={
 PROGRAM:['PROGRAM Main\nVAR\n  enabled : BOOL := TRUE;\nEND_VAR\n\nEND_PROGRAM','Main'],
 VAR:['VAR\n  value : REAL;\nEND_VAR','value'],
 VAR_INPUT:['VAR_INPUT\n  signal : BOOL;\nEND_VAR','signal'],
 VAR_OUTPUT:['VAR_OUTPUT\n  result : REAL;\nEND_VAR','result'],
 FUNCTION_BLOCK:['FUNCTION_BLOCK Counter\nVAR_INPUT\n  enabled : BOOL;\nEND_VAR\nVAR_OUTPUT\n  count : DINT;\nEND_VAR\nIF enabled THEN\n  count := count + 1;\nEND_IF;\nEND_FUNCTION_BLOCK','Counter'],
 IF:['IF condition THEN\n  value := 1;\nEND_IF;','condition'],
 CASE:['CASE value OF\n  0: result := FALSE;\nELSE\n  result := TRUE;\nEND_CASE;','value']
}
const membersOf=type=>(Object.hasOwn(blocks,type)?blocks[type]:[]).map(field=>{
 const [name,t]=field.replace(/^>/,'').split(' ')
 return {name,type:t,role:field.startsWith('>')?'output':'input'}
})
const upper=value=>String(value||'').toUpperCase()
const blankComments=code=>code.replace(/\/\/[^\n]*|\(\*[\s\S]*?(?:\*\)|$)/g,s=>s.replace(/[^\n]/g,' '))
function declarations(source){
 const result=[],types=[]
 let scope='',role=''
 for(const line of source.split('\n')){
  const start=/^\s*(PROGRAM|FUNCTION_BLOCK)\s+(\w+)/i.exec(line)
  if(start){
   scope=start[2]
   if(upper(start[1])==='FUNCTION_BLOCK')types.push(scope)
  }
  if(/^\s*END_(PROGRAM|FUNCTION_BLOCK)\b/i.test(line))scope=''
  const section=/\bVAR(_INPUT|_OUTPUT)?\b/i.exec(line)
  if(section)role=section[1]?.slice(1).toLowerCase()||'local'
  if(role)for(const m of line.matchAll(/([A-Za-z]\w*(?:\s*,\s*[A-Za-z]\w*)*)\s*:\s*([A-Za-z]\w*)/g)){
   for(const name of m[1].split(/\s*,\s*/))result.push({name,type:m[2],role,scope})
  }
  if(/\bEND_VAR\b/i.test(line))role=''
 }
 return {result,types}
}

export function completions({code,at,symbols=[],inputs={},types=[],manual=false}){
 const text=blankComments(code),before=text.slice(0,at)
 if(at&&before.at(-1)!==code[at-1])return []
 const word=before.match(/[A-Za-z]\w*$/)?.[0]||''
 const prefix=before.slice(0,at-word.length)
 if(!manual&&!word&&!/[.:(,]\s*$/.test(prefix))return []
 const scope=upper([...before.matchAll(/\b(?:PROGRAM|FUNCTION_BLOCK)\s+(\w+)/ig)].at(-1)?.[1])
 const partial=declarations(text),all=[...symbols,...partial.result]
 const vars=all.filter(s=>!s.scope||upper(s.scope)===scope)
 const options=new Map()
 function add(name,kind,value=name,select=''){
  const key=upper(name)
  if(!key.startsWith(upper(word))||options.has(key)||!manual&&upper(word)===key&&value===name)return
  options.set(key,{name,kind,value,select,from:at-word.length,to:at})
 }
 const member=prefix.match(/\b(\w+)\s*\.\s*$/)
 const call=prefix.match(/\b(\w+)\s*\(([^()]*)$/)
 const parameter=call&&/(?:^|,)\s*$/.test(call[2])
 if(member||parameter){
  const id=upper((member||call)[1])
  const instance=vars.find(s=>upper(s.name)===id)
  const type=upper(instance?.type)
  const members=instance?.members?.length?instance.members:[...membersOf(type),...all.filter(s=>type&&upper(s.scope)===type)]
  if(member||members.length){
   const assigned=parameter?[...call[2].matchAll(/(\w+)\s*:=/g)].map(m=>upper(m[1])):[]
   for(const m of members){
    if(parameter&&(m.role!=='input'||assigned.includes(upper(m.name))))continue
    if(member&&m.role==='local')continue
    add(m.name,m.type,parameter?m.name+' := ':m.name)
   }
   return [...options.values()]
  }
 }
 if(/:\s*$/.test(prefix)){
  for(const name of [...types,...Object.keys(blocks),...partial.types])add(name,'type')
 }else{
  for(const s of vars)add(s.name,s.type)
  for(const [name,v] of Object.entries(inputs||{}))add(name,typeof v==='boolean'?'BOOL':'input')
  if(!prefix.trim()||/(?:^|\n|;)\s*$/.test(prefix)){
   for(const [name,[value,select]] of Object.entries(snippets))add(name,'snippet',value,select)
  }
  for(const k of keywords)add(k,'keyword')
  for(const k of ['MIN','MAX','ABS','LIMIT'])add(k,'function',k+'()')
 }
 return [...options.values()]
}

export function completionMenu(panel,read){
 const area=panel.querySelector('#stCode'),list=panel.querySelector('#stSuggestions')
 let rows=[],index=0
 function hide(){list.hidden=true;area.removeAttribute('aria-activedescendant')}
 function pick(i){
  index=(i+rows.length)%rows.length
  for(const [k,b] of [...list.children].entries())b.setAttribute('aria-selected',String(index===k))
  const b=list.children[index]
  area.setAttribute('aria-activedescendant',b.id)
  if(b.offsetTop<list.scrollTop)list.scrollTop=b.offsetTop
  if(b.offsetTop+b.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=b.offsetTop+b.offsetHeight-list.clientHeight
 }
 function apply(i){
  const {value,select,from,to}=rows[i]
  hide()
  const indent=area.value.slice(0,from).split('\n').at(-1).match(/^\s*/)[0]
  const text=value.replaceAll('\n','\n'+indent)
  if(area.value.length+text.length-to+from>area.maxLength)return
  area.focus();area.setRangeText(text,from,to,'end')
  const start=from+text.indexOf(select)
  if(select)area.setSelectionRange(start,start+select.length)
  else if(text.endsWith('()'))area.setSelectionRange(from+text.length-1,from+text.length-1)
  area.dispatchEvent(new Event('input',{bubbles:true}))
  hide()
 }
 function show(manual=false){
  if(document.activeElement!==area||area.selectionStart!==area.selectionEnd)return hide()
  const at=area.selectionStart
  rows=completions({...read(),code:area.value,at,manual})
  if(!rows.length)return hide()
  const es=document.documentElement.lang!=='en'
  const terms={snippet:'Plantilla',type:'Tipo',input:'Entrada',keyword:'Palabra clave',function:'Función'}
  list.replaceChildren(...rows.map(({name,kind},i)=>{
   const row=document.createElement('div'),detail=document.createElement('small')
   row.setAttribute('role','option');row.id='stChoice'+i
   detail.textContent=es&&Object.hasOwn(terms,kind)?terms[kind]:kind
   row.append(name,detail);row.onpointerdown=e=>{e.preventDefault();apply(i)}
   return row
  }))
  const lines=area.value.slice(0,at).split('\n'),height=parseFloat(getComputedStyle(area).lineHeight)
  const line=lines.at(-1).replaceAll('\t','  ')
  const below=12+lines.length*height-area.scrollTop
  const above=below-height,room=Math.max(area.clientHeight-below,above)
  list.hidden=false
  list.style.maxHeight=Math.min(190,Math.max(58,room-4))+'px'
  list.style.left=Math.max(0,Math.min(area.clientWidth-list.offsetWidth,14+line.length*7.7-area.scrollLeft))+'px'
  list.style.top=Math.max(0,area.clientHeight-below>=above?below:above-list.offsetHeight)+'px'
  pick(0)
 }
 area.addEventListener('keydown',e=>{
  if(e.isComposing)return
  if((e.ctrlKey||e.metaKey)&&e.code==='Space'){e.preventDefault();e.stopPropagation();show(true);return}
  if(list.hidden)return
  if(e.ctrlKey||e.metaKey||!['Escape','ArrowUp','ArrowDown','Enter','Tab'].includes(e.key))return hide()
  e.preventDefault();e.stopPropagation()
  if(e.key==='Escape')hide()
  else if(e.key.startsWith('Arrow'))pick(index+(e.key==='ArrowDown'?1:-1))
  else apply(index)
 })
 for(const event of ['scroll','blur','pointerdown'])area.addEventListener(event,hide)
 return {show,hide}
}
