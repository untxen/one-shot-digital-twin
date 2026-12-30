import {CylinderGeometry, Mesh, MeshStandardMaterial, Object3D, Vector3} from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {t} from './language.js'
import {createGripper} from './grippers.js'

// Panda con la convención de cero de franka_description. Metros y radianes.
// https://github.com/frankarobotics/franka_ros/tree/develop/franka_description/robots
const limits = [
  [-2.8973, 2.8973], [-1.7628, 1.7628], [-2.8973, 2.8973],
  [-3.0718, -.0698], [-2.8973, 2.8973], [-.0175, 3.7525], [-2.8973, 2.8973]
]
const upper = Math.hypot(.316, .0825), fore = Math.hypot(.384, .0825)
const shoulderOffset = Math.atan2(.0825, .316), elbowOffset = Math.atan2(.0825, .384)

// With a vertical tool the last joint is base + pi/4 - yaw. Pick the
// nearest feasible twist modulo one turn, keeping the directed TCP frame.
export function pathYaw(x,y,angle) {
  const center=Math.atan2(y,x)+Math.PI/4,d=center-angle
  const twist=Math.atan2(Math.sin(d),Math.cos(d))
  // Avoid losing a reachable position to round-off in inverse() at J7's stop.
  return center-Math.max(limits[6][0]+1e-10,Math.min(limits[6][1]-1e-10,twist))
}

// Las dos orientaciones separadas por π agarran la misma pieza simétrica.
// Preferir el giro corto que también respeta J7 en los extremos de la bandeja.
export function graspYaw(x, y, angle) {
  if (![x, y, angle].every(Number.isFinite)) return NaN
  const base = Math.atan2(y, x)
  const lo = Math.max(base, Math.atan2(.26, .36)) + Math.PI/4 - limits[6][1]
  const hi = Math.min(base, Math.atan2(.26, .54)) + Math.PI/4 - limits[6][0]
  const halfTurn = angle % Math.PI
  const short = halfTurn - Math.round(halfTurn / Math.PI) * Math.PI
  for (const yaw of [short, short + Math.PI, short - Math.PI]) {
    if (yaw >= lo && yaw <= hi) return yaw
  }
  return NaN
}

// Con J3 y J5 a cero, los dos segmentos del brazo giran en el plano
// vertical del objetivo. Tomamos siempre la misma solución (codo arriba).
function inverse(x, y, z, yaw, gripCenter) {
  const base = Math.atan2(y, x)
  const r = Math.hypot(x, y) - .088
  const h = z + gripCenter + .107 - .333
  const cos = (r*r + h*h - upper*upper - fore*fore) / (2*upper*fore)
  if (r <= 0 || Math.abs(cos) > 1) return
  const bend = Math.acos(cos)
  const shoulder = Math.atan2(r, h) - Math.atan2(fore*Math.sin(bend), upper + fore*cos) - shoulderOffset
  const elbow = -bend - shoulderOffset - elbowOffset
  // El eje de J7 apunta hacia abajo. Restar yaw produce un giro positivo
  // del TCP en torno al eje Z del mundo. En yaw=0 la pinza cierra sobre Y.
  const q = [base, shoulder, 0, elbow, 0, shoulder - elbow, base + Math.PI/4 - yaw]
  if (q.every((angle, i) => angle >= limits[i][0] && angle <= limits[i][1])) return q
}

// Accesorio modelado para la simulación. Se conservan las dos correderas
// del Panda y se sustituyen únicamente las mallas de los dedos móviles.
function fitPrecisionTips(left, right) {
  const steel = new MeshStandardMaterial({color:'#b7c5d0', metalness:.77, roughness:.3})
  const body = new MeshStandardMaterial({color:'#3e4c59', metalness:.62, roughness:.4})
  const rubber = new MeshStandardMaterial({color:'#161b20', roughness:.78})
  for (const [finger, sign] of [[left, 1], [right, -1]]) {
    finger.clear()
    // Dimensiones en mm respecto a la corredera. Z local positivo baja.
    function plate(name, w, d, h, y, z, finish, r) {
      const mesh = new Mesh(new RoundedBoxGeometry(w*.001,d*.001,h*.001,2,r*.001), finish)
      mesh.position.set(0, sign*y*.001, z*.001)
      mesh.name = name
      finger.add(mesh)
    }
    plate('Slide', 19, 16, 16, 8, 8, body, 1.1)
    plate('Shank', 10, 7, 32, 3.5, 31, steel, .65)
    plate('Collar', 12, 8, 6, 4, 45, body, .6)
    for (const x of [-.005, .005]) {
      const bolt = new Mesh(new CylinderGeometry(.0021,.0021,.001,6), steel)
      bolt.position.set(x, sign*.016, .011)
      finger.add(bolt)
    }
    // Las caras interiores quedan en ±apertura/2. El TCP está a 80 mm de
    // la corredera y la punta termina a 87 mm, con 2 mm libres sobre la mesa.
    plate('Blade', 6, 2.5, 40, 1.75, 67, steel, .26)
    plate('Pad', 6, .5, 16, .25, 79, rubber, .12)
  }
}

