// Input and output units belong to the editor. The solver converts to SI.
export const isolationSpec={
 defaults:{mass:80,rpm:630,stiffness:80,damping:8,unbalance:8000},
 limits:{mass:[40,160,5],rpm:[180,1500,30],stiffness:[20,180,5],damping:[5,50,1],unbalance:[0,10000,250]},
 fields:{
  mass:['Masa suspendida','Suspended mass','kg'],
  rpm:['Velocidad del rotor','Rotor speed','r/min'],
  stiffness:['Rigidez por apoyo','Stiffness per mount','kN/m'],
  damping:['Razón de amortiguamiento','Damping ratio','%'],
  unbalance:['Desequilibrio','Rotor unbalance','g·mm']
 },
 metrics:{
  travel:['Desplazamiento vertical','Vertical displacement','mm'],
  transmitted:['Fuerza transmitida','Transmitted force','N'],
  acceleration:['Aceleración','Acceleration','m/s²'],
  excitation:['Fuerza de excitación','Excitation force','N'],
  dissipated:['Energía disipada','Dissipated energy','J'],
  peakTravel:['Desplazamiento máx.','Peak displacement','mm'],
  peakTransmitted:['Fuerza máx. transmitida','Peak transmitted force','N'],
  naturalHz:['Frecuencia natural','Natural frequency','Hz'],
  transmissibility:['Transmisibilidad en régimen','Steady force transmissibility','%']
 },
 curves:['travel','transmitted','acceleration','excitation','dissipated'],
 summary:['peakTravel','peakTransmitted','naturalHz','transmissibility'],
 camera:config=>({center:[0,0,config?.bench===false ? .31 : .20],span:1.35}),
 note:[
  'Cuatro apoyos en paralelo. Excitación vertical a velocidad constante. Movimiento ampliado ×20. Las curvas muestran magnitudes desde el equilibrio estático.',
  'Four parallel mounts. Vertical excitation at constant speed. Motion magnified ×20. Curves show magnitudes relative to static equilibrium.'
 ]
}
