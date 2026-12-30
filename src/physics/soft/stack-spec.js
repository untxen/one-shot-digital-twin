// Dimensions in local metres. The support surface is z = 0.
export const carton={width:.58,depth:.42,height:.30}
export const stackSpec={
 defaults:{count:4,mass:10,height:.14,stiffness:.48,damping:.55},
 limits:{count:[2,6,1],mass:[2,24,1],height:[.02,.28,.01],stiffness:[0,1,.01],damping:[0,1,.01]},
 fields:{
  count:['Número de cajas','Cartons',''],
  mass:['Masa por caja','Mass per carton','kg'],
  height:['Altura de caída','Drop height','m'],
  stiffness:['Rigidez','Stiffness','%'],
  damping:['Amortiguación','Damping','%']
 },
 metrics:{
  compression:['Compresión inferior','Bottom compression','%'],
  peakCompression:['Compresión máx.','Peak compression','%'],
  force:['Fuerza en la base','Base reaction','N'],
  peakForce:['Fuerza máxima','Peak force','N'],
  permanent:['Pliegue permanente','Permanent set','%'],
  settlement:['Acortamiento total','Total shortening','mm']
 },
 curves:['compression','force','settlement','permanent'],
 summary:['peakCompression','peakForce','permanent','settlement'],
 note:['Carga axial centrada. La compresión y el pliegue se miden en la caja inferior. Valores orientativos.',
  'Centered axial loading. Compression and permanent set refer to the bottom carton. Illustrative values.'],
 camera(config){
  const top=carton.height*config.count+config.height
  return {center:[0,0,(top-.135)/2],span:Math.max(1.25,top+.38)}
 }
}
