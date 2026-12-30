// An incomplete statement must not disable navigation to earlier declarations.
// Scan only unit headers and VAR sections, preserving the original offsets.
const tokens=source=>source.replace(/\/\/[^\n]*|\(\*[\s\S]*?(?:\*\)|$)/g,s=>s.replace(/[^\n]/g,' '))
const upper=s=>s.toUpperCase()

export function outline(source){
 const text=tokens(source),rows=[]
 const lines=[0]
 for(let i=0;i<source.length;i++)if(source[i]==='\n')lines.push(i+1)
 let scope='',role='',line=0
 const entry=(id,type,offset)=>{
  while(lines[line+1]<=offset)line++
  rows.push({id,type,scope,offset,line:line+1,column:offset-lines[line],role})
 }
 const grammar=/\b(FUNCTION_BLOCK|PROGRAM)\s+([a-z]\w*)|\b(END_FUNCTION_BLOCK|END_PROGRAM|VAR_INPUT|VAR_OUTPUT|VAR|END_VAR)\b|\b([a-z]\w*(?:\s*,\s*[a-z]\w*)*)\s*:\s*([a-z]\w*)/gi
 for(const m of text.matchAll(grammar)){
  if(m[1]){
   scope=m[2];role=''
   entry(scope,upper(m[1]),m.index+m[0].length-scope.length)
  }else if(m[3]){
   const keyword=upper(m[3])
   if(keyword==='END_FUNCTION_BLOCK'||keyword==='END_PROGRAM')scope=''
   role=keyword.startsWith('VAR')?keyword:''
  }else if(role){
   for(const name of m[4].matchAll(/[a-z]\w*/gi))entry(name[0],m[5],m.index+name.index)
  }
 }
 return rows
}

export function declarationAt(source,at){
 const text=tokens(source),prefix=text.slice(0,at),head=prefix.match(/\w*$/)[0]
 const word=upper(head+text.slice(at).match(/^\w*/)[0])
 if(!word)return
 const rows=outline(source)
 const scope=rows.filter(s=>!s.role&&s.offset<=at).at(-1)?.scope||''
 const member=prefix.slice(0,at-head.length).match(/\b(\w+)\s*\.\s*$/)
 const isType=/:\s*$/.test(prefix.slice(0,at-head.length))
 const local=name=>rows.find(s=>s.scope===scope&&s.role&&upper(s.id)===upper(name))
 if(member){
  const block=local(member[1])?.type
  if(block)return rows.find(s=>upper(s.scope)===upper(block)&&upper(s.id)===word&&/^VAR_(INPUT|OUTPUT)$/.test(s.role))
  return
 }
 return (!isType&&local(word))||rows.find(s=>!s.role&&upper(s.id)===word)
}

export function navigator(panel,icon,tr){
 const code=panel.querySelector('#stCode')
 const button=document.createElement('button'),picker=document.createElement('dialog')
 button.id='stSymbols';button.type='button';button.setAttribute('aria-haspopup','dialog')
 button.innerHTML=icon('ListTree',14)+'<span></span>'
 panel.querySelector('#stComplete').before(button)
 picker.id='stPicker'
 picker.innerHTML='<section><strong></strong><button type="button">'+icon('X',16)+'</button></section><input type="search" autocomplete="off"><div></div>'
 panel.append(picker)
 const query=picker.querySelector('input'),results=picker.querySelector('div')
 let rows
 function language(){
  const title=tr('Ir a símbolo','Go to symbol')
  button.title=title+' (Ctrl+Shift+O) · '+tr('Ir a definición','Go to definition')+' (F12)'
  button.setAttribute('aria-label',title)
  button.querySelector('span').textContent=tr('Símbolos','Symbols')
  picker.setAttribute('aria-label',title)
  picker.querySelector('strong').textContent=title
  picker.querySelector('button').setAttribute('aria-label',tr('Cerrar','Close'))
  query.placeholder=tr('Buscar bloque, variable o :línea','Find block, variable or :line')
  query.setAttribute('aria-label',query.placeholder)
 }
 function jump(row){
  if(picker.open)picker.close()
  code.focus({preventScroll:true})
  code.setSelectionRange(row.offset,row.offset+row.id.length)
  const style=getComputedStyle(code)
  code.scrollTop=Math.max(0,(row.line-1)*parseFloat(style.lineHeight)-code.clientHeight*.35)
  code.scrollLeft=Math.max(0,(row.column+row.id.length)*parseFloat(style.fontSize)*.62+40-code.clientWidth)
 }
 function render(){
  const value=query.value.trim(),filter=value.toLowerCase().split(/\s+/)
  let matches=rows.filter(s=>filter.every(term=>[s.id,s.type,s.scope,s.role].join(' ').toLowerCase().includes(term)))
  if(/^:\d+$/.test(value)){
   const lines=code.value.split('\n'),line=Number(value.slice(1))
   matches=line<1||line>lines.length?[]:[{line,offset:lines.slice(0,line-1).reduce((n,s)=>n+s.length+1,0),column:0,id:'',type:lines[line-1].trim()}]
  }
  const fragment=document.createDocumentFragment()
  for(const s of matches.slice(0,200)){
   const el=document.createElement('button'),type=document.createElement('small'),number=document.createElement('kbd')
   el.type='button';el.className=s.role?'fieldSymbol':'unitSymbol'
   el.textContent=(s.role&&s.scope?s.scope+'.':'')+s.id
   type.textContent=s.type
   number.textContent=String(s.line)
   el.append(type,number)
   el.onclick=()=>jump(s)
   fragment.append(el)
  }
  if(matches.length>200)fragment.append(tr('Filtra para ver más.','Refine your search to see more.'))
  if(!matches.length)fragment.append(tr('Sin coincidencias. Escribe :12 para ir a la línea 12.','No matches. Type :12 to jump to line 12.'))
  results.replaceChildren(fragment)
  results.scrollTop=0
 }
 function open(){
  rows=outline(code.value)
  query.value=''
  render()
  picker.showModal();query.focus()
 }
 button.onclick=open
 query.oninput=render
 picker.querySelector('button').onclick=()=>picker.close()
 picker.onkeydown=e=>{
  e.stopPropagation()
  if(e.target===query&&e.key==='Enter'){e.preventDefault();results.firstElementChild?.click()}
  else if(['ArrowUp','ArrowDown'].includes(e.key)){
   e.preventDefault()
   if(e.target===query)results.firstElementChild?.focus()
   else if(e.key==='ArrowDown')e.target.nextElementSibling?.focus()
   else (e.target.previousElementSibling||query).focus()
  }
 }
 code.addEventListener('keydown',e=>{
  if(e.isComposing)return
  if(e.key==='F12'){
   e.preventDefault();e.stopPropagation()
   const row=declarationAt(code.value,code.selectionStart)
   if(row)jump(row)
   else open()
  }else if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==='o'){
   e.preventDefault();e.stopPropagation();open()
  }
 })
 return {language,close(){if(picker.open)picker.close()}}
}
