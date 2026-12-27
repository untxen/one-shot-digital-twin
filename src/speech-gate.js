// One block from voiceResampler is 20 ms of mono PCM at 16 kHz, S16LE.
const bytesPerBlock=640,preRoll=15,windowBlocks=16,minVoice=10,endSilence=36,maximum=1450

// Use mean-free energy for level. The ratio of first-difference energy to
// signal energy rejects low-frequency hum and broadband hiss. An isolated
// peak is more likely a click than sustained speech.
function measure(bytes){
 const samples=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 let sum=0,power=0,delta=0,peak=0,previous=samples.getInt16(0,true)
 for(let i=0;i<bytesPerBlock;i+=2){
  const value=samples.getInt16(i,true)
  sum+=value;power+=value*value
  delta+=(value-previous)**2
  peak=Math.max(peak,Math.abs(value))
  previous=value
 }
 const energy=Math.max(0,power-sum*sum/320)
 const rms=Math.sqrt(energy/320)/32768
 const voiced=delta>.00082*energy&&delta<1.17*energy&&peak*peak<.31*energy
 return {rms,voiced}
}

export function speechGate({onStart=()=>{},onEnd=()=>{},onLevel=()=>{}}={}){
 const recent=[]
 let clip=null,quiet=0,noise=.0016,echo=0,tail=0,peak=0,ticks=0
 function reset(){
  recent.length=0;clip=null;quiet=0;noise=.0016;echo=tail=peak=ticks=0
 }
 function finish(){
  const pcm=new Uint8Array(clip.length*bytesPerBlock)
  for(let i=0;i<clip.length;i++)pcm.set(clip[i],i*bytesPerBlock)
  clip=null;quiet=0
  onEnd(pcm)
 }
 function push(bytes,{speaking=false}={}){
  if(!(bytes instanceof Uint8Array)||bytes.byteLength!==bytesPerBlock)
   throw new TypeError('Se esperaba un bloque PCM de 20 ms y 640 bytes.')
  const {rms,voiced}=measure(bytes)
  peak=Math.max(peak,rms)
  if(++ticks===5){
   const level=Math.min(1,Math.sqrt(peak*6))
   ticks=peak=0;onLevel(level)
  }
  // Echo cancellation happens upstream in the browser. During playback,
  // raise the threshold above the observed speaker leakage. Leave room for
  // a louder nearby speaker to interrupt and keep a short tail after TTS.
  if(speaking)tail=8
  const playback=tail>0
  const threshold=clip?Math.max(.0032,noise*1.65):Math.max(.0048,noise*2.7)
  const limit=playback?Math.max(threshold,.043,Math.min(.11,echo*2.5)):threshold
  const voice=voiced&&rms>=limit
  if(playback){
   if(!voice)echo+=(rms-echo)*(rms>echo ? .24 : .045)
   if(!speaking){
    tail--
    if(!tail)echo=0
   }
  }else if(!voice){
   // Follow changes in the room between words. Do not let a transient or
   // plosive lift the floor far enough to swallow the following word.
   const sample=Math.min(.04,rms)
   noise+=(sample-noise)*(sample<noise ? .09 : clip ? .008 : .055)
  }
  // Copy even a Buffer view. Capture callbacks are free to recycle storage.
  const block=new Uint8Array(bytes)
  if(clip){
   clip.push(block)
   quiet=voice?0:quiet+1
   if(quiet>=endSilence||clip.length>=maximum)finish()
   return
  }
  recent.push({block,voice})
  if(recent.length>preRoll+windowBlocks)recent.shift()
  if(!voice)return
  // Ten voiced frames in a sliding window tolerate short consonants and
  // breaths. The pre-roll precedes the first frame, not the decision time.
  let count=0
  for(let i=recent.length-1;i>=Math.max(0,recent.length-windowBlocks);i--){
   if(!recent[i].voice||++count<minVoice)continue
   clip=recent.slice(Math.max(0,i-preRoll)).map(x=>x.block)
   recent.length=0;quiet=0
   onStart()
   return
  }
 }
 return {push,reset,get active(){return clip!==null}}
}
