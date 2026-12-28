import {Box3,Vector3 as V} from 'three'

// Project measured world-space features into the viewer. This overlay is
// independent of USD, scene picking, lighting and physics, including on CPU.
const edges=[[0,1],[1,3],[3,2],[2,0],[4,5],[5,7],[7,6],[6,4],[0,4],[1,5],[2,6],[3,7]]
const faces=[[0,1,3,2],[4,5,7,6],[0,2,6,4],[1,3,7,5],[0,1,5,4],[2,3,7,6]]
const vector=p=>new V().fromArray(p)
function corners(box){
 return Array.from({length:8},(_,n)=>new V(...['x','y','z'].map((a,i)=>box[n&(1<<i)?'max':'min'][a])))
}
export function riskZone(f,doc,map){
 const loc=f?.location
 if(!loc)throw Error('Este hallazgo no tiene una ubicación espacial.')
 const unit=doc.unit,area=new Box3(),boxes=[],pins=[]
 const up=doc.axis.toLowerCase(),perimeter=loc.kind==='perimeter'
 const points=perimeter?[{id:f.objects[0]?.id,point:loc.center}]:loc.points
 for(const {id,point} of points){
  const center=vector(point),o=map.get(id)
  const box=o?new Box3().setFromObject(o):new Box3()
  if(box.isEmpty())box.expandByPoint(center)
  box.expandByPoint(center).expandByScalar((perimeter?.13:.055)/unit)
  boxes.push(corners(box));area.union(box);pins.push(center)
 }
 const rays=perimeter?loc.rays.map(r=>({...r,end:vector(r.end)})):[]
 for(const r of rays)area.expandByPoint(r.end)
 const segment=loc.segment?.map(vector)
 for(const p of segment||[])area.expandByPoint(p)
 const ranges=[]
 for(const r of rays){
  const prev=ranges.at(-1)
  if(prev&&prev.sector===r.sector)prev.rays.push(r)
  else ranges.push({sector:r.sector,rays:[r]})
 }
 const sectors=ranges.map(g=>({label:g.sector,total:g.rays.length,open:g.rays.filter(r=>!r.hit).length,direction:g.rays[Math.floor(g.rays.length/2)].end.clone().sub(pins[0]).normalize()}))
 if(area.isEmpty())throw Error('No hay geometría visible para este hallazgo.')
 return {boxes,pins,rays,segment,area,sectors,up}
}

export function markerLayer(view){
 let saved=null,svg,host,zone
 function close(){
  if(!saved)return
  host.remove();host=svg=zone=null
  const {camera,position,target,zoom,orthoH,near,far,locked}=saved
  saved=null
  if(view.camera===camera){
   camera.position.copy(position);view.orbit.target.copy(target)
   Object.assign(camera,{near,far,zoom});view.orthoH=orthoH
   view.layout();view.orbit.update()
  }
  view.lock(locked);view.invalidate()
 }
 function locate(f,index,doc,map){
  const next=riskZone(f,doc,map)
  const c=view.camera
  if(!saved){
   saved={camera:c,position:c.position.clone(),target:view.orbit.target.clone(),
    zoom:c.zoom,orthoH:view.orthoH,near:c.near,far:c.far,locked:view.locked}
   host=document.createElement('div')
   host.className='riskMap'
   host.innerHTML='<svg aria-hidden="true" width="100%" height="100%"></svg><div class="riskLegend"><strong></strong><span></span></div>'
   view.host.append(host)
   svg=host.querySelector('svg')
   view.lock(true)
  }
  zone=next
  const {area,sectors,up}=zone
  const open=sectors.reduce((n,r)=>n+r.open,0)
  host.querySelector('strong').textContent='HALLAZGO '+String(index).padStart(2,'0')+'  ·  '+(sectors.length?open+' de '+zone.rays.length+' direcciones abiertas':'Zona por verificar')
  host.querySelector('span').textContent=sectors.length?'Rojo · Sin corte visible     /     Cian · Resguardo detectado':'Marca en la pose analizada · Visible a través de objetos'
  const center=area.getCenter(new V()),size=area.getSize(new V())
  const dir=doc.axis==='Z'?new V(.48,-.9,.76):new V(.48,.76,.9)
  if(sectors.length){
   const best=sectors.slice().sort((a,b)=>b.open-a.open)[0]
   dir.copy(best.direction).applyAxisAngle(c.up,.39);dir[up]=1.25
  }
  const aspect=view.host.clientWidth/Math.max(1,view.host.clientHeight)
  const half=Math.max(size.x,size.y,size.z,.55/doc.unit)*.73*Math.max(1,1/aspect)
  c.zoom=1;view.orthoH=half
  c.near=Math.max(1e-6,half*.0005);c.far=Math.max(saved.far,half*60)
  view.orbit.target.copy(center)
  c.position.copy(center).addScaledVector(dir.normalize(),half/Math.tan((c.fov||33)*Math.PI/360))
  view.layout();view.orbit.update();view.invalidate();update()
  return {index,title:f.title,objects:f.objects,open,measured:zone.rays.length}
 }
 function update(){
  if(!zone)return
  const camera=view.camera,w=host.clientWidth,h=host.clientHeight
  camera.updateMatrixWorld()
  const project=v=>{
   const p=v.clone().project(camera)
   if(p.z < -1||p.z>1||!Number.isFinite(p.x+p.y))return null
   return [Math.round((1+p.x)*w*5)/10,Math.round((1-p.y)*h*5)/10]
  }
  const poly=(ps,attr)=>ps.every(Boolean)?'<polygon points="'+ps.join(' ')+'" '+attr+'/>':''
  const line=(a,b,attr)=>a&&b?'<path d="M'+a+'L'+b+'" '+attr+'/>':''
  const pin=(p,r,fill)=>p?'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+r+'" fill="'+fill+'" stroke="white" stroke-width="1.2"/>':''
  let s=''
  const {boxes,pins,rays,segment}=zone
  if(rays.length){
   const center=project(pins[0])
   const ends=rays.map(r=>project(r.end))
   for(let i=0;i<rays.length;i++){
    const r=rays[i],a=ends[i],next=(i+1)%ends.length,b=ends[next]
    if(!r.hit&&!rays[next].hit){
     s+=poly([center,a,b],'fill="#ff2537" fill-opacity=".17"')
     s+=line(a,b,'stroke="#ff4654" stroke-width="3"')
    }
    if(!r.hit||i%3===0)s+=line(center,a,r.hit?'stroke="#64edec" opacity=".58" stroke-dasharray="3 4"':'stroke="#ff6a6d" opacity=".62" stroke-width="1.35"')
    if(r.hit)s+=pin(a,2.4,'#0eb6b8')
   }
  }
  if(segment)s+=line(...segment.map(project),'stroke="#ff354c" stroke-dasharray="5 3" stroke-width="4"')
  for(const box of boxes){
   const points=box.map(project)
   for(const face of faces)s+=poly(face.map(i=>points[i]),'fill="#ff233d" fill-opacity=".105"')
   for(const [a,b] of edges)s+=line(points[a],points[b],'stroke="#ff3045" stroke-width="2.2" stroke-linecap="round"')
  }
  for(const p of pins)s+=pin(project(p),5.5,'#fb1830')
  svg.innerHTML=s
 }
 return {locate,close,update,get active(){return !!zone}}
}
