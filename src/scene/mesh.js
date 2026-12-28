import * as T from 'three'

const V=T.Vector3
function requireMesh(o,editing=false){
 if(!o?.isMesh||!o.geometry.attributes.position||o.isInstancedMesh||o.isSkinnedMesh)
  throw Error('Selecciona una malla estática individual con Alt + clic.')
 if(editing&&o.userData.personPart!=null)throw Error('Esta malla sigue el esqueleto de la persona. Edita sus parámetros en Persona.')
 if(editing&&o.userData.liquid)throw Error('Malla de agua controlada por la simulación.')
 if(editing&&o.userData.flexible)throw Error('Usa los ajustes de material de la cortina.')
 if(editing&&o.userData.cable)throw Error('Esta malla se deforma automáticamente con las articulaciones del robot.')
 if(editing&&(o.userData.orig&&o.userData.kind&&o.userData.kind!=='Mesh'||Object.keys(o.geometry.morphAttributes).length))
  throw Error('Edita una Mesh sin deformadores. Las primitivas USD conservan su tipo.')
 return o.geometry
}
const index=(g,i)=>g.index?g.index.getX(i):i
const count=g=>(g.index?.count??g.attributes.position.count)/3
const face=(g,i)=>[0,1,2].map(n=>index(g,i*3+n))
const vector=(g,i)=>new V().fromBufferAttribute(g.attributes.position,i)
const coord=(g,i)=>vector(g,i).toArray().join()
function normal(g,tri){
 const [a,b,c]=tri.map(i=>vector(g,i))
 return b.sub(a).cross(c.sub(a)).normalize()
}
export function geometryInfo(o,{offset=0,limit=12}={}){
 const g=requireMesh(o),vertices=g.attributes.position.count,faces=count(g)
 const slice=(n,f)=>Array.from({length:Math.max(0,Math.min(n-offset,limit,128))},(_,k)=>f(offset+k))
 return {id:o.uuid,vertices,faces,offset,points:slice(vertices,i=>vector(g,i).toArray()),triangles:slice(faces,i=>face(g,i))}
}
function finish(g){
 g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere()
 return g
}
export function fromTriangles({vertices,faces}){
 if(vertices.length<3||!faces.length||faces.some(t=>t.some(i=>i>=vertices.length)||new Set(t).size!==3))throw Error('Cada cara necesita tres índices distintos dentro de la lista de vértices.')
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices.flat(),3));g.setIndex(faces.flat())
 if(faces.some(t=>!normal(g,t).lengthSq()))throw Error('Hay caras sin área.')
 return finish(g)
}
export function editGeometry(o,op,p){
 const g=requireMesh(o,true),n=g.attributes.position.count,total=count(g)
 if(p.face!=null&&p.face>=total)throw Error('Índice de cara fuera de la malla.')
 if(op==='move'){
  const ids=p.indices||(p.face!=null?face(g,p.face):null)
  if(!ids?.length||ids.some(i=>i>=n))throw Error('Indica índices de vértice o una cara válidos.')
  const result=g.clone(),attr=result.attributes.position
  const keys=new Set(ids.map(i=>coord(g,i))),selected=new Set(ids),d=new V(...p.delta)
  for(let i=0;i<n;i++)if(selected.has(i)||p.weld!==false&&keys.has(coord(g,i))){
   const a=vector(g,i).add(d);attr.setXYZ(i,a.x,a.y,a.z)
  }
  return finish(result)
 }
 if(op!=='extrude'||!p.distance)throw Error('Indica una distancia de extrusión distinta de cero.')
 if(Array.isArray(o.realMat||o.material)&&g.groups.length>1)throw Error('Para extruir, selecciona una malla de un solo material.')
 const dir=normal(g,face(g,p.face))
 if(!dir.lengthSq())throw Error('La cara no tiene área.')
 // Use coincident positions to connect split UV seams, preserving all cap vertices.
 const keys=Array.from({length:n},(_,i)=>coord(g,i))
 const edge=(a,b)=>keys[a]<keys[b]?keys[a]+'|'+keys[b]:keys[b]+'|'+keys[a]
 const edges=t=>[[t[0],t[1]],[t[1],t[2]],[t[2],t[0]]]
 const area=new Set([p.face])
 if(p.region!==false){
  const adj=new Map()
  for(let i=0;i<total;i++){
   const t=face(g,i)
   if(normal(g,t).dot(dir)<.999999)continue
   for(const [a,b] of edges(t)){
    const k=edge(a,b)
    if(!adj.has(k))adj.set(k,[])
    adj.get(k).push(i)
   }
  }
  for(const i of area)for(const e of edges(face(g,i)))for(const j of adj.get(edge(...e))||[])area.add(j)
 }
 const boundary=new Map(),top=new Map(),copies=[],triangles=[]
 function copy(i,up){copies.push([i,up]);return n+copies.length-1}
 for(let i=0;i<total;i++){
  const t=face(g,i)
  if(!area.has(i)){triangles.push(...t);continue}
  for(const a of t){
   if(!top.has(a))top.set(a,copy(a,true))
   triangles.push(top.get(a))
  }
  for(const [a,b] of edges(t)){
   const k=edge(a,b)
   if(boundary.has(k))boundary.delete(k);else boundary.set(k,[a,b])
  }
 }
 for(const [a,b] of boundary.values()){
  const x=copy(a,false),y=copy(b,false),z=copy(b,true),w=copy(a,true)
  triangles.push(x,y,z,x,z,w)
 }
 const res=new T.BufferGeometry()
 for(const [name,attr] of Object.entries(g.attributes)){
  if(name==='normal'||name==='tangent')continue
  const m=attr.itemSize,buf=new T.Float32BufferAttribute(new Float32Array((n+copies.length)*m),m)
  for(let i=0;i<buf.count;i++){
   const [src,up]=i<n?[i,false]:copies[i-n]
   for(let j=0;j<m;j++)buf.setComponent(i,j,attr.getComponent(src,j)+(name==='position'&&up?dir.getComponent(j)*p.distance:0))
  }
  res.setAttribute(name,buf)
 }
 res.setIndex(triangles)
 return finish(res)
}
