import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Points, RingGeometry, ShaderMaterial, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type Material, type Texture } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { Kit } from '../three/server'
import { powder } from '../three/textures'
import { DH, DOCK, DROP, DW, FIND, HALT, keyAt, mid, NO, PDF, PH, phone, pilot, plate, PW, ROW, Sheet, SHOWN, teach, YES, type Box } from './desk'
import { CHEER, clamp, Crew, HUE, IDLE, seeded, smooth, WATCH, WORK, type Vat } from './kit'

export type Line = { who: 'you' | 'thozha' | 'note'; text: string }
/** Something in the picture that can be pressed. `u` and `v` say where on it. */
export type Hit = { on: Object3D; run: (u: number, v: number) => void }
export type Kits = { env: Texture; alu: Material; dark: Material; std: (o: ConstructorParameters<typeof MeshStandardMaterial>[0]) => MeshStandardMaterial }
export const kits = (env: Texture): Kits => { const coat = powder(); coat.repeat.set(3, 3); const std: Kits['std'] = (o) => new MeshStandardMaterial({ envMap: env, ...o }); return { env, std, alu: std({ color: '#4a4d51', metalness: 0.95, roughness: 0.38, bumpMap: coat, bumpScale: 0.1 }), dark: std({ color: '#101113', metalness: 0.4, roughness: 0.5 }) } }

/** One stop on the walk. It keeps its own clock, and everything it shows follows from that clock and what was pressed. */
export abstract class Stop {
  group = new Group(); clock = 0; on = false; hits: Hit[] = []; still = false
  /** What it says right now, for the page to show as text. */
  lines(): Line[] { return [] }
  state() { return '' }
  play() { this.on = true; this.clock = this.still ? 99 : 0 }
  abstract show(time: number, dt: number): void
  update(time: number, dt: number) { if (this.on) this.clock += dt; this.show(time, dt) }
  protected ease(a: number, b: number, dt: number, k = 7) { return this.still ? b : a + (b - a) * (1 - Math.exp(-dt * k)) }
}
/** Only as much of a sentence as has been said by now. */
const said = (t: string, since: number, cps = 26) => t.slice(0, Math.max(0, Math.round(since * cps)))
const screen = (k: Kits, s: Sheet, w: number, h: number) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: s.map })); return m }
function label(a: string, b: string, w: number, h: number, big?: number) { const s = new Sheet(Math.round(w * 420), Math.round(h * 420)); s.draw('1', (x) => plate(x, s.c.width, s.c.height, a, b, big)); return new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: s.map, transparent: true, depthWrite: false })) }
/** A slim display on a foot. */
function display(k: Kits, sheet: Sheet, g: Group) { const q = new Kit(); q.box(k.alu, 3.96, 2.52, 0.07, 0, 2.2, 0, 0.034).box(k.dark, 3.9, 2.46, 0.01, 0, 2.2, 0.034, 0.005).box(k.alu, 0.5, 1.2, 0.06, 0, 0.7, -0.12, 0.02).box(k.alu, 1.3, 0.04, 0.9, 0, 0.04, -0.05, 0.018); q.done(g); const m = screen(k, sheet, 3.8, 2.375); m.position.set(0, 2.2, 0.042); g.add(m); return m }

/** The mark, standing as tall as a door. */
export class Mark extends Stop {
  constructor(k: Kits) { super(); this.group.position.y = -0.62; const q = new Kit(), s = 0.1, white = k.std({ color: '#d9d4cb', roughness: 0.32, metalness: 0.1 }); q.box(white, 21.5 * s, 7.5 * s, 7.5 * s, 0, 2.86, 0, 0.36).box(white, 7.5 * s, 25 * s, 7.4 * s, 0, 1.98, 0, 0.36); q.done(this.group); const b = new Mesh(new SphereGeometry(0.4, 48, 32), new MeshStandardMaterial({ color: '#a7b5c7', roughness: 0.25, envMap: k.env, emissive: '#8fa3bd', emissiveIntensity: 0.55 })); b.position.set(1.78, 2.86, 0); b.castShadow = true; this.group.add(b); this.dot = b }
  private dot: Mesh
  show(time: number) { this.dot.position.y = 2.86 + (this.still ? 0 : Math.sin(time * 1.1) * 0.05) }
}

