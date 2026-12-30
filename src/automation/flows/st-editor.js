// Lexical highlighting only. Execution always goes through parseST/runST.
// Tokens are inserted as text nodes, including comments from imported files.
const tokens=/\/\/[^\n]*|\(\*[\s\S]*?(?:\*\)|$)|\bT#(?:\d+(?:\.\d+)?(?:ms|s|m|h|d))+|[A-Za-z][A-Za-z0-9_]*|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|:=|<>|<=|>=|[-+*/=<>]/gi
export function highlight(code){
 const result=[]
 let start=0
 for(const {0:text,index} of code.matchAll(tokens)){
  if(index>start)result.push(['',code.slice(start,index)])
  const kind=/^(\/\/|\(\*)/.test(text)?'comment':
   /^(IF|THEN|ELSIF|ELSE|END_IF|CASE|OF|END_CASE|AND|OR|XOR|NOT|MOD|VAR|VAR_INPUT|VAR_OUTPUT|END_VAR|FUNCTION_BLOCK|END_FUNCTION_BLOCK|PROGRAM|END_PROGRAM)$/i.test(text)?'keyword':
   /^(LIMIT|MIN|MAX|ABS|TON|TOF|R_TRIG|F_TRIG|CTU|BOOL|INT|DINT|REAL|LREAL|TIME)$/i.test(text)?'call':
   /^(TRUE$|FALSE$|T#|[.\d])/i.test(text)?'literal':
   /^[A-Za-z]/.test(text)?'':'operator'
  result.push([kind,text]);start=index+text.length
 }
 if(start<code.length)result.push(['',code.slice(start)])
 return result
}

export function codeEditor(panel){
 const get=id=>panel.querySelector('#st'+id)
 const area=get('Code'),paint=get('Paint'),lines=get('Lines'),pos=get('Position')
 const mark=get('Mark')
 let issue=0
 function sync(){
  paint.style.transform='translate('+(-area.scrollLeft)+'px,'+(-area.scrollTop)+'px)'
  lines.style.transform='translateY('+(-area.scrollTop)+'px)'
 }
 function cursor(){
  const prefix=area.value.slice(0,area.selectionStart)
  const row=prefix.split('\n').length,col=prefix.length-prefix.lastIndexOf('\n')
  const en=document.documentElement.lang==='en'
  pos.textContent=(en?'Ln ':'Lín. ')+row+'   Col '+col
  lines.querySelector('.current')?.classList.remove('current')
  lines.children[row-1]?.classList.add('current')
 }
 function errorLine(line=0,column=1,navigate=false){
  issue=line
  lines.querySelector('.issue')?.classList.remove('issue')
  const item=lines.children[line-1]
  mark.hidden=!item
  if(item){
   item.classList.add('issue')
   const rows=area.value.split('\n'),col=Math.max(0,column-1)
   const start=rows.slice(0,line-1).reduce((n,s)=>n+s.length+1,0)+col
   const length=rows[line-1].slice(col).match(/^\w+/)?.[0].length||1
   mark.style.width=length+'ch'
   const style=getComputedStyle(area)
   mark.style.left='calc('+style.paddingLeft+' + '+rows[line-1].slice(0,col).replaceAll('\t','  ').length+'ch)'
   mark.style.top='calc('+style.paddingTop+' - 2px + '+line+'lh)'
   if(navigate){
    const height=parseFloat(getComputedStyle(area).lineHeight)
    area.focus();area.setSelectionRange(start,start+length)
    area.scrollTop=Math.max(0,(line-1)*height-54)
    area.scrollLeft=Math.max(0,mark.offsetLeft-area.clientWidth*.55)
   }
  }
 }
 function render(){
  const items=document.createDocumentFragment()
  for(const [type,text] of highlight(area.value)){
   if(!type){items.append(text);continue}
   const part=document.createElement('span')
   part.className=type;part.textContent=text;items.append(part)
  }
  paint.replaceChildren(items,mark)
  const n=area.value.split('\n').length
  if(lines.children.length!==n){
   const list=document.createDocumentFragment()
   for(let i=1;i<=n;i++){
    const row=document.createElement('span')
    row.textContent=String(i);list.append(row)
   }
   lines.replaceChildren(list)
  }
  errorLine(issue);cursor();sync()
 }
 area.onscroll=sync
 for(const event of ['keyup','click','select','focus','selectionchange'])area.addEventListener(event,cursor)
 return {render,errorLine}
}

// Pointer and arrow-key resizing share the same bounded range.
export function splitter(handle,vertical,read,range,write){
 function set(value){
  const [min,max]=range()
  value=Math.max(min,Math.min(max,value))
  write(value)
  for(const [key,n] of Object.entries({min,max,now:value}))handle.setAttribute('aria-value'+key,String(Math.round(n)))
 }
 let drag
 const coordinate=e=>vertical?e.clientX:-e.clientY
 handle.onpointerdown=e=>{
  if(e.button)return
  handle.setPointerCapture(e.pointerId)
  drag=read()-coordinate(e)
 }
 handle.onpointermove=e=>{if(drag!==undefined)set(drag+coordinate(e))}
 handle.onlostpointercapture=()=>{drag=undefined}
 handle.onkeydown=e=>{
  const keys=vertical?['ArrowLeft','ArrowRight']:['ArrowDown','ArrowUp']
  const index=keys.indexOf(e.key)
  if(index<0)return
  e.preventDefault();e.stopPropagation()
  set(read()+(index?24:-24))
 }
}
