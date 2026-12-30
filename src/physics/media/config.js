// Kept independent of the renderer so the USD worker can validate the same data.
export const mediaTypes=['water','smoke','particles']
const fields={
 count:['Límite de partículas','Particle limit',''],
 rate:['Emisión','Emission','/s'],
 speed:['Velocidad inicial','Initial speed','m/s'],
 spread:['Semiángulo del cono','Cone half-angle','°'],
 size:['Diámetro','Diameter','mm'],
 life:['Duración','Lifetime','s']
}
export const mediaSpec={
 water:{
  label:['Agua','Water'],
  defaults:{count:640,rate:0,speed:0,spread:8,size:0,life:8,color:'#229fc9'},
  limits:{count:[64,1400,1],rate:[0,900,1],speed:[0,8,.1],spread:[0,85,1],size:[0,120,1],life:[.2,30,.1]},
  fields:{...fields,size:['Diámetro (0 auto)','Diameter (0 auto)','mm'],life:['Duración del chorro por gota','Jet droplet lifetime','s']},
  note:['Emisión 0 suelta el volumen de una vez. Un valor mayor crea un chorro hacia abajo. Usa cuerpos físicos separados para el fondo y las paredes del recipiente.',
   'Zero emission releases the volume once. A positive rate makes a downward jet. Use separate physics bodies for the base and walls of a container.']
 },
 smoke:{
  label:['Humo','Smoke'],
  defaults:{count:220,rate:48,speed:.7,spread:18,size:170,life:4.5,color:'#7d8897'},
  limits:{count:[10,480,1],rate:[1,180,1],speed:[0,6,.1],spread:[0,85,1],size:[20,800,5],life:[.2,20,.1]},
  fields:{...fields,size:['Diámetro inicial','Initial diameter','mm']},
  note:['El humo asciende, se ensancha y se disipa. Es una visualización de flotabilidad y turbulencia, sin combustión ni cálculo de gases.',
   'Smoke rises, expands and fades. This illustrates buoyancy and turbulence without modeling combustion or gas chemistry.']
 },
 particles:{
  label:['Partículas','Particles'],
  defaults:{count:800,rate:250,speed:3.6,spread:28,size:18,life:2.6,color:'#f49926'},
  limits:{count:[10,2400,1],rate:[1,1200,1],speed:[0,12,.1],spread:[0,89,1],size:[2,120,1],life:[.2,30,.1]},
  fields,
  note:['El chorro sale por el eje vertical local. Gira la fuente para dirigirlo. Las partículas rebotan en el suelo y los cuerpos físicos.',
   'Emission follows the local up axis. Rotate the source to aim it. Particles bounce off the ground and physics bodies.']
 }
}
export function mediaConfig(value){
 if(!mediaTypes.includes(value?.type))return null
 const {type,color}=value,{defaults,limits}=mediaSpec[type]
 const config={type,color:typeof color==='string'&&/^#[a-f\d]{6}$/i.test(color)?color.toLowerCase():defaults.color}
 for(const [key,[lo,hi]] of Object.entries(limits)){
  const n=Number.isFinite(value[key])?value[key]:defaults[key]
  config[key]=Math.max(lo,Math.min(hi,key==='count'||key==='rate'?Math.round(n):n))
 }
 return config
}
export function readMedium(value){
 if(typeof value==='string'&&value.length<=1024)try{return mediaConfig(JSON.parse(value))}catch{}
 return null
}
