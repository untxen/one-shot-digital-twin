import {lexer} from 'marked'

// Parse the original answer as Markdown, never as HTML. Only the elements
// created here can enter the document. No model-supplied attributes or media.
const tags={paragraph:'p',strong:'strong',em:'em',del:'del',blockquote:'blockquote',list_item:'li',br:'br',hr:'hr'}
const entities={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:'\u00a0'}
function decode(text){
 return text.replace(/&(amp|lt|gt|quot|apos|nbsp|#\d{1,7}|#x[\da-f]{1,6});/gi,(raw,name)=>{
  if(name[0]!=='#')return entities[name.toLowerCase()]
  const n=Number(name.slice(1).replace(/^x/i,'0x'))
  return n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):raw
 })
}

function safeLink(raw){
 try{
  const url=new URL(decode(raw))
  if(['https:','http:'].includes(url.protocol)&&!url.username&&!url.password)return url.href
 }catch{}
}

function append(parent,name,text){
 const node=parent.ownerDocument.createElement(name)
 if(text!=null)node.textContent=text
 parent.append(node)
 return node
}

function renderTable(parent,token){
 const scroll=append(parent,'div')
 scroll.className='cpTable'
 const table=append(scroll,'table')
 const row=(section,cells,type)=>{
  const tr=append(section,'tr')
  cells.forEach((cell,i)=>{
   const node=append(tr,type)
   if(type==='th')node.scope='col'
   if(token.align[i])node.style.textAlign=token.align[i]
   render(node,cell.tokens)
  })
 }
 row(append(table,'thead'),token.header,'th')
 const body=append(table,'tbody')
 for(const cells of token.rows)row(body,cells,'td')
}

function render(parent,tokens){
 for(const token of tokens){
  const {type,text}=token
  let node=parent
  switch(type){
   case 'space':continue
   case 'heading':node=append(parent,'h'+token.depth);break
   case 'list':
    node=append(parent,token.ordered?'ol':'ul')
    if(token.ordered&&token.start!==1)node.start=token.start
    render(node,token.items)
    continue
   case 'checkbox':parent.append(token.checked?'☑ ':'☐ ');continue
   case 'table':renderTable(parent,token);continue
   case 'code':append(append(parent,'pre'),'code',text);continue
   case 'codespan':append(parent,'code',text);continue
   case 'link':{
    const href=safeLink(token.href)
    if(href){
     node=append(parent,'a')
     node.href=href;node.target='_blank';node.rel='noopener noreferrer'
     if(token.title)node.title=decode(token.title)
    }
    break
   }
   case 'image':parent.append(decode(text));continue
   case 'escape':case 'html':parent.append(text);continue
   case 'text':if(!token.tokens){parent.append(decode(text));continue}break
   default:
    if(!Object.hasOwn(tags,type)){parent.append(token.raw);continue}
    node=append(parent,tags[type])
  }
  if(token.tokens)render(node,token.tokens)
 }
}

export function showMarkdown(host,source){
 if(!host.ownerDocument){host.textContent=source;return}
 host.classList.add('cpMarkdown')
 host.setAttribute('translate','no')
 try{
  const content=host.ownerDocument.createDocumentFragment()
  render(content,lexer(source,{gfm:true,breaks:true}))
  host.replaceChildren(content)
 }catch{
  // Preserve the message if malformed or deeply nested input exceeds the parser limits.
  host.textContent=source
 }
}

// A delimiter or table header may span multiple deltas. Keep the Markdown
// source separate from the DOM and coalesce updates per animation frame.
export function streamingReply(host,chat){
 let source='',frame=null
 function paint(){
  frame=null
  const follow=chat.scrollHeight-chat.scrollTop-chat.clientHeight<45
  showMarkdown(host,source)
  if(follow)chat.scrollTop=chat.scrollHeight
 }
 return {
  append(text){
   source+=text
   if(frame===null)frame=requestAnimationFrame(paint)
  },
  finish(){
   if(frame!==null){cancelAnimationFrame(frame);paint()}
  }
 }
}
