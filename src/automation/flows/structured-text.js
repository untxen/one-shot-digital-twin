// An intentionally small, finite interpreter for ST statement lists.
// The parser has no access to the page, the host computer or a controller.
const precedence={OR:1,XOR:2,AND:3,'=':4,'<>':4,'<':5,'>':5,'<=':5,'>=':5,'+':6,'-':6,'*':7,'/':7,MOD:7}
const reserved=new Set(['IF','THEN','ELSE','END_IF','TRUE','FALSE','NOT','ABS','MIN','MAX','LIMIT',...Object.keys(precedence)])
const validName=name=>/^[A-Za-z][A-Za-z0-9_]{0,62}$/.test(name)&&!reserved.has(name.toUpperCase())&&!Object.hasOwn(Object.prototype,name)&&!['CONSTRUCTOR','PROTOTYPE'].includes(name.toUpperCase())
function lexer(code){
 if(typeof code!=='string'||code.length>8192)throw Error('ST admite hasta 8 192 caracteres por nodo.')
 const tokens=[],scan=/\s+|\/\/[^\n]*|\(\*[\s\S]*?\*\)|:=|<>|<=|>=|[A-Za-z][A-Za-z_0-9]*|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[-+*/=<>();,]/y
 let index=0,line=1
 while(index<code.length){
  scan.lastIndex=index
  const match=scan.exec(code)
  if(!match)throw Error('ST · línea '+line+' · carácter inesperado.')
  const word=match[0]
  if(!/^(?:\s|\/\/|\(\*)/.test(word))tokens.push({word,key:word.toUpperCase(),line})
  if(tokens.length>1024)throw Error('ST admite hasta 1 024 símbolos por nodo.')
  line+=word.split('\n').length-1
  index=scan.lastIndex
 }
 tokens.push({word:'',key:'',line})
 return tokens
}

export function parseST(code){
 const tokens=lexer(code)
 let pos=0
 const here=()=>tokens[pos],at=k=>here().key===k,accept=k=>at(k)&&!!tokens[pos++]
 function error(text){throw Error('ST · línea '+here().line+' · '+text)}
 const expect=k=>{if(!accept(k))error('Se esperaba '+k+'.')}
 function name(){
  if(!validName(here().word))error('Nombre de variable no válido.')
  return tokens[pos++]
 }
 function primary(depth){
  if(depth>32)error('Expresión demasiado profunda.')
  if(accept('(')){const e=expr(1,depth+1);expect(')');return e}
  if(at('NOT')||at('-')||at('+'))return {type:'unary',op:tokens[pos++].key,arg:primary(depth+1)}
  if(at('TRUE')||at('FALSE'))return {type:'literal',value:tokens[pos++].key==='TRUE'}
  if(/^[.\d]/.test(here().word)){
   const value=Number(here().word)
   if(!Number.isFinite(value))error('Número no finito.')
   pos++;return {type:'literal',value}
  }
  if(['ABS','MIN','MAX','LIMIT'].includes(here().key)){
   const op=tokens[pos++].key,args=[]
   expect('(')
   do{args.push(expr(1,depth+1))}while(accept(','))
   expect(')')
   if(args.length!==({ABS:1,MIN:2,MAX:2,LIMIT:3})[op])error('Número de argumentos incorrecto en '+op+'.')
   return {type:'call',op,args}
  }
  return {type:'variable',id:name()}
 }
 function expr(min=1,depth=0){
  let a=primary(depth)
  while(Object.hasOwn(precedence,here().key)&&precedence[here().key]>=min){
   const op=tokens[pos++].key,b=expr(precedence[op]+1,depth+1)
   a={type:'binary',op,a,b}
  }
  return a
 }
 function block(depth=0){
  if(depth>16)error('Demasiados IF anidados.')
  const list=[]
  while(!at('')&&!at('ELSE')&&!at('END_IF')){
   const line=here().line
   if(accept('IF')){
    const condition=expr()
    expect('THEN')
    const yes=block(depth+1),no=accept('ELSE')?block(depth+1):[]
    expect('END_IF')
    list.push({type:'if',condition,yes,no,line})
   }else{
    const id=name()
    expect(':=')
    list.push({type:'set',id,value:expr(),line})
   }
   expect(';')
  }
  return list
 }
 const list=block()
 if(!list.length||!at(''))error('Lista de instrucciones incompleta.')
 return list
}
const number=v=>{if(!Number.isFinite(v))throw Error('Se esperaba un número finito.');return v}
const bit=v=>{if(typeof v!=='boolean')throw Error('Se esperaba TRUE o FALSE.');return v}
const scalar=v=>typeof v==='boolean'?v:number(v)
function binary(op,a,b){
 if(op==='AND'||op==='OR'||op==='XOR'){
  bit(a);bit(b)
  return op==='AND'?a&&b:op==='OR'?a||b:a!==b
 }
 if(op==='='||op==='<>'){
  if(typeof a!==typeof b)throw Error('Comparación entre tipos distintos.')
  return op==='='?a===b:a!==b
 }
 number(a);number(b)
 if((op==='/'||op==='MOD')&&b===0)throw Error('División entre cero.')
 if(op==='MOD'&&(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)))throw Error('MOD requiere enteros.')
 switch(op){
  case '+':return number(a+b)
  case '-':return number(a-b)
  case '*':return number(a*b)
  case '/':return number(a/b)
  case 'MOD':return a%b
  case '<':return a<b
  case '>':return a>b
  case '<=':return a<=b
  case '>=':return a>=b
  default:throw Error('Operador desconocido.')
 }
}
export function runST(code,inputs={}){
 const tree=parseST(code),env=new Map(),outputs=new Map()
 if(!inputs||typeof inputs!=='object'||Array.isArray(inputs)||Object.keys(inputs).length>64)throw Error('ST requiere un objeto con hasta 64 entradas.')
 for(const [name,value] of Object.entries(inputs)){
  const key=name.toUpperCase()
  if(!validName(name)||env.has(key))throw Error('Nombre de entrada ST inválido o duplicado · '+name)
  env.set(key,scalar(value))
 }
 function value(e){
  switch(e.type){
   case 'literal':return e.value
   case 'variable':
    if(!env.has(e.id.key))throw Error('Variable sin asignar · '+e.id.word)
    return env.get(e.id.key)
   case 'unary':{
    const v=value(e.arg)
    return e.op==='NOT'?!bit(v):number(v)*(e.op==='-'?-1:1)
   }
   case 'binary':return binary(e.op,value(e.a),value(e.b))
   case 'call':{
    const [a,b,c]=e.args.map(e=>number(value(e)))
    if(e.op==='ABS')return Math.abs(a)
    if(e.op==='MIN')return Math.min(a,b)
    if(e.op==='MAX')return Math.max(a,b)
    if(a>c)throw Error('Los límites están invertidos.')
    return Math.max(a,Math.min(c,b))
   }
  }
 }
 function statements(list){
  for(const s of list){
   try{
    if(s.type==='if')statements(bit(value(s.condition))?s.yes:s.no)
    else{
     const val=scalar(value(s.value))
     if(env.has(s.id.key)&&typeof env.get(s.id.key)!==typeof val)throw Error('Cambio de tipo en '+s.id.word+'.')
     env.set(s.id.key,val)
     if(!outputs.has(s.id.key))outputs.set(s.id.key,s.id.word)
    }
   }catch(e){
    if(e.message.startsWith('ST ·'))throw e
    throw Error('ST · línea '+s.line+' · '+e.message)
   }
  }
 }
 statements(tree)
 return Object.fromEntries([...outputs].map(([key,name])=>[name,env.get(key)]))
}
