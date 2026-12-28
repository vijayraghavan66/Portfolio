import { AmbientLight, BackSide, Color, DirectionalLight, Fog, Mesh, MeshBasicMaterial, MeshStandardMaterial, NoToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Raycaster, Scene, SphereGeometry, SpotLight, Vector2, Vector3, type Texture, type WebGLRenderer } from 'three'
import { Floor, Lens } from './film'
import { mix, pose, type Pose } from './poses'
import { begin, probe, settle, sure } from './sure'
import { Portrait, type Place } from './portrait'
import { World } from './world'
import { D, H, W, makeServer, type Server } from './server'

export { KINDS } from './world'

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const LONG = Math.tan((13.5 * Math.PI) / 180) / Math.tan((9 * Math.PI) / 180) // distances were set for a 27 degree lens; this one is longer and flatter
type Stop = { from: number; to: number; pose: Pose }

/** One server, one fixed canvas. The page scrolls normally and the scroll position picks the pose. */
export class Stage {
  renderer: WebGLRenderer; scene = new Scene(); camera = new PerspectiveCamera(18, 1, 0.2, 80); server: Server
  power = 0; on = false; cur!: Pose; ratio: number; ready = 0; hover = -1; shown = -1
  private best = 2; private idle = 0; /** Pixels per point for the dots, which stay sharp whatever the machine costs. */ private fine = 2; private cast = ''; private box = ''; onframe?: (s: Stage) => void
  private stops: Stop[] = []; private last = 0; private slow = 0; private dirty = true
  private floor = new Floor(-H / 2 - 0.004); private lens: Lens; private at = new Vector3(); private beat = 0; private key: SpotLight; private rim: DirectionalLight; private fill = new AmbientLight('#eef2f7', 0.1); private shiny: MeshStandardMaterial[] = []
  portrait: Portrait | null = null; world: World; private hand = { x: 0, y: 0, on: false }
  private look = { x: 0, y: 0 }; private turn = 0; private spin = 0; private drag: { x: number } | null = null
  private touchy = matchMedia('(pointer: coarse)').matches; private press = 0; private pick = new Raycaster()

