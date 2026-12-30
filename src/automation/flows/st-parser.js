// Finite ST syntax. Tokens carry one-based coordinates through all validation
// and execution passes. No eval, host identifiers, loops or dynamic indexing.
export const stTypes=['BOOL','INT','DINT','REAL','LREAL','TIME']
export const builtins=['TON','TOF','R_TRIG','F_TRIG','CTU']
const precedence={OR:1,XOR:2,AND:3,'=':4,'<>':4,'<':5,'>':5,'<=':5,'>=':5,'+':6,'-':6,'*':7,'/':7,MOD:7}
const functions={ABS:1,MIN:2,MAX:2,LIMIT:3}
const roles={VAR:'local',VAR_INPUT:'input',VAR_OUTPUT:'output'}
const reserved=new Set([
 'PROGRAM','END_PROGRAM','FUNCTION_BLOCK','END_FUNCTION_BLOCK','END_VAR',
 'IF','THEN','ELSIF','ELSE','END_IF','CASE','OF','END_CASE','TRUE','FALSE','NOT',
 ...Object.keys(roles),...Object.keys(functions),...Object.keys(precedence),...stTypes,...builtins
])
// Old statement lists frequently use "time" as a sensor name. Type and
// standard block names only become reserved in a declared unit.
export function validName(name,fragment=false){
 const k=name.toUpperCase()
 return /^[A-Za-z][A-Za-z0-9_]{0,62}$/.test(name)&&
  (!reserved.has(k)||fragment&&(stTypes.includes(k)||builtins.includes(k)))&&
  !Object.hasOwn(Object.prototype,name)&&!['CONSTRUCTOR','PROTOTYPE'].includes(k)
}
export function fail(token,detail){
 const {line=1,column=1}=token||{}
 throw Object.assign(new Error('ST · line '+line+', column '+column+' · '+detail),{line,column,detail})
}
function lexer(code){
 if(typeof code!=='string'||code.length>65536)fail(null,'Expected at most 65,536 characters.')
 const tokens=[],scan=/\s+|\/\/[^\r\n]*|\(\*[\s\S]*?\*\)|:=|=>|<>|<=|>=|\.\.|(?:TIME|T)#[\da-z_.]+|[a-z][a-z_0-9]*|(?:\d+(?:\.(?!\.)\d*)?|\.\d+)(?:e[+-]?\d+)?|[-+*/=<>();,:.]/iy
 let index=0,line=1,column=1
 while(index<code.length){
  scan.lastIndex=index
  const match=scan.exec(code)
  if(!match)fail({line,column},'Unexpected character.')
  const word=match[0]
  if(word==='('&&code[index+1]==='*')fail({line,column},'Unclosed comment.')
  if(!/^(?:\s|\/\/|\(\*)/.test(word))tokens.push({word,key:word.toUpperCase(),line,column})
  if(tokens.length>16384)fail({line,column},'Too many tokens.')
  const rows=word.split(/\r\n?|\n/)
  line+=rows.length-1
  column=rows.length===1?column+word.length:1+rows.at(-1).length
  index=scan.lastIndex
 }
 if(!['PROGRAM','FUNCTION_BLOCK',...Object.keys(roles)].includes(tokens[0]?.key)&&(tokens.length>1024||code.length>8192)){
  fail(tokens[1024],'Statement lists allow 8,192 characters and 1,024 tokens. Use a declared PROGRAM for larger sources.')
 }
 tokens.push({word:'',key:'',line,column})
 return tokens
}
function duration(token){
 const text=token.key.split('#')[1],part=/(\d+(?:\.\d+)?)(MS|D|H|M|S)/y
 const units={D:86400000,H:3600000,M:60000,S:1000,MS:1}
 let total=0,i=0,last=Infinity
 while(i<text.length){
  part.lastIndex=i
  const m=part.exec(text)
  if(!m||units[m[2]]>=last)fail(token,'Invalid TIME literal. Use T#1s250ms or T#500ms.')
  last=units[m[2]]
  total+=Number(m[1])*last
  i=part.lastIndex
  if(text[i]==='_'&&i+1<text.length)i++
 }
 if(total>2147483647||Math.abs(total-Math.round(total))>1e-7)fail(token,'TIME must be 0 to 2,147,483,647 whole milliseconds.')
 return Math.round(total)
}

export function parseModule(code){
 const tokens=lexer(code)
 let pos=0,fragment=false
 const here=()=>tokens[pos],at=k=>here().key===k,accept=k=>at(k)&&tokens[pos++]
 const expect=k=>accept(k)||fail(here(),'Expected '+k+'.')
 function name(){
  if(!validName(here().word,fragment))fail(here(),'Expected an identifier.')
  return tokens[pos++]
 }
 function reference(){
  const id=name(),member=accept('.')?name():null
  return {kind:'variable',id,member}
 }
 function primary(depth){
  const id=here()
  if(depth>32)fail(id,'Expression nesting exceeds 32 levels.')
  if(accept('(')){const e=expr(1,depth+1);expect(')');return e}
  if(accept('NOT')||accept('-')||accept('+'))return {kind:'unary',id,arg:primary(depth+1)}
  if(accept('TRUE')||accept('FALSE'))return {kind:'literal',id,value:id.key==='TRUE',type:'BOOL'}
  if(/^(?:TIME|T)#/.test(id.key)){pos++;return {kind:'literal',id,value:duration(id),type:'TIME'}}
  if(/^(?:\.\d|\d)/.test(id.word)){
   const value=Number(id.word)
   if(!Number.isFinite(value))fail(id,'Number must be finite.')
   pos++;return {kind:'literal',id,value,type:/[.e]/i.test(id.word)?'LREAL':'DINT'}
  }
  if(Object.hasOwn(functions,id.key)){
   pos++;expect('(')
   const args=[]
   do{args.push(expr(1,depth+1))}while(accept(','))
   expect(')')
   if(args.length!==functions[id.key])fail(id,id.word+' requires '+functions[id.key]+' arguments.')
   return {kind:'call',id,args}
  }
  return reference()
 }
 function expr(min=1,depth=0){
  let a=primary(depth)
  while(Object.hasOwn(precedence,here().key)&&precedence[here().key]>=min){
   const id=tokens[pos++],b=expr(precedence[id.key]+1,depth+1)
   const height=1+Math.max(a.height||0,b.height||0)
   if(height>128)fail(id,'Expression is too long.')
   a={kind:'binary',id,a,b,height}
  }
  return a
 }
 function integer(){
  const sign=accept('-')?-1:1,id=here()
  if(!/^\d+$/.test(id.word)||!Number.isSafeInteger(Number(id.word)))fail(id,'Expected an integer CASE label.')
  pos++;return sign*Number(id.word)
 }
 function caseLabel(){return at('-')||/^\d/.test(here().word)}
 function branch(depth){
  const id=expect('CASE'),value=expr(),arms=[],ranges=[]
  expect('OF')
  do{
   const labels=[]
   do{
    const token=here(),lo=integer(),hi=accept('..')?integer():lo
    if(lo>hi)fail(token,'Inverted CASE range.')
    if(ranges.length>=256)fail(token,'Too many CASE labels.')
    if(ranges.some(([a,b])=>lo<=b&&hi>=a))fail(token,'Duplicate or overlapping CASE labels.')
    ranges.push([lo,hi]);labels.push([lo,hi])
   }while(accept(','))
   expect(':')
   arms.push({labels,body:block(depth+1,true)})
  }while(caseLabel())
  const otherwise=accept('ELSE')?block(depth+1):[]
  expect('END_CASE')
  return {kind:'case',id,value,arms,otherwise}
 }
 function invocation(target){
  const args=[]
  if(!at(')'))do{
   const id=name(),output=!!accept('=>')
   if(!output)expect(':=')
   args.push({id,output,value:output?reference():expr()})
  }while(accept(','))
  expect(')')
  return {kind:'invoke',id:target.id,args}
 }
 function block(depth=0,caseBody=false){
  if(depth>16)fail(here(),'More than 16 nested control statements.')
  const body=[]
  while(!['','ELSIF','ELSE','END_IF','END_CASE','END_PROGRAM','END_FUNCTION_BLOCK'].includes(here().key)&&!(caseBody&&caseLabel())){
   const id=here()
   if(accept('IF')){
    const arms=[]
    do{
     const condition=expr()
     expect('THEN')
     arms.push({condition,body:block(depth+1)})
    }while(accept('ELSIF'))
    const otherwise=accept('ELSE')?block(depth+1):[]
    expect('END_IF')
    body.push({kind:'if',id,arms,otherwise})
   }else if(at('CASE'))body.push(branch(depth))
   else{
    const target=reference()
    if(!target.member&&accept('('))body.push(invocation(target))
    else{
     expect(':=')
     body.push({kind:'set',id,target,value:expr()})
    }
   }
   expect(';')
  }
  return body
 }
 function unit(kind){
  const id=kind?(expect(kind),name()):{word:'',key:'',line:1,column:1}
  const fields=[]
  while(Object.hasOwn(roles,here().key)){
   const role=roles[tokens[pos++].key]
   while(!at('END_VAR')){
    const ids=[name()]
    while(accept(','))ids.push(name())
    expect(':')
    const typeId=here()
    if(!stTypes.includes(typeId.key)&&!builtins.includes(typeId.key)&&!validName(typeId.word))fail(typeId,'Expected a data type.')
    pos++
    const init=accept(':=')?expr():null
    for(const field of ids)fields.push({id:field,typeId,type:typeId.key,role,init})
    if(fields.length>256)fail(typeId,'More than 256 declarations in one unit.')
    expect(';')
   }
   expect('END_VAR');accept(';')
  }
  fragment=!kind&&!fields.length
  const body=block()
  if(kind){expect('END_'+kind);accept(';')}
  return {id,fields,body,kind,declared:!!kind||!!fields.length}
 }
 const blocks=[]
 let main
 while(at('PROGRAM')||at('FUNCTION_BLOCK')){
  if(at('PROGRAM')){
   if(main)fail(here(),'Only one PROGRAM is allowed.')
   main=unit('PROGRAM')
  }else{
   if(blocks.length>=32)fail(here(),'More than 32 FUNCTION_BLOCK definitions.')
   blocks.push(unit('FUNCTION_BLOCK'))
  }
 }
 if(!main){
  main=unit('')
  if(!main.body.length&&!main.fields.length&&!blocks.length)fail(here(),'Expected ST statements or a declared program.')
 }
 if(!at(''))fail(here(),'Unexpected token '+here().word+'.')
 return {main,blocks}
}