export const VOICES = ['Aoede', 'Puck', 'Charon', 'Kore', 'Fenrir']
/** Kural. A voice as a row of bars, and what happens when you talk over it. */
export class Kural extends Stop {
  voice = 0; private cut = -1; private n = 61; private bars: InstancedMesh; private mat: MeshStandardMaterial; private o = new Object3D(); private level = 0; private you = 0; private h = new Float32Array(61)
  private A = 'Move my 3 o’clock to tomorrow and let Ravi know.'; private B = 'Tomorrow at 3 is free. I’ll move it there and send Ravi a short note to say the meeting has been moved.'; private C = 'Actually, make it 4.'; private D = '4 o’clock tomorrow, then. Ravi will hear about it.'
  constructor(k: Kits) { super(); this.mat = k.std({ color: '#d8cfc4', roughness: 0.35, metalness: 0.2, emissive: '#ff6a2b', emissiveIntensity: 0 }); this.bars = new InstancedMesh(new CapsuleGeometry(0.03, 1, 6, 14), this.mat, this.n); this.bars.castShadow = true; this.bars.frustumCulled = false; const q = new Kit(); q.box(k.alu, 5.5, 0.07, 0.5, 0, 0.5, 0, 0.03).box(k.dark, 5.3, 0.46, 0.34, 0, 0.23, 0, 0.02); q.done(this.group); this.group.add(this.bars) }
  play() { super.play(); this.cut = -1; if (this.still) this.clock = 6.8 }
  get talking() { return this.on && this.cut < 0 && this.clock > 2.7 && this.clock < 6.9 }
  interrupt() { if (!this.talking) return; this.cut = this.clock; if (this.still) { this.cut = 5.4; this.clock = 99 } }
  pick(i: number) { this.voice = i; if (!this.talking) this.sample = this.still ? 0 : 1.6 }
  private sample = 0
  private who() { const c = this.clock, k = this.cut; if (!this.on) return this.sample > 0 ? 2 : 0; if (k < 0) return c < 2.1 ? 1 : c > 2.7 && c < 6.9 ? 2 : this.sample > 0 ? 2 : 0; const d = c - k; return d < 0.5 ? 0 : d < 1.4 ? 1 : d > 1.9 && d < 4 ? 2 : this.sample > 0 ? 2 : 0 }
  lines(): Line[] { if (!this.on) return []; const c = this.clock, k = this.cut, l: Line[] = [{ who: 'you', text: said(this.A, c) }]; if (c > 2.7) l.push({ who: 'thozha', text: k < 0 ? said(this.B, c - 2.7) : `${said(this.B, k - 2.7).trimEnd()}…` }); if (k >= 0 && c > k + 0.5) l.push({ who: 'you', text: said(this.C, c - k - 0.5) }); if (k >= 0 && c > k + 1.9) l.push({ who: 'thozha', text: said(this.D, c - k - 1.9) }); return l }
  state() { const w = this.who(), d = this.clock - this.cut; return w === 1 ? 'You are speaking' : w === 2 ? `Kural is speaking, as ${VOICES[this.voice]}` : this.cut >= 0 && d < 1 ? 'It stopped, and it is listening' : 'Listening' }
  show(time: number, dt: number) {
    this.sample = Math.max(0, this.sample - dt); const w = this.who(); this.level = this.ease(this.level, w ? 1 : 0, dt, w ? 9 : 16); this.you = this.ease(this.you, w === 1 ? 1 : 0, dt, 9); const v = this.voice, t = this.still ? 4 : time
    this.mat.emissive.set(HUE.ember).lerp(new Color(HUE.sage), this.you); this.mat.emissiveIntensity = 0.06 + this.level * 0.42
    for (let i = 0; i < this.n; i++) { const u = (i / (this.n - 1)) * 2 - 1, wide = [1.5, 2.6, 0.9, 1.9, 1.2][v], f = [2.3, 3.7, 1.3, 2.8, 1.8][v], env = Math.exp(-u * u * wide), y = env * Math.abs(Math.sin(t * f * 1.9 + i * 0.42) * 0.6 + Math.sin(t * f * 3.1 - i * 0.77) * 0.4) * (0.75 + 0.25 * Math.sin(t * 5.3)); this.h[i] = 0.05 + Math.max(this.level * y * 2.5, 0.07 * env * (1 + Math.sin(t * 1.4 + i * 0.3))); this.o.position.set(u * 2.6, 2.05, -Math.pow(Math.abs(u), 2) * 0.5); this.o.scale.set(1, this.h[i], 1); this.o.updateMatrix(); this.bars.setMatrixAt(i, this.o.matrix) } this.bars.instanceMatrix.needsUpdate = true
  }
}

