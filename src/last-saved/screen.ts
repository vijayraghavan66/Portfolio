import { BackSide, BoxGeometry, CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Plane, PlaneGeometry, Raycaster, Scene, ShaderMaterial, SphereGeometry, Vector2, Vector3, type Texture } from 'three'
import { canvas } from '../three/textures'
import { smooth, type Key } from '../thozha/kit'

type Seat = [x: number, y: number, z: number, turn: number]
type Slab = { g: Group; w: number; h: number; shut: Seat; apart: Seat; fan: Seat; drag: Vector3; to: Vector3; late: number }
const mix = (a: number, b: number, k: number) => a + (b - a) * k

/** Inside the game's own screen. Every sheet is a picture of the real game, one layer each: 80 of its pixels are one unit here. */
export class Screen {
  scene = new Scene(); slabs: Slab[] = []; whole = false; private e = 0; private held: Slab | null = null; private plane = new Plane(); private off = new Vector3(); private ray = new Raycaster(); private back: MeshBasicMaterial[] = []
  path: Key[] = [[4.4, 0, 0, 13.6, 0, 0, 0, 1], [4.6, 0, 0, 17, 0, 0, 0, 1], [5, -12.5, 4.4, 18.5, -2.9, -1.0, -1.2, 1.3], [5.4, -10, 3.6, 19, -3, -0.8, -0.8, 1.35], [6, 1.5, 0.9, 19.5, 2.6, -0.2, 0, 1.25], [6.4, 3.4, 0.6, 18.5, 3.2, 0, 0, 1.2], [6.6, 4, 0.6, 14, 3.4, 0.2, 0, 1.1]]
  constructor(art: Record<string, Texture>) {
    const s = this.scene; s.background = new Color('#04070f')
    s.add(new Mesh(new SphereGeometry(90, 24, 16), new ShaderMaterial({ side: BackSide, depthWrite: false, vertexShader: 'varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 vD; void main() { vec3 d = normalize(vD); float g = exp(-dot(d - vec3(0.15, 0.1, -1.0), d - vec3(0.15, 0.1, -1.0)) * 1.4); gl_FragColor = vec4(mix(vec3(0.0022, 0.0036, 0.0085), vec3(0.012, 0.030, 0.085), g), 1.0); }' })))
    const flat = (n: string, w: number, h: number, x: number, y: number, z: number, apart: number) => { const m = new MeshBasicMaterial({ map: art[n], transparent: true, color: '#b9b9b9', depthWrite: n === 'wall' || n === 'task' }); this.back.push(m); const o = new Mesh(new PlaneGeometry(w, h), m), g = new Group(); g.add(o); if (n === 'wall') { const b = new Mesh(new BoxGeometry(w, h, 0.12), new MeshBasicMaterial({ color: '#0b2a6b' })); b.position.z = -0.07; g.add(b) } s.add(g); o.renderOrder = Math.round(z * 100); this.slabs.push({ g, w, h, shut: [x, y, z, 0], apart: [x, y, apart, 0], fan: [x, y, apart - 7, 0], drag: new Vector3(), to: new Vector3(), late: 0 }) }
    flat('wall', 16, 10, 0, 0, 0, -5.2); flat('scene', 16, 10, 0, 0, 0.02, -3.4); flat('icons', 2.5, 10, -6.75, 0, 0.04, -1.6); flat('poster', 2.7, 4.25, 6.65, 2.875, 0.06, -0.6); flat('task', 16, 0.5, 0, -4.75, 0.08, 0.4)
    const shade = canvas(128, 128, (x, w) => { x.clearRect(0, 0, w, w); x.filter = 'blur(9px)'; x.fillStyle = 'rgba(0,0,0,.75)'; x.fillRect(22, 22, w - 44, w - 44) }) as CanvasTexture
    const win = (n: string, w: number, h: number, shut: Seat, apart: Seat, fan: Seat, late: number) => {
      const g = new Group(), edge = new MeshBasicMaterial({ color: '#0a3aa8' }), o = new Mesh(new BoxGeometry(w, h, 0.14), [edge, edge, edge, edge, new MeshBasicMaterial({ map: art[n], color: '#c4c4c4' }), edge]), d = new Mesh(new PlaneGeometry(w * 1.5, h * 1.5), new MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false, opacity: 0.7 })); d.position.set(0.12, -0.35, -0.5); g.add(d, o); s.add(g); this.slabs.push({ g, w, h, shut, apart, fan, drag: new Vector3(), to: new Vector3(), late })
    }
    win('notepad', 7.25, 6.25, [-0.52, 0.62, 0.2, 0], [-0.4, 0.7, 2.4, 0], [-3.7, 2.3, -1.2, 0.2], 0)
    win('messenger', 8.75, 6.5, [0, -1, 0.2, 0], [0, -1, 0.2, 0], [2.4, 2.0, 0.8, 0.02], 0.02); win('net', 9, 6, [0, -1, 0.2, 0], [0, -1, 0.2, 0], [8.4, 2.2, -0.4, -0.2], 0.10); win('files', 9, 5.75, [0, -1, 0.2, 0], [0, -1, 0.2, 0], [4.0, -2.8, 1.6, -0.06], 0.18); win('cmd', 8.25, 5.5, [0, -1, 0.2, 0], [0, -1, 0.2, 0], [9.6, -2.5, 0.4, -0.24], 0.26)
  }
  update(t: number, time: number, dt: number, tall: number, still: boolean) {
    const go = this.whole ? 0 : 1; this.e += (go - this.e) * (still ? 1 : 1 - Math.exp(-dt * 4)); const e = smooth(4.6, 4.95, t) * this.e, f = 1 - Math.exp(-dt * 9)
    for (const [i, s] of this.slabs.entries()) {
      const k = smooth(5.45 + s.late, 5.85 + s.late, t) * this.e, [a, b, c] = [s.shut, s.apart, s.fan], late = i > 5, bob = Math.sin(time * 0.6 + i * 1.7) * 0.09 * e, thin = tall * k * (late || i === 5 ? 1 : 0)
      s.drag.lerp(s.to, still ? 1 : f); let x = mix(mix(a[0], b[0], e), c[0], k), y = mix(mix(a[1], b[1], e), c[1], k); if (thin) { const p = TALL[i - 5]; x = mix(x, p[0], thin); y = mix(y, p[1], thin) }
      s.g.position.set(x + s.drag.x, y + bob + s.drag.y, mix(mix(a[2], b[2], e), c[2], k) + s.drag.z); s.g.rotation.y = mix(0, c[3], k) * (1 - tall * 0.6); s.g.scale.setScalar(late ? Math.max(0.001, k * (0.64 - tall * 0.14)) : i === 5 ? mix(1, 0.6 - tall * 0.1, k) : 1); s.g.visible = !late || k > 0.01
    }
    const dim = mix(0.72, 0.16, smooth(5.45, 5.95, t) * this.e); for (const m of this.back) m.color.setScalar(dim)
  }
  /** The windows can be picked up and moved, like the real ones. */
  private hit(x: number, y: number, c: PerspectiveCamera) { this.ray.setFromCamera(new Vector2(x, y), c); let best: Slab | null = null, near = 1e9; for (const s of this.slabs.slice(5)) { if (!s.g.visible) continue; const f = this.ray.intersectObject(s.g.children[1])[0]; if (f && f.distance < near) { near = f.distance; best = s; this.off.copy(f.point) } } return best }
  over(x: number, y: number, c: PerspectiveCamera) { return !!this.held || !!this.hit(x, y, c) }
  grab(x: number, y: number, c: PerspectiveCamera) { const s = this.hit(x, y, c); if (!s) return false; this.held = s; this.plane.setFromNormalAndCoplanarPoint(new Vector3(0, 0, 1), this.off); this.off.sub(s.to); for (const o of this.slabs) o.to.z = 0; s.to.z = 1.2; return true }
  move(x: number, y: number, c: PerspectiveCamera) { if (!this.held) return; this.ray.setFromCamera(new Vector2(x, y), c); const p = this.ray.ray.intersectPlane(this.plane, new Vector3()); if (p) { this.held.to.x = p.x - this.off.x; this.held.to.y = p.y - this.off.y } }
  drop() { this.held = null }
  tidy() { for (const s of this.slabs) s.to.set(0, 0, 0) }
}
/** Where the windows float on a phone: stacked, above the words. */
const TALL: [number, number][] = [[0.6, 4.0], [4.3, 2.5], [0.9, 0.4], [4.3, -1.7], [1.3, -3.7]]
