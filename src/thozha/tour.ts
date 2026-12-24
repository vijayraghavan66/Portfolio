import { Color, DirectionalLight, Fog, HemisphereLight, Mesh, PlaneGeometry, Scene, SpotLight, type Texture } from 'three'
import { canvas } from '../three/textures'
import { HUE, lanes, type Key, type Vat } from './kit'
import { Check, Control, Inai, kits, Kural, Mark, Pilot, ratio, Router, Soon, Teach, Team, type Stop } from './stops'

/** When the walk begins, how far apart the stops are, and when it ends. */
export const WALK = 13, STEP = 15, END = 22.6
const X = (t: number) => (t - WALK) * STEP
/** The camera at each stop: where it stands, what it looks at, and how much further back a phone has to be. */
const VIEW: [number, number, number, number, number, number, number][] = [
  [-3.4, 1.7, 8.2, 0.4, 1.75, 0, 1.5], [-0.8, 2.3, 7.8, -0.35, 1.9, 0, 1.5], [0.6, 2.25, 8, 0.35, 2.0, 0, 1.5], [-2.2, 5.0, 12.2, -0.85, 0.7, 0.2, 1.3], [-0.7, 2.35, 7.1, -0.25, 2.1, 0, 1.35],
  [-1.0, 2.5, 10, -0.05, 1.95, 0.2, 1.12], [1.0, 2.3, 8.5, -0.1, 1.9, 0, 1.4], [0.5, 2.35, 7.1, -0.25, 2.1, 0, 1.35], [-0.6, 2.7, 7.9, 0.6, 1.95, 0, 1.45], [-2.6, 2.6, 11.6, -1.35, 1.35, 0, 1.45],
]
/** A phone is held upright, so it gets places of its own. */
const TALL: [number, number, number, number, number, number][] = [
  [-3, 1.7, 12.4, 0.55, 1.5, 0], [-1, 2.4, 13.4, 0, 1.75, 0], [0.9, 2.3, 14.8, 0.9, 1.9, 0], [-9.2, 6.4, 10.4, -0.2, 0.7, 0], [-0.6, 2.4, 12.8, 0.12, 2.0, 0],
  [-1.1, 2.6, 12.2, 0.25, 2.2, 0.2], [0.9, 2.3, 16.4, 0.38, 1.9, 0], [0.5, 2.4, 12.8, 0.06, 2.0, 0], [-0.7, 2.8, 12.6, 0.1, 2.2, 0], [-1.2, 2.6, 11, 0, 1.75, 0],
]
/** The whole app, one stop at a time, along the line the request took. */
export class Tour {
  scene = new Scene(); path: Key[] = []; tall: Key[] = []; kural: Kural; router: Router; team: Team; pilot: Pilot; inai: Inai; check: Check; teach: Teach; control: Control; soon: Soon; stops: Stop[]; private u = { time: { value: 0 }, gain: { value: 1 } }; private sun: SpotLight; private rim: DirectionalLight; private floor: Mesh
  constructor(env: Texture, private still: boolean, small: boolean) {
    const s = this.scene, k = kits(env); s.background = new Color('#070605'); s.fog = new Fog('#070605', 11, 27)
    this.stops = [new Mark(k), (this.kural = new Kural(k)), (this.router = new Router(k, small)), (this.team = new Team(k)), (this.pilot = new Pilot(k)), (this.inai = new Inai(k)), (this.check = new Check(k)), (this.teach = new Teach(k)), (this.control = new Control(k, small)), (this.soon = new Soon(k))]
    this.stops.forEach((q, i) => { q.still = still; q.group.position.x = i * STEP; s.add(q.group) })
    const dots = canvas(256, 256, (x, w, h) => { x.fillStyle = '#15120f'; x.fillRect(0, 0, w, h); x.fillStyle = '#6d5f52'; for (const a of [64, 192]) for (const b of [64, 192]) { x.beginPath(); x.arc(a, b, 5, 0, 7); x.fill() } }, true); dots.repeat.set(70, 70); this.floor = new Mesh(new PlaneGeometry(70, 70), k.std({ map: dots, roughness: 0.72, metalness: 0.2, envMapIntensity: 0.3 })); this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true; s.add(this.floor)
    // the same copper the request came down on runs past every stop
    const p: [number, number][] = [[-22, 2.1]]; for (let i = 0; i < 10; i++) { const x = i * STEP; p.push([x - 5, 2.1], [x - 4, 2.7], [x + 4, 2.7], [x + 5, 2.1]) } p.push([10 * STEP + 6, 2.1]); const l = lanes(p, 5, 0.085, 0.018, 0.012, this.u, HUE.ember, env); s.add(new Mesh(l.g, l.metal), new Mesh(l.g, l.light))
    this.sun = new SpotLight('#ffe2c8', 150, 26, 0.62, 0.9, 1.6); this.sun.castShadow = true; this.sun.shadow.mapSize.setScalar(1024); this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.02; this.sun.shadow.camera.near = 3; this.sun.shadow.camera.far = 20; this.rim = new DirectionalLight('#ff8a55', 0.5); s.add(this.sun, this.sun.target, this.rim, this.rim.target, new HemisphereLight('#aab4c0', '#1c120c', 0.35))
    const key = (t: number, i: number): Key => { const v = VIEW[i], x = X(WALK + i); return [t, x + v[0], v[1], v[2], x + v[3], v[4], v[5], v[6]] }
    this.path = [[WALK - 0.45, -7.5, 2.6, 13, 0.6, 1.8, 0, 1.4], key(WALK, 0)]; for (let i = 1; i < VIEW.length; i++) { const x = X(WALK + i); this.path.push([WALK + i - 0.5, x - STEP / 2 - 0.6, 3.1, 11.5, x - STEP / 2 + 1.1, 1.7, 0, 1.4], key(WALK + i - 0.16, i), key(WALK + i + 0.12, i)) } this.path.push([END + 0.05, X(22) + 2.5, 3.6, 13, X(22) + 1, 2, 0, 1.5])
    this.tall = [[WALK - 0.45, -6, 2.6, 15, 0.6, 1.8, 0]]; TALL.forEach((v, i) => { const x = X(WALK + i), k = (t: number): Key => [t, x + v[0], v[1], v[2], x + v[3], v[4], v[5]]; if (i) this.tall.push([WALK + i - 0.5, x - STEP / 2, 3, 15, x - STEP / 2 + 0.8, 1.7, 0], k(WALK + i - 0.16)); this.tall.push(k(WALK + i + 0.12)) }); this.tall.push([END + 0.05, X(22) + 2, 3.4, 14, X(22) + 1, 2, 0])
  }
  load(v: Vat) { this.team.crewed(v) }
  /** Loading looks at every stop once; nobody has seen that, so each starts from the beginning. */
  rewind() { this.stops.forEach((s) => { s.on = false; s.clock = 0 }) }
  at(t: number) { return Math.min(this.stops.length - 1, Math.max(0, Math.round(t - WALK))) }
  update(t: number, time: number, dt: number, scale: number, x: number, tall: number) {
    const fog = this.scene.fog as Fog; fog.near = 11 + tall * 6; fog.far = 27 + tall * 9; if (tall > 0.5) { const w = -this.soon.reach(); this.soon.group.position.x += (9 * STEP + w - this.soon.group.position.x) * (this.still ? 1 : 1 - Math.exp(-dt * 6)) } else this.soon.group.position.x = 9 * STEP
    ratio.value = scale; this.u.time.value = time; const i = this.at(t); if (Math.abs(t - WALK - i) < 0.3 && !this.stops[i].on && t < END) this.stops[i].play()
    this.stops.forEach((s, j) => { const near = Math.abs(j * STEP - x) < STEP * 1.35; s.group.visible = near; if (near) s.update(time, dt) })
    const f = Math.round(x / 2) * 2; this.floor.position.x = f; this.sun.position.set(x - 4.2, 9.5, 6.5); this.sun.target.position.set(x + 0.6, 1.2, 0); this.rim.position.set(x + 5, 5, -7); this.rim.target.position.set(x, 1, 0)
  }
}

