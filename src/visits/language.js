import {visitEnglish} from '../editor/english-visit.js'

// Canvas labels, speech output and messages containing names are formatted
// at the point of use. Keep the protocol and all user-supplied text intact.
export const inEnglish=(env=globalThis)=>env.document?.documentElement?.lang==='en'
export const visitLocale=(env=globalThis)=>inEnglish(env)?'en-US':'es-ES'
export const visitText=text=>inEnglish()&&Object.hasOwn(visitEnglish,text)?visitEnglish[text]:text
export function visitorName(name,slot){
 const initial='Visitante '+slot
 return name&&name!==initial?name:inEnglish()?'Visitor '+slot:initial
}