export const ROUTES = [{ name: 'Gemini Live', job: 'Voice, in real time', why: 'A quick question wants a quick answer, so it stays in the live conversation.' }, { name: 'GPT and Codex', job: 'Code and long reasoning', why: 'It has to read code, change files and run tests. That is work for GPT and Codex.' }, { name: 'A local model', job: 'Stays on your Mac', why: 'You asked for it to stay offline, so a model on your own Mac takes it.' }]
/** One request, three places it could go. */
export class Router extends Stop {
  to = 1; private flows: ShaderMaterial[] = []; private lamps: MeshStandardMaterial[] = []; private g = [0, 0, 0]; private mods: Group[] = []
  constructor(k: Kits, small: boolean) {
    super(); const hx = small ? -0.95 : -1.75; const q = new Kit(); q.add(k.alu, new CylinderGeometry(0.62, 0.62, 0.3, 64).rotateX(Math.PI / 2), hx, 2.1, 0).add(k.dark, new CylinderGeometry(0.5, 0.5, 0.02, 64).rotateX(Math.PI / 2), hx, 2.1, 0.16).box(k.alu, 0.16, 1.6, 0.16, hx, 0.8, 0, 0.03).box(k.alu, 1, 0.05, 0.8, hx, 0.03, 0, 0.02).box(k.alu, 0.1, 3.7, 0.1, 3.25, 1.85, -0.2, 0.02).box(k.alu, 0.9, 0.05, 0.8, 3.25, 0.03, -0.1, 0.02); q.done(this.group)
    const s = new Sheet(256, 256); s.draw('1', (x) => { x.clearRect(0, 0, 256, 256); x.fillStyle = '#f2ece3'; x.beginPath(); x.roundRect(60, 84, 86, 30, 15); x.roundRect(88, 84, 30, 100, 15); x.fill(); x.fillStyle = '#a7b5c7'; x.beginPath(); x.arc(176, 99, 16, 0, 7); x.fill() }); const m = new Mesh(new PlaneGeometry(0.95, 0.95), new MeshBasicMaterial({ map: s.map, transparent: true, depthWrite: false })); m.position.set(hx, 2.1, 0.175); this.group.add(m)
    ROUTES.forEach((r, i) => {
      const y = 3.28 - i * 1.18, g = new Group(), b = new Kit(); b.box(k.alu, 2.5, 0.92, 0.5, 0, 0, 0, 0.04).box(k.dark, 2.4, 0.82, 0.02, 0, 0, 0.25, 0.01); b.done(g); g.position.set(1.95, y, 0); const p = label(r.name, r.job, 2.2, 0.72, 0.34); p.position.set(-0.05, 0, 0.268); const lamp = k.std({ color: '#241a14', emissive: HUE.ember, emissiveIntensity: 0 }); this.lamps.push(lamp); const l = new Mesh(new CylinderGeometry(0.05, 0.05, 0.03, 24).rotateX(Math.PI / 2), lamp); l.position.set(1.06, 0.24, 0.27); g.add(p, l); this.group.add(g); this.mods.push(g); this.hits.push({ on: g, run: () => this.send(i) })
      const c = new CatmullRomCurve3([new Vector3(hx + 0.6, 2.1, 0), new Vector3(small ? -0.1 : -0.6, 2.1 + (y - 2.1) * 0.12, 0.05), new Vector3(small ? 0.3 : 0.05, y - (y - 2.1) * 0.12, 0.05), new Vector3(0.7, y, 0)]), f = new ShaderMaterial({ uniforms: { time: { value: 0 }, gain: { value: 0 }, hue: { value: new Color(HUE.ember) } }, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float time, gain; uniform vec3 hue; varying vec2 vU; void main() { float p = fract(vU.x * 1.4 - time * 0.9), on = pow(p, 5.0) * smoothstep(1.0, 0.96, p); gl_FragColor = vec4(mix(hue, vec3(1.0, 0.85, 0.7), on) * (0.12 + on * 2.6) * gain, 1.0); }' })
      this.flows.push(f); const tube = new Mesh(new TubeGeometry(c, 60, 0.035, 14), k.std({ color: '#7c4c30', metalness: 1, roughness: 0.35 })); tube.castShadow = true; this.group.add(tube, new Mesh(new TubeGeometry(c, 60, 0.042, 14), f))
    })
  }
  send(i: number) { this.to = i; this.play() }
  lines(): Line[] { return [{ who: 'note', text: ROUTES[this.to].why }] }
  state() { return `Goes to ${ROUTES[this.to].name.replace('A local', 'a local')}` }
  show(time: number, dt: number) { this.g = this.g.map((v, i) => { const on = +(i === this.to); v = this.ease(v, on, dt, 5); this.flows[i].uniforms.time.value = this.still ? 0.4 : time; this.flows[i].uniforms.gain.value = v; this.lamps[i].emissiveIntensity = v * 2.2; this.mods[i].position.z = v * 0.35; return v }) }
}

const TEAM = [['Planner', 'Splits the job', 0.3, 2], ['Researcher', 'Reads the project', 1.4, 4.4], ['Coder', 'Writes the fix', 3.2, 8], ['Verifier', 'Runs the tests', 8, 11]] as const
/** Four specialists, each on a platform with its progress around the edge. */
export class Team extends Stop {
  private crew: Crew | null = null; private rings: Mesh<RingGeometry, MeshBasicMaterial>[] = []; private halt = -1; private steer = -1; private stack: InstancedMesh; private o = new Object3D(); private at = (i: number) => -3.6 + i * 2.4
  constructor(private k: Kits) {
    super(); const q = new Kit(); TEAM.forEach(([a, b], i) => { const x = this.at(i); q.add(k.alu, new CylinderGeometry(1.04, 1.08, 0.16, 96), x, 0.08, 0).add(k.dark, new CylinderGeometry(0.93, 0.93, 0.02, 96), x, 0.165, 0); const r = new Mesh(new RingGeometry(0.955, 1.02, 128, 1, 0, Math.PI * 2), new MeshBasicMaterial({ color: HUE.ember, side: DoubleSide })); r.rotation.x = -Math.PI / 2; r.position.set(x, 0.168, 0); this.rings.push(r); const l = label(a, b, 2, 0.62, 0.42); l.position.set(x + 0.12, 0.03, 1.5); l.rotation.x = -1.05; this.group.add(r, l) }); q.done(this.group)
    this.stack = new InstancedMesh(new RoundedBoxGeometry(0.2, 0.2, 0.2, 2, 0.02), k.std({ color: '#7d9a7c', roughness: 0.45 }), 4 * 12); this.stack.castShadow = true; this.stack.frustumCulled = false; this.group.add(this.stack)
  }
  crewed(v: Vat) { const n = 24, c = (this.crew = new Crew(v, n, new BoxGeometry(0.1, 0.1, 0.1), this.k.alu as MeshStandardMaterial, this.k.env)); this.group.add(c.mesh); for (let i = 0; i < n; i++) { const p = this.spot(i); c.place(i, p.x, p.z, p.yaw) } this.show(0, 0.016) }
  private spot(i: number) { const p = i >> 2 >= 6 ? 0 : i % 4, k = Math.floor(i / 4), a = 0.5 + k * 1.047 + p * 0.3, r = 0.66; return { p, x: this.at(p) + Math.cos(a) * r, z: Math.sin(a) * r, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)) } }
  play() { super.play(); this.halt = this.steer = -1 }
  get busy() { return this.on && this.halt < 0 && this.clock < 11 }
  get canSteer() { return this.busy && this.steer < 0 && this.clock < 7.6 }
  nudge() { if (this.canSteer) this.steer = this.clock }
  stop() { if (this.busy) this.halt = this.clock }
  private part(i: number) { const [, , a, b] = TEAM[i], c = this.halt < 0 ? this.clock : this.halt; return this.on ? clamp((c - a) / (b - a)) : 0 }
  lines(): Line[] { if (!this.on) return []; const c = this.clock, l: [number, Line][] = []; const end = this.halt < 0 ? 99 : this.halt; if (c > 3.6 && end > 3.6) l.push([3.6, { who: 'you', text: said('While that runs, will it rain tomorrow?', c - 3.6) }]); if (c > 5.4 && end > 5.4) l.push([5.4, { who: 'thozha', text: said('In the morning, then it clears. The fix is still going.', c - 5.4) }]); const s = this.steer; if (s >= 0) { l.push([s, { who: 'you', text: said('Keep the old function name.', c - s) }]); if (c > s + 1.3) l.push([s + 1.3, { who: 'thozha', text: said('Noted. The coder will keep it.', c - s - 1.3) }]) } if (this.halt >= 0) l.push([98, { who: 'thozha', text: 'Stopped. Nothing was changed.' }]); else if (c > 11.2) l.push([11.2, { who: 'thozha', text: said('All done, and the tests pass. Shall I push it?', c - 11.2) }]); return l.sort((a, b) => a[0] - b[0]).map((e) => e[1]).slice(-4) }
  state() { if (!this.on) return 'Ready'; if (this.halt >= 0) return 'Stopped'; if (this.clock > 11) return 'All four are done'; return `${TEAM.filter((_, i) => { const p = this.part(i); return p > 0 && p < 1 }).map((x) => x[0]).join(' and ') || 'Planner'} at work` }
  show(_: number, dt: number) {
    this.rings.forEach((r, i) => { const p = this.part(i); r.geometry.setDrawRange(0, Math.round(p * 128) * 6); r.material.color.set(this.halt >= 0 && p < 1 ? HUE.fail : p >= 1 ? HUE.sage : HUE.ember) })
    for (let p = 0; p < 4; p++) for (let j = 0; j < 12; j++) { const a = clamp(this.part(p) * 13 - j, 0, 1), y = Math.floor(j / 4), o = this.o; o.position.set(this.at(p) + ((j % 2) - 0.5) * 0.215, 0.28 + y * 0.21 + (1 - a) * 0.5, ((j >> 1) % 2 - 0.5) * 0.215); o.scale.setScalar(a || 0.0001); o.updateMatrix(); this.stack.setMatrixAt(p * 12 + j, o.matrix) } this.stack.instanceMatrix.needsUpdate = true
    const c = this.crew; if (!c) return; for (let i = 0; i < c.n; i++) { const s = this.spot(i), p = this.part(s.p); c.step(i, dt, s.x, s.z, s.yaw, this.halt >= 0 ? IDLE : p <= 0 ? WATCH : p < 1 ? WORK : this.clock > 11 ? CHEER : WATCH, false, 0.175) } c.done()
  }
}

