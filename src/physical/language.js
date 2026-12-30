// Older versions wrote the language of every demo URL into storage, even
// without an explicit user choice. Only remember changes made in the picker.
export const languageKey='easy-twin.interface-language'
export const validLanguage=value=>value==='en'||value==='es'
export function initialLanguage(search=globalThis.location?.search){
 const requested=new URLSearchParams(search).get('lang')
 if(validLanguage(requested))return requested
 try{
  const saved=globalThis.localStorage?.getItem(languageKey)
  if(validLanguage(saved))return saved
 }catch{}
 return 'en'
}
export let lang=initialLanguage()
export let en=lang==='en'
if(globalThis.document?.documentElement)document.documentElement.lang=lang
globalThis.document?.addEventListener?.('easy-twin-language',()=>{
 lang=document.documentElement.lang==='en'?'en':'es'
 en=lang==='en'
})
export const t=(spanish,english)=>en?english:spanish
export function setLanguage(next){
 if(!validLanguage(next))return
 try{globalThis.localStorage?.setItem(languageKey,next)}catch{}
}
