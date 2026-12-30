import {t} from './language.js'
import {webCodex} from '../copilot/web-codex.js'

const query=new URLSearchParams(globalThis.location?.search).get('demo')
// A document can contain several workcells. Only the standalone demo picks
// its initial settings from the URL.
export function workcellMode(mode){
 if(!['color','formas','mezcla'].includes(mode))throw Error(t('Modo Panda desconocido.','Unknown Panda mode.'))
 const shapes=mode==='formas',mixed=mode==='mezcla'
 // Reserve space for the shape instructions sent with the photograph.
 return {mode,shapes,mixed,maxParts:mixed?50:shapes?20:5,promptLimit:mixed?1200:shapes?1400:1600}
}
export const {mode,shapes,mixed,maxParts,promptLimit}=workcellMode(query==='formas'||query==='mezcla'?query:'color')
// The Node service only accepts requests to the loopback host. A public
// static build must work without that service or sending pictures anywhere.
export const staticSite=Boolean(globalThis.location&&globalThis.location.hostname!=='127.0.0.1')
export const defaultEngine=staticSite?'local':'codex'
export const supportsEngine=value=>!staticSite||value==='local'||(webCodex&&value==='codex')

const presets={
 mezcla:[
  ['Marcos azules','Blue frames','Localiza los marcos azules y elige primero el más cercano al centro.','Find the blue frames and select the one closest to the center first.'],
  ['Barra roja','Red bar','Elige la barra roja más a la izquierda.','Select the leftmost red bar.'],
  ['Óvalos','Ovals','Localiza los óvalos verdes.','Find the green ovals.']
 ],
 formas:[
  ['Anillo','Ring','Localiza los anillos y elige primero el que esté más a la izquierda.','Find the rings and select the leftmost one first.'],
  ['Cruz','Cross','Elige la cruz más cercana al centro de la imagen.','Choose the cross closest to the center of the image.'],
  ['Triángulo','Triangle','Localiza el triángulo de la derecha.','Find the triangle on the right.']
 ],
 color:[
  ['Azul','Blue','Localiza las piezas azules. Elige primero la de la izquierda.','Find the blue parts. Select the one on the left first.'],
  ['Roja','Red','Localiza la pieza roja.','Find the red part.'],
  ['Amarilla','Yellow','Localiza la pieza amarilla.','Find the yellow part.']
 ]
}
const inspection=['¿Qué estás viendo? Describe las piezas sobre la mesa.','What do you see? Describe the parts on the table.']
export const inspectionPrompt=t(...inspection)
export const examplesFor=mode=>presets[mode].map(([es,en,a,b])=>[t(es,en),t(a,b)])
export const examples=examplesFor(mode)
const pairs=[inspection,...Object.values(presets).flat().map(row=>row.slice(2))]

// Only exact matches count as examples. Keep user prompts verbatim on reload.
export function translatedPrompt(prompt){
 const pair=pairs.find(([a,b])=>prompt===a||prompt===b)
 return pair?t(...pair):prompt
}
