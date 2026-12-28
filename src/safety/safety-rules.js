// Referencias consultadas el 27 de diciembre de 2026. Los perfiles resumen
// el alcance público de las normas. Se revisan al cambiar de edición o país.
const iso = (title, id) => ({title, url:'https://www.iso.org/standard/'+id+'.html'})
const iec = (title, id) => ({title, url:'https://webstore.iec.ch/en/publication/'+id})
const boe = (title, id) => ({title, url:'https://www.boe.es/buscar/act.php?id=BOE-A-'+id})
const rd1215 = boe('RD 1215/1997 · Uso de equipos de trabajo, anexos I y II','1997-17824')
const rd1644 = boe('RD 1644/2008 · Comercialización y puesta en servicio, anexo I','2008-16387')
const risk = iso('ISO 12100:2010 · Evaluación y reducción del riesgo',51528)
const catalogue = 'La ficha pública de cada norma indica su alcance. La revisión técnica requiere el texto completo de la edición aplicable.'
const harmonised = 'https://single-market-economy.ec.europa.eu/single-market/goods/european-standards/harmonised-standards/machinery-'

export const profiles = [
 {
  id:'machinery',
  title:'ISO 12100 · Riesgos de maquinaria',
  scope:'Primera revisión del conjunto de máquinas. Considera producción, ajuste, limpieza, atascos, mantenimiento y usos indebidos previsibles.',
  checks:[
   'Relaciona cada tarea con la persona expuesta y la fuente de peligro. Distingue la posición actual del recorrido completo.',
   'Localiza puntos de atrapamiento en rodillos, cintas, pinzas y transferencias, así como piezas que puedan caer o salir proyectadas.',
   'Revisa los accesos para intervenir en la línea y las zonas donde otra máquina pueda seguir moviéndose.',
   'Prioriza eliminar el peligro por diseño, después proteger frente al riesgo restante y por último comunicar los riesgos residuales.'
  ],
  evidence:[
   'Límites de uso, modos, energías acumuladas, tareas reales y exposición de las personas.',
   'Evaluación documentada del riesgo inicial y residual, medidas adoptadas y verificación sobre la instalación.'
  ],
  sources:[risk,rd1644,rd1215],
  limits:'La geometría permite localizar peligros potenciales. Para valorar el riesgo hace falta conocer la exposición y las consecuencias. '+catalogue
 },
 {
  id:'robots',
  title:'ISO 10218 · Robots y celdas',
  scope:'La parte 2 de 2025 trata la integración de la celda, la herramienta y el proceso. La parte 1 trata el robot industrial y excluye los fabricados antes de su publicación.',
  checks:[
   'Sitúa los accesos y puestos junto al recorrido del brazo, herramienta, pieza y ejes externos. Indica qué fases del ciclo se observaron.',
   'Busca entradas por puertas, pasos de palés y transportadores. Si falta un cerramiento visible, pide evidencia de protecciones alternativas.',
   'En cambios de palé o carga del CNC, identifica quién puede entrar, qué movimiento puede continuar y cómo se controla el rearranque.',
   'En trabajo compartido, revisa el peligro de la herramienta y de la carga. La etiqueta de cobot por sí sola resulta insuficiente.'
  ],
  evidence:[
   'Fecha de fabricación e integración, manual, espacio restringido, carga máxima y límites de movimiento validados.',
   'Secuencias de acceso y rearme, ensayos de parada y validación de la protección o de la tarea colaborativa.'
  ],
  sources:[
   iso('ISO 10218-2:2025 · Integración de aplicaciones y celdas',73934),
   iso('ISO 10218-1:2025 · Robot industrial',73933),
   rd1215
  ],
  limits:'La movilidad de una plataforma requiere otra evaluación. Una valla ausente en el modelo es un indicio que se debe investigar. '+catalogue
 },
 {
  id:'guards',
  title:'ISO 14120 y 14119 · Resguardos',
  scope:'Resguardos fijos y móviles, enclavamientos y accesos. ISO 13857 trata el alcance de las extremidades e ISO 13855 la posición de las protecciones ante la aproximación de personas.',
  checks:[
   'Sigue el perímetro. Revisa pasos por debajo, por encima, a través de huecos y alrededor de extremos, incluidos los pasos de material.',
   'Distingue paneles fijos y puertas. Señala si al abrir una puerta se puede entrar mientras persiste un peligro y pide valorar el bloqueo del resguardo.',
   'Comprueba si alguien podría quedar dentro sin ser visto desde el rearme o si una nueva barrera bloquearía la salida.',
   'Conserva las medidas observadas y sus unidades. Para comparar con tablas o calcular una separación solicita los datos específicos del dispositivo y del peligro.'
  ],
  evidence:[
   'Dimensiones y resistencia verificadas, fijaciones, huecos, alturas y accesos reales.',
   'Tipo de enclavamiento, control de apertura y bloqueo, campos de detección y tiempo total de parada medido.'
  ],
  sources:[
   iso('ISO 14120:2015 · Diseño de resguardos',59545),
   iso('ISO 14119:2024 · Enclavamientos de resguardos',75942),
   iso('ISO 13857:2019 · Alcance de las extremidades',69569),
   iso('ISO 13855:2024 · Posicionamiento de protecciones',80590),
   rd1215
  ],
  limits:'Una distancia entre cajas envolventes es aproximada. El color de una barrera o una cortina de plástico carece de valor probatorio como protección. '+catalogue
 },
 {
  id:'controls',
  title:'ISO 13849 e IEC 62061 · Mando seguro',
  scope:'Funciones de seguridad del mando, parada de emergencia y equipo eléctrico. Distingue la función requerida, su implementación y su validación.',
  checks:[
   'Para cada función identificada, relaciona el evento de entrada, la lógica, los actuadores afectados y el estado seguro esperado.',
   'Revisa accesibilidad y alcance aparente de los mandos de parada, visibilidad desde el rearme y movimientos de máquinas vinculadas.',
   'En la lógica disponible, busca si cerrar un acceso, liberar la parada o recuperar energía puede provocar un arranque peligroso.',
   'Pide justificar por función el nivel de prestaciones requerido (PLr) o la integridad de seguridad requerida (SIL) según el método elegido.'
  ],
  evidence:[
   'Especificación de funciones, esquema eléctrico y de energías, software de seguridad y versiones validadas.',
   'Arquitectura, fiabilidad, diagnóstico, fallos comunes, cálculo PL o SIL y pruebas de parada, fallo y rearranque.'
  ],
  sources:[
   iso('ISO 13849-1:2023 · Partes del mando relacionadas con la seguridad',73481),
   iec('IEC 62061:2021 + A1:2024 + A2:2026 · Seguridad funcional',112847),
   iec('IEC 60204-1:2016 + A1:2021 · Equipo eléctrico',71256),
   iso('ISO 13850:2015 · Parada de emergencia',59970),
   rd1644
  ],
  limits:'Un botón, una señal o un flujo simulado carecen de valor probatorio para PL o SIL. La parada de emergencia complementa otras medidas. '+catalogue
 },
 {
  id:'mobile',
  title:'ISO 3691-4 · Vehículos sin conductor',
  scope:'Carretillas industriales automáticas y su zona de operación. Confirma la clasificación del AGV o AMR y la fecha de fabricación antes de aplicar la edición de 2023.',
  checks:[
   'Diferencia transporte autónomo, carretilla guiada por una persona y vehículo teleoperado. Examina el tráfico peatonal en todos los casos.',
   'Localiza cruces, esquinas ciegas, salidas, puntos de espera y pasillos compartidos en los recorridos disponibles.',
   'Revisa el volumen barrido por vehículo y carga al girar, retroceder y entrar en un puesto. Señala posibles atrapamientos contra estructuras fijas.',
   'En las entregas, comprueba cuándo coinciden personas, vehículos y equipos que podrían volver a arrancar.'
  ],
  evidence:[
   'Clasificación, instrucciones, plano de circulación, zonas de operación y condiciones del suelo.',
   'Campos de detección, velocidades y distancias de parada comprobadas con carga, visibilidad y medidas de gestión del tráfico.'
  ],
  sources:[iso('ISO 3691-4:2023 · Carretillas sin conductor y sus sistemas',83545),rd1215],
  limits:'La edición de 2023 excluye vehículos fabricados antes de su publicación y carretillas exclusivamente teleoperadas. El remolque y el manipulador requieren análisis propio. '+catalogue
 },
 {
  id:'eu',
  title:'España y UE · Máquinas y uso laboral',
  scope:'En España, distingue introducción en el mercado o puesta en servicio (Directiva 2006/42/CE y RD 1644/2008) del uso laboral (RD 1215/1997). El Reglamento (UE) 2023/1230 se aplica con carácter general desde el 20 de enero de 2027, con excepciones y transición.',
  checks:[
   'Identifica país, fecha y operación. Si se desconoce cuándo se introdujo el equipo en el mercado o se puso en servicio, deja pendiente el régimen de producto.',
   'Delimita el conjunto de máquinas, sus interfaces, modificaciones y responsables. Revisa riesgos de movimientos enlazados, accesos, mandos y mantenimiento.',
   'Para el uso laboral revisa los elementos móviles accesibles, la protección frente al contacto y el tránsito de personas en zonas de equipos automotores.',
   'Verifica en el Diario Oficial de la UE la referencia EN, fechas, restricciones y requisitos cubiertos antes de invocar presunción de conformidad.'
  ],
  evidence:[
   'Fechas, país, uso, fabricante o integrador, cambios de la instalación y documentación de conformidad aplicable.',
   'Evaluación de riesgos, instrucciones, comprobaciones del equipo de trabajo, formación y medidas organizativas.'
  ],
  sources:[
   {title:'Directiva 2006/42/CE · Máquinas, anexo I',url:'https://www.boe.es/buscar/doc.php?id=DOUE-L-2006-81063'},
   rd1644,rd1215,
   {title:'Reglamento (UE) 2023/1230 · Arts. 51, 52 y 54 y anexo III',url:'https://eur-lex.europa.eu/eli/reg/2023/1230/2026-07-27/spa'},
   {title:'Comisión Europea · Normas armonizadas de la Directiva',url:harmonised+'md_en'},
   {title:'Comisión Europea · Normas armonizadas del Reglamento',url:harmonised+'mr_en'}
  ],
  limits:'El análisis del gemelo es orientativo. Una referencia ISO o IEC por sí sola tampoco demuestra armonización europea. Se requiere revisión profesional antes de declarar conformidad o poner en servicio.'
 },
 {
  id:'ot',
  title:'IEC 62443 · Ciberseguridad industrial',
  scope:'Sistemas de automatización y control industrial. Revisa únicamente el inventario, las interfaces y los flujos declarados en la documentación o en el gemelo.',
  checks:[
   'Distingue señales simuladas de conexiones a equipos reales y separa lectura, escritura y administración cuando existan datos.',
   'Agrupa activos por función y criticidad. Identifica las zonas y los conductos de comunicación documentados, incluidos los accesos de terceros.',
   'Relaciona la pérdida de un servicio o un dato incorrecto con su posible efecto en la operación segura y la recuperación.',
   'Solicita evidencias de autorización, separación de redes, registro de cambios y continuidad. Omite direcciones privadas, credenciales y secretos.'
  ],
  evidence:[
   'Inventario autorizado, diagrama de red, flujos permitidos y responsables de la operación.',
   'Evaluación de riesgo por zona y conducto, niveles de seguridad objetivo, controles implantados y pruebas de recuperación.'
  ],
  sources:[
   iec('IEC 62443-3-2:2020 · Evaluación de riesgos del sistema',30727),
   iec('IEC 62443-3-3:2013 · Requisitos del sistema y niveles de seguridad',7033),
   iec('IEC 62443-2-1:2024 · Programa de seguridad del titular',62883)
  ],
  limits:'La cercanía física y el nombre del protocolo no revelan topología, cifrado, permisos ni nivel de seguridad. Mantén la revisión documental y sin conexiones a la planta. '+catalogue
 },
 {
  id:'nis2',
  title:'NIS2 · Directiva de ciberseguridad',
  scope:'Directiva (UE) 2022/2555 sobre las entidades incluidas en su ámbito. Considera el país, la transposición nacional vigente, la actividad, el tamaño y las excepciones.',
  checks:[
   'Comprueba el ámbito en los artículos 2 y 3 y los anexos I y II. La producción y transformación industrial de alimentos pueden ser relevantes. Una embotelladora simulada por sí sola resulta insuficiente.',
   'Asocia procesos críticos y proveedores declarados a servicios de la entidad. Distingue hipótesis del modelo y dependencias verificadas.',
   'Pide evidencias de supervisión por la dirección, gestión de riesgos y cadena de suministro según los artículos 20 y 21.',
   'Identifica quién evalúa y notifica incidentes significativos y qué procedimiento de continuidad está documentado. Contrasta el artículo 23 con la legislación nacional.'
  ],
  evidence:[
   'Entidad jurídica, actividad, dimensión, país, normativa nacional, clasificación y autoridad competente.',
   'Políticas aprobadas, evidencias de formación, gestión de proveedores, continuidad, simulacros y proceso de notificación.'
  ],
  sources:[
   {title:'Directiva (UE) 2022/2555 · Arts. 2, 3, 20, 21 y 23 y anexos I y II',url:'https://eur-lex.europa.eu/eli/dir/2022/2555/oj/spa'},
   {title:'EUR-Lex · Medidas nacionales notificadas',url:'https://eur-lex.europa.eu/legal-content/ES/NIM/?uri=CELEX:32022L2555'},
   {title:'Comisión Europea · Seguimiento de NIS2 en España',url:'https://digital-strategy.ec.europa.eu/en/policies/nis2-directive-spain'}
  ],
  limits:'Una escena 3D no permite establecer sujeción legal, categoría de entidad ni cumplimiento. Las medidas notificadas pueden actualizarse. Confirma la legislación vigente con asesoría especializada.'
 },
 {
  id:'nist',
  title:'NIST CSF 2.0 · Gestión del riesgo digital',
  scope:'Marco de referencia para comparar los resultados de ciberseguridad actuales con los que persigue la organización. Cubre gobernar, identificar, proteger, detectar, responder y recuperar.',
  checks:[
   'Relaciona activos y procesos declarados con servicios, responsables y prioridades de riesgo.',
   'Solicita controles documentados de protección y detección. Separa la información ausente de un control cuya falta esté acreditada.',
   'Recoge dependencias para responder y recuperar la operación. Compara el perfil actual y el objetivo solo cuando se hayan aportado ambos.',
   'Expresa cada brecha como resultado pendiente con un responsable por asignar y evidencia necesaria para cerrarla.'
  ],
  evidence:[
   'Perfiles organizativos actual y objetivo, inventario, responsabilidades, prioridades y aceptación del riesgo.',
   'Controles documentados, registros de detección y ejercicios de respuesta y recuperación en el entorno industrial.'
  ],
  sources:[
   {title:'NIST CSF 2.0 · Marco de ciberseguridad',url:'https://www.nist.gov/publications/nist-cybersecurity-framework-csf-20'},
   {title:'NIST SP 800-82 Rev. 3 · Seguridad de tecnología operacional',url:'https://www.nist.gov/publications/guide-operational-technology-ot-security'}
  ],
  limits:'El CSF 2.0 orienta la gestión de riesgos. No acredita cumplimiento de NIS2. Una escena aislada tampoco permite asignar un nivel de madurez.'
 }
]

// Combined scope is a way to run the existing profiles, not another standard.
export const allProfiles={
 id:'all',title:'Todos los perfiles · '+profiles.length,
 scope:'Evalúa la misma pose con las reglas locales de todos los perfiles. Agrupa las observaciones compartidas y separa la evidencia que falta.',
 checks:profiles.map(p=>p.title+' — '+p.scope),
 evidence:[...new Set(profiles.flatMap(p=>p.evidence))],
 sources:[...new Map(profiles.flatMap(p=>p.sources).map(s=>[s.url,s])).values()],
 limits:'Los perfiles incluyen marcos de referencia y legislación con ámbitos distintos. Comprueba qué requisitos corresponden a tu instalación.'
}
export function getProfile(id){
 if(id==='all')return allProfiles
 const profile=profiles.find(item=>item.id===id)
 if(!profile)throw Error('Selecciona un perfil de revisión válido.')
 return profile
}
