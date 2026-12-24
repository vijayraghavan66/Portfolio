import { CanvasTexture, CylinderGeometry, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Scene, SpotLight, SRGBColorSpace, Vector2, Vector3, Color, Fog, type Texture } from 'three'
import { Kit } from '../three/server'
import { canvas, powder, type as face } from '../three/textures'
import { clamp, smooth, type Key } from './kit'
import { person } from './person'
import { LINE, Screen, Snake } from './snake'

const DESK = 1.93, U = 1.14 / 14.5 // one key
const ROWS: [string, number][][] = [
  [['esc', 1.5], ...Array.from({ length: 12 }, (_, i) => [`F${i + 1}`, 1] as [string, number]), ['', 1]],
  [...'`1234567890-='].map((c) => [c, 1] as [string, number]).concat([['delete', 1.5]]),
  [['tab', 1.5], ...[...'QWERTYUIOP[]\\'].map((c) => [c, 1] as [string, number])],
  [['caps lock', 1.75], ...[..."ASDFGHJKL;'"].map((c) => [c, 1] as [string, number]), ['return', 1.75]],
  [['shift', 2.25], ...[...'ZXCVBNM,./'].map((c) => [c, 1] as [string, number]), ['shift', 2.25]],
  [['fn', 1], ['ctrl', 1], ['alt', 1], ['cmd', 1.25], ['', 5], ['cmd', 1.25], ['alt', 1], ['<', 1], ['v', 1], ['>', 1]],
]

