import {DoubleSide,MeshStandardMaterial} from 'three'
import {factory,buildPlant} from '../factory.js'
import {conveyor,rollerDrive} from './rollers.js'
import {studio} from '../../rendering/lighting.js'

// Keep the bench independent of the scripted production cycle. Every item
// starts with zero velocity. Only gravity, contacts and the drive can move it.
function bench(api){
 const {root,world,cell,own,collider,shadow,box,cyl,carton,paint}=api
 const length=6.22,width=1.02,deck=1.029,end=192
 const belt=conveyor({...api,name:'Cinta_A05',x:0,y:0,z:deck,width,length,parent:world,end,arrivals:[]})
 belt.userData.conveyor.speed=belt.userData.conveyorDefault.speed=.86
 belt.traverse(o=>{delete o.userData.keys})
 // The guards and end stops are separate fixed bodies. A carton can be
 // reversed away from a stop, and the second carton can push the first.
 for(const sign of [-1,1]){
  const stop=cell(sign<0?'Tope_entrada':'Tope_salida',sign*2.99,0,0,belt)
  own(stop)
  box('yellow',0,0,.167,.058,.978,.275)
  box('rubber',-sign*.039,0,.162,.02,.94,.171)
  box('dark',0,0,.31,.06,.98,.014)
  for(let i=-4;i<=4;i++)box('ink',0,i*.104,.319,.051,.056,.005,Math.PI/7)
  for(const s of [-1,1]){
   const y=s*.536
   box('brushed',0,y,.031,.083,.073,.384)
   box('steel',0,s*.508,.165,.058,.059,.137)
   for(const z of [.163,-.071,-.126]){
    cyl('zinc',0,y+s*.04,z,.019,.008,'y',18)
    cyl('polish',0,y+s*.05,z,.012,.014,'y',6)
   }
  }
  collider(stop,'fixed',15,'box',[.039,.49,.143],[sign*-.01,0,.173])
  const guide=cell(sign<0?'Guia_frontal':'Guia_posterior',0,sign*(width/2+.048),.137,belt)
  collider(guide,'fixed',17,'box',[length/2,.021,.029],[0,0,0])
 }
 paint.strapPET=new MeshStandardMaterial({name:'PET_verde',color:'#008b59',roughness:.27,metalness:.1,side:DoubleSide})
 // Same corrugated cases, graphics and shipping labels as the production line.
 const w=.548,d=.357,h=.319
 const half=[w/2+.004,d/2+.003,h/2+.001] // include tape, liner and flaps
 for(const [name,x,y,gap] of [['Caja_en_caida',-2.28,-.056,.68],['Caja_apoyada',-.65,.058,0]]){
  const load=cell(name,x,y,deck+half[2]+gap,world)
  own(load)
  carton(0,0,-h/2,w,d,h,true,true)
  shadow(0,0,-h/2,.84,.59)
  collider(load,'dynamic',10,'box',half.slice(),[0,0,0])
  load.userData.body.bounce=.025
 }
 return {
  root,axis:'Z',unit:1,start:0,end,fps:24,gravity:9.81,ground:true,
  name:'Transporte_A05.usda',conveyorDemo:true,selected:belt,
  lighting:studio('studio'),conveyorDrive:rollerDrive(root,true)
 }
}

export async function conveyorDemo(data){
 return data?buildPlant(data,bench):factory(bench)
}
