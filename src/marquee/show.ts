import { Color, NoToneMapping, PCFShadowMap, PerspectiveCamera, Vector3, type WebGLRenderer, type Texture } from 'three'
import { Lens } from '../three/film'
import { studio } from '../three/stage'
import { begin, probe, settle, sure } from '../three/sure'
import { clamp, during, follow, smooth } from '../thozha/kit'
import { Hall, HOT, label, type Told } from './hall'
import { Street } from './street'

/** The doors: outside before this, inside after. */
const DOORS = 1.62, FACTS = 8, WHERE = ['', 'Opening night', 'Hall 1', 'Seat F7', 'Seat F7', 'Hall 1', 'Full house', '', ''], HOLD = 300, MOST = 6

/** A small box office for this page: hold, pay, and pay again without buying twice. */
export class Booth {
  seats: number[] = []; paid = false; again = false; ends = 0; onchange?: () => void
  constructor(private hall: Hall, private now: () => number) {}
  get left() { return Math.max(0, Math.ceil((this.ends - Date.now()) / 1000)) }
  get names() { return this.seats.map(label).join(', ') }
  toggle(i: number) {
    if (i < 0 || i > 95) return; if (this.paid) this.clear(); const k = this.seats.indexOf(i); if (k >= 0) this.seats.splice(k, 1); else { if (this.seats.length === MOST) return; if (!this.seats.length) this.ends = Date.now() + HOLD * 1000; this.seats.push(i); this.seats.sort((a, b) => a - b) } this.mark()
  }
  pay() { if (!this.seats.length) return; if (this.paid) this.again = true; else { this.paid = true; this.hall.print(this.seats) } this.hall.hand(this.now()); this.mark() }
  clear() { this.seats = []; this.paid = this.again = false; this.hall.hand(-9); this.mark() }
  tick() { if (this.seats.length && !this.paid && !this.left) this.clear() }
  private mark() { this.hall.mood.fill(0); for (const i of this.seats) this.hall.mood[i] = 1; this.onchange?.() }
}

