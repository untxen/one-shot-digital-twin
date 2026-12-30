const key='easy-twin.language'
const choice=new URLSearchParams(globalThis.location?.search).get('lang')
let saved='es'
try{saved=globalThis.localStorage?.getItem(key)||saved}catch{}
export const lang=['es','en'].includes(choice)?choice:saved==='en'?'en':'es'
export const en=lang==='en'
export const t=(spanish,english)=>en?english:spanish
export function setLanguage(next){
 if(!['en','es'].includes(next))return
 try{globalThis.localStorage?.setItem(key,next)}catch{}
}
if(choice)setLanguage(lang)
