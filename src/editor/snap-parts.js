import * as T from 'three'
import {t} from '../physical/language.js'
import {material,presets} from '../robots/robot.js'

// Open tube with a planar annular end, and an independent circular lid.
// Both are ordinary editable meshes in the user's document.
export function lidAndTube({axis,unit},base){
 const shape=new T.Shape()
 shape.absarc(0,0,.49,0,Math.PI*2,false)
 const hole=new T.Path()
 hole.absarc(0,0,.39,0,Math.PI*2,true)
 shape.holes.push(hole)
 const tube=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:1.28,bevelEnabled:false,curveSegments:48}).translate(0,0,-.64),material(['Steel','#74a3bc',.48,.29]))
 const lid=new T.Mesh(new T.CylinderGeometry(.52,.52,.13,96).rotateX(Math.PI/2),material(presets[0]))
 lid.name=t('Tapa','Lid');tube.name=t('Tubo','Tube')
 const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3().setComponent('XYZ'.indexOf(axis),1))
 for(const m of [lid,tube]){
  m.userData.kind='Mesh'
  m.position.set(m===lid?-.78:.62,0,m===lid?1.64:.64).applyQuaternion(rotation).multiplyScalar(1/unit).add(base)
  m.geometry.applyQuaternion(rotation).scale(1/unit,1/unit,1/unit)
  m.geometry.clearGroups()
 }
 return [lid,tube]
}