/** Opening night, from the pavement to the last seat. The page scrolls normally; how far it has come is the time in the film. */
export class Show {
  renderer: WebGLRenderer; camera = new PerspectiveCamera(34, 1, 0.05, 60); street!: Street; hall!: Hall; booth!: Booth; t = 0; ratio: number; worst = 0; onwhere?: (text: string) => void; onrefused?: (n: number) => void
  private lens: Lens; private env: Texture; private at = new Vector3(); private best: number; private box = ''; private last = 0; private clock = 0; private warmed = 0; private marks: { y: number; t: number }[] = []; private touchy = matchMedia('(pointer: coarse)').matches; private hand = { x: 0, y: 0 }; private look = { x: 0, y: 0 }; private tint = new Color('#0b0706'); private told = '?'; private storm = false; private count = -1
  constructor(private canvas: HTMLCanvasElement, private still: boolean) {
    const r = (this.renderer = begin(canvas)); r.toneMapping = NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap
    this.best = this.ratio = Math.min(devicePixelRatio, 2); this.lens = new Lens(this.touchy ? 14 : 30); this.env = studio(r); new ResizeObserver(() => this.measure()).observe(document.body); addEventListener('resize', () => this.measure())
    if (!still) addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.hand = { x: e.clientX / innerWidth - 0.5, y: e.clientY / innerHeight - 0.5 } }, { passive: true })
  }
  async prepare(step: (k: number) => void) {
    const breathe = () => new Promise((r) => setTimeout(r)); this.street = new Street(this.env, innerWidth < 760); step(0.15); await breathe(); this.hall = new Hall(this.env); this.booth = new Booth(this.hall, () => this.clock); step(0.3); await breathe(); this.box = ''; this.measure()
    const shots = [0, 0.5, 1, 1.4, 1.7, 2, 2.4, 3, 3.5, 4, 4.5, 5, 5.6, 6, 6.6, 7, 7.7, 8]; if (!this.still) probe(this.best, 0.6, () => { this.draw(1, 0, 0.016); this.finish() }); for (const [i, t] of shots.entries()) { this.draw(t, i, 0.016); this.finish(); step(0.3 + (0.55 * (i + 1)) / shots.length); await breathe() }
    if (!this.still) {
      const hz = await new Promise<number>((done) => { const a: number[] = []; let p = 0; const f = (n: number) => { if (p) a.push(n - p); p = n; if (a.length < 12) requestAnimationFrame(f); else done(a.sort((x, y) => x - y)[6]) }; requestAnimationFrame(f); setTimeout(() => done(16.7), 1500) }), budget = this.touchy ? 12 : hz < 10 ? 6.8 : 9.5
      const cost = (t: number) => { this.draw(t, 1, 0.016); this.finish(); const a = performance.now(); for (let i = 0; i < 3; i++) this.draw(t, 1 + i * 0.016, 0.016); this.finish(); return (performance.now() - a) / 3 }
      for (const t of [0, 1, 2, 3, 4, 5, 6]) { this.worst = Math.max(this.worst, Math.min(cost(t), cost(t))); await breathe() }
      if (this.worst > budget) { this.ratio = settle(this.best, this.worst, budget, 0.6); this.measure() }
    }
    this.goal(true); this.draw(this.t, 0, 0); this.finish(); sure(this.renderer); step(1)
  }
  private finish() { const gl = this.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)) }
  start() {
    this.goal(true); this.told = '?'; if (this.still) { addEventListener('scroll', () => { const was = this.t; this.goal(true); if (this.t !== was) this.redraw() }, { passive: true }); setInterval(() => { this.booth.tick(); if (this.booth.seats.length && !this.booth.paid) this.redraw() }, 1000); this.redraw(); return }
    this.renderer.setAnimationLoop((n) => { const dt = Math.min(0.05, (n - (this.last || n)) / 1000); this.last = n; const to = this.goal(false); this.t += (to - this.t) * (1 - Math.exp(-dt * 6.5)); if (Math.abs(to - this.t) < 0.0004) this.t = to; this.draw(this.t, n / 1000, dt) })
  }
  private goal(set: boolean) {
    const m = this.marks, y = scrollY; let v = m[0]?.t ?? 0; for (let i = 0; i < m.length - 1; i++) if (y >= m[i].y) v = m[i].t + clamp((y - m[i].y) / Math.max(1, m[i + 1].y - m[i].y)) * (m[i + 1].t - m[i].t)
    if (this.still) v = Math.round(v); if (set) this.t = v; return v
  }
  measure() {
    const h = innerHeight, max = Math.max(1, document.documentElement.scrollHeight - h)
    this.marks = [...document.querySelectorAll<HTMLElement>('[data-t]')].map((e) => { const r = e.getBoundingClientRect(); return { y: clamp(r.top + scrollY + (r.height - h) / 2, 0, max), t: Number(e.dataset.t) } }); if (this.marks[0]) this.marks[0].y = 0; if (!this.hall) return
    const w = this.canvas.clientWidth, H = this.canvas.clientHeight, box = [this.ratio, w, H].join(); if (box === this.box) return; this.box = box
    this.renderer.setPixelRatio(this.best); this.renderer.setSize(w, H, false); this.lens.size(Math.round(w * this.ratio), Math.round(H * this.ratio), 16, 16); this.street.road.size(Math.round(w * this.ratio), Math.round(H * this.ratio)); this.camera.aspect = w / H; if (this.still) this.redraw()
  }
  /** How many have been turned away so far. */
  get refused() { return this.still ? 1999 : Math.round(clamp((this.hall.run - 1.2) / 1.7) * 1999) }
  /** Sends the two thousand requests again. */
  again() { this.hall.run = 0 }
  private screen(t: number): Told {
    const b = this.booth; return t > 4.45 && t < 5.5 ? { kind: 'book', seats: [...b.seats], left: b.paid ? 0 : b.left, paid: b.paid } : t >= 5.5 && t < 6.5 ? { kind: 'load' } : { kind: 'title' }
  }
  private draw(t: number, time: number, dt: number) {
    this.clock = time; const out = t < DOORS, p = out ? this.street : this.hall, c = this.camera, w = this.canvas.clientWidth, h = this.canvas.clientHeight, tall = clamp((1.25 - c.aspect) / 0.75), near = (a: number, b: number, d: number, e: number) => during(DOORS - a, DOORS - b, DOORS + d, DOORS + e, t); follow(out && tall > 0.4 ? this.street.phone : p.path, t, tall, c.position, this.at); if (!out) this.at.x += 0.9 * tall * during(5.4, 5.9, 6.2, 6.7, t)
    if (!this.still) { const k = 1 - Math.exp(-dt * 3); this.look.x += (this.hand.x - this.look.x) * k; this.look.y += (this.hand.y - this.look.y) * k; const d = Math.min(20, c.position.distanceTo(this.at)), free = 1 - near(0.4, 0.15, 0.1, 0.3), sway = d * 0.04 * free, side = new Vector3().subVectors(this.at, c.position).cross(c.up).normalize(); c.position.addScaledVector(side, this.look.x * sway * 1.5 + Math.sin(time * 0.31) * d * 0.004 * free); c.position.y += -this.look.y * sway * 0.8 + Math.sin(time * 0.43) * d * 0.003 * free }
    const d = c.position.distanceTo(this.at); c.fov = 36 + tall * 10; c.near = out ? 0.2 : 0.08; c.far = out ? 220 : 45; c.up.set(0, 1, 0); c.lookAt(this.at)
    const over = smooth(7.1, FACTS, t), k = 1 - near(0.4, 0.1, 0.08, 0.3); c.setViewOffset(w, h, -w * (0.085 + over * 0.1) * (1 - tall) * k, h * (0.15 * tall + 0.025 * (1 - tall)) * k, w, h); c.updateProjectionMatrix(); c.updateMatrixWorld()
    const u = (this.ratio * h) / (2 * Math.tan((c.fov * Math.PI) / 360)), storm = t > 2.62 && t < 3.5; if (storm && !this.storm) this.hall.run = 0; this.storm = storm; if (storm && this.count !== this.refused) this.onrefused?.((this.count = this.refused))
    if (out) { this.street.update(t, time, u); this.street.road.render(this.renderer, p.scene, c, this.at) } else { this.booth.tick(); this.hall.tell(this.screen(t)); this.hall.update(t, time, dt, u, c, this.still, tall) }
    const cut = near(0.13, 0.015, 0.015, 0.14); this.lens.render(this.renderer, p.scene, c, { focus: d, wide: (out ? 7 : t > 4.5 && t < 5.5 ? 9 : 3.2) * (1 - cut), veil: over * 0.93 * (1 - tall), low: Math.max(0.8 * k, over * tall), time: this.still ? 0 : time, lit: true, fade: Math.max(cut * 0.96, over * 0.96 * tall), tint: this.tint })
    // The other side of the doors is kept at hand, so walking in never has to wait for it.
    if (!this.still && time - this.warmed > 0.3 && Math.abs(DOORS - t) < 0.9) { this.warmed = time; this.lens.warm(this.renderer, (out ? this.hall : this.street).scene, c) }
    const now = WHERE[Math.round(t)] ?? ''; if (now !== this.told) { this.told = now; this.onwhere?.(now) }
  }
  /** Which seat is under a place on the page. */
  under(x: number, y: number) { return this.hall.pick((x / this.canvas.clientWidth) * 2 - 1, 1 - (y / this.canvas.clientHeight) * 2, this.camera) }
  hop() { this.t = this.goal(true); this.redraw() }
  /** With motion turned off nothing is drawn until something changes. */
  redraw() { if (this.still) for (let i = 0; i < 2; i++) this.draw(this.t, 3.6, 0.016) }
}
export { HOT, label }
