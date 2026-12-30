import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Perfiles en mm. El punto de agarre coincide con el centro de los extremos
// en X e Y, también en el triángulo (su centroide queda más cerca de la base).
const forms = ['círculo', 'anillo', 'cuadrado', 'triángulo', 'cruz']
const material = (color, metalness, roughness) => new T.MeshStandardMaterial({color, metalness, roughness})

function polygon(points, trim) {
  const shape = new T.Shape()
  const corners = points.map(([x, y], i) => {
    const vertex = new T.Vector2(x, y)
    const along = j => new T.Vector2(...points[(i+j+points.length)%points.length])
      .sub(vertex).setLength(trim).add(vertex)
    return [along(-1), vertex, along(1)]
  })
  const start = corners.at(-1)[2]
  shape.moveTo(start.x, start.y)
  for (const [a, b, c] of corners) {
    shape.lineTo(a.x, a.y)
    shape.quadraticCurveTo(b.x, b.y, c.x, c.y)
  }
  return shape
}

function section(form, half, bevel) {
  const a = half - bevel
  if (form === 'cuadrado') return polygon([[-a,-a],[a,-a],[a,a],[-a,a]], 1.5)
  if (form === 'triángulo') return polygon([[-a,-a],[a,-a],[0,a]], 1.2)
  if (form === 'cruz') {
    const b = a - 12
    return polygon([
      [-b,-a],[b,-a],[b,-b],[a,-b],[a,b],[b,b],
      [b,a],[-b,a],[-b,b],[-a,b],[-a,-b],[-b,-b]
    ], .8)
  }
  const shape = new T.Shape()
  shape.absarc(0, 0, a, 0, 2*Math.PI, false)
  if (form === 'anillo') {
    const bore = new T.Path()
    bore.absarc(0, 0, 27-half+bevel, 0, 2*Math.PI, true)
    shape.holes.push(bore)
  }
  return shape
}

function layer(form, half, height, bevel, finish, z) {
  const g = new T.ExtrudeGeometry(section(form, half, bevel), {
    depth: height - 2*bevel, bevelSegments: 3, bevelThickness: bevel,
    bevelSize: bevel, curveSegments: form === 'círculo' || form === 'anillo' ? 36 : 5
  })
  // El bisel se expande más en el vértice del triángulo. Normalizar los
  // límites reales deja la misma luz de pinza en las cinco geometrías.
  g.center()
  const size = g.boundingBox.getSize(new T.Vector3())
  g.scale(.002*half/size.x, .002*half/size.y, .001*height/size.z)
  const mesh = new T.Mesh(g, finish)
  mesh.position.z = z * .001
  return mesh
}

function tray(root) {
  const bin = new T.Group()
  bin.name = 'Caja de alimentación'
  bin.position.set(.4325, -.047, 0)
  root.add(bin)
  const lining = material('#4a5056', .08, .74)
  const graphite = material('#34434c', .42, .44)
  const alloy = material('#a8b4bc', .7, .31)
  const gasket = material('#1d282e', .12, .55)
  const rail = material('#667982', .52, .43)
  function add(geometry, finish, x, y, z) {
    const mesh = new T.Mesh(geometry, finish)
    mesh.position.set(x, y, z).multiplyScalar(.001)
    bin.add(mesh)
  }
  function bar(x, y, z, w, d, h, finish, r) {
    const g = r ? new RoundedBoxGeometry(w*.001,d*.001,h*.001,2,r*.001)
      : new T.BoxGeometry(w*.001,d*.001,h*.001)
    add(g, finish, x, y, z)
  }
  function screw(x, y, z) {
    for (const [radius, sides, dz, finish] of [[3,24,0,gasket],[2.5,24,.25,alloy],[1.2,6,.45,graphite]]) {
      const g = new T.CylinderGeometry(radius*.001, radius*.001, .0005, sides)
      add(g.rotateX(Math.PI/2), finish, x, y, z+dz)
    }
  }
  bar(0, 0, .2, 309, 418, .4, lining)
  // El frontal interior queda a Y −249 mm. A su altura (20 mm) el
  // dedo abierto llega hasta −242,1 mm en la fila exterior.
  bar(0, -206.8, 10, 297, 9.6, 20, rail, 1.6)
  bar(0, -207, 19.4, 288, 7, 1.8, alloy, .85)
  bar(0, -201, .53, 294, 2, .26, gasket)
  bar(0, -212, 10, 103, 1.5, 10, graphite, .72)
  bar(0, -212.7, 10, 92, .6, 5, gasket, .28)
  // El lado de la bandeja de destino está rebajado para que las mordazas
  // puedan cerrarse sobre la última fila. El dedo más bajo queda a 7,5 mm.
  bar(0, 206.8, 2.8, 297, 9.6, 5.6, graphite, 1.4)
  bar(0, 206.5, 5.4, 278, 4, .8, alloy, .35)
  bar(0, 201, .53, 294, 2, .26, gasket)
  for (const side of [-1, 1]) {
    const x = side*152
    bar(x, 0, 14.5, 10.5, 423, 29, rail, 2.3)
    bar(x, 0, 29, 9.5, 412, 2, alloy, .9)
    bar(side*145.5, 0, .53, 2, 402, .26, gasket)
    bar(side*157, 0, 14, 1, 372, 7, graphite, .45)
    for (const end of [-1, 1]) {
      bar(side*149.5, end*199, 15.5, 16, 26, 31, graphite, 2)
      screw(side*149.5, end*199, 31)
      screw(x, end*138, 30)
    }
  }
}

// Paso Y de 79 mm. Con una apertura de 56 mm, cada mordaza llega hasta
// 47,62 mm del TCP a la altura de las piezas. Quedan al menos 12 mm
// libres hasta la pieza vecina de radio 18 mm, incluida la variación.
function positions(random) {
  return Array.from({length: 20}, (_, i) => [
    .325 + .071*(i%4) + (random()-.5)*.021,
    -.199 + .079*Math.floor(i/4) + (random()-.5)*.0012
  ])
}

export function makeBin(root) {
  tray(root)
  const cap = material('#00dbbc', .05, .61)
  const body = material('#254449', .25, .39)
  const seam = material('#15272a', .36, .34)
  const parts = forms.map(form => {
    const g = new T.Group()
    g.userData = {form, width: .036}
    g.add(layer(form, 18, 28.6, 1, body, -1.7),
      layer(form, 17.2, 1, .2, seam, 13.1),
      layer(form, 18, 2.4, .6, cap, 14.8))
    return g
  })
  let seed = 4207
  const layout = positions(() => (seed = (seed*16807)%2147483647) / 2147483647)
  const blocks = [0,2,1,4, 3,1,4,0, 2,4,3,1, 0,3,2,4, 1,2,0,3].map((k, i) => {
    const block = parts[k].clone()
    block.name = 'Pieza ' + (i+1)
    block.position.set(...layout[i], .0164)
    root.add(block)
    return block
  })
  function shuffle() {
    const coords = positions(Math.random)
    for (let i=coords.length-1; i>0; i--) {
      const j = Math.floor(Math.random()*(i+1))
      const tmp = coords[i]
      coords[i] = coords[j]
      coords[j] = tmp
    }
    return coords
  }
  return {blocks, layout, shuffle}
}