type Way = { at: number; to: Box; press?: boolean }
/** Nizhal: a cursor you can see, in front of the glass, with its own shadow on it. */
class Ghost {
  g = new Group(); private ring: Mesh<RingGeometry, MeshBasicMaterial>; private shade: Mesh; private tail: InstancedMesh; private o = new Object3D(); private arrow: Mesh
  constructor(into: Object3D, k: Kits) {
    const s = new Shape(); s.moveTo(0, 0); s.lineTo(0, -0.3); s.lineTo(0.075, -0.235); s.lineTo(0.125, -0.345); s.lineTo(0.18, -0.32); s.lineTo(0.132, -0.212); s.lineTo(0.225, -0.205); s.closePath()
    this.arrow = new Mesh(new ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3 }), new MeshStandardMaterial({ color: '#fff3ea', envMap: k.env, roughness: 0.25, emissive: HUE.ember, emissiveIntensity: 0.5 })); this.shade = new Mesh(new ExtrudeGeometry(s, { depth: 0.001, bevelEnabled: false }), new MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.45, depthWrite: false })); this.ring = new Mesh(new RingGeometry(0.1, 0.12, 48), new MeshBasicMaterial({ color: '#ffb48f', transparent: true, depthWrite: false }))
    this.tail = new InstancedMesh(new SphereGeometry(0.016, 10, 8), new MeshBasicMaterial({ color: '#ff8a55' }), 14); this.tail.frustumCulled = false; this.g.add(this.arrow, this.shade, this.ring, this.tail); into.add(this.g)
  }
  static at(w: Way[], c: number): [number, number] { let i = 0; while (i < w.length - 1 && c >= w[i + 1].at) i++; const a = mid(w[i].to), n = w[i + 1]; if (!n) return a; const b = mid(n.to), k = smooth(n.at - 0.42, n.at, c); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * 26] }
  show(w: Way[], c: number, on: boolean, still: boolean) {
    this.g.visible = on; if (!on) return; const put = (p: [number, number]): [number, number] => [(p[0] / DW - 0.5) * 3.8, (0.5 - p[1] / DH) * 2.375]; const [x, y] = put(Ghost.at(w, c)), hit = w.filter((q) => q.press && c >= q.at).at(-1), d = hit ? c - hit.at : 9, dip = still ? 0 : Math.max(0, 1 - Math.abs(d - 0.06) / 0.1)
    this.arrow.position.set(x, y, 0.16 - dip * 0.1); this.shade.position.set(x + 0.05, y - 0.06, 0.004); this.ring.position.set(x, y, 0.01); this.ring.scale.setScalar(0.4 + d * 4); this.ring.material.opacity = d < 0.4 && !still ? 1 - d / 0.4 : 0
    for (let i = 0; i < 14; i++) { const [a, b] = put(Ghost.at(w, c - 0.02 * (i + 1))), o = this.o, off = Math.hypot(a - x, b - y); o.position.set(a, b, 0.13); o.scale.setScalar(off > 0.03 && !still ? 1 - i / 15 : 0.0001); o.updateMatrix(); this.tail.setMatrixAt(i, o.matrix) } this.tail.instanceMatrix.needsUpdate = true
  }
}

