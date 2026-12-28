import { Color, NoToneMapping, PCFShadowMap, PerspectiveCamera, Raycaster, Vector2, Vector3, type WebGLRenderer, type Scene } from 'three'
import { Lens } from '../three/film'
import { studio } from '../three/stage'
import { begin, probe, settle, sure } from '../three/sure'
import { City, STATES, FAIL, stateAt } from './city'
import { clamp, during, follow, Rush, smooth, type Key } from './kit'
import { Mainboard } from './mainboard'
import { Room } from './room'
import { END, Tour, WALK } from './tour'

/** Where we fall from one scale into the next. */
const CUTS = [2.5, 4.5, 11.5, 12.6, END], LAST = 24
type Place = { scene: Scene; path: Key[]; near: number; far: number; wide: number }

/** One request, followed all the way down and back. The page scrolls normally; how far it has come is the time in the film. */
export class Journey {
  renderer: WebGLRenderer; camera = new PerspectiveCamera(34, 1, 0.05, 60); room: Room; tour: Tour; board: Mainboard; city: City; t = 0; ratio: number; worst = 0
  private lens: Lens; private rush: Rush[]; private at = new Vector3(); private best: number; private fine: number; private box = ''; private last = 0; private warmed = 0; private marks: { y: number; t: number }[] = []; private touchy = matchMedia('(pointer: coarse)').matches; private hand = { x: 0, y: 0 }; private look = { x: 0, y: 0 }; private tint = new Color('#070605')
  onstate?: (name: string, failed: boolean) => void; private told = ''
  constructor(private canvas: HTMLCanvasElement, private still: boolean) {
    const r = (this.renderer = begin(canvas)), small = innerWidth < 760
    r.toneMapping = NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; this.fine = Math.min(devicePixelRatio, 2); this.best = this.ratio = this.touchy ? Math.min(devicePixelRatio, 2) : this.fine; this.lens = new Lens(this.touchy ? 14 : 30)
    const env = studio(r); this.room = new Room(env, still); this.board = new Mainboard(env, small); this.city = new City(env, small); this.tour = new Tour(env, still, small); this.rush = [this.room, this.board, this.city, this.tour].map((p) => { const q = new Rush(small ? 900 : 1700); p.scene.add(q.points); return q })
    this.measure(); new ResizeObserver(() => this.measure()).observe(document.body); addEventListener('resize', () => this.measure())
    if (!still) addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.hand = { x: e.clientX / innerWidth - 0.5, y: e.clientY / innerHeight - 0.5 } }, { passive: true })
  }
  private place(t: number): [number, Place] {
    if (t < CUTS[0]) return [0, { scene: this.room.scene, path: this.room.keysPath, near: 0.012, far: 40, wide: 9 }]
    if (t < CUTS[1]) return [1, { scene: this.board.scene, path: this.board.path, near: 0.02, far: 40, wide: 13 }]
    if (t < CUTS[2]) return [2, { scene: this.city.scene, path: this.city.path, near: 0.4, far: 420, wide: 5 }]
    if (t >= CUTS[3] && t < END) return [3, { scene: this.tour.scene, path: this.tour.path, near: 0.1, far: 60, wide: 5 }]
    return [0, { scene: this.room.scene, path: this.room.backPath, near: 0.03, far: 40, wide: 5 }]
  }
  async prepare(base: string, step: (k: number) => void) {
    const breathe = () => new Promise((r) => setTimeout(r)), r = this.renderer; await Promise.all([this.room.load(`${base}asker.bin`), this.city.load(`${base}crew.bin`)]); this.tour.load(this.city.vat); step(0.25); await breathe()
    for (const [i, p] of [this.room, this.board, this.city, this.tour].entries()) { r.setRenderTarget(this.lens.target); const c = r.compileAsync(p.scene, this.camera); r.setRenderTarget(null); await c; step(0.35 + i * 0.08); await breathe() }
    const now = this.t, shots = [0, 1, 2, 2.4, 2.6, 3, 3.6, 4, 4.4, 4.7, 5, 6, 7, 8, 8.7, 9, 9.7, 10, 10.6, 11, 11.7, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]
    if (!this.still) probe(this.best, this.touchy ? 0.62 : 0.6, () => { this.draw(1, 0, 0.016); this.finish() }); for (const [i, t] of shots.entries()) { this.draw(t, i, 0.016); this.finish(); step(0.6 + (0.36 * (i + 1)) / shots.length); await breathe() }
    if (!this.still) {
      const hz = await new Promise<number>((done) => { const a: number[] = []; let p = 0; const f = (n: number) => { if (p) a.push(n - p); p = n; if (a.length < 12) requestAnimationFrame(f); else done(a.sort((x, y) => x - y)[6]) }; requestAnimationFrame(f); setTimeout(() => done(16.7), 1500) }), budget = this.touchy ? 12 : hz < 10 ? 6.8 : 9.5
      const cost = (t: number) => { this.draw(t, 1, 0.016); this.finish(); const a = performance.now(); for (let i = 0; i < 3; i++) this.draw(t, 1 + i * 0.016, 0.016); this.finish(); return (performance.now() - a) / 3 }
      for (const t of [0.6, 3, 5, 8, 16, 21]) { this.worst = Math.max(this.worst, Math.min(cost(t), cost(t))); await breathe() }
      if (this.worst > budget) { this.ratio = settle(this.best, this.worst, budget, this.touchy ? 0.62 : 0.6); this.measure() }
    }
    this.tour.rewind(); this.t = now; this.goal(true); this.draw(this.t, 0, 0); this.finish(); sure(this.renderer); step(1)
  }
  private finish() { const gl = this.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)) }
  start() {
    this.goal(true); this.told = '?' /* loading already looked around, before anyone listened */
    if (this.still) { const go = () => { const was = this.t; this.goal(true); if (this.t !== was) { this.city.settle(this.t); this.draw(this.t, 1, 0.016) } }; addEventListener('scroll', go, { passive: true }); this.city.settle(this.t); this.draw(this.t, 1, 0.016); return }
    this.renderer.setAnimationLoop((n) => { const dt = Math.min(0.05, (n - (this.last || n)) / 1000); this.last = n; const to = this.goal(false); this.t += (to - this.t) * (1 - Math.exp(-dt * 6.5)); if (Math.abs(to - this.t) < 0.0004) this.t = to; this.draw(this.t, n / 1000, dt) })
  }
  /** The film's time for a place on the page. Each part of the text says which moment it belongs to. */
  private goal(set: boolean) {
    const m = this.marks, y = scrollY; let v = m[0]?.t ?? 0; for (let i = 0; i < m.length - 1; i++) if (y >= m[i].y) v = m[i].t + clamp((y - m[i].y) / Math.max(1, m[i + 1].y - m[i].y)) * (m[i + 1].t - m[i].t)
    if (this.still) v = Math.min(LAST, STILL[Math.round(v)] ?? Math.round(v)); if (set) this.t = v; return v
  }
  measure() {
    const h = innerHeight, max = Math.max(1, document.documentElement.scrollHeight - h)
    this.marks = [...document.querySelectorAll<HTMLElement>('[data-t]')].map((e) => { const r = e.getBoundingClientRect(); return { y: clamp(r.top + scrollY + (r.height - h) / 2, 0, max), t: Number(e.dataset.t) } }); if (this.marks[0]) this.marks[0].y = 0
    const w = this.canvas.clientWidth, H = this.canvas.clientHeight, box = [this.ratio, w, H].join(); if (box === this.box) return; this.box = box
    this.renderer.setPixelRatio(this.fine); this.renderer.setSize(w, H, false); this.lens.size(Math.round(w * this.ratio), Math.round(H * this.ratio), 16, 16); this.camera.aspect = w / H
    if (this.still) { this.goal(true); if (this.city.crew) this.draw(this.t, 1, 0.016) }
  }
  private draw(t: number, time: number, dt: number) {
    const [which, p] = this.place(t), c = this.camera, w = this.canvas.clientWidth, h = this.canvas.clientHeight, tall = clamp((1.25 - c.aspect) / 0.75); const walks = which === 3 && tall > 0.5; follow(walks ? this.tour.tall : p.path, t, walks ? 0 : tall, c.position, this.at); const walkX = this.at.x
    if (!this.still) { const k = 1 - Math.exp(-dt * 3); this.look.x += (this.hand.x - this.look.x) * k; this.look.y += (this.hand.y - this.look.y) * k; const d = c.position.distanceTo(this.at), free = 1 - Math.max(...CUTS.map((q) => during(q - 0.45, q - 0.15, q + 0.15, q + 0.4, t))), sway = d * 0.05 * free, side = new Vector3().subVectors(this.at, c.position).cross(c.up).normalize(); c.position.addScaledVector(side, this.look.x * sway * 1.6 + Math.sin(time * 0.31) * d * 0.004 * free); c.position.y += -this.look.y * sway + Math.sin(time * 0.43) * d * 0.003 * free }
    const d = c.position.distanceTo(this.at); c.fov = 34 + tall * 8; c.near = Math.min(p.near, d * 0.1); c.far = p.far; c.up.set(0, 1, 0); c.lookAt(this.at)
    // The words sit low on the left, so the picture leans the other way. On a phone they sit underneath.
    const lean = Math.max(...CUTS.map((q) => during(q - 0.5, q - 0.12, q + 0.12, q + 0.5, t))), k = 1 - lean; const over = smooth(END + 0.02, 23, t); c.setViewOffset(w, h, -w * (0.075 + over * 0.12) * (1 - tall) * k, h * ((which === 3 ? 0.225 : 0.13) * tall + 0.03 * (1 - tall)) * k, w, h); c.updateProjectionMatrix(); c.updateMatrixWorld()
    const u = this.ratio * h / (2 * Math.tan((c.fov * Math.PI) / 360)); if (which === 0) { this.room.u.ratio.value = u; this.room.update(t, time, dt) } else if (which === 3) this.tour.update(t, time, dt, u, walkX, tall); else if (which === 1) this.board.update(t, time, dt); else this.city.update(t, time, dt)
    const cut = Math.max(...CUTS.map((q) => during(q - 0.13, q - 0.015, q + 0.015, q + 0.16, t))), gust = Math.max(...CUTS.map((q) => during(q - 0.3, q - 0.05, q + 0.05, q + 0.34, t))), r = this.rush[which]; r.u.time.value = this.still ? 0 : t * 2.2 + time * 0.12; r.u.gain.value = gust; r.points.visible = gust > 0.001; r.u.ratio.value = this.ratio; r.u.dir.value = t > 11 && t < 12 ? -1 : 1
    this.lens.render(this.renderer, p.scene, c, { focus: d, wide: p.wide * (1 - cut), veil: over * 0.93 * (1 - tall), low: Math.max(0.86 * k, over * tall), time: this.still ? 0 : time, lit: true, fade: Math.max(cut * 0.94, over * 0.88 * tall), tint: this.tint })
    // Keep the other two places at hand, so arriving in one never has to wait for it.
    if (!this.still && time - this.warmed > 0.3) { this.warmed = time; const q = CUTS.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a)); if (Math.abs(q - t) < 0.9) { const other = this.place(t < q ? q + 0.001 : q - 0.001)[1].scene; const a = this.renderer.shadowMap.autoUpdate; this.renderer.shadowMap.autoUpdate = false; this.lens.warm(this.renderer, other, c); this.renderer.shadowMap.autoUpdate = a } }
    const s = stateAt(t), name = s < 0 || t > END ? '' : t > CUTS[3] ? (t > WALK + 0.5 ? CHAPTERS[Math.round(t - WALK)] ?? '' : 'The walk through') : STATES[s].name, bad = t > FAIL && t < 9.12, key = name + bad; if (key !== this.told) { this.told = key; this.onstate?.(name, bad) }
  }
  /** Go straight to another part of the page, without racing through everything in between. */
  hop() { this.t = this.goal(true) }
  /** What is under the pointer and can be pressed. */
  under(x: number, y: number) {
    const [which] = this.place(this.t); if (which !== 3) return null; const stop = this.tour.stops[this.tour.at(this.t)]; if (!stop.hits.length) return null
    this.ray.setFromCamera(new Vector2((x / this.canvas.clientWidth) * 2 - 1, 1 - (y / this.canvas.clientHeight) * 2), this.camera); for (const h of stop.hits) { const f = this.ray.intersectObject(h.on, true)[0]; if (f) return () => { h.run(f.uv?.x ?? 0.5, f.uv?.y ?? 0.5); this.redraw() } } return null
  }
  private ray = new Raycaster()
  /** With motion turned off nothing is drawn until something changes. */
  redraw() { if (this.still) for (let i = 0; i < 2; i++) this.draw(this.t, 1, 0.016) }
  /** One step of the game alone, for people who have motion turned off. */
  tick(dt: number) { this.draw(this.t, 1, dt) }
}
export const CHAPTERS = ['', 'Kural', 'Routing', 'Crew', 'Pilot', 'Inai', 'Verify', 'Teach', 'Your data', 'Upcoming']
/** With motion turned off, each part of the text gets one well chosen moment. */
const STILL: Record<number, number> = { 1: 1.3, 3: 3.05, 4: 4.05, 5: 5.2, 6: 6.2, 8: 8.1, 9: 9, 10: 10.2 }
