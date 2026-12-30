const tr=(a,b)=>globalThis.document?.documentElement?.lang==='en'?b:a
const prompts={
 mezcla:['Localiza los marcos azules y elige primero el más cercano al centro.','Find the blue frames and select the one closest to the center first.'],
 formas:['Localiza los anillos y elige primero el que esté más a la izquierda.','Find the rings and select the one farthest to the left first.'],
 color:['Localiza las piezas azules. Elige primero la de la izquierda.','Find the blue parts. Select the one on the left first.']
}
function sequence(name,steps){
 return {version:1,name,start:'n1',nodes:steps.map(([command,params={},as],i)=>({
  id:'n'+(i+1),x:(i<3?i:5-i)*225,y:i<3?0:139,command,params,as,next:i+1<steps.length?'n'+(i+2):undefined
 }))}
}
export function pandaFlow(mode){
 const prompt=tr(...(Object.hasOwn(prompts,mode)?prompts[mode]:prompts.mezcla))
 return sequence('Panda · Physical AI',[
  ['panda.observe'],['panda.capture',{},'foto'],['panda.analyze',{engine:'local',prompt},'detection'],
  ['panda.plan',{},'plan'],['panda.pick'],['panda.place',{slot:1},'placement']
 ])
}
export function cameraFlow(){
 return sequence(tr('Cámara y visión','Camera and vision'),[
  ['camera.capture',{},'foto'],
  ['camera.analyze',{handle:'$foto.handle',model:'cosmos',prompt:tr('Describe los objetos que ves en esta imagen.','Describe the objects in this image.')},'vision']
 ])
}
export function impactFlow(target){
 const id=target||'$pieza.id'
 return sequence(tr('Ensayo de cuerpos blandos','Soft body test'),[
  ...target?[]:[['soft.add',{mode:'bumper',focus:true},'pieza']],
  ['soft.run',{id,speed:.5},'impacto'],
  ['soft.read',{id},'medicion']
 ])
}
