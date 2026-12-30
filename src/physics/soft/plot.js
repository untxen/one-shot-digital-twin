// Relative time is shared by the playhead, the preview and the saved trace.
import {duration,count} from './motion.js'
const scales={compression:100,force:1,dissipated:1}
export function plot(canvas,series,reference,field,seconds,number){
 const box=canvas.getBoundingClientRect(),width=Math.round(box.width),height=Math.round(box.height)
 if(width<70||height<30||!series)return
 const ratio=Math.min(2,window.devicePixelRatio||1)
 if(canvas.width!==Math.round(width*ratio)||canvas.height!==Math.round(height*ratio)){
  canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio)
 }
 const ctx=canvas.getContext('2d')
 ctx.setTransform(ratio,0,0,ratio,0,0)
 ctx.clearRect(0,0,width,height)
 const left=42,top=10,right=width-15,bottom=height-20
 const value=p=>Math.max(0,p[field])*scales[field]
 const raw=Math.max(.001,...series.map(value),...(reference||[]).map(value))
 const grain=10**Math.floor(Math.log10(raw))
 const bound=Math.ceil(raw/grain*2)/2*grain
 const X=i=>left+(right-left)*i/count,Y=v=>bottom-(bottom-top)*v/bound
 ctx.font='10px Inter,system-ui';ctx.textAlign='right';ctx.textBaseline='middle'
 ctx.fillStyle='#a8b3bf';ctx.strokeStyle='#323841';ctx.lineWidth=1
 ctx.beginPath()
 for(let n=0;n<3;n++){
  const v=bound*n/2,y=Y(v)
  ctx.moveTo(left,y);ctx.lineTo(right,y)
  ctx.fillText(number(v,bound>=100?0:bound>=10?1:2),left-7,y)
 }
 ctx.textAlign='center'
 const ticks=width<500?3:6
 for(let n=0;n<=ticks;n++){
  const x=X(count*n/ticks)
  ctx.moveTo(x,top);ctx.lineTo(x,bottom)
  ctx.fillText(number(duration*n/ticks,1)+' s',x,bottom+12)
 }
 ctx.stroke()
 function line(values,color,dashed=false){
  ctx.strokeStyle=color;ctx.beginPath();ctx.setLineDash(dashed?[4,4]:[])
  ctx.lineWidth=dashed?1.5:2;ctx.lineJoin='round'
  values.forEach((v,i)=>ctx.lineTo(X(i),Y(value(v))))
  ctx.stroke();ctx.setLineDash([])
 }
 if(reference)line(reference,'#66cfe3',true)
 line(series,'#ff994d')
 const i=Math.round(seconds*count/duration),x=X(i),y=Y(value(series[i]))
 ctx.strokeStyle='#f3f5f7';ctx.lineWidth=1
 ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,bottom);ctx.stroke()
 ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fillStyle='#ff9846';ctx.fill();ctx.stroke()
}
export function plotTime(canvas,x){
 const box=canvas.getBoundingClientRect()
 return Math.max(0,Math.min(duration,duration*(x-box.left-42)/(box.width-57)))
}
