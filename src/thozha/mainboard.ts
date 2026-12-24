import { Color, DirectionalLight, Fog, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, Scene, SphereGeometry, Vector3, type Material, type Texture } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { makeDie } from '../three/die'
import { Kit } from '../three/server'
import { board, canvas, type as face } from '../three/textures'
import { clamp, HUE, lanes, seeded, smooth, type Key } from './kit'

type P = [number, number]
/** The way the request takes, from under the return key to the processor. */
const WAY: P[] = [[4.6, 3.8], [4.6, 1.9], [3.1, 0.4], [1.2, 0.4], [0.4, -0.4], [-0.6, -0.4]], CHIP: P = [-1.7, -0.4]
const len = WAY.slice(1).map((p, i) => Math.hypot(p[0] - WAY[i][0], p[1] - WAY[i][1])), total = len.reduce((a, b) => a + b)
const along = (k: number, o: Vector3) => { let d = clamp(k) * total, i = 0; while (i < len.length - 1 && d > len[i]) d -= len[i++]; const a = WAY[i], b = WAY[i + 1], q = Math.min(1, d / len[i]); return o.set(a[0] + (b[0] - a[0]) * q, 0.035, a[1] + (b[1] - a[1]) * q) }

/** Under the keys: the board, and the request running along its copper to the processor. */
export class Mainboard {
  scene = new Scene(); private u = { time: { value: 0 }, gain: { value: 1 } }; private lid = new Group(); private die: ReturnType<typeof makeDie>; private pulse: Mesh; private light = new PointLight('#ff7a35', 0, 3, 1.5)
  path: Key[] = [[2.44, 4.75, 4.6, 5.4, 4.5, 0, 2.6, 1.1], [2.7, 4.95, 0.75, 4.25, 4.45, 0.02, 2.1, 1.1], [3, 4.1, 0.42, 2.35, 2.2, 0.05, 0.15, 1.15], [3.35, 2.6, 0.5, 1.15, 0, 0.1, -0.35, 1.2], [3.75, 1.5, 1.7, 1.9, -1.45, 0.1, -0.4, 1.4], [4, 0.1, 2.35, 1.7, -1.7, 0.15, -0.42, 1.55], [4.3, -1.5, 1.5, 0.35, -1.7, 0.06, -0.42, 1.2], [4.56, -1.7, 0.14, -0.38, -1.7, 0.02, -0.41]]
  constructor(env: Texture, small: boolean) {
    const s = this.scene; s.background = new Color('#070605'); s.fog = new Fog('#070605', 5, 13)
    const std = (o: ConstructorParameters<typeof MeshPhysicalMaterial>[0]) => (o?.clearcoat ? new MeshPhysicalMaterial({ envMap: env, ...o }) : new MeshStandardMaterial({ envMap: env, ...o }))
    const M = { chip: std({ color: '#0d0e0f', metalness: 0.1, roughness: 0.46 }), can: std({ color: '#8d9196', metalness: 1, roughness: 0.4 }), end: std({ color: '#b9bdc3', metalness: 1, roughness: 0.32 }), cap: std({ color: '#5a4636', roughness: 0.55 }), gold: std({ color: '#d7a951', metalness: 1, roughness: 0.28 }), coil: std({ color: '#26282b', metalness: 0.4, roughness: 0.55 }), sub: std({ color: '#0f1a17', metalness: 0.2, roughness: 0.62, envMapIntensity: 0.6 }) }
    const pcb = new Mesh(new PlaneGeometry(16, 16), std({ map: board(false), metalnessMap: board(true), metalness: 1, roughness: 0.55, envMapIntensity: 0.55 })); pcb.rotation.x = -Math.PI / 2; pcb.receiveShadow = true; s.add(pcb)
    const road = lanes(WAY, 15, 0.036, 0.0095, 0.004, this.u, HUE.ember, env); s.add(new Mesh(road.g, road.metal), new Mesh(road.g, road.light))
    for (const [w, n] of [[[[-1.7, -1.6], [-1.7, -2.6], [-0.7, -3.6], [1.4, -3.6]], 14], [[[-2.9, -0.2], [-4.2, -0.2], [-5.2, 0.8], [-5.2, 4]], 12], [[[-1.9, 0.8], [-1.9, 1.7], [-0.9, 2.7], [2.8, 2.7]], 10]] as [P[], number][]) { const r = lanes(w, n, 0.036, 0.0095, 0.004, this.u, HUE.ember, env); s.add(new Mesh(r.g, r.metal), new Mesh(r.g, r.light)) }
    // Parts keep clear of the copper and the processor.
    const r = seeded(41), near = (x: number, z: number, m: number) => { if (Math.abs(x - CHIP[0]) < 1.5 + m && Math.abs(z - CHIP[1]) < 1.35 + m) return true; for (let i = 0; i < WAY.length - 1; i++) { const a = WAY[i], b = WAY[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], k = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); if (Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k) < 0.36 + m) return true } return false }
    const kit = new Kit(), put: [number, number, number][] = [], free = (x: number, z: number, q: number) => !near(x, z, q) && !put.some((p) => Math.hypot(p[0] - x, p[1] - z) < p[2] + q)
    for (let i = 0; i < 420; i++) {
      const big = i < 46, x = (r() - 0.5) * 13, z = (r() - 0.5) * 12, w = big ? 0.3 + r() * 0.75 : 0.09 + r() * 0.16, d = big ? 0.3 + r() * 0.6 : 0.08 + r() * 0.12, q = Math.hypot(w, d) / 2 + 0.05; if (!free(x, z, q)) continue; put.push([x, z, q])
      const k = r(); if (big) { const can = k > 0.72, h = can ? 0.13 : 0.075; kit.box(can ? M.can : M.chip, w, h, d, x, h / 2 + 0.01, z, 0.012); if (!can) { const n = Math.floor(w / 0.05); for (let a = 0; a < n; a++) for (const e of [-1, 1]) kit.box(M.end, 0.02, 0.012, 0.05, x - w / 2 + 0.035 + a * ((w - 0.07) / Math.max(1, n - 1)), 0.008, z + e * (d / 2 + 0.018), 0) } }
      else if (k > 0.8) kit.box(M.coil, 0.2, 0.12, 0.2, x, 0.065, z, 0.02).box(M.end, 0.22, 0.02, 0.06, x, 0.012, z, 0)
      else kit.box(M.cap, 0.075, 0.05, 0.055, x, 0.03, z, 0.006).box(M.end, 0.026, 0.053, 0.058, x - 0.045, 0.03, z, 0.006).box(M.end, 0.026, 0.053, 0.058, x + 0.045, 0.03, z, 0.006)
    }
    // small parts in ranks beside the lanes, so the run has something to pass
    const c = new Matrix4(), caps: Matrix4[] = [], v = new Vector3(); for (let i = 0; i < 90; i++) { along(i / 90, v); const a = along(Math.min(1, i / 90 + 0.01), new Vector3()).sub(v).normalize(); for (const e of [-1, 1]) if (v.x > 0.1 && Math.floor(i / 5 + (e > 0 ? 0.5 : 0)) % 3) caps.push(c.clone().makeRotationY(-Math.atan2(a.z, a.x)).setPosition(v.x - a.z * 0.36 * e, 0.024, v.z + a.x * 0.36 * e)) }
    for (const [g, m] of [[new RoundedBoxGeometry(0.034, 0.042, 0.032, 1, 0.004), M.cap], [new RoundedBoxGeometry(0.062, 0.038, 0.028, 1, 0.004), M.end]] as [RoundedBoxGeometry, Material][]) { const o = new InstancedMesh(g, m, caps.length); caps.forEach((q, i) => o.setMatrixAt(i, q)); o.castShadow = o.receiveShadow = true; s.add(o) }
    // the processor: carrier, two memories, the die, and a lid that comes off
    const [X, Z] = CHIP; kit.box(M.sub, 2.5, 0.06, 2.1, X, 0.035, Z, 0.02).box(M.chip, 0.42, 0.09, 1.5, X - 0.95, 0.11, Z, 0.012).box(M.chip, 0.42, 0.09, 1.5, X + 0.95, 0.11, Z, 0.012); for (let i = 0; i < 40; i++) for (const e of [-1, 1]) if (Math.abs(i - 19.5) > 1) kit.box(M.gold, 0.03, 0.006, 0.05, X - 1.17 + i * 0.06, 0.067, Z + e * 0.99, 0)
    s.add(kit.done()); this.die = makeDie(env, 1.18, 1.36); this.die.mesh.rotation.x = -Math.PI / 2; this.die.mesh.position.set(X, 0.082, Z); (this.die.mesh.material as MeshPhysicalMaterial).envMapIntensity = 0.55; s.add(this.die.mesh)
    const cover = new Kit(); cover.box(std({ color: '#7d8186', metalness: 1, roughness: 0.36 }), 1.36, 0.07, 1.6, 0, 0, 0, 0.02); cover.done(this.lid)
    const mark = new Mesh(new PlaneGeometry(1.2, 0.6), new MeshStandardMaterial({ transparent: true, roughness: 0.7, color: '#14100d', envMap: env, polygonOffset: true, polygonOffsetFactor: -2, map: canvas(1200, 600, (x, w, h) => { x.fillStyle = '#fff'; x.textAlign = 'center'; face(x, 190, 560); x.fillText('Thozha', w / 2, h * 0.52); face(x, 92, 440); x.fillText('தோழா', w / 2, h * 0.8) }, true) })); mark.rotation.x = -Math.PI / 2; mark.position.y = 0.0362; this.lid.add(mark); this.lid.position.set(X, 0.12, Z); s.add(this.lid)
    this.pulse = new Mesh(new SphereGeometry(0.028, 20, 12), new MeshBasicMaterial({ color: new Color('#ff6a2b').multiplyScalar(1.7) })); s.add(this.pulse, this.light)
    const key = new DirectionalLight('#f7f3ee', 1.25); key.position.set(-5, 6, -3); key.castShadow = true; key.shadow.mapSize.setScalar(small ? 1024 : 2048); Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 18 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.015; const rim = new DirectionalLight('#ffb48a', 0.7); rim.position.set(6, 1.6, -5); s.add(key, rim)
  }
  update(t: number, time: number, dt: number) {
    this.u.time.value = time * 0.6; const k = smooth(2.42, 3.5, t), open = smooth(3.72, 4.02, t); along(k, this.pulse.position); this.pulse.visible = k < 0.999; this.light.position.copy(this.pulse.position).setY(0.16); this.light.intensity = this.pulse.visible ? 0.4 : 0
    this.lid.position.y = 0.12 + open * 0.95; this.lid.position.z = CHIP[1] - open * 1.55; this.lid.rotation.x = open * 0.75; this.die.update(time, dt, open * 1.1, { x: 0.5, y: 0.5 })
  }
}