  constructor(private canvas: HTMLCanvasElement, titles: string[], private still: boolean, private kinds: number[] = []) {
    const r = (this.renderer = begin(canvas))
    r.toneMapping = NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; r.shadowMap.autoUpdate = false; this.scene.background = new Color('#070605'); this.scene.fog = new Fog('#070605', 13, 30)
    this.fine = Math.min(devicePixelRatio, this.touchy ? 2.5 : 2); this.ratio = Math.min(devicePixelRatio, 2); this.best = this.ratio; this.lens = new Lens(matchMedia('(pointer: coarse)').matches ? 14 : 30)
    this.server = makeServer(studio(r), titles)
    this.world = new World(innerWidth < 760); this.scene.add(this.server.root, this.fill, this.world.points); this.camera.layers.enable(1)
    this.server.root.traverse((o) => { const m = (o as Mesh).material as MeshStandardMaterial | undefined; if (m?.envMap && !this.shiny.includes(m)) this.shiny.push(m) })
    const key = (this.key = new SpotLight('#f7f8fa', 0, 40, 0.42, 1, 1.2)); key.position.set(-5, 9, 6.5); key.castShadow = true
    key.shadow.mapSize.setScalar(this.touchy ? 2048 : 4096); key.shadow.camera.near = 4; key.shadow.camera.far = 24; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 3
    this.rim = new DirectionalLight('#e6ecf5', 0); this.rim.position.set(6, 2.2, -7)
    this.scene.add(key, key.target, this.rim, this.floor.mesh)
    this.measure(); this.cur = this.goal(); if (!still) { if (this.cur.alive) this.cur = { ...this.cur, az: this.cur.az - 34, el: 2, d: this.cur.d * 0.72 } }
    new ResizeObserver(() => this.measure()).observe(document.body); addEventListener('resize', () => this.measure())
    this.listen()
  }
  /** Everything slow happens here, before the page opens: the dots, the shaders, and one real frame of every shot, so nothing is met for the first time in the middle of a scroll. */
  async prepare(base: string, step: (done: number) => void) {
    const breathe = () => new Promise((r) => setTimeout(r)), r = this.renderer, figure = this.kinds.includes(0) ? this.world.load(`${base}thozha.bin`).catch(() => {}) : null
    if (document.querySelector('[data-pose=hero]')) {
      const s = this.server; this.portrait = await Portrait.load(base, this.fine, innerWidth < 760, s.root, [s.shell, s.lid, s.button, ...s.drives.map((d) => d.o)], new Vector3(W / 2, H / 2, D / 2))
      s.root.add(this.portrait.group)
      if (!this.still && scrollY < 40) this.portrait.write([...document.querySelectorAll<HTMLElement>('h1.name i')], innerWidth, innerHeight, this.fine)
    }
    await figure
    step(0.4); await breathe()
    r.setRenderTarget(this.lens.target); const built = r.compileAsync(this.scene, this.camera); r.setRenderTarget(null); await built; step(0.65)
    const phone = innerWidth < 760, now = this.cur, shots = [...new Set(this.stops.map((s) => s.pose))], all: Pose[] = []
    shots.forEach((s, i) => { all.push(s); if (shots[i + 1]) all.push(mix(s, shots[i + 1], 0.5)) }); if (document.querySelector('#case')) all.push(pose('open-0', phone), pose('open-4', phone))
    this.power = 1; let worst = 0
    if (document.querySelector('#case, [data-bay]')) { this.world.enter(0, true); this.draw(0.016, 0); this.finish(); this.world.leave(true) }
    if (!this.still) probe(this.best, this.touchy ? 0.7 : 0.6, () => { this.cur = all[Math.min(2, all.length - 1)]; this.draw(0.016, 0); this.finish() })
    for (const [i, s] of all.entries()) { this.cur = s; this.draw(0.016, i); this.finish(); step(0.65 + (0.3 * (i + 1)) / all.length); await breathe() }
    // Then see how fast this device really is, and settle on a size it can hold everywhere. Changing it later would itself be a stutter.
    if (!this.still) {
      const hz = await refresh(), budget = this.touchy ? 12 : hz < 10 ? 6.8 : 9 /* a phone's chip idles low while it loads, so it is faster than it looks here */; this.tick = this.touchy ? Math.max(hz, 16.7) : hz
      const cost = (s: Pose) => { this.cur = s; this.draw(0.016, 1); this.finish(); const a = performance.now(); for (let i = 0; i < 2; i++) this.draw(0.016, 1 + i * 0.016); this.finish(); return (performance.now() - a) / 2 }
      const heavy = shots.filter((s) => s.alive && s.sy < 1).map((s) => [cost(s), s] as const).sort((a, b) => b[0] - a[0]).slice(0, 3); await breathe()
      worst = Math.max(...heavy.map(([, s]) => Math.min(cost(s), cost(s)))); 
      if (worst > budget) { this.ratio = settle(this.best, worst, budget, this.touchy ? 0.7 : hz < 10 ? 0.75 : 0.6); this.measure(); this.cur = heavy[0][1]; this.draw(0.016, 1); this.finish() }
    }
    this.power = 0; this.cur = now; this.portrait?.reset(); this.world.leave(true); if (this.shown >= 0) this.world.enter(this.kinds[this.shown] ?? 0, this.still); this.draw(0, 0); this.finish(); this.worst = worst; sure(r); step(1)
  }
  /** The opening. */
  play() { this.portrait?.play(); const go = () => this.portrait?.hurry(); for (const e of ['wheel', 'touchmove', 'pointerdown', 'keydown']) addEventListener(e, go, { passive: true, once: true }) }
  worst = 0; private tick = 16.7
  /** Waits until the graphics card has really drawn what it was given. */
  private finish() { const gl = this.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)) }
  start() {
    this.measure(); if (this.still) { this.setPower(true); this.power = 1; const go = () => { this.cur = this.goal(); this.draw(0) }; addEventListener('scroll', go, { passive: true }); go(); return }
    this.renderer.setAnimationLoop((t) => this.frame(t)); setTimeout(() => this.setPower(true), 700)
  }
  /** Where one of the exploded parts is on screen, in pixels. */
  where(key: string) { const v = this.server.root.localToWorld(this.server.pin(key)).project(this.camera); return { x: ((v.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - v.y) / 2) * this.canvas.clientHeight } }
  /** Sends a surge of traffic through the board. */
  request() { this.beat = 1 }
  setPower(on: boolean) {
    this.on = on; this.press = 1; document.documentElement.classList.toggle('off', !on)
    dispatchEvent(new CustomEvent('power', { detail: on })); if (this.still) { this.power = +on; this.draw(0) }
  }

  // ---- page position to pose
  private measure() {
    const w = innerWidth, h = innerHeight, max = Math.max(1, document.documentElement.scrollHeight - h), phone = w < 760
    this.stops = [...document.querySelectorAll<HTMLElement>('[data-pose]')].map((e) => {
      const r = e.getBoundingClientRect(), top = r.top + scrollY, mid = top + r.height / 2 - h / 2, half = Math.max(0, (r.height - h) / 2)
      return { from: clamp(mid - half, 0, max), to: clamp(mid + half, 0, max), pose: pose(e.dataset.pose!, phone) }
    })
    // Resizing throws every picture away, so only do it when the size has really changed.
    const box = [this.ratio, this.fine, this.canvas.clientWidth, this.canvas.clientHeight].join(); if (box === this.box) return; this.box = box
    this.renderer.setPixelRatio(this.fine); this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight, false)
    const px = Math.round(this.canvas.clientWidth * this.ratio), py = Math.round(this.canvas.clientHeight * this.ratio); this.lens.size(px, py, Math.round(this.canvas.clientWidth * this.fine), Math.round(this.canvas.clientHeight * this.fine)); this.floor.size(px, py); this.camera.aspect = this.canvas.clientWidth / this.canvas.clientHeight; this.dirty = true
    if (this.still && this.cur) { this.cur = this.goal(); this.draw(0) }
  }
  /** Where the portrait stands on screen: `y` is the height of the eyes. */
  private place(): Place {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight
    const face = Math.min(w * 1.8, h * 0.83)
    return w < 760 ? { x: w * 0.5, y: Math.max(h * 0.5, 230 + face * 0.25) /* the hair starts under the links, even on a short screen */, size: face, fade: 1 } : { x: w * 0.5, y: innerHeight * 0.075 + Math.min(innerHeight * 1.06, w * 0.8) * 0.254, size: Math.min(innerHeight * 1.06, w * 0.8), fade: 1 }
  }
  private goal(): Pose {
    if (this.shown >= 0) return pose(`open-${this.shown}`, innerWidth < 760)
    const s = this.stops, y = scrollY
    let i = 0; while (i < s.length - 1 && y > s[i].to) { if (y < s[i + 1].from) { const t = (y - s[i].to) / (s[i + 1].from - s[i].to); return this.still ? s[t < 0.5 ? i : i + 1].pose : mix(s[i].pose, s[i + 1].pose, smooth(0.08, 0.92, t)) } i++ }
    return s[i].pose
  }

  // ---- hands
  private ray(e: PointerEvent) { this.pick.setFromCamera(new Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / this.canvas.clientHeight) * 2), this.camera) }
  private under(e: PointerEvent): string | number | null { if (this.cur.alive < 0.6) return null; this.ray(e); const all = this.pick.intersectObjects(this.server.hits, false).map((x) => x.object.userData.what), near = this.cur.d < 4; return (near ? all.find((w) => w === 'ai') : all.find((w) => w !== 'ai')) ?? null }
  /** Pull a drive forward, or -1 for none. */
  reach(i: number) { if (this.hover === i) return; this.hover = i; if (this.still) this.draw(0) }
  /** Fly to one project's drive, or -1 to go back to the page. */
  show(i: number) { if (i >= 0) this.world.enter(this.kinds[i] ?? 0, this.still); else this.world.leave(this.still); this.shown = i; this.hover = -1; this.dirty = true; if (this.still) { this.cur = this.goal(); this.draw(0) } }
  /** How far through a project's story the reader is, 0 to 1. */
  read(p: number) { this.world.read(p, this.still); if (this.still) this.draw(0) }
  /** Shows a line on the server's own front display. */
  tell(line: string) { this.server.readout.set(line); if (this.still) this.draw(0) }
  /** Where the pointer rests on the accelerator, from 0 to 1 across and up, or nothing. On a touch screen a slow point wanders over it. */
  private onDie(t: number) {
    if (this.cur.d > 4 || this.cur.alive < 0.9) return null; if (this.touchy) return { x: 0.5 + Math.sin(t * 0.7) * 0.36, y: 0.5 + Math.sin(t * 0.43 + 1) * 0.38 }
    if (!this.hand.on) return null; this.pick.setFromCamera(new Vector2((this.hand.x / innerWidth) * 2 - 1, 1 - (this.hand.y / this.canvas.clientHeight) * 2), this.camera); return this.pick.intersectObject(this.server.die.mesh, false)[0]?.uv ?? null
  }
  private listen() {
    const free = (e: PointerEvent) => !(e.target as Element).closest?.('a, button, .sheet')
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return
      this.hand = { x: e.clientX, y: e.clientY, on: true }
      this.look = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 }
      if (this.drag) { const dx = (e.clientX - this.drag.x) / innerWidth; this.drag.x = e.clientX; this.turn += dx * 4; this.spin = dx * 60; return }
      const u = free(e) && this.cur.sy < 0.8 ? this.under(e) : null; if (free(e)) dispatchEvent(new CustomEvent('reach', { detail: typeof u === 'number' ? u : -1 })); document.documentElement.dataset.hand = u === null ? '' : u === 'body' ? 'grab' : 'point'
    }, { passive: true })
    let from = 0
    addEventListener('pointerdown', (e) => {
      from = e.clientX; if (this.shown >= 0 && !(e.target as Element).closest?.('a, button')) this.world.touch((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); if (e.button || !free(e) || this.cur.sy > 0.8) return
      if (this.under(e) === 'body' && e.pointerType === 'mouse' && !this.still) { this.drag = { x: e.clientX }; e.preventDefault(); document.documentElement.dataset.hand = 'grabbing' }
    })
    // Acting on click, not on press, means a finger that is scrolling never opens anything.
    addEventListener('click', (e) => {
      if (!e.detail || !free(e as PointerEvent) || this.cur.sy > 0.8 || Math.abs(e.clientX - from) > 6) return
      if (this.cur.go < 0.3) { this.portrait?.touch((e as PointerEvent).clientX, (e as PointerEvent).clientY); return }
      const u = this.under(e as PointerEvent)
      if (u === 'power') this.setPower(!this.on); else if (u === 'ai') { this.server.die.touch(); this.request() }
      else if (typeof u === 'number') dispatchEvent(new CustomEvent('bay', { detail: u }))
      else if (this.shown >= 0) dispatchEvent(new CustomEvent('bay', { detail: -1 }))
    })
    const up = () => { this.drag = null }; addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('blur', up)
    addEventListener('selectstart', (e) => { if (this.drag) e.preventDefault() })
    document.addEventListener('visibilitychange', () => { this.last = 0 })
  }

  // ---- every frame
  private frame(now: number) {
    const ms = this.last ? now - this.last : 16; this.last = now
    const dt = Math.min(ms / 1000, 0.05), g = this.goal()
    this.ready += dt
    const k = 1 - Math.exp(-dt * (this.ready < 2.2 ? 2.6 : 7)); this.cur = mix(this.cur, g, k)
    this.power += ((this.on ? 1 : 0) - this.power) * (1 - Math.exp(-dt * (this.on ? 1.9 : 5)))
    if (!this.drag) { this.spin += (-this.turn * 26 - this.spin * 7) * dt; this.turn += this.spin * dt }
    this.press = Math.max(0, this.press - dt * 3)
    if (this.cur.sy > 1.15 && g.sy > 1.15 && !this.dirty) { this.canvas.style.visibility = 'hidden'; if ((this.idle += dt) > 0.3) { this.idle = 0; this.lens.warm(this.renderer, this.scene, this.camera) } return }
    this.canvas.style.visibility = ''; this.draw(dt, now / 1000)
    // The size was settled while loading. If the device slows down later, a warm phone say, one small step down costs a single frame and stops the rest from dragging.
    this.slow = ms > this.tick * 1.5 && ms < 200 ? this.slow + 1 : Math.max(0, this.slow - 0.25)
    const least = this.best * (this.touchy ? 0.65 : 0.5); if (this.slow > 24 && this.ratio > least) { this.slow = 0; this.ratio = Math.max(least, this.ratio * 0.85); this.measure() }
  }
  private draw(dt: number, t = 0) {
    const wo = this.world, gone = wo.dark, c = gone ? { ...this.cur, alive: this.cur.alive * (1 - gone), d: this.cur.d * (1 - 0.5 * gone), veil: this.cur.veil * (1 - gone) + (this.canvas.clientWidth < 760 ? 0 : 0.96) * gone * wo.reading, low: Math.max(this.cur.low, gone * 0.96) } : this.cur, s = this.server, w = this.canvas.clientWidth, h = this.canvas.clientHeight, cam = this.camera, rad = Math.PI / 180
    this.dirty = false
    // camera
    const a = (c.az + (this.still ? 0 : this.look.x * (c.d < 4 ? 3 : 4) * c.alive)) * rad, e = (c.el - (this.still ? 0 : this.look.y * 1.5)) * rad, close = Math.max(1, Math.pow(1 / cam.aspect, 0.35)), wide = Math.max(1, Math.pow(1.45 / cam.aspect, 0.72)), d = c.d * (close + (wide - close) * smooth(3.4, 5.4, c.d)) * LONG
    cam.position.set(c.x + Math.sin(a) * Math.cos(e) * d, c.y + Math.sin(e) * d, c.z + Math.cos(a) * Math.cos(e) * d); cam.lookAt(c.x, c.y, c.z)
    this.at.set(c.x, c.y, c.z); const fog = this.scene.fog as Fog; const seen = smooth(0.62, 1, c.alive); fog.near = d * 1.05 * seen; fog.far = 0.01 + (d * 1.05 + 15) * seen; /* before its cue the machine is the colour of the dark */ cam.setViewOffset(w, h, -c.sx * w, -c.sy * h, w, h); cam.updateMatrixWorld()
    s.root.rotation.y = this.turn
    // drives, lid, parts, cable
    s.drives.forEach((v, i) => { const want = Math.max(c.bay[i], this.hover === i ? Math.max(c.pull, 0.45) : c.pull > 0.9 && this.hover < 0 && !this.still && Math.floor(t / 1.5) % 6 === i ? 0.3 : 0), o = v.o.userData; o.p = dt ? (o.p ?? 0) + (want - (o.p ?? 0)) * (1 - Math.exp(-dt * 9)) : want; v.o.position.z = v.base.z + o.p * 1.5 })
    const lift = smooth(0, 0.75, c.open); s.lid.position.set(0, H / 2 - 0.012 + lift * 6.2 + smooth(0, 1, c.cap) * 2.5, -lift * 4.2); s.lid.rotation.x = -lift * 0.5; s.lid.traverse((o) => { o.castShadow = c.open < 0.25 && c.cap < 0.3 })
    for (const p of s.parts) { const sink = p.key.startsWith('sink'), ram = p.key.startsWith('ram'); p.o.position.y = p.o.userData.y + p.up * smooth(0.1, 1, Math.max(c.up, sink ? Math.min(1, c.sink) : 0, ram ? c.mem : 0)) + (sink ? Math.max(0, c.sink - 1) * 7 : 0) }
    s.cable.position.z = -5.4 / 2 - 0.06 - (1 - smooth(0.55, 0.97, c.cable)) * 1.5; const plugged = c.cable > 0.93
    const dark = smooth(0.62, 1, c.alive) === 0; this.idle = dark ? this.idle + dt : 0; if (this.idle > 0.3 && !this.still) { this.idle = 0; for (const o of s.root.children) if (o !== this.portrait?.group) o.visible = true; this.lens.warm(this.renderer, this.scene, cam) }
    for (const o of s.root.children) if (o !== this.portrait?.group) o.visible = !dark // unlit, it is only black on black
    s.cable.visible = c.cable > 0.02 && !dark
    s.button.position.z = 2.7 - 0.02 * Math.sin(Math.min(1, this.press) * Math.PI)
    // light
    const live = smooth(0.62, 1, c.alive), p = this.power * live, lit = (0.16 + 0.84 * this.power) * live
    this.portrait?.update({ t, dt, w, h, place: this.place(), go: c.go, ratio: dark ? this.fine : this.ratio, hand: this.hand, still: this.still })
    const bay = this.shown >= 0 ? s.drives[this.shown]?.o : null; bay?.updateWorldMatrix(true, false); wo.update({ t, dt, w, h, ratio: dark ? this.fine : this.ratio, x: this.look.x, y: this.look.y, drive: bay?.matrixWorld ?? null, hand: this.hand.on, settled: this.still || (bay?.userData.p ?? 0) > 0.8 })
    this.fill.intensity = 0.1 * live; this.key.intensity = 560 * lit * c.key * (1 - 0.3 * c.open); this.rim.intensity = 2.2 * lit * (0.4 + 0.6 * c.key); for (const m of this.shiny) m.envMapIntensity = 1.6 * lit * c.env * (0.35 + 0.65 * c.key)
    this.beat = Math.max(0, this.beat - dt * 0.7); s.traces.update(this.still ? 3 : t, p * (0.35 + 0.65 * c.flow) * (1 + this.beat * 2))
    s.ringMat.color.set('#5a1500').lerp(new Color('#ffb27a'), smooth(0.2, 0.6, p)).multiplyScalar((0.9 + p) * live)
    const glow = (l: typeof s.powerLamp, v: number) => { l.core.color.copy(l.hue).multiplyScalar((0.04 + v * 1.3) * live); l.halo.material.opacity = v * 0.3 }
    glow(s.powerLamp, p); s.drives.forEach((v, i) => { const q = smooth(0.12 + i * 0.12, 0.2 + i * 0.12, p), busy = this.still ? 1 : Math.sin(t * (9 + i * 2.3) + i * 4) * Math.sin(t * (2.1 + i * 0.7)) > 0.1 ? 1 : 0.12; glow(v.a, q); glow(v.b, q * busy) })
    glow(s.link, plugged ? p : 0); glow(s.busy, plugged ? p * (this.still || Math.sin(t * 17) * Math.sin(t * 3.1) > 0 ? 1 : 0.1) : 0)
    s.readout.update(p); s.die.update(this.still ? 3 : t, dt, p * smooth(0.5, 1, c.flow), this.onDie(t))
    for (const r of s.rotors) r.rotation.z -= dt * 11 * p
    // Shadows are only redrawn when something that casts one has moved.
    const cast = [c.open, c.cap, c.up, c.sink, c.mem, c.cable, this.turn, ...s.drives.map((v) => v.o.userData.p)].map((v) => v.toFixed(3)).join(); this.renderer.shadowMap.needsUpdate = cast !== this.cast; this.cast = cast
    this.floor.mesh.visible = c.d > 4 && live > 0; if (this.floor.mesh.visible) this.floor.render(this.renderer, this.scene, cam, this.at)
    this.lens.render(this.renderer, this.scene, cam, { focus: cam.position.distanceTo(this.at) * (c.d < 4 ? 1 : 0.86), wide: c.wide, veil: c.veil, low: c.low, time: t, lit: !dark }); this.onframe?.(this)
  }
}