/** A desk at night. Someone made of dots, and the laptop they are asking. */
export class Room {
  scene = new Scene(); game = new Snake(); private screen = new Screen(); private map: CanvasTexture; private enter = new Group(); private who: Group | null = null; private glass: Mesh; private glow: SpotLight; laptop = new Group()
  private keys: { m: Group; at: number }[] = []; enterAt = new Vector3()
  u = { time: { value: 0 }, lean: { value: 0 }, ratio: { value: 1 }, lamp: { value: new Vector3(0, DESK + 0.42, 1.8) }, glow: { value: new Color('#cfe0d2') }, gain: { value: 1 } }
  keysPath: Key[]; backPath: Key[]
  constructor(env: Texture, private still = false) {
    const s = this.scene; s.background = new Color('#070605'); s.fog = new Fog('#070605', 6, 15)
    const std = (o: ConstructorParameters<typeof MeshStandardMaterial>[0]) => new MeshStandardMaterial({ envMap: env, ...o }), coat = powder(); coat.repeat.set(3, 3)
    const alu = std({ color: '#3b3e42', metalness: 0.95, roughness: 0.42, bumpMap: coat, bumpScale: 0.12 }), dark = std({ color: '#0b0c0d', metalness: 0.3, roughness: 0.55 }), cap = std({ color: '#15171a', metalness: 0.05, roughness: 0.55, bumpMap: coat, bumpScale: 0.2, envMapIntensity: 0.8 })
    const wood = std({ map: canvas(2048, 1024, (x, w, h, r) => { x.fillStyle = '#1d1511'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const g = r(); x.strokeStyle = `rgba(${60 + g * 50},${38 + g * 34},${26 + g * 24},${0.05 + r() * 0.12})`; x.lineWidth = 0.6 + r() * 1.8; const y = r() * h, a = 3 + r() * 9; x.beginPath(); for (let k = 0; k <= 16; k++) x.lineTo((k / 16) * w, y + Math.sin(k * 0.5 + y * 0.01) * a); x.stroke() } }, true, 19), roughness: 0.58, metalness: 0, envMapIntensity: 0.6 })
    const room = new Kit(); room.box(wood, 5.4, 0.09, 1.75, 0, DESK - 0.045, 1.72, 0.02)
    for (const x of [-2.5, 2.5]) for (const z of [1, 2.44]) room.box(dark, 0.07, DESK - 0.1, 0.07, x, (DESK - 0.1) / 2, z, 0.01)
    // chair
    room.box(dark, 0.95, 0.12, 0.92, 0, 0.98, 0.46, 0.06).box(dark, 0.86, 0.95, 0.07, 0, 1.78, -0.08, 0.035).add(alu, new CylinderGeometry(0.045, 0.045, 0.9, 20), 0, 0.5, 0.44); for (let i = 0; i < 5; i++) { const a = i * 1.2566; room.box(dark, 0.07, 0.05, 0.07, Math.cos(a) * 0.5, 0.05, 0.44 + Math.sin(a) * 0.5, 0.02).add(dark, new CylinderGeometry(0.025, 0.035, 0.52, 10).rotateZ(Math.PI / 2), 0.26, 0, 0) }
    // a mug, and the phone the app lives on
    const mug = std({ color: '#26231f', roughness: 0.5 }); room.add(mug, new LatheGeometry([[0, 0], [0.095, 0], [0.105, 0.012], [0.108, 0.24], [0.098, 0.245], [0.094, 0.03], [0, 0.03]].map((p) => new Vector2(...(p as [number, number]))), 48), 1.12, DESK, 1.5).add(std({ color: '#120a06', roughness: 0.15 }), new CylinderGeometry(0.095, 0.095, 0.002, 40), 1.12, DESK + 0.2, 1.5)
    room.box(dark, 0.19, 0.02, 0.4, -1.02, DESK + 0.01, 1.4, 0.01); s.add(room.done())
    const floor = new Mesh(new PlaneGeometry(40, 40), std({ color: '#0d0b0a', roughness: 0.85, envMapIntensity: 0.15 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor)

    // the laptop, in its own space: x to the right of whoever sits there, z towards them
    const L = this.laptop, base = new Kit(); L.position.set(0, DESK, 1.55); L.rotation.y = Math.PI; s.add(L)
    base.box(alu, 1.26, 0.034, 0.88, 0, 0.021, 0, 0.014).box(dark, 1.16, 0.004, 0.482, 0, 0.0375, -0.135, 0.002).box(std({ color: '#33363a', metalness: 0.7, roughness: 0.6 }), 0.5, 0.003, 0.29, 0, 0.038, 0.275, 0.0014); for (const x of [-0.5, 0.5]) for (const z of [-0.36, 0.36]) base.box(dark, 0.09, 0.008, 0.03, x, 0.004, z, 0.003)
    const all = new Kit(), print = (list: { t: string; x: number; z: number; w: number }[]) => { const k = 1700, w = 1.16, h = 0.482; const t = canvas(Math.round(w * k), Math.round(h * k), (c) => { c.fillStyle = '#f2ece3'; c.textBaseline = 'middle'; for (const q of list) { const X = (q.x + w / 2) * k, Y = (q.z + 0.135 + h / 2) * k, one = q.t.length === 1; face(c, one ? 34 : 19, 440); c.textAlign = one ? 'center' : q.x < -0.3 ? 'left' : q.x > 0.4 ? 'right' : 'center'; const pad = (q.w * U * k) / 2 - 16; c.fillText(q.t, X + (one ? 0 : c.textAlign === 'left' ? -pad : c.textAlign === 'right' ? pad : 0), Y + (one ? 2 : 22)) } }, true); const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, color: '#c9cfc9', polygonOffset: true, polygonOffsetFactor: -4 })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.0555, -0.135); return m }
    const labels: { t: string; x: number; z: number; w: number }[] = [], letters: Record<string, { x: number; z: number; w: number }> = {}
    ROWS.forEach((r, j) => { let x = -7.25; for (const [t, w] of r) { const X = (x + w / 2) * U, Z = -0.135 + (j - 2.5) * U; x += w; labels.push({ t: t.toLowerCase().length > 1 ? t : t, x: X, z: Z, w }); letters[t] ??= { x: X, z: Z, w }; if (t === 'return') { const g = new Kit(); g.box(cap, w * U - 0.009, 0.018, U - 0.009, 0, 0, 0, 0.006); this.enter.add(g.done()); this.enter.position.set(X, 0.046, Z) } else if (j === 3 && 'ASDFJKL'.includes(t)) { const g = new Group(), k = new Kit(); k.box(cap, w * U - 0.009, 0.018, U - 0.009, 0, 0, 0, 0.006); k.done(g); g.position.set(X, 0.046, Z); L.add(g); this.keys.push({ m: g, at: this.keys.length }) } else all.box(cap, w * U - 0.009, 0.018, U - 0.009, X, 0.046, Z, 0.006) } })
    all.done(L); base.done(L); L.add(this.enter, print(labels)); this.enterAt.copy(L.position).add(new Vector3(-this.enter.position.x, 0.05, -this.enter.position.z))
    const lid = new Group(), shell = new Kit(); shell.box(alu, 1.26, 0.8, 0.018, 0, 0.4, 0, 0.009).box(dark, 1.235, 0.775, 0.003, 0, 0.402, 0.0095, 0.0015); shell.done(lid); lid.position.set(0, 0.036, -0.435); lid.rotation.x = -0.3; L.add(lid)
    this.map = new CanvasTexture(this.screen.c); this.map.colorSpace = SRGBColorSpace; this.map.anisotropy = 8; this.map.generateMipmaps = true
    this.glass = new Mesh(new PlaneGeometry(1.2, 0.75), new MeshBasicMaterial({ map: this.map, color: '#ffffff' })); this.glass.position.set(0, 0.405, 0.0125); lid.add(this.glass)

    const key = new SpotLight('#ffd2ad', 26, 14, 0.5, 1, 1.5); key.position.set(-3.6, 5.6, -1.6); key.target.position.set(0, 1.9, 1.2); key.castShadow = true; key.shadow.mapSize.setScalar(1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.01; key.shadow.camera.near = 2; key.shadow.camera.far = 12
    this.glow = new SpotLight('#cfe0d2', 0.9, 4, 1.25, 0.9, 1.5); this.glow.position.set(0, DESK + 0.5, 1.93); this.glow.target.position.set(0, DESK - 0.25, 0.9); s.add(key, key.target, this.glow, this.glow.target)
    const E = this.enterAt // Everything the camera does in this room, in and out.
    this.keysPath = [[0, 2.75, 2.95, 4.55, -0.28, 2.33, 1.1, 1.62], [0.45, 3.9, 3.2, 1.9, 0.05, 2.3, 1.1, 1.5], [1, 1.05, 3.05, 0.6, -0.04, 2.33, 1.92, 1.85], [1.42, 0.55, 2.78, 1.25, E.x, 2.1, 1.75, 1.3], [2, E.x + 0.16, DESK + 0.3, E.z - 0.3, E.x + 0.01, DESK + 0.05, E.z + 0.02, 1.15], [2.32, E.x + 0.052, DESK + 0.105, E.z - 0.06, E.x + 0.046, DESK, E.z + 0.012], [2.56, E.x + 0.0445, DESK + 0.03, E.z + 0.002, E.x + 0.0445, DESK - 0.04, E.z + 0.008]]
    this.backPath = [[11.44, -0.1, DESK + 0.1, 1.3, 0, DESK + 0.32, 1.9], [11.62, -0.06, DESK + 0.36, 1.1, 0, DESK + 0.4, 1.95, 1.3], [12, 0, 2.66, 0.42, 0, 2.3, 1.95, 2.05], [12.4, 0, 2.66, 0.42, 0, 2.3, 1.95, 2.05], [12.65, 0, 2.55, 0.9, 0, 2.3, 1.95, 1.8], [22.5, -2.4, 3.0, 4.2, 0.1, 2.3, 0.8, 1.5], [23, -3.4, 3.2, 4.4, 0.1, 2.3, 0.8, 1.5], [24, -4.2, 3.5, 4.6, 0.1, 2.3, 0.8, 1.5]]
  }
  async load(url: string) { this.who = await person(url, this.u, innerWidth < 760); this.scene.add(this.who) }
  update(t: number, time: number, dt: number) {
    const back = t > 6, typed = Math.round(clamp((t - 0.55) / 0.85) * LINE.length), press = back ? 0 : smooth(1.72, 1.86, t) * (1 - smooth(2.02, 2.2, t)), sent = !back && t > 1.86
    this.u.time.value = time; this.u.lean.value = back ? smooth(11.7, 12.3, t) : smooth(0.4, 1, t) * 0.25; this.enter.position.y = 0.046 - press * 0.009
    const typing = !back && t > 0.55 && t < 1.4; this.keys.forEach((k) => { k.m.position.y = 0.046 - (typing && Math.floor(time * 7) % 7 === (k.at * 3) % 7 ? 0.007 : 0) })
    const done = back ? 1 : 0; if (done && (!this.still || this.game.playing)) this.game.update(dt); if (this.screen.draw(typed, sent, done, this.game, Math.floor(time * 1.6) % 2 === 0)) this.map.needsUpdate = true
    const g = done ? 1.25 : 1; this.u.gain.value = g; this.glow.intensity = 0.9 * g; if (this.who) this.who.visible = !(back && t < 20)
  }
}
