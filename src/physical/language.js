const key='easy-twin.language'
const choice=new URLSearchParams(globalThis.location?.search).get('lang')
let saved='es'
try{saved=globalThis.localStorage?.getItem(key)||saved}catch{}
export let lang=['es','en'].includes(choice)?choice:saved==='en'?'en':'es'
export let en=lang==='en'
globalThis.document?.addEventListener?.('easy-twin-language',()=>{
 lang=document.documentElement.lang==='en'?'en':'es'
 en=lang==='en'
})
export const t=(spanish,english)=>en?english:spanish
export function setLanguage(next){
 if(!['en','es'].includes(next))return
 try{globalThis.localStorage?.setItem(key,next)}catch{}
}
if(choice)setLanguage(lang)