/** Thozha Pilot. The sum is done in the calculator, by a cursor you can watch, and read back off the screen. */
export class Pilot extends Stop {
  a = 128; b = 7; private s = new Sheet(DW, DH); private ghost: Ghost; private ways: Way[] = []; private does: { at: number; shown?: string; key?: string; log?: string; ok?: boolean; open?: boolean; read?: boolean }[] = []; private end = 0
  constructor(k: Kits) { super(); const m = display(k, this.s, this.group); this.ghost = new Ghost(m, k); this.sum(128, 7) }
  sum(a: number, b: number) {
    this.a = a; this.b = b; const w: Way[] = (this.ways = [{ at: 0, to: [1000, 830, 0, 0] }]), d: Pilot['does'] = (this.does = [{ at: 0.2, log: `Asked: ${a} × ${b}` }]); let t = 1.3; w.push({ at: t, to: DOCK[1], press: true }); d.push({ at: t + 0.1, open: true, shown: '0', log: 'Opens Calculator' }); t += 0.5; let n = ''
    for (const k of `${a}×${b}=`) { t += 0.56; w.push({ at: t, to: keyAt(k), press: true }); if (k === '×') { d.push({ at: t, key: k, log: `Types ${a} ×` }); n = '' } else if (k === '=') d.push({ at: t, key: k, shown: (a * b).toLocaleString('en-US'), log: `Types ${b} =` }); else { n += k; d.push({ at: t, key: k, shown: n }) } }
    t += 0.9; w.push({ at: t, to: [SHOWN[0] + 300, SHOWN[1] + 150, 0, 0] }); d.push({ at: t + 0.2, read: true, log: `Vizhi reads ${(a * b).toLocaleString('en-US')}` }, { at: t + 1.1, log: `Matches ${a} × ${b}`, ok: true }); this.end = t + 1.2; if (this.on) this.play()
  }
  lines(): Line[] { return this.on ? [{ who: 'you', text: `What’s ${this.a} times ${this.b}?` }, ...(this.clock > this.end ? [{ who: 'thozha' as const, text: said(`It’s ${(this.a * this.b).toLocaleString('en-US')}.`, this.clock - this.end) }] : [])] : [] }
  state() { return this.does.filter((d) => d.log && this.on && this.clock >= d.at).at(-1)?.log ?? 'Ready' }
  show() { const c = this.on ? this.clock : 0, p = this.does.filter((d) => c >= d.at), last = p.filter((d) => d.key).at(-1), hit = last && c - last.at < 0.16 ? last.key! : ''; const o = { open: p.some((d) => d.open), shown: p.filter((d) => d.shown).at(-1)?.shown ?? '0', hit, log: p.filter((d) => d.log).map((d) => [d.log!, !!d.ok] as [string, boolean]), read: p.some((d) => d.read) }; this.s.draw(`${this.a}/${this.b}/${p.length}/${hit}`, (x) => pilot(x, o)); this.ghost.show(this.ways, c, true, this.still) }
}

/** Inai. The change waits on its rail until the phone says yes. */
export class Inai extends Stop {
  answer: 'wait' | 'yes' | 'no' | 'halt' = 'wait'; private s = new Sheet(PW, PH); private cart: Group; private bar: Group; private lamp: MeshStandardMaterial; private p = 0; private up = 0; private ph = new Group()
  constructor(k: Kits) {
    super(); const q = new Kit(), w = 1.72, h = w * (PH / PW); q.add(k.alu, new RoundedBoxGeometry(w + 0.12, h + 0.12, 0.17, 6, 0.08)).add(k.dark, new RoundedBoxGeometry(w + 0.07, h + 0.07, 0.02, 4, 0.01), 0, 0, 0.08); q.done(this.ph); const m = screen(k, this.s, w, h); m.position.z = 0.094; this.ph.add(m); this.ph.position.set(0.2, 2.45, 0); this.ph.rotation.set(-0.04, -0.22, 0); this.group.add(this.ph)
    this.hits.push({ on: m, run: (u, v) => { const x = u * PW, y = (1 - v) * PH, on = (b: Box) => x > b[0] && x < b[0] + b[2] && y > b[1] && y < b[1] + b[3]; if (this.answer !== 'wait') this.say('wait'); else if (on(YES)) this.say('yes'); else if (on(NO)) this.say('no'); else if (on(HALT)) this.say('halt') } })
    const r = new Kit(); for (const z of [0.95, 1.35]) r.box(k.alu, 6.4, 0.05, 0.05, 0.4, 0.1, z, 0.015); for (let i = 0; i < 14; i++) r.box(k.dark, 0.09, 0.05, 0.7, -2.6 + i * 0.46, 0.05, 1.15, 0.01); r.box(k.alu, 0.14, 0.75, 0.14, 1.35, 0.375, 0.72, 0.02); r.done(this.group)
    this.cart = new Group(); const c = new Kit(); c.box(k.std({ color: '#7d9a7c', roughness: 0.45 }), 0.72, 0.42, 0.5, 0, 0.36, 0, 0.03).box(k.dark, 0.8, 0.06, 0.52, 0, 0.14, 0, 0.02); c.done(this.cart); this.cart.position.z = 1.15; this.bar = new Group(); this.lamp = k.std({ color: '#2a1c14', emissive: HUE.wait, emissiveIntensity: 1.5 }); const b = new Kit(); b.box(this.lamp, 0.07, 0.07, 0.95, 0, 0, 0.42, 0.02); b.done(this.bar); this.bar.position.set(1.35, 0.62, 0.72); this.group.add(this.cart, this.bar)
  }
  say(a: Inai['answer']) { this.answer = a }
  lines(): Line[] { return [{ who: 'note', text: { wait: 'The coder wants to push the fix to the main branch. It can’t until you answer.', yes: 'Approved, for this one push. The next one asks again.', no: 'Rejected. Nothing was pushed.', halt: 'Every task has been told to stop. Nothing was pushed.' }[this.answer] }] }
  state() { return { wait: 'Waiting for you', yes: 'Approved once', no: 'Rejected', halt: 'Everything stopped' }[this.answer] }
  show(time: number, dt: number) { const a = this.answer; this.s.draw(a, (x) => phone(x, a)); this.up = this.ease(this.up, +(a === 'yes'), dt, 6); this.p = this.ease(this.p, a === 'yes' ? 1 : a === 'wait' ? 0 : -0.6, dt, a === 'yes' ? 1.6 : 3); this.bar.rotation.x = -this.up * 1.35; this.cart.position.x = 0.8 + this.p * 2.4; this.lamp.emissive.set(a === 'yes' ? HUE.sage : a === 'wait' ? HUE.wait : HUE.fail); this.lamp.emissiveIntensity = a === 'wait' && !this.still ? 1.3 + Math.sin(time * 3) * 0.5 : 1.7; this.ph.position.y = 2.45 + (this.still ? 0 : Math.sin(time * 0.8) * 0.02) }
}