export function makeArm(rootGLB, precision = false, dimensions = {}) {
  function part(name) {
    const node = rootGLB.getObjectByName('panda_' + name)
    if (!node) throw Error(t('Falta el componente panda_' + name + ' en el modelo del robot.',
      'The robot model is missing the panda_' + name + ' component.'))
    return node
  }
  const joints = limits.map((_, i) => part('link' + (i+1)))
  const hand = part('hand'), left = part('leftfinger'), right = part('rightfinger')
  let gripCenter = precision ? .1384 : .1034
  if (precision) fitPrecisionTips(left, right)
  const tcp = new Object3D()
  tcp.name = 'TCP'
  tcp.position.z = gripCenter
  tcp.rotation.x = Math.PI
  hand.add(tcp)

  const spec = {open: precision ? .027 : .08, grip: precision ? .017 : .054,
    height: precision ? .018 : .054, ...dimensions, mount: gripCenter}
  let tool, effector = 'parallel', form = '', gap = spec.open, lastPose
  function detach() {
    if(tool){tool.root.removeFromParent();tool.dispose();tool=undefined}
  }
  function setEffector(id, factory) {
    if (effector === id) return id
    // Keep the native slides and calibrated D405 in place. A failed
    // replacement must leave the current tool mounted and operational.
    let next, reach = spec.mount
    // Alternative tools replace the complete hand at the wrist flange.
    if (id === 'flex' || id === 'vacuum') next = createGripper(id, spec)
    else if (id !== 'parallel' && typeof factory === 'function') next = factory({...spec})
    else if (id !== 'parallel') throw Error(t('Herramienta no disponible.', 'Tool unavailable.'))
    if (id !== 'parallel') {
      if (!next?.root?.isObject3D || typeof next.update !== 'function' || typeof next.dispose !== 'function')
        throw Error(t('Herramienta no válida.', 'Invalid tool.'))
      try {
        reach = next.mount ?? spec.mount
        if (!Number.isFinite(reach) || reach <= 0) throw Error(t('Montaje no válido.', 'Invalid mount.'))
        if (lastPose && !inverse(...lastPose,reach)) {
          if (next.controller === 'opposed-slides') {
            const {root,dispose} = next
            next = {root,dispose,controller:'visual',canPick:false,update(){},
              get toolWarning() {
                return t('Montaje visual. El Panda no alcanza esta pose con la herramienta instalada.',
                  'Visual mount only. The Panda cannot reach this pose with the mounted tool.')
              }}
          }
          if (next.canPick !== false)
            throw Error(t('Reinicia la celda para montar esta herramienta.', 'Reset the workcell to fit this tool.'))
          // Oversize visual attachments can stay on the current flange.
          // Do not move the wrist or pretend their tip is a reachable TCP.
          next.root.position.z += gripCenter - reach
          reach = gripCenter
        }
        next.update(next.opening ?? spec.open, '')
      } catch (error) { next.dispose(); throw error }
    }
    detach()
    tool = next
    if (tool) tcp.add(tool.root)
    left.visible = right.visible = !tool
    for (const child of hand.children) if (child.isMesh) child.visible = !tool
    form = ''
    effector = id
    // Re-solve the arm with the measured flange-to-TCP distance. No mesh
    // scaling or joint-limit changes are needed for a longer tool.
    gripCenter = tcp.position.z = reach
    gap = tool?.opening ?? spec.open
    if (lastPose) pose(lastPose[0],lastPose[1],lastPose[2],gap,lastPose[3])
    tcp.updateWorldMatrix(true,true,true)
    return id
  }
  function prepare(shape = '') {
    form = shape
    tool?.update(gap, form)
  }
  function release() {
    tool?.release?.()
    prepare()
  }

  const target = new Vector3(), actual = new Vector3()
  function pose(x, y, z, opening, yaw = 0) {
    // Una petición imposible deja intacta la última postura válida.
    if (![x, y, z, opening, yaw].every(Number.isFinite) || z < (precision ? .008 : .010) || opening < 0 || opening > .08) return Infinity
    const q = inverse(x, y, z, yaw, gripCenter)
    if (!q) return Infinity
    lastPose = [x,y,z,yaw]
    // El GLB define cada nodo como traslación · Rx(fija) · Rz(articular).
    joints.forEach((joint, i) => { joint.rotation.z = q[i] })
    left.position.y = opening / 2
    right.position.y = -opening / 2
    gap = opening
    tool?.update(gap, form)
    // The IK target is specified relative to this robot's base in metres.
    tcp.getWorldPosition(actual)
    if (rootGLB.parent) rootGLB.parent.worldToLocal(actual)
    return actual.distanceTo(target.set(x, y, z))
  }
  const canReach=(x,y,z,opening,yaw=0)=>Number.isFinite(opening)&&opening>=0&&opening<=.08&&
    z>=(precision ? .008 : .010)&&!!inverse(x,y,z,yaw,gripCenter)
  return {pose, hand, tcp, canReach, setEffector, prepare, release, dispose:detach,
    contact: block => tool?.contact?.(block) !== false,
    confirm: block => tool?.confirm?.(block) !== false,
    get canPick() { return tool?.canPick !== false },
    get gripController() { return tool?.controller ?? 'builtin' },
    get toolWarning() { return tool?.toolWarning ?? '' },
    get opening() { return tool?.opening ?? spec.open },
    get effector() { return effector }}
}