/** Milliseconds between two frames of this screen. A hidden tab has none, so it gives up and says 16. */
const refresh = () => new Promise<number>((done) => { const t: number[] = []; setTimeout(() => done(16), 400); const k = (n: number) => { t.push(n); if (t.length < 12) requestAnimationFrame(k); else done(t.slice(1).map((v, i) => v - t[i]).sort((a, b) => a - b)[5]) }; requestAnimationFrame(k) })

/** What the metal reflects: a dark room with one long overhead softbox and two strips. */
export function studio(renderer: WebGLRenderer): Texture {
  const s = new Scene(), sky = new MeshBasicMaterial({ color: new Color(0.018, 0.019, 0.021), side: BackSide }); s.add(new Mesh(new SphereGeometry(10, 32, 16), sky))
  const lamp = (w: number, h: number, x: number, y: number, z: number, k: number, tint = '#ffffff') => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m) }
  lamp(9, 2.6, -1, 7.5, 1, 9, '#fbfcff'); lamp(0.5, 9, -8, 1.5, 3, 11); lamp(0.5, 8, 8, 1.5, 0, 11, '#f4f7ff'); lamp(11, 0.35, 0, 2.2, 9, 5); lamp(9, 0.6, 0, 3, -9, 6, '#e9eef8')
  const g = new PMREMGenerator(renderer), t = g.fromScene(s, 0.012).texture; g.dispose(); return t
}