/** The second opinion. Forty-eight tests, one that fails, a fix, and the same run again. */
export class Check extends Stop {
  private tiles: InstancedMesh; private o = new Object3D(); private bar: Mesh; private c = new Color(); private bad = 28
  constructor(k: Kits) {
    super(); const q = new Kit(); q.box(k.alu, 5.3, 2.86, 0.12, 0.3, 2.05, -0.12, 0.05).box(k.dark, 5.2, 2.76, 0.02, 0.3, 2.05, -0.055, 0.01).box(k.alu, 0.12, 0.7, 0.12, -1.7, 0.35, -0.12, 0.02).box(k.alu, 0.12, 0.7, 0.12, 2.3, 0.35, -0.12, 0.02).box(k.alu, 5, 0.05, 0.8, 0.3, 0.03, -0.12, 0.02); q.done(this.group)
    const m = k.std({ roughness: 0.4, metalness: 0.1 }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.55;') }; this.tiles = new InstancedMesh(new RoundedBoxGeometry(0.4, 0.34, 0.12, 3, 0.03), m, 48); this.tiles.castShadow = true; this.tiles.frustumCulled = false; this.group.add(this.tiles)
    // the part nobody has tested is left as empty sockets
    const d: number[] = []; for (let j = 0; j < 6; j++) for (let e = 0; e < 40; e++) { const p = (e / 40) * 4, s = Math.floor(p), f = p - s, x = [f - 0.5, 0.5, 0.5 - f, -0.5][s], y = [0.5, 0.5 - f, -0.5, f - 0.5][s]; d.push(2.42 + x * 0.4, 3.1 - j * 0.42 + y * 0.34, 0) } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(d), 3)); this.group.add(new Points(g, dotty(0.02, '#aba39a')))
    this.bar = new Mesh(new BoxGeometry(0.03, 2.7, 0.05), new MeshBasicMaterial({ color: '#ffb48f' })); this.group.add(this.bar)
  }
  private seen(i: number) { const c = this.on ? this.clock : 0, x = (i % 8) / 8, one = clamp((c - 0.5) / 2.4) > x + 0.06, fixed = c > 4.6, two = clamp((c - 5.2) / 2.2) > x + 0.06; return i === this.bad ? (c > 5.2 ? (two ? 2 : 0) : one ? (fixed ? 0 : 1) : 0) : c > 5.2 ? (two ? 2 : 3) : one ? 2 : 0 }
  lines(): Line[] { const c = this.on ? this.clock : 0, l: Line[] = []; if (c > 2.9) l.push({ who: 'note', text: 'One test fails: the date is wrong at the end of a month.' }); if (c > 4.6) l.push({ who: 'note', text: 'The coder fixes it. The verifier runs all 48 again.' }); if (c > 7.6) l.push({ who: 'thozha', text: said('Fixed and checked. All 48 pass. There are no end-to-end tests, so I couldn’t check the screens.', c - 7.6, 40) }); return l }
  state() { const c = this.on ? this.clock : 0; return c < 2.9 ? 'Running the tests' : c < 5.2 ? '1 of 48 failed' : c < 7.6 ? 'Running them all again' : '48 passed, with one gap reported' }
  show(_: number, dt: number) { const c = this.on ? this.clock : 0, u = c < 4 ? (c - 0.5) / 2.4 : (c - 5.2) / 2.2; this.bar.visible = u > 0 && u < 1; this.bar.position.set(-2 + clamp(u) * 4.1, 2.05, 0.18); void dt
    for (let i = 0; i < 48; i++) { const s = this.seen(i), o = this.o; o.position.set(-1.92 + (i % 8) * 0.5, 3.1 - Math.floor(i / 8) * 0.42, s === 1 ? 0.22 : 0.02); o.updateMatrix(); this.tiles.setMatrixAt(i, o.matrix); this.tiles.setColorAt(i, this.c.set(['#23272a', '#c8503f', '#6f9a70', '#3d5140'][s])) } this.tiles.instanceMatrix.needsUpdate = true; this.tiles.instanceColor!.needsUpdate = true }
}
const dotty = (size: number, hue: string, on = { value: 1 }) => new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { size: { value: size }, hue: { value: new Color(hue) }, ratio, on }, vertexShader: 'uniform float size, ratio; void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = max(size * ratio / -v.z, 1.5); }', fragmentShader: 'uniform vec3 hue; uniform float on; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(hue * on, 1.0 - smoothstep(0.34, 0.5, d)); }' })
/** Pixels for one unit at a distance of one; set by the camera. */
export const ratio = { value: 1000 }

const STEPS = ['Open Mail', 'Search for messages from billing', 'Open the newest one', 'Save the attachment to Invoices']
/** Teach. It watches one job, once, and only while the light is on. */
export class Teach extends Stop {
  phase: 'ask' | 'watch' | 'review' | 'saved' = 'ask'; steps: string[] = []; onphase?: () => void; private s = new Sheet(DW, DH); private ghost: Ghost; private lamp: MeshStandardMaterial
  private ways: Way[] = [{ at: 0, to: [760, 640, 0, 0] }, { at: 1.2, to: DOCK[2], press: true }, { at: 2.4, to: FIND, press: true }, { at: 4.4, to: ROW(0), press: true }, { at: 6, to: PDF, press: true }, { at: 7.4, to: DROP, press: true }]
  constructor(k: Kits) { super(); const m = display(k, this.s, this.group); this.ghost = new Ghost(m, k); this.lamp = k.std({ color: '#2a1210', emissive: '#ff3b28', emissiveIntensity: 0 }); const l = new Mesh(new SphereGeometry(0.045, 24, 16), this.lamp); l.position.set(0, 3.5, 0.02); this.group.add(l) }
  play() { /* it never starts by itself */ }
  begin() { this.phase = 'watch'; this.on = true; this.clock = this.still ? 99 : 0; this.steps = []; this.onphase?.() }
  stop() { if (this.phase !== 'watch') return; this.steps = STEPS.filter((_, i) => this.clock > [1.3, 4, 4.5, 7.5][i]); this.on = false; this.phase = this.steps.length ? 'review' : 'ask'; this.onphase?.() }
  save() { this.phase = 'saved'; this.onphase?.() }
  again() { this.phase = 'ask'; this.clock = 0; this.on = false; this.onphase?.() }
  lines(): Line[] { return this.phase === 'watch' ? STEPS.filter((_, i) => this.clock > [1.3, 4, 4.5, 7.5][i]).map((t) => ({ who: 'note', text: t })) : [] }
  state() { return { ask: 'Not watching', watch: 'Watching', review: 'Stopped watching', saved: 'Saved, and switched off' }[this.phase] }
  show(time: number) { const c = this.phase === 'ask' ? 0 : this.clock, watch = this.phase === 'watch'; if (watch && c > 8.6) { this.stop(); return } const o = { mail: c > 1.3, typed: c > 2.5 ? 'from: billing'.slice(0, Math.floor((c - 2.5) * 11)) : '', pick: c > 4.4, files: c > 5.2, saved: c > 7.4, rec: watch ? c : -1 }; this.s.draw(JSON.stringify({ ...o, rec: Math.floor(o.rec) }), (x) => teach(x, o)); this.ghost.show(this.ways, c, this.phase !== 'saved' && this.phase !== 'review', this.still); this.lamp.emissiveIntensity = watch ? 3 + Math.sin(time * 5) * 0.8 : 0 }
}

