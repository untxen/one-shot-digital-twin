import {PerspectiveCamera,Vector3} from 'three'
import {factoryCamera} from '../factory/factory.js'

// Keep the reference camera paths stable even if a translated view label changes.
const shots=[
 ['General',0],['Llenado',1],['Agua',15],['Sopladora',16],['Cuba',13],['Cortina',14],
 ['Preformas',17],['Carton',18],['Robots',3],['CNC',4],['Fresado',10],['Cambio',11],
 ['Cableado',12],['AMR',6],['Impact',8],['Pallets',9],['Encajonado',19],['Solapas',21],
 ['Flejado',20],['Rodillos',22],['OmniPicker',23],['HMI',24],['Pupitre',25],['Muestreo',26],
 ['Trazabilidad',27],['Estaciones',28],['Palets',29],['Apilador',30],['Puerta',31],['EntradaPET',32]
]
const num=n=>Number(n.toPrecision(10))

function cameraPrims(unit,end){
 const camera=new PerspectiveCamera(40,16/9,.04,350),target=new Vector3()
 camera.up.set(0,0,1)
 const view={camera,orbit:{target,update(){camera.lookAt(target)}},invalidate(){}}
 // A 36 mm film gate. USD expresses aperture and focal length in tenths of a
 // scene unit. The clip planes and focus distance use whole scene units.
 const width=.36/unit,height=width/camera.aspect
 function pose(id,frame){
  factoryCamera(view,id,0,frame)
  camera.updateMatrix()
  const a=camera.matrix.elements.map(num)
  return '('+[0,4,8,12].map(i=>'('+a.slice(i,i+4).join(', ')+')').join(', ')+')'
 }
 return shots.map(([name,id])=>{
  const first=pose(id,0)
  const fields=[
   'token projection = "perspective"',
   'float horizontalAperture = '+num(width),
   'float verticalAperture = '+num(height),
   'float focalLength = '+num(height/(2*Math.tan(camera.fov*Math.PI/360))),
   'float2 clippingRange = ('+camera.near+', '+camera.far+')',
   'float focusDistance = '+num(camera.position.distanceTo(target)),
   'matrix4d xformOp:transform = '+first,
   'uniform token[] xformOpOrder = ["xformOp:transform"]'
  ]
  if(id===23&&end>0){
   // Track the pallet truck at the same sample rate as its route.
   const samples=[]
   for(let f=0;f<end;f+=2)samples.push(f+': '+pose(id,f))
   samples.push(end+': '+pose(id,end))
   fields.push('matrix4d xformOp:transform.timeSamples = {\n                '+
    samples.join(',\n                ')+'\n            }')
  }
  return '        def Camera "Cam_'+name+'"\n        {\n            '+fields.join('\n            ')+'\n        }'
 }).join('\n')
}

// Only called on Easy Twin's generated factory layer. Leave imported layers,
// the live scene hierarchy, its timeline and the current viewport untouched.
export function addIsaacCameras(text,doc){
 const root=text.slice(0,512).match(/\n    defaultPrim = "([^"]+)"/)?.[1]
 if(!root||doc.source)return text
 const start=text.indexOf('\ndef Xform "'+root+'"')
 if(start<0)return text
 const brace=text.indexOf('\n{\n',start)
 if(brace<0)return text
 const world=doc.root.children.find(o=>o.name===root)||doc.root.children[0]
 let scope='Cameras'
 while(world?.children.some(o=>o.name===scope))scope+='_'
 const end=Number.isFinite(doc.end)?Math.min(doc.end,1200):1200
 const cameras=cameraPrims(doc.unit||1,end)
 return text.slice(0,brace+3)+'    def Scope "'+scope+'"\n    {\n'+cameras+'\n    }\n'+text.slice(brace+3)
}
