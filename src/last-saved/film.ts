import { Color, HalfFloatType, NoToneMapping, PCFShadowMap, PerspectiveCamera, SRGBColorSpace, TextureLoader, Vector3, type WebGLRenderer, WebGLRenderTarget, type Scene, type Texture } from 'three'
import { Lens } from '../three/film'
import { studio } from '../three/stage'
import { begin, probe, settle, sure } from '../three/sure'
import { clamp, during, follow, smooth, type Key } from '../thozha/kit'
import { Flat } from './flat'
import { Harbour, WINDOW } from './harbour'
import { Screen } from './screen'

/** Through the window, into the screen, and out again. */
const CUTS = [2.5, 4.5, 6.5], ART = ['desk', 'logon', 'wall', 'scene', 'icons', 'poster', 'task', 'notepad', 'messenger', 'net', 'files', 'cmd', 'faces'], FACTS = 9
/** When each part happens, in the story's own time. */
const WHEN = ['', '11 December, 00:05', '18 December', '24 December, 23:12', '19 December, 02:14', '', '', '', '']
const STILL: Record<number, number> = { 2: 2.05, 4: 4.1, 5: 5.2, 7: 7.2 }

/** The case, from the fire to the laptop. The page scrolls normally; how far it has come is the time in the film. */
export class Case {
  renderer: WebGLRenderer; camera = new PerspectiveCamera(34, 1, 0.05, 60); harbour!: Harbour; flat!: Flat; screen!: Screen; t = 0; ratio: number; worst = 0; onwhen?: (text: string) => void
  private lens: Lens; private env: Texture; private at = new Vector3(); private best: number; private fine: number; private box = ''; private last = 0; private warmed = 0; private marks: { y: number; t: number }[] = []; private touchy = matchMedia('(pointer: coarse)').matches; private hand = { x: 0, y: 0 }; private look = { x: 0, y: 0 }; private tint = new Color('#05070c'); private told = '?'; private view = new WebGLRenderTarget(1024, 690, { type: HalfFloatType })
  constructor(private canvas: HTMLCanvasElement, private still: boolean) {
    const r = (this.renderer = begin(canvas)); r.toneMapping = NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap
    this.fine = this.best = this.ratio = Math.min(devicePixelRatio, 2); this.lens = new Lens(this.touchy ? 14 : 30); this.env = studio(r); new ResizeObserver(() => this.measure()).observe(document.body); addEventListener('resize', () => this.measure())
    if (!still) addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.hand = { x: e.clientX / innerWidth - 0.5, y: e.clientY / innerHeight - 0.5 } }, { passive: true })
  }
  private place(t: number): { scene: Scene; path: Key[]; near: number; far: number; wide: number; i: number } {
    if (t < CUTS[0]) return { i: 0, scene: this.harbour.scene, path: this.harbour.path, near: 0.4, far: 900, wide: 1.5 }
    if (t >= CUTS[1] && t < CUTS[2]) return { i: 2, scene: this.screen.scene, path: this.screen.path, near: 0.5, far: 200, wide: 3 }
    return { i: 1, scene: this.flat.scene, path: t < CUTS[1] ? this.flat.inPath : this.flat.outPath, near: 0.03, far: 20, wide: t > 6.6 && t < 7.8 ? 1.5 : 5 }
  }
  async prepare(base: string, step: (k: number) => void) {
    const breathe = () => new Promise((r) => setTimeout(r)), r = this.renderer, load = new TextureLoader(), art: Record<string, Texture> = {}
    await Promise.all(ART.map(async (n) => { const t = (art[n] = await load.loadAsync(`${base}case/${n}.webp`)); t.colorSpace = SRGBColorSpace; t.anisotropy = 8 })); step(0.15); await breathe()
    this.harbour = new Harbour(this.env, innerWidth < 760); await breathe(); this.screen = new Screen(art); this.flat = new Flat(this.env, art, this.view.texture); step(0.3); await breathe(); this.box = ''; this.measure()
    // What her window looks out on is the harbour itself, seen from there.
    const c = new PerspectiveCamera(44, 1024 / 690, 0.5, 900); c.position.copy(WINDOW).setX(79); this.at.set(20, 9, -34); c.lookAt(this.at); c.updateMatrixWorld(); this.harbour.update(2.3, 4, 600, c.position); this.harbour.water.render(r, this.harbour.scene, c, this.at); r.setRenderTarget(this.view); r.clear(); r.render(this.harbour.scene, c); r.setRenderTarget(null); step(0.4); await breathe()
    const shots = [0, 0.6, 1, 1.5, 2, 2.4, 2.6, 3, 3.6, 4.2, 4.7, 5, 5.7, 6, 6.6, 7, 7.7, 8]; if (!this.still) probe(this.best, 0.6, () => { this.draw(1, 0, 0.016); this.finish() }); for (const [i, t] of shots.entries()) { this.draw(t, i, 0.016); this.finish(); step(0.4 + (0.45 * (i + 1)) / shots.length); await breathe() }
    if (!this.still) {
      const hz = await new Promise<number>((done) => { const a: number[] = []; let p = 0; const f = (n: number) => { if (p) a.push(n - p); p = n; if (a.length < 12) requestAnimationFrame(f); else done(a.sort((x, y) => x - y)[6]) }; requestAnimationFrame(f); setTimeout(() => done(16.7), 1500) }), budget = this.touchy ? 12 : hz < 10 ? 6.8 : 9.5
      const cost = (t: number) => { this.draw(t, 1, 0.016); this.finish(); const a = performance.now(); for (let i = 0; i < 3; i++) this.draw(t, 1 + i * 0.016, 0.016); this.finish(); return (performance.now() - a) / 3 }
      for (const t of [0, 1, 2, 3, 5, 7]) { this.worst = Math.max(this.worst, Math.min(cost(t), cost(t))); await breathe() }
      if (this.worst > budget) { this.ratio = settle(this.best, this.worst, budget, 0.6); this.measure() }
    }
    this.flat.found.fill(false); this.goal(true); this.draw(this.t, 0, 0); this.finish(); sure(this.renderer); step(1)
  }
  private finish() { const gl = this.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)) }
  start() {
    this.goal(true); this.told = '?'; if (this.still) { addEventListener('scroll', () => { const was = this.t; this.goal(true); if (this.t !== was) this.redraw() }, { passive: true }); this.redraw(); return }
    this.renderer.setAnimationLoop((n) => { const dt = Math.min(0.05, (n - (this.last || n)) / 1000); this.last = n; const to = this.goal(false); this.t += (to - this.t) * (1 - Math.exp(-dt * 6.5)); if (Math.abs(to - this.t) < 0.0004) this.t = to; this.draw(this.t, n / 1000, dt) })
  }
  private goal(set: boolean) {
    const m = this.marks, y = scrollY; let v = m[0]?.t ?? 0; for (let i = 0; i < m.length - 1; i++) if (y >= m[i].y) v = m[i].t + clamp((y - m[i].y) / Math.max(1, m[i + 1].y - m[i].y)) * (m[i + 1].t - m[i].t)
    if (this.still) v = STILL[Math.round(v)] ?? Math.round(v); if (set) this.t = v; return v
  }
  measure() {
    const h = innerHeight, max = Math.max(1, document.documentElement.scrollHeight - h)
    this.marks = [...document.querySelectorAll<HTMLElement>('[data-t]')].map((e) => { const r = e.getBoundingClientRect(); return { y: clamp(r.top + scrollY + (r.height - h) / 2, 0, max), t: Number(e.dataset.t) } }); if (this.marks[0]) this.marks[0].y = 0; if (!this.harbour) return
    const w = this.canvas.clientWidth, H = this.canvas.clientHeight, box = [this.ratio, w, H].join(); if (box === this.box) return; this.box = box
    this.renderer.setPixelRatio(this.fine); this.renderer.setSize(w, H, false); this.lens.size(Math.round(w * this.ratio), Math.round(H * this.ratio), 16, 16); this.harbour.water.size(Math.round(w * this.ratio), Math.round(H * this.ratio)); this.camera.aspect = w / H; if (this.still && this.flat) this.redraw()
  }
  private draw(t: number, time: number, dt: number) {
    const p = this.place(t), c = this.camera, w = this.canvas.clientWidth, h = this.canvas.clientHeight, tall = clamp((1.25 - c.aspect) / 0.75), near = (a: number, b: number, d: number, e: number) => Math.max(...CUTS.map((q) => during(q - a, q - b, q + d, q + e, t))); follow(p.path, t, tall, c.position, this.at); if (p.i === 1) { const mid = 0.17 * tall * during(6.6, 6.95, 7.55, 7.8, t); this.at.z += mid; c.position.z += mid }
    if (!this.still) { const k = 1 - Math.exp(-dt * 3); this.look.x += (this.hand.x - this.look.x) * k; this.look.y += (this.hand.y - this.look.y) * k; const d = Math.min(30, c.position.distanceTo(this.at)), free = 1 - near(0.45, 0.15, 0.15, 0.4), sway = d * 0.045 * free, side = new Vector3().subVectors(this.at, c.position).cross(c.up).normalize(); c.position.addScaledVector(side, this.look.x * sway * 1.5 + Math.sin(time * 0.31) * d * 0.004 * free); c.position.y += -this.look.y * sway * 0.8 + Math.sin(time * 0.43) * d * 0.003 * free }
    const d = c.position.distanceTo(this.at); c.fov = 34 + tall * 8; c.near = p.near; c.far = p.far; c.up.set(0, 1, 0); c.lookAt(this.at)
    const over = smooth(8.05, FACTS, t), k = 1 - near(0.5, 0.12, 0.12, 0.5); c.setViewOffset(w, h, -w * (0.085 + over * 0.10) * (1 - tall) * k, h * (0.15 * tall + 0.025 * (1 - tall)) * k, w, h); c.updateProjectionMatrix(); c.updateMatrixWorld()
    const u = (this.ratio * h) / (2 * Math.tan((c.fov * Math.PI) / 360)); if (p.i === 0) { this.harbour.update(t, time, u, c.position); this.harbour.water.render(this.renderer, p.scene, c, this.at) } else if (p.i === 1) this.flat.update(t, time, dt, c.position, this.still); else this.screen.update(t, time, dt, tall, this.still)
    const cut = near(0.13, 0.015, 0.015, 0.16); this.lens.render(this.renderer, p.scene, c, { focus: d, wide: p.wide * (1 - cut), veil: over * 0.93 * (1 - tall), low: Math.max(0.8 * k, over * tall), time: this.still ? 0 : time, lit: true, fade: Math.max(cut * 0.96, over * 0.975 * tall), tint: this.tint })
    // The next place is kept at hand, so arriving there never has to wait for it.
    if (!this.still && time - this.warmed > 0.3) { this.warmed = time; const q = CUTS.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a)); if (Math.abs(q - t) < 0.9) { const a = this.renderer.shadowMap.autoUpdate; this.renderer.shadowMap.autoUpdate = false; this.lens.warm(this.renderer, this.place(t < q ? q + 0.001 : q - 0.001).scene, c); this.renderer.shadowMap.autoUpdate = a } }
    const now = WHEN[Math.round(t)] ?? ''; if (now !== this.told) { this.told = now; this.onwhen?.(now) }
  }
  /** Clip space for a place on the page. */
  clip(x: number, y: number): [number, number] { return [(x / this.canvas.clientWidth) * 2 - 1, 1 - (y / this.canvas.clientHeight) * 2] }
  hop() { this.t = this.goal(true); this.redraw() }
  /** With motion turned off nothing is drawn until something changes. */
  redraw() { if (this.still) for (let i = 0; i < 2; i++) this.draw(this.t, 3.6, 0.016) }
}