/** Your data as a cloud of dots around your Mac. It stays, or a little of it leaves, or everything stops. */
export class Control extends Stop {
  local = true; halted = false; private u = { time: { value: 0 }, out: { value: 0 }, dim: { value: 1 }, ratio, end: { value: new Vector3(3.1, 1.05, -0.4) } }; private ring: MeshStandardMaterial; private far: Group
  constructor(k: Kits, small: boolean) {
    super(); const n = 5200, r = seeded(41), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([r() * 6.2832, r() * 2 - 1, Math.pow(r(), 0.6), r()], i * 4); const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('a', new BufferAttribute(a, 4))
    const p = new Points(g, new ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: `attribute vec4 a; uniform vec3 end; uniform float time, out_, dim, ratio; varying vec4 vC; void main() { float w = a.x + time * (0.12 + 0.3 * a.w), s = sqrt(1.0 - a.y * a.y), R = 0.72 + a.z * 0.72; vec3 q = vec3(cos(w) * s, a.y * 0.82, sin(w) * s) * R;
      float leaves = step(0.72, a.w) * out_, k = fract(time * 0.16 + a.z * 7.0 + a.x); vec3 road = mix(vec3(0.9, 0.2, 0.0), end, k) + vec3(0.0, sin(k * 3.14) * 0.5, 0.0) + vec3(sin(a.x * 9.0), cos(a.x * 7.0), sin(a.y * 9.0)) * 0.13 * (1.0 - 0.6 * k); q = mix(q, road, leaves);
      vec4 v = modelViewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = max((0.014 + 0.012 * a.w) * ratio / -v.z, 1.5); vec3 c = mix(vec3(0.61, 0.73, 0.60), vec3(0.95, 0.92, 0.87), step(0.6, a.z)); vC = vec4(mix(c, vec3(1.0, 0.42, 0.17), leaves) * dim, 0.95); }`.replaceAll('out_', 'away'), fragmentShader: 'varying vec4 vC; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vC.rgb, vC.a * (1.0 - smoothstep(0.34, 0.5, d))); }' })); (p.material as ShaderMaterial).uniforms.away = this.u.out; p.position.y = 1.95; p.frustumCulled = false; this.group.add(p)
    const q = new Kit(); q.box(k.alu, 1.1, 0.06, 0.75, 0, 1.52, 0.05, 0.025).box(k.alu, 1.1, 0.72, 0.035, 0, 1.9, -0.33, 0.017).box(k.std({ color: '#12201a', emissive: '#5f7f62', emissiveIntensity: 0.12, roughness: 0.3 }), 1.03, 0.65, 0.01, 0, 1.9, -0.31, 0.005).box(k.dark, 0.9, 0.012, 0.36, 0, 1.553, -0.06, 0.005).add(k.alu, new CylinderGeometry(0.1, 0.16, 0.6, 32), 0, 0.3, 0); q.done(this.group)
    this.ring = k.std({ color: '#5b6058', metalness: 0.9, roughness: 0.3, emissive: HUE.sage, emissiveIntensity: 0.5 }); const t = new Mesh(new TorusGeometry(1.62, 0.025, 16, 160), this.ring); t.rotation.x = Math.PI / 2; t.position.y = 0.72; t.castShadow = true; this.group.add(t)
    this.far = new Group(); const f = new Kit(); f.box(k.alu, 1.3, 0.62, 0.4, 0, 0, 0, 0.04).box(k.dark, 1.22, 0.54, 0.02, 0, 0, 0.2, 0.01); f.done(this.far); const l = label('Online model', 'Gemini, GPT', 1.15, 0.5, 0.27); l.position.set(0.03, 0, 0.215); this.far.add(l); if (small) this.u.end.value.set(0.95, 1.95, 0); this.far.position.set(small ? 1.25 : 3.3, small ? 4 : 3.05, small ? -0.1 : -0.4); this.group.add(this.far)
  }
  private away = 0
  lines(): Line[] { return [{ who: 'note', text: this.halted ? 'Everything has stopped, and nothing moves until you say so.' : this.local ? 'The request is answered by a model on your Mac, so none of it leaves.' : 'What an online model needs for this request goes out. The rest stays here.' }] }
  state() { return this.halted ? 'Stopped' : this.local ? 'Stays on your Mac' : 'Uses an online model' }
  show(_: number, dt: number) { this.away = this.ease(this.away, this.local ? 0 : 1, dt, 2.2); this.u.out.value = this.away; if (!this.halted && !this.still) this.u.time.value += dt; else if (this.still) this.u.time.value = 3; this.u.dim.value = this.ease(this.u.dim.value, this.halted ? 0.3 : 1, dt, 6); this.ring.emissiveIntensity = (1 - this.away) * 0.9 * this.u.dim.value; this.ring.emissive.set(this.halted ? HUE.fail : HUE.sage) }
}

