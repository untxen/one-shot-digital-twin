import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Box3, Object3D, Quaternion, Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {makeArm, graspYaw} from '../../src/physical/arm.js'

// Se verifica la cadena de transformaciones del GLB que carga el visor.
const bytes = await readFile(new URL('../../assets/nvidia/panda.glb', import.meta.url))
const load = async () => (await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')).scene
const scene = await load()
const {pose, tcp, hand} = makeArm(scene)
const left = scene.getObjectByName('panda_leftfinger'), right = scene.getObjectByName('panda_rightfinger')
const sensor = new Object3D()
sensor.position.set(.075, 0, .082)
tcp.add(sensor)
const world = node => node.getWorldPosition(new Vector3())
let maxError = 0, count = 0
function verify(x, y, z, opening) {
  const error = pose(x, y, z, opening)
  assert.ok(error < 1e-6, 'TCP fuera de tolerancia en ' + [x, y, z, opening])
  assert.ok(world(tcp).distanceTo(new Vector3(x, y, z)) < 1e-6)
  assert.ok(world(hand).distanceTo(new Vector3(x, y, z + .1034)) < 1e-6)
  assert.ok(world(sensor).distanceTo(new Vector3(x + .075, y, z + .082)) < 1e-6)
  assert.ok(tcp.getWorldQuaternion(new Quaternion()).angleTo(new Quaternion()) < 1e-6)
  assert.ok(world(right).sub(world(left)).distanceTo(new Vector3(0, opening, 0)) < 1e-6)
  maxError = Math.max(maxError, error)
  count++
}
verify(.32, -.055, .30, .08)
verify(.345, 0, .32, .08)
for (const x of [.31, .345, .42, .53]) {
  for (const y of [-.22, -.11, 0, .11, .22]) {
    for (const z of [.32, .21, .1226, .027]) {
      for (const gap of [.08, .054, 0]) verify(x, y, z, gap)
    }
  }
}

// Las superficies interiores de las mordazas tocan las dos caras de una
// pieza de 54 mm (tolerancia del mallado de 0,1 mm), sin atravesar la mesa.
verify(.42, 0, .027, .054)
scene.updateMatrixWorld(true)
const a = new Box3().setFromObject(left, true), b = new Box3().setFromObject(right, true)
assert.ok(Math.abs(a.max.y + .027) < .0001 && Math.abs(b.min.y - .027) < .0001)
assert.ok(a.min.z > 0 && b.min.z > 0)
assert.ok(a.containsPoint(new Vector3(.42, -.027, .027)))
assert.ok(b.containsPoint(new Vector3(.42, .027, .027)))

// Rechazar giros imposibles, alcances excesivos, posiciones bajo la mesa,
// aperturas inválidas y valores no numéricos sin mover el brazo ni la pinza.
const state = () => {
  const values = []
  scene.traverse(node => { values.push(...node.position, ...node.quaternion) })
  return values
}
const before = state()
for (const args of [
  [-.4, .01, .3, .04], [.28, 0, .1226, .04], [1, 0, .3, .04],
  [.42, 0, 0, .04], [.42, 0, .3, .081], [.42, 0, .3, -.01], [NaN, 0, .3, .04],
  [.42, 0, .3, .04, -Math.PI], [.42, 0, .3, .04, NaN]
]) {
  assert.equal(pose(...args), Infinity)
  assert.deepEqual(state(), before)
}

const fineScene = await load()
const fine = makeArm(fineScene, true)
const fingers = ['left', 'right'].map(name => fineScene.getObjectByName('panda_' + name + 'finger'))
const vertical = new Vector3(0, 0, 1)
function verifyFine(x, y, z, width, yaw) {
  const error = fine.pose(x, y, z, width, yaw)
  assert.ok(error < 1e-6, 'Fuera de alcance ' + [x, y, z, width, yaw])
  const rotation = new Quaternion().setFromAxisAngle(vertical, yaw)
  assert.ok(fine.tcp.getWorldQuaternion(new Quaternion()).angleTo(rotation) < 1e-6)
  assert.ok(world(fine.hand).distanceTo(new Vector3(x, y, z + .1384)) < 1e-6)
  const gap = world(fingers[1]).sub(world(fingers[0]))
  assert.ok(gap.distanceTo(new Vector3(0, width, 0).applyQuaternion(rotation)) < 1e-6)
  maxError = Math.max(maxError, error)
  count++
}
verifyFine(.345, 0, .34, .08, 0)
verifyFine(.42, 0, .009, .017, 0)
fineScene.updateMatrixWorld(true)
for (const [i, finger] of fingers.entries()) {
  const box = new Box3()
  for (const name of ['Blade','Pad']) box.expandByObject(finger.getObjectByName(name), true)
  assert.ok(Math.abs(box.min.z - .002) < 1e-7)
  assert.ok(Math.abs((i ? box.min.y : -box.max.y) - .0085) < 1e-7)
  assert.ok(box.getSize(new Vector3()).distanceTo(new Vector3(.006, .003, .040)) < 1e-7)
}
assert.equal(fine.pose(.42, 0, .007, .017), Infinity)
assert.ok(Number.isNaN(graspYaw(.42, 0, NaN)))

// Probar el cambio de rama cerca de ±90°, la elevación y el retorno
// al ángulo cero antes de soltar. También ensayar el transporte sin giro.
for (const x of [.31, .42, .55]) for (const y of [-.22, 0, .13]) {
  for (const degrees of [-350,-179,-91,-90,-87,-84,-45,0,17,60,89,90,94,179,328]) {
    const angle = degrees*Math.PI/180
    const yaw = graspYaw(x, y, angle)
    assert.ok(Math.abs(Math.sin(yaw-angle)) < 1e-9)
    for (const z of [.009, .0876, .18, .34]) verifyFine(x, y, z, .017, yaw)
    for (const factor of [.75,.5,.25,0]) verifyFine(x, y, .18, .017, factor*yaw)
    for (const slot of [.36,.45,.54]) {
      verifyFine(slot, .26, .18, .017, yaw)
      verifyFine(slot, .26, .017, .017, 0)
    }
  }
}
console.log('Panda · ' + count + ' poses verificadas · error máximo del TCP ' + maxError.toExponential(2) + ' m')