export const NEXT = [['Pairing over Wi-Fi', 'Your phone pairs over a cable today. Pairing over your own Wi-Fi is written, but not switched on yet.'], ['Fully offline', 'A local model can already answer. Listening and speaking without a connection still have to be proven.'], ['Windows and Linux', 'Most of the code is shared, but so far it has only been tried on a Mac.'], ['In the browser', 'History, memory and tasks, from any browser on your network.'], ['More from Teach', 'A taught workflow can open your apps today. Clicking and typing for you come next.']] as const
/** Not here yet, so they are only outlines. */
export class Soon extends Stop {
  pick = 0; private items: { g: Group; on: { value: number } }[] = []; private x = (i: number) => (i - 2) * 1.75
  /** Where the chosen one stands. */
  reach() { return this.x(this.pick) }
  constructor(k: Kits) {
    super(); const r = seeded(77), q = new Kit()
    const edge = (o: number[], x: number, y: number, z: number, w: number, h: number, d: number, step = 0.034) => { for (const a of [0, 1, 2]) { const L = [w, h, d][a], n = Math.max(2, Math.round(L / step)); for (let s = 0; s < 4; s++) { const p = s & 1 ? 0.5 : -0.5, t = s & 2 ? 0.5 : -0.5; for (let i = 0; i <= n; i++) { const f = i / n - 0.5, v = a === 0 ? [f * w, p * h, t * d] : a === 1 ? [p * w, f * h, t * d] : [p * w, t * h, f * d]; o.push(x + v[0], y + v[1], z + v[2]) } } } }
    const fill = (o: number[], x: number, y: number, z: number, w: number, h: number, n: number) => { for (let i = 0; i < n; i++) o.push(x + (r() - 0.5) * w, y + (r() - 0.5) * h, z) }, arc = (o: number[], x: number, y: number, z: number, R: number, a: number, b: number) => { const n = Math.round((Math.abs(b - a) * R) / 0.034); for (let i = 0; i <= n; i++) { const t = a + ((b - a) * i) / n; o.push(x + Math.cos(t) * R, y + Math.sin(t) * R, z) } }
    const draw: ((o: number[]) => void)[] = [
      (o) => { edge(o, 0, 0, 0, 0.6, 1.16, 0.09); fill(o, 0, 0, 0.045, 0.54, 1.08, 420); for (const R of [0.2, 0.34, 0.48]) arc(o, 0, 0.72, 0, R, 0.75, 2.39) },
      (o) => { for (let i = 0; i < 900; i++) { const a = r() * 6.283, h = (r() - 0.5) * 1.1, R = Math.abs(h) < 0.3 ? 0.25 : Math.sqrt(Math.max(0, 0.0625 - Math.pow(Math.abs(h) - 0.3, 2))); if (Math.abs(h) < 0.55) o.push(Math.cos(a) * R, h + 0.2, Math.sin(a) * R) } arc(o, 0, 0.1, 0, 0.42, Math.PI, Math.PI * 2); for (let i = 0; i < 9; i++) o.push(0, -0.34 - i * 0.034, 0); for (let i = -9; i <= 9; i++) o.push(i * 0.034, -0.64, 0) },
      (o) => { edge(o, 0, 0.2, 0, 1.3, 0.82, 0.07); fill(o, -0.33, 0.2, 0.035, 0.52, 0.66, 260); fill(o, 0.33, 0.2, 0.035, 0.52, 0.66, 260); for (let i = 0; i < 10; i++) { o.push(-0.05, -0.24 - i * 0.036, 0, 0.05, -0.24 - i * 0.036, 0) } edge(o, 0, -0.62, 0, 0.6, 0.03, 0.34) },
      (o) => { edge(o, 0, 0.05, 0, 1.3, 0.96, 0.05); for (let i = 0; i < 37; i++) o.push(-0.63 + i * 0.035, 0.33, 0.025); for (let i = 0; i < 3; i++) arc(o, -0.52 + i * 0.12, 0.43, 0.025, 0.03, 0, 6.28); for (let j = 0; j < 4; j++) for (let i = 0; i < 22 - j * 4; i++) o.push(-0.5 + i * 0.036, 0.16 - j * 0.15, 0.025); fill(o, 0.42, -0.1, 0.025, 0.3, 0.55, 150) },
      (o) => { const p = [[0, 0], [0, -0.9], [0.225, -0.7], [0.375, -1.03], [0.54, -0.96], [0.4, -0.64], [0.675, -0.615], [0, 0]]; for (const z of [-0.05, 0.05]) for (let s = 0; s < 7; s++) { const n = Math.round(Math.hypot(p[s + 1][0] - p[s][0], p[s + 1][1] - p[s][1]) / 0.034); for (let i = 0; i < n; i++) o.push(-0.3 + p[s][0] + ((p[s + 1][0] - p[s][0]) * i) / n, 0.6 + p[s][1] + ((p[s + 1][1] - p[s][1]) * i) / n, z) } },
    ]
    draw.forEach((f, i) => { const o: number[] = []; f(o); const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(o), 3)); const on = { value: 0.4 }, G = new Group(), hold = new Mesh(new BoxGeometry(1.5, 1.9, 0.6), new MeshBasicMaterial({ visible: false })); G.add(new Points(g, dotty(0.021, '#f2ece3', on)), hold); G.position.set(this.x(i), 1.75, 0); this.group.add(G); this.items.push({ g: G, on }); this.hits.push({ on: hold, run: () => { this.pick = i } }); q.add(k.alu, new CylinderGeometry(0.55, 0.58, 0.14, 64), this.x(i), 0.07, 0).add(k.dark, new CylinderGeometry(0.49, 0.49, 0.02, 64), this.x(i), 0.142, 0) }); q.done(this.group)
  }
  lines(): Line[] { return [{ who: 'note', text: NEXT[this.pick][1] }] }
  state() { return NEXT[this.pick][0] }
  show(time: number, dt: number) { this.items.forEach((it, i) => { const s = +(i === this.pick); it.on.value = this.ease(it.on.value, s ? 1.5 : 0.42, dt, 6); it.g.position.y = this.ease(it.g.position.y, 1.75 + s * 0.22, dt, 5); it.g.position.z = this.ease(it.g.position.z, s * 0.35, dt, 5); it.g.rotation.y = this.still ? 0.35 : Math.sin(time * 0.5 + i) * 0.35 }) }
}
