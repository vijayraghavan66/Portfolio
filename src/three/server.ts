import { AdditiveBlending, BoxGeometry, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, Color, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Path, PlaneGeometry, Shape, SphereGeometry, Sprite, SpriteMaterial, TorusGeometry, TubeGeometry, Vector3, type Material, type Texture } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { makeTraces } from './board'
import { makeDie } from './die'
import { Readout } from './readout'
import { board, brushed, canvas, powder, type as face } from './textures'

/** Collects shapes by material, so each moving part is only a few draw calls. */
export class Kit {
  private bins = new Map<Material, BufferGeometry[]>()
  add(m: Material, g: BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x, y, z)
    const n = g.index ? g.toNonIndexed() : g
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k)
    if (!n.getAttribute('uv')) n.setAttribute('uv', new Float32BufferAttribute(new Float32Array(n.getAttribute('position').count * 2), 2))
    if (!this.bins.has(m)) this.bins.set(m, []); this.bins.get(m)!.push(n); return this
  }
  box(m: Material, w: number, h: number, d: number, x: number, y: number, z: number, r = 0.012) { return this.add(m, r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new BoxGeometry(w, h, d), x, y, z) }
  done(into = new Group()) { for (const [m, g] of this.bins) { const o = new Mesh(mergeGeometries(g)!, m); o.castShadow = o.receiveShadow = true; into.add(o) } return into }
}
/** A flat plate with holes, extruded. Coordinates are in the plate's own x/y. */
function plate(w: number, h: number, t: number, holes: (Path | null)[], bevel = 0.008, r = 0.03) {
  const s = new Shape(), a = w / 2 - bevel, b = h / 2 - bevel
  s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b)
  s.holes.push(...holes.filter((x): x is Path => !!x))
  return new ExtrudeGeometry(s, { depth: t - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, -t / 2 + bevel)
}
const rect = (x: number, y: number, w: number, h: number) => { const p = new Path(); p.moveTo(x - w / 2, y - h / 2); p.lineTo(x - w / 2, y + h / 2); p.lineTo(x + w / 2, y + h / 2); p.lineTo(x + w / 2, y - h / 2); p.closePath(); return p }
const slot = (x: number, y: number, w: number, h: number) => { const p = new Path(), r = Math.min(w, h) / 2; if (w > h) { p.absarc(x - w / 2 + r, y, r, Math.PI / 2, Math.PI * 1.5); p.absarc(x + w / 2 - r, y, r, -Math.PI / 2, Math.PI / 2) } else { p.absarc(x, y + h / 2 - r, r, 0, Math.PI); p.absarc(x, y - h / 2 + r, r, Math.PI, Math.PI * 2) } p.closePath(); return p }

export const W = 4.6, H = 0.92, D = 5.4
export const bays = [0, 1, 2, 3, 4, 5].map((i) => ({ x: ((i % 3) - 1) * 1.33, y: i < 3 ? 0.245 : -0.165 }))
export type Lamp = { core: MeshBasicMaterial; halo: Sprite; hue: Color; on: number }

export function makeServer(env: Texture, titles: string[]) {
  const grain = brushed(), coat = powder(), readout = new Readout()
  const std = (o: ConstructorParameters<typeof MeshPhysicalMaterial>[0]) => (o?.clearcoat ? new MeshPhysicalMaterial({ envMap: env, ...o }) : new MeshStandardMaterial({ envMap: env, ...o }))
  const M = {
    shell: std({ color: '#222427', metalness: 0.92, roughness: 0.46, roughnessMap: coat, bumpMap: coat, bumpScale: 0.25 }),
    steel: std({ color: '#9fa3a8', metalness: 1, roughness: 0.55, roughnessMap: grain }),
    dark: std({ color: '#121513', metalness: 0.5, roughness: 0.5 }),
    void: new MeshBasicMaterial({ color: '#020303' }),
    alu: std({ color: '#b9bdc3', metalness: 1, roughness: 0.42, roughnessMap: grain }),
    copper: std({ color: '#c98252', metalness: 1, roughness: 0.3 }),
    pcb: std({ map: board(false), metalnessMap: board(true), metalness: 1, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35 }),
    chip: std({ color: '#0d0f0e', metalness: 0.1, roughness: 0.48 }),
    rubber: std({ color: '#0b0d0c', roughness: 0.8 }),
    gold: std({ color: '#d7a951', metalness: 1, roughness: 0.28 }),
    mesh: std({ color: '#84878b', metalness: 1, roughness: 0.38 }),
    stick: std({ color: '#0e1311', metalness: 0.2, roughness: 0.45, clearcoat: 0.5 }),
    lever: std({ color: '#f04a16', metalness: 0.1, roughness: 0.5 }),
    wire: std({ color: '#b8380f', metalness: 0, roughness: 0.62, clearcoat: 0.15, clearcoatRoughness: 0.6 }),
    ribbon: std({ color: '#1b1d20', metalness: 0, roughness: 0.55 }),
    laminate: std({ color: '#12201c', metalness: 0.15, roughness: 0.5, clearcoat: 0.4 }),
    clear: std({ color: '#dfe9e6', metalness: 0, roughness: 0.12, transparent: true, opacity: 0.42 }),
    fanBlade: std({ color: '#171b19', metalness: 0.1, roughness: 0.42, side: 2 }),
  }
  const root = new Group(), lamps: Lamp[] = []
  const glow = canvas(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.18, 'rgba(255,255,255,.32)'); g.addColorStop(0.5, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128) })
  const lamp = (into: Group, x: number, y: number, z: number, hue = '#ffb27a', r = 0.017, back = false) => {
    const core = new MeshBasicMaterial({ color: '#000', toneMapped: false }), dot = new Mesh(new SphereGeometry(r, 12, 8), core); dot.position.set(x, y, z)
    const halo = new Sprite(new SpriteMaterial({ map: glow, color: hue, blending: AdditiveBlending, depthWrite: false, opacity: 0 })); halo.scale.setScalar(r * 9); halo.position.set(x, y, z + (back ? -1 : 1) * r * 1.5)
    into.add(dot, halo); const l = { core, halo, hue: new Color(hue), on: 0 }; lamps.push(l); return l
  }
  const text = (s: string, size: number, w: number, h: number, color = '#dfe5e1', weight = 560, align: CanvasTextAlign = 'left', stretch = 'normal') => {
    const k = 1400; const t = canvas(Math.round(w * k), Math.round(h * k), (x, cw, ch) => { face(x, size * k, weight, stretch); x.textAlign = align; x.textBaseline = 'middle'; x.fillStyle = color; x.fillText(s, align === 'left' ? 4 : align === 'center' ? cw / 2 : cw - 4, ch * 0.54) }, true)
    return new Mesh(new PlaneGeometry(w, h), new MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, envMap: env }))
  }

  /** Marks burned into metal or printed on it. `k` is pixels per unit. */
  const print = (w: number, h: number, k: number, draw: (x: CanvasRenderingContext2D, w: number, h: number) => void, matte = 0.75) => new Mesh(new PlaneGeometry(w, h), new MeshStandardMaterial({ map: canvas(Math.round(w * k), Math.round(h * k), draw, true), transparent: true, roughness: matte, metalness: 0, envMap: env, polygonOffset: true, polygonOffsetFactor: -2 }))
  /** A machine-readable square, like the one on every real part. The pattern is only texture. */
  const matrix = (x: CanvasRenderingContext2D, a: number, b: number, size: number, n = 18) => { const c = size / n; let q = 41; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { q = (q * 16807) % 2147483647; if (i === 0 || j === n - 1 || (j === 0 && i % 2 === 0) || (i === n - 1 && j % 2) || (i && j && i < n - 1 && j < n - 1 && q % 2)) x.fillRect(a + i * c, b + j * c, c * 0.94, c * 0.94) } }
  const screw = (k: Kit, x: number, y: number, z: number, r = 0.024, up = false) => { k.add(M.alu, new CylinderGeometry(r, r * 1.08, 0.014, 20), x, y, z, up ? 0 : Math.PI / 2); k.add(M.void, new CylinderGeometry(r * 0.52, r * 0.52, 0.002, 6), x, up ? y + 0.0072 : y, up ? z : z + 0.0072, up ? 0 : Math.PI / 2) }

  // ---- tray: floor, walls, front frame, rear panel
  const tray = new Kit(), top = H / 2
  tray.box(M.shell, W, 0.035, D, 0, -top + 0.018, 0).box(M.steel, W - 0.1, 0.01, D - 0.1, 0, -top + 0.04, 0, 0)
  for (const s of [-1, 1]) {
    tray.box(M.shell, 0.035, H - 0.03, D, s * (W / 2 - 0.018), -0.005, 0)
    tray.box(M.steel, 0.02, 0.09, D * 0.9, s * (W / 2 + 0.012), 0.02, -0.1, 0.006)              // slide rail
    for (let i = 0; i < 6; i++) tray.add(M.alu, new CylinderGeometry(0.026, 0.026, 0.022, 20), s * (W / 2 + 0.026), 0.02, -2.2 + i * 0.85, 0, 0, Math.PI / 2)
    // rack ears
    tray.add(M.shell, plate(0.24, H, 0.07, [slot(0, 0.32, 0.1, 0.05), slot(0, -0.32, 0.1, 0.05)]), s * (W / 2 + 0.1), 0, D / 2 - 0.02)
    tray.add(M.alu, new CylinderGeometry(0.05, 0.055, 0.12, 28), s * (W / 2 + 0.1), 0, D / 2 + 0.07, Math.PI / 2)
    tray.add(M.dark, new TorusGeometry(0.05, 0.007, 8, 28), s * (W / 2 + 0.1), 0, D / 2 + 0.13)
  }
  const frame = plate(W, H, 0.05, bays.map((b) => rect(b.x, b.y, 1.28, 0.385)), 0.006, 0.02)
  tray.add(M.shell, frame, 0, 0, D / 2 - 0.05)
  for (const b of bays) tray.box(M.dark, 1.27, 0.012, 1.7, b.x, b.y - 0.196, D / 2 - 0.9, 0)
  tray.box(M.dark, 4.1, 0.86, 0.03, 0, 0, D / 2 - 1.76, 0)

  // strip under the bays: control panel
  const rearHoles = [rect(-1.55, 0.185, 1.15, 0.345), rect(-1.55, -0.185, 1.15, 0.345), rect(-0.55, -0.2, 0.2, 0.17), rect(-0.27, -0.2, 0.2, 0.17), rect(0.16, -0.2, 0.17, 0.08), rect(0.41, -0.2, 0.17, 0.08), rect(0.78, -0.2, 0.34, 0.12)]
  const hex = (x: number, y: number, r: number) => { const h = new Path(); for (let k = 0; k <= 6; k++) h[k ? 'lineTo' : 'moveTo'](x + Math.sin(k * 1.0472) * r, y + Math.cos(k * 1.0472) * r); return h }
  const vents: Path[] = []; for (let j = 0; j < 6; j++) for (let i = 0; i < 52; i++) { const x = -0.76 + (i + (j % 2 ? 0.5 : 0)) * 0.0555; if (x < 2.14) vents.push(hex(x, 0.075 + j * 0.049, 0.0235)) }
  tray.add(M.shell, plate(W, H, 0.035, [...rearHoles, ...vents]), 0, 0, -D / 2 + 0.02, 0, Math.PI)
  const shell = tray.done(); root.add(shell)


  // ---- a real perforated grille, so it stays crisp at any distance
  const grille = (() => { const s = new Shape(), p = 0.0365, hole: Path[] = []; s.moveTo(-0.465, -0.131); s.lineTo(0.465, -0.131); s.lineTo(0.465, 0.131); s.lineTo(-0.465, 0.131); s.closePath(); for (let j = -3; j <= 3; j++) for (let i = -12; i <= 12; i++) { const x = (i + (j % 2 ? 0.5 : 0)) * p, y = j * p * 0.92; if (Math.abs(x) > 0.44) continue; const h = new Path(); for (let k = 0; k <= 6; k++) h[k ? 'lineTo' : 'moveTo'](x + Math.sin(k * 1.0472) * 0.0155, y + Math.cos(k * 1.0472) * 0.0155); hole.push(h) } s.holes.push(...hole); return new ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }) })()
  const hits: Mesh[] = [], touch = (into: Group, what: string | number, w: number, h: number, d: number, x = 0, y = 0, z = 0) => { const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ visible: false })); m.position.set(x, y, z); m.userData.what = what; into.add(m); hits.push(m); return m }
  // ---- drives
  const drives = bays.map((b, i) => {
    const o = new Group(), k = new Kit(), z = D / 2
    k.box(M.steel, 1.2, 0.3, 1.62, 0, 0, z - 0.86, 0.014).box(M.dark, 1.24, 0.045, 1.66, 0, -0.165, z - 0.84, 0.01)
    for (const s of [-1, 1]) { k.box(M.dark, 0.022, 0.33, 1.6, s * 0.617, -0.01, z - 0.84, 0.008); for (const q of [-1.3, -0.35]) k.add(M.alu, new CylinderGeometry(0.03, 0.03, 0.012, 18), s * 0.632, 0, z + q, 0, 0, Math.PI / 2) }
    k.add(M.shell, plate(1.262, 0.372, 0.06, [rect(0.13, -0.01, 0.92, 0.25)], 0.012, 0.03), 0, 0, z - 0.005)
    k.box(M.void, 0.95, 0.28, 0.01, 0.13, -0.01, z - 0.035, 0)
    k.add(M.mesh, grille.clone(), 0.13, -0.01, z - 0.012)
    // release lever
    k.box(M.dark, 0.15, 0.29, 0.026, -0.505, -0.005, z + 0.03, 0.014).box(M.rubber, 0.1, 0.15, 0.012, -0.505, 0.03, z + 0.042, 0.01).box(M.shell, 0.1, 0.018, 0.02, -0.505, -0.052, z + 0.045, 0.006).box(M.lever, 0.1, 0.014, 0.012, -0.505, -0.112, z + 0.042, 0.004)
    for (let q = 0; q < 5; q++) k.box(M.dark, 0.086, 0.006, 0.008, -0.505, -0.02 + q * 0.026, z + 0.049, 0)
    screw(k, 0.612, 0.155, z + 0.028, 0.009); screw(k, 0.612, -0.165, z + 0.028, 0.009)
    k.box(M.gold, 0.5, 0.03, 0.03, 0, -0.06, z - 1.685, 0)
    k.done(o)
    const label = new Mesh(new PlaneGeometry(1.06, 1.12), new MeshStandardMaterial({ color: '#8d8d8d', envMap: env, roughness: 0.7, map: canvas(2120, 2240, (x, w, h) => { x.scale(2, 2); w /= 2; h /= 2
      const t = titles[i]; x.fillStyle = '#0b0b0c'; x.fillRect(0, 0, w, h); x.fillStyle = '#c9c6c0'
      face(x, 40, 600); x.fillText(`Bay ${i + 1}`, 56, 92); x.textAlign = 'right'; x.fillText(t ? 'In use' : 'Empty', w - 56, 92); x.textAlign = 'left'
      x.fillRect(56, 124, w - 112, 5); face(x, 132, 680, 'expanded')
      let line = '', y = 290; for (const word of (t ?? 'Room for the next one').split(' ')) { if (line && x.measureText(line + word).width > w - 120) { x.fillText(line, 50, y); y += 130; line = '' } line += word + ' ' } x.fillText(line, 50, y)
      for (let a = 56, n = 3; a < w - 56; n = (n * 7 + 5) % 11) { const bw = 3 + (n % 4) * 3; x.fillRect(a, h - 190, bw, 130); a += bw + 4 + (n % 3) * 4 }
    }, true, i + 3) })); label.rotation.x = -Math.PI / 2; label.position.set(0, 0.152, z - 0.82); label.receiveShadow = true; o.add(label)
    const num = text(String(i + 1), 0.062, 0.09, 0.08, '#b6bac0', 560, 'center'); num.position.set(-0.37, -0.115, z + 0.0265); o.add(num); touch(o, i, 1.26, 0.38, 1.7, 0, 0, z - 0.8); o.position.set(b.x, b.y, 0); root.add(o)
    return { o, base: o.position.clone(), a: lamp(o, -0.37, 0.07, z + 0.032), b: lamp(o, -0.37, -0.02, z + 0.032, '#fff1de') }
  })

  // ---- power button on the left ear
  const button = new Group(), bk = new Kit(); bk.add(M.alu, new CylinderGeometry(0.075, 0.075, 0.05, 40), 0, 0, 0, Math.PI / 2).add(M.dark, new TorusGeometry(0.083, 0.012, 10, 44), 0, 0, 0.012); bk.done(button)
  const ringMat = new MeshBasicMaterial({ color: '#000', toneMapped: false }); const ring = new Mesh(new TorusGeometry(0.052, 0.006, 8, 40), ringMat); ring.position.z = 0.028; button.add(ring)
  button.position.set(-W / 2 + 0.13, -0.0, D / 2 + 0.0); root.add(button)
  const powerLamp = lamp(root, -W / 2 + 0.13, 0.24, D / 2 - 0.02)
  const hit = touch(root, 'power', 0.26, 0.42, 0.24, button.position.x, 0, button.position.z); touch(root, 'body', W, H, D - 0.1, 0, 0, -0.05)
  // the control strip at the right: a display that repeats the page's status line, two USB ports, a service port
  { const k = new Kit(), z = D / 2; k.box(M.dark, 0.29, 0.215, 0.03, 2.128, 0.2, z - 0.02, 0.012)
    for (const y of [-0.02, -0.105]) { k.box(M.alu, 0.17, 0.066, 0.02, 2.128, y, z - 0.018, 0.004).box(M.void, 0.15, 0.047, 0.004, 2.128, y, z - 0.007, 0).box(M.dark, 0.13, 0.017, 0.006, 2.128, y + 0.008, z - 0.006, 0); for (let i = 0; i < 4; i++) k.box(M.gold, 0.014, 0.002, 0.006, 2.083 + i * 0.03, y - 0.002, z - 0.005, 0) }
    k.box(M.alu, 0.1, 0.038, 0.016, 2.128, -0.2, z - 0.018, 0.012).box(M.void, 0.084, 0.023, 0.004, 2.128, -0.2, z - 0.009, 0.0015).box(M.dark, 0.06, 0.006, 0.004, 2.128, -0.2, z - 0.0075, 0)
    for (const x of [-2.18, 2.19]) for (const y of [0.405, -0.405]) screw(k, x, y, z - 0.021, 0.019)
    k.box(M.dark, 0.5, 0.02, 0.05, -1.33, -0.418, z + 0.002, 0.006).box(M.steel, 0.12, 0.006, 0.05, -1.33, -0.418, z + 0.008, 0.002) // pull-out service tag
    k.done(root); const s = new Mesh(new PlaneGeometry(0.262, 0.1747), readout.material); s.position.set(2.128, 0.2, z - 0.0035); root.add(s) }

  // ---- lid
  const lid = new Group(), lk = new Kit()
  const slots: Path[] = []; for (let r = 0; r < 9; r++) for (let i = 0; i < 40; i++) slots.push(slot(-1.95 + (i + (r % 2 ? 0.5 : 0)) * 0.098, 0.86 + r * 0.105, 0.034, 0.075))
  lk.add(M.shell, plate(W, D - 1.72, 0.035, slots, 0.008, 0.02), 0, 0, -0.86, -Math.PI / 2)
  lk.box(M.shell, W, 0.035, 1.71, 0, 0, D / 2 - 0.86)
  lk.add(M.shell, plate(0.86, 0.3, 0.016, [slot(0, 0, 0.7, 0.17)], 0.004, 0.04), 0, 0.022, 0.35, -Math.PI / 2).box(M.dark, 0.7, 0.008, 0.17, 0, 0.0185, 0.35, 0.003).box(M.dark, 0.62, 0.03, 0.06, 0, 0.03, 0.32, 0.012).box(M.lever, 0.16, 0.006, 0.014, 0, 0.0455, 0.32, 0.002)
  for (const x of [-2.2, 2.2]) for (const z of [-2.5, -1.2, 0.72, 2.5]) screw(lk, x, 0.022, z, 0.03, true)
  for (const x of [-1.42, 1.42]) lk.box(M.shell, 0.9, 0.008, 0.5, x, 0.02, 0.35, 0.004).box(M.shell, 0.86, 0.008, 0.46, x, 0.0225, 0.35, 0.004)
  for (const s of [-1, 1]) lk.box(M.shell, 0.02, 0.12, D - 1.8, s * (W / 2 - 0.045), -0.06, -0.86, 0)
  lk.done(lid); lid.position.y = top - 0.012; root.add(lid)
  const name = print(1.5, 0.52, 1100, (x, w, h) => { x.fillStyle = '#6d6a66'; x.textBaseline = 'alphabetic'; face(x, h * 0.6, 640, 'expanded'); x.fillText('VR-26', 4, h * 0.56); face(x, h * 0.16, 480); x.fillText('Vijay Raghavan, backend', 10, h * 0.86) }); name.rotation.x = -Math.PI / 2; name.position.set(-1.33, 0.0195, 1.95); lid.add(name)

  // ---- insides
  type Part = { o: Group; up: number; anchor: Vector3; key: string }
  const parts: Part[] = []
  const part = (key: string, o: Group, up: number, x: number, y: number, z: number, anchor = new Vector3()) => { o.position.set(x, y, z); o.userData.y = y; root.add(o); parts.push({ key, o, up, anchor }); return o }
  const base = -top + 0.06

  const mb = new Kit(), pw = 4.3, pd = 2.75
  const sheet = new BoxGeometry(pw, 0.03, pd); mb.add(M.pcb, sheet)
  const seed = (() => { let s = 99; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646 })()
  /** True where nothing big stands, so small parts can be scattered there. */
  const big: [number, number, number, number][] = [[-1.18, -0.1, 0.58, 0.6], [1.18, -0.1, 0.58, 0.6], [0, -0.1, 0.62, 0.72], [-1.93, -0.1, 0.24, 0.72], [1.93, -0.1, 0.24, 0.72], [0.2, -1.1, 0.5, 0.3], [1.55, -1.1, 0.62, 0.32], [-1.55, -1.12, 0.6, 0.25], [-0.55, -1.16, 0.2, 0.2], [-1.5, 1.2, 0.36, 0.14], [-0.45, 1.2, 0.36, 0.14], [0.45, 1.2, 0.36, 0.14], [1.5, 1.2, 0.36, 0.14]]
  const clear = (x: number, z: number, m = 0) => !big.some(([a, b, w, d]) => Math.abs(x - a) < w + m && Math.abs(z - b) < d + m)
  for (let i = 0; i < 70; i++) { const x = (seed() - 0.5) * 4.0, z = (seed() - 0.5) * 2.5, w = 0.08 + seed() * 0.15, d = 0.08 + seed() * 0.12; if (!clear(x, z, 0.08)) continue; mb.box(M.chip, w, 0.03, d, x, 0.032, z, 0.005); for (let k = -w / 2 + 0.012; k < w / 2; k += 0.02) for (const q of [-1, 1]) mb.box(M.steel, 0.007, 0.012, 0.022, x + k, 0.021, z + q * (d / 2 + 0.008), 0) }
  for (let i = 0; i < 260; i++) { const x = (seed() - 0.5) * 4.1, z = (seed() - 0.5) * 2.6, n = 2 + Math.floor(seed() * 6), v = seed() > 0.5, tall = seed() > 0.7; for (let k = 0; k < n; k++) { const a = x + (v ? 0 : k * 0.034), c = z + (v ? k * 0.034 : 0); if (!clear(a, c, 0.02) || Math.abs(a) > 2.1 || Math.abs(c) > 1.33) continue; if (tall) mb.add(M.dark, new CylinderGeometry(0.0125, 0.0125, 0.04, 10), a, 0.036, c).add(M.alu, new CylinderGeometry(0.0115, 0.0115, 0.003, 10), a, 0.057, c); else mb.box(M.copper, v ? 0.02 : 0.012, 0.011, v ? 0.012 : 0.02, a, 0.021, c, 0).box(M.steel, v ? 0.028 : 0.0115, 0.0095, v ? 0.0115 : 0.028, a, 0.02, c, 0) } }
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) mb.box(M.dark, 0.085, 0.075, 0.085, s * 1.18 - 0.42 + i * 0.12, 0.055, -0.78, 0.01).box(M.copper, 0.03, 0.01, 0.088, s * 1.18 - 0.42 + i * 0.12, 0.022, -0.78, 0)
  for (let i = 0; i < 40; i++) { const x = -2.05 + (i % 20) * 0.216, z = i < 20 ? 0.92 : -0.9; if (!clear(x, z, 0.03)) continue; mb.add(M.dark, new CylinderGeometry(0.034, 0.034, 0.1, 18), x, 0.065, z).add(M.alu, new CylinderGeometry(0.031, 0.031, 0.006, 18), x, 0.117, z).box(M.dark, 0.075, 0.012, 0.075, x, 0.021, z, 0) }
  // memory slots: a bank on each side of each processor, every one with its latches
  const inner = [0.18, 0.285, 0.39, 0.495], outer = [1.79, 1.885, 1.98, 2.075]
  for (const s of [-1, 1]) for (const x of [...inner, ...outer]) { mb.box(M.chip, 0.045, 0.06, 1.35, s * x, 0.045, -0.1, 0.006); for (const z of [-0.79, 0.59]) mb.box(M.rubber, 0.048, 0.13, 0.05, s * x, 0.08, z, 0.01).box(M.steel, 0.03, 0.01, 0.022, s * x, 0.146, z, 0.002) }
  // sockets: a steel load frame, its lever and four nuts
  for (const x of [-1.18, 1.18]) {
    mb.box(M.rubber, 1.0, 0.045, 1.05, x, 0.036, -0.1, 0.012).box(M.gold, 0.78, 0.01, 0.78, x, 0.06, -0.1, 0)
    mb.add(M.steel, plate(1.0, 1.05, 0.026, [rect(0, 0, 0.845, 0.845)], 0.005, 0.05), x, 0.082, -0.1, -Math.PI / 2)
    for (const a of [-1, 1]) for (const b of [-1, 1]) { mb.add(M.alu, new CylinderGeometry(0.034, 0.038, 0.03, 28), x + a * 0.455, 0.105, -0.1 + b * 0.478); mb.add(M.void, new CylinderGeometry(0.019, 0.019, 0.002, 6), x + a * 0.455, 0.1206, -0.1 + b * 0.478) }
  }
  // management chip under its own small cooler, coin cell, solid-state stick, expansion slot, and four cable headers at the front edge
  mb.box(M.laminate, 0.62, 0.014, 0.2, -1.63, 0.05, -1.2, 0).box(M.chip, 0.13, 0.018, 0.17, -1.8, 0.065, -1.2, 0.003).box(M.chip, 0.13, 0.018, 0.17, -1.63, 0.065, -1.2, 0.003).box(M.chip, 0.09, 0.016, 0.09, -1.47, 0.064, -1.2, 0.003).box(M.rubber, 0.04, 0.05, 0.24, -1.3, 0.04, -1.2, 0.004); screw(mb, -1.96, 0.062, -1.2, 0.022, true)
  mb.box(M.rubber, 1.0, 0.09, 0.05, -1.55, 0.06, -0.98, 0.004).box(M.gold, 0.92, 0.004, 0.012, -1.55, 0.106, -0.98, 0)
  mb.add(M.rubber, new CylinderGeometry(0.125, 0.125, 0.03, 40), -0.55, 0.03, -1.16).add(M.alu, new CylinderGeometry(0.105, 0.105, 0.03, 40), -0.55, 0.042, -1.16)
  for (const x of [-1.5, -0.45, 0.45, 1.5]) mb.box(M.rubber, 0.62, 0.08, 0.1, x, 0.055, 1.2, 0.008).box(M.alu, 0.56, 0.03, 0.06, x, 0.1, 1.2, 0.004)
  for (const x of [-2.08, -0.72, 0.72, 2.08]) for (const z of [-1.31, 1.31]) screw(mb, x, 0.02, z, 0.03, true)
  part('power', mb.done(), 0, 0, base + 0.02, -1.05)

  // processors. The left one wears a lid, as server chips do. The right one is an accelerator with its silicon showing.
  const die = makeDie(env, 0.37, 0.43)
  for (const [i, x] of [-1.18, 1.18].entries()) {
    const c = new Kit(); c.box(M.laminate, 0.82, 0.026, 0.82, 0, -0.012, 0, 0.006)
    for (let q = 0; q < 44; q++) for (const w of [-1, 1]) if (q % 11 > 1) { const at = -0.37 + q * 0.0172; c.box(M.copper, 0.011, 0.008, 0.006, at, 0.005, w * 0.394, 0).box(M.copper, 0.006, 0.008, 0.011, w * 0.394, 0.005, at, 0) }
    if (!i) c.box(M.steel, 0.755, 0.012, 0.755, 0, 0.007, 0, 0.005).add(M.alu, plate(0.655, 0.7, 0.04, [], 0.007, 0.03), 0, 0.03, 0, -Math.PI / 2)
    else {
      c.add(M.steel, plate(0.79, 0.79, 0.02, [rect(0, 0, 0.665, 0.665)], 0.004, 0.02), 0, 0.011, 0, -Math.PI / 2).box(M.rubber, 0.4, 0.006, 0.46, 0, 0.003, -0.03, 0.002).box(M.chip, 0.378, 0.02, 0.438, 0, 0.012, -0.03, 0)
      for (const w of [-1, 1]) for (let q = 0; q < 3; q++) { c.box(M.rubber, 0.112, 0.006, 0.142, w * 0.259, 0.003, -0.18 + q * 0.15, 0.002).box(M.alu, 0.098, 0.022, 0.128, w * 0.259, 0.014, -0.18 + q * 0.15, 0.002) }
      for (let q = 0; q < 26; q++) for (const z of [0.205, 0.225, -0.285, -0.305]) if (q % 9 > 1) c.box(M.copper, 0.0085, 0.007, 0.006, -0.3 + q * 0.024, 0.005, z, 0)
    }
    const cg = c.done()
    const mark = i ? print(0.6, 0.1, 2600, (x, w, h) => { x.fillStyle = '#e9e4dc'; x.textBaseline = 'middle'; face(x, h * 0.92, 600, 'expanded'); x.textAlign = 'center'; x.fillText('AI', w / 2, h * 0.55) })
      : print(0.6, 0.64, 2600, (x, w, h) => { x.fillStyle = '#1b1c1f'; face(x, h * 0.4, 520); x.textAlign = 'center'; x.fillText('Java', w / 2, h * 0.56); face(x, h * 0.043, 520); x.fillText('Built with Maven. Tested with JUnit 5.', w / 2, h * 0.7); matrix(x, w * 0.03, h * 0.85, h * 0.125); x.textAlign = 'right'; x.fillText('VR-26  CPU 1', w * 0.97, h * 0.975); x.beginPath(); x.moveTo(w * 0.03, h * 0.03); x.lineTo(w * 0.095, h * 0.03); x.lineTo(w * 0.03, h * 0.092); x.fill() })
    mark.rotation.x = -Math.PI / 2; mark.position.set(0, i ? 0.0035 : 0.0505, i ? 0.281 : 0); cg.add(mark)
    if (i) { die.mesh.rotation.x = -Math.PI / 2; die.mesh.position.set(0, 0.0226, -0.03); cg.add(die.mesh); touch(cg, 'ai', 0.84, 0.05, 0.84) }
    part(i ? 'cpu2' : 'cpu', cg, 0.75, x, base + 0.115, -1.15, new Vector3())
    // cooler: a copper base, five heat pipes, forty fins under a folded top, spring screws at the corners
    const f = new Kit(); f.box(M.copper, 0.8, 0.04, 0.8, 0, -0.2, 0, 0.006).box(M.alu, 0.98, 0.02, 1.0, 0, -0.17, 0, 0.004)
    for (let k = 0; k < 42; k++) f.box(M.alu, 0.0055, 0.38, 0.98, -0.48 + k * 0.0234, 0.02, 0, 0).box(M.alu, 0.021, 0.004, 0.98, -0.468 + k * 0.0234, 0.21, 0, 0)
    for (const z of [-0.34, -0.17, 0, 0.17, 0.34]) { f.add(M.copper, new CapsuleGeometry(0.022, 0.99, 6, 14), 0, 0.09, z, 0, 0, Math.PI / 2); for (const s of [-1, 1]) f.add(M.copper, new SphereGeometry(0.026, 12, 10), s * 0.508, 0.09, z) }
    for (const a of [-1, 1]) for (const b of [-1, 1]) { f.add(M.steel, new CylinderGeometry(0.03, 0.03, 0.09, 20), a * 0.455, -0.2, b * 0.478); for (let q = 0; q < 4; q++) f.add(M.steel, new TorusGeometry(0.036, 0.005, 6, 20), a * 0.455, -0.225 + q * 0.017, b * 0.478, Math.PI / 2) }
    const fg = f.done(), tag = print(0.42, 0.26, 1400, (x, w, h) => { x.fillStyle = '#0d0d0f'; x.fillRect(0, 0, w, h); x.fillStyle = '#cfccc6'; face(x, h * 0.19, 560); x.fillText(i ? 'AI' : 'Java', h * 0.1, h * 0.27); face(x, h * 0.1, 440); x.fillText(`Heatsink ${i + 1}`, h * 0.1, h * 0.46); x.fillText('Tighten 1, 2, 3, 4', h * 0.1, h * 0.6); x.fillStyle = '#f04a16'; x.fillRect(h * 0.1, h * 0.76, w - h * 0.2, h * 0.05); x.fillStyle = '#cfccc6'; matrix(x, w - h * 0.5, h * 0.12, h * 0.4) }); tag.rotation.x = -Math.PI / 2; tag.position.set(0, 0.2135, 0); fg.add(tag)
    part(i ? 'sink2' : 'sink', fg, 1.65, x, base + 0.34, -1.15, new Vector3(-0.5, 0.1, 0.45))
  }
  // memory
  const dimm = (r: Kit, x: number, y: number, z: number) => {
    r.box(M.stick, 0.014, 0.31, 1.3, x, y, z, 0).box(M.gold, 0.016, 0.026, 1.24, x, y - 0.142, z, 0)
    for (let k = 0; k < 10; k++) { const c = z - 0.585 + k * 0.13; r.box(M.chip, 0.034, 0.1, 0.085, x, y + 0.065, c, 0).box(M.chip, 0.034, 0.1, 0.085, x, y - 0.052, c, 0) }
    for (let k = 0; k < 34; k++) r.box(M.copper, 0.019, 0.009, 0.013, x, y - 0.116, z - 0.6 + k * 0.0364, 0); r.box(M.steel, 0.03, 0.02, 0.05, x, y + 0.13, z, 0)
  }
  { const r = new Kit(); for (const s of [-1, 1]) for (const x of outer) dimm(r, s * x, 0.23, -0.1); const g = r.done(); parts[0].o.add(g) } // the outer banks stay seated
  for (const s of [-1, 1]) {
    const r = new Kit(); inner.forEach((x) => dimm(r, s * x - s * 0.34, 0, 0)); const rg = r.done()
    if (s > 0) { // the stick that faces you wears a heat spreader: folded, screwed and etched
      const px = 0.495 - 0.34 + 0.035, k = new Kit(); k.box(M.alu, 0.012, 0.285, 1.29, px, 0.012, 0, 0.005).box(M.alu, 0.075, 0.01, 1.29, px - 0.032, 0.157, 0, 0.003)
      for (const z of [-0.6, 0.6]) for (const y of [-0.095, 0.118]) k.add(M.steel, new CylinderGeometry(0.012, 0.012, 0.008, 18), px + 0.008, y, z, 0, 0, Math.PI / 2)
      for (const z of [-0.36, 0.36]) k.box(M.steel, 0.02, 0.05, 0.16, px, 0.135, z, 0.004); k.done(rg)
      const t = print(1.16, 0.25, 2200, (x, w, h) => { x.fillStyle = '#17181b'; x.textBaseline = 'alphabetic'; face(x, h * 0.88, 520); x.fillText('SQL', h * 0.05, h * 0.8); face(x, h * 0.135, 520); x.textAlign = 'right'; x.fillText('MySQL', w - h * 0.62, h * 0.32); x.fillText('PostgreSQL', w - h * 0.62, h * 0.5); x.fillText('VR-26  Bank B', w - h * 0.62, h * 0.8); matrix(x, w - h * 0.52, h * 0.32, h * 0.48) }); t.rotation.y = Math.PI / 2; t.position.set(px + 0.0068, 0.008, 0); rg.add(t)
    }
    part(s > 0 ? 'ram2' : 'ram', rg, 1.15, s * 0.34, base + 0.24, -1.15, new Vector3(-0.15, 0.16, 0.4))
  }
  // fans
  const rotors: Group[] = [], wall = new Group()
  for (let i = 0; i < 6; i++) {
    const x = -1.85 + i * 0.74, k = new Kit(), hole = new Path(); hole.absarc(0, 0, 0.322, 0, Math.PI * 2)
    for (const z of [-0.14, 0.14]) k.add(M.dark, plate(0.715, 0.76, 0.03, [hole], 0.006, 0.05), x, 0, z)
    k.add(M.dark, new CylinderGeometry(0.328, 0.328, 0.28, 48, 1, true), x, 0, 0, Math.PI / 2)
    for (const a of [-1, 1]) for (const b of [-1, 1]) { k.add(M.dark, new CylinderGeometry(0.03, 0.03, 0.28, 12), x + a * 0.315, b * 0.335, 0, Math.PI / 2); screw(k, x + a * 0.315, b * 0.335, 0.16, 0.018) }
    for (let q = 0; q < 6; q++) k.add(M.steel, new TorusGeometry(0.075 + q * 0.048, 0.0034, 6, 48), x, 0, 0.165); for (const q of [0.785, 2.356]) k.add(M.steel, new CylinderGeometry(0.004, 0.004, 0.82, 8), x, 0, 0.169, 0, 0, q)
    k.box(M.dark, 0.3, 0.03, 0.2, x, 0.392, 0, 0.01).box(M.lever, 0.08, 0.006, 0.02, x, 0.409, 0.05, 0.002).box(M.rubber, 0.16, 0.05, 0.05, x + 0.2, -0.385, -0.17, 0.006)
    k.done(wall)
    const r = new Group(), rk = new Kit(); rk.add(M.fanBlade, new CylinderGeometry(0.112, 0.118, 0.17, 40), 0, 0, 0, Math.PI / 2).add(M.dark, new CylinderGeometry(0.08, 0.08, 0.004, 40), 0, 0, 0.087, Math.PI / 2)
    for (let b = 0; b < 11; b++) { const g = new PlaneGeometry(0.205, 0.17, 10, 6), p = g.getAttribute('position'); for (let v = 0; v < p.count; v++) { const u = p.getX(v) + 0.1025; p.setZ(v, p.getY(v) * (0.85 - u * 1.4) + Math.sin(u * 13) * 0.022 + p.getY(v) * p.getY(v) * 1.6); p.setX(v, 0.115 + u) } g.computeVertexNormals(); g.rotateX(0.35); g.rotateZ((b / 9) * Math.PI * 2); rk.add(M.fanBlade, g) }
    rk.done(r); r.position.set(x, 0, 0); wall.add(r); rotors.push(r)
  }
  // flat cables run from the board to the drives, under the fans
  { const k = new Kit(); for (const x of [-1.5, -0.45, 0.45, 1.5]) for (let q = 0; q < 14; q++) { const a = x - 0.234 + q * 0.036, y = -top + 0.06; k.add(q === 13 ? M.wire : M.ribbon, new TubeGeometry(new CatmullRomCurve3([[a, y + 0.15, 0.15], [a, y + 0.19, 0.2], [a, y + 0.12, 0.3], [a, y + 0.03, 0.42], [a, y + 0.03, 0.7], [a, y + 0.12, 0.84], [a, y + 0.24, 0.92]].map(([a, b, c]) => new Vector3(a, b, c))), 30, 0.0165, 6)) }
    for (const x of [-1.5, -0.45, 0.45, 1.5]) k.box(M.rubber, 0.6, 0.08, 0.06, x, -0.17, 0.9, 0.006); k.done(root) }
  part('fans', wall, 0.95, 0, 0, 0.52, new Vector3(-2.15, 0.25, 0.15))
  part('front', new Group(), 0, 0, 0, 0, new Vector3(-1.95, 0.32, 2.74))
  // network card, standing at the back
  const nic = new Kit(); nic.box(M.pcb, 0.95, 0.02, 0.74, 0, 0, 0.34, 0).box(M.steel, 0.98, 0.3, 0.02, 0, 0.02, -0.06, 0.006).box(M.gold, 0.6, 0.012, 0.03, -0.05, 0, 0.72, 0)
  for (const x of [-0.3, -0.02]) { nic.box(M.steel, 0.24, 0.17, 0.36, x, 0.1, 0.14, 0.008); for (let q = 0; q < 5; q++) nic.box(M.void, 0.2, 0.004, 0.012, x, 0.1855, 0.02 + q * 0.055, 0) }
  nic.box(M.chip, 0.26, 0.05, 0.26, 0.3, 0.035, 0.36, 0.004); for (let i = 0; i < 12; i++) nic.box(M.alu, 0.25, 0.1, 0.0075, 0.3, 0.11, 0.245 + i * 0.021, 0); for (let i = 0; i < 16; i++) nic.box(i % 3 ? M.copper : M.chip, 0.03, 0.012, 0.018, -0.4 + (i % 8) * 0.055, 0.016, 0.46 + Math.floor(i / 8) * 0.08, 0)
  part('net', nic.done(), 1.45, 0.2, base + 0.2, -2.55, new Vector3(0.3, 0.1, 0.3))
  // ---- rear: supply, ports
  const rear = new Kit(), rz = -D / 2
  for (const y of [0.185, -0.185]) {
    rear.box(M.steel, 1.13, 0.335, 0.84, 1.55, y, rz + 0.42, 0.008)
    rear.box(M.dark, 0.36, 0.25, 0.03, 1.24, y, rz - 0.002, 0.02).box(M.void, 0.25, 0.16, 0.01, 1.24, y, rz - 0.017, 0); for (const x of [-0.065, 0, 0.065]) rear.box(M.alu, 0.016, 0.06, 0.05, 1.24 + x, y + (x ? -0.018 : 0.026), rz - 0.012, 0)
    rear.add(M.void, new CylinderGeometry(0.135, 0.135, 0.008, 48), 1.86, y, rz + 0.001, Math.PI / 2); for (let q = 0; q < 5; q++) rear.add(M.steel, new TorusGeometry(0.028 + q * 0.027, 0.0036, 6, 44), 1.86, y, rz - 0.006); for (const q of [0.785, 2.356]) rear.add(M.steel, new CylinderGeometry(0.0038, 0.0038, 0.28, 8), 1.86, y, rz - 0.008, 0, 0, q)
    rear.add(M.dark, new CapsuleGeometry(0.02, 0.17, 6, 14), 1.55, y, rz - 0.085).box(M.dark, 0.03, 0.03, 0.09, 1.55, y + 0.085, rz - 0.04, 0.008).box(M.dark, 0.03, 0.03, 0.09, 1.55, y - 0.085, rz - 0.04, 0.008).box(M.lever, 0.022, 0.12, 0.03, 2.085, y - 0.06, rz - 0.012, 0.006)
  }
  for (const x of [0.55, 0.27]) { rear.box(M.alu, 0.2, 0.17, 0.3, x, -0.2, rz + 0.17, 0.004); rear.box(M.void, 0.145, 0.115, 0.012, x, -0.21, rz + 0.014, 0); for (let i = 0; i < 8; i++) rear.box(M.gold, 0.008, 0.04, 0.012, x - 0.049 + i * 0.014, -0.165, rz + 0.008, 0) }
  for (const x of [-0.16, -0.41]) { rear.box(M.alu, 0.165, 0.075, 0.2, x, -0.2, rz + 0.12, 0.004).box(M.void, 0.14, 0.05, 0.012, x, -0.2, rz + 0.016, 0).box(M.dark, 0.12, 0.018, 0.02, x, -0.19, rz + 0.012, 0); for (let i = 0; i < 4; i++) rear.box(M.gold, 0.013, 0.002, 0.02, x - 0.045 + i * 0.03, -0.2, rz + 0.011, 0) }
  rear.box(M.dark, 0.33, 0.11, 0.1, -0.78, -0.2, rz + 0.05, 0.01); for (let i = 0; i < 15; i++) rear.box(M.gold, 0.01, 0.01, 0.02, -0.9 + (i % 5) * 0.06, -0.225 + Math.floor(i / 5) * 0.026, rz - 0.006, 0)
  { const k = new Kit(); for (const [x, y] of [[-2.2, 0.4], [-2.2, -0.4], [0.86, 0.4], [0.86, -0.4], [-0.95, -0.4]]) screw(k, -x, y, 0, 0.02); const g = k.done(); g.rotation.y = Math.PI; g.position.z = rz - 0.002; root.add(g) }
  root.add(rear.done())
  const mark = (s: string, x: number, y: number) => { const t = text(s, 0.055, 0.4, 0.08, '#c6cec9', 560, 'center'); t.rotation.y = Math.PI; t.position.set(x, y, rz - 0.006); root.add(t) }
  mark('LAN 1', 0.55, -0.335); mark('LAN 2', 0.27, -0.335); mark('USB', -0.285, -0.335); mark('Serial', -0.78, -0.335)
  const rest = print(1.1, 0.4, 1500, (x, w, h) => { x.fillStyle = '#c4c7cb'; x.textBaseline = 'alphabetic'; face(x, h * 0.66, 520); x.fillText('REST', 4, h * 0.56); face(x, h * 0.135, 480); x.fillText('GET   POST   PUT   DELETE', 10, h * 0.84) }); rest.rotation.y = Math.PI; rest.position.set(-1.58, -0.19, rz - 0.006); root.add(rest)
  const link = lamp(root, 0.62, -0.075, rz - 0.012, '#ffb27a', 0.015, true), busy = lamp(root, 0.48, -0.075, rz - 0.012, '#ffd9a0', 0.015, true)

  // ---- the cable for Contact
  const cable = new Group(), ck = new Kit()
  ck.box(M.clear, 0.128, 0.1, 0.24, 0, 0, 0, 0.008).box(M.clear, 0.05, 0.02, 0.17, 0, 0.062, -0.02, 0.006); for (let i = 0; i < 8; i++) ck.box(M.gold, 0.007, 0.012, 0.09, -0.049 + i * 0.014, 0.045, 0.07, 0)
  ck.box(M.wire, 0.118, 0.1, 0.13, 0, -0.004, -0.165, 0.024); for (let i = 0; i < 6; i++) ck.add(M.wire, new CylinderGeometry(0.047 - i * 0.0026, 0.049 - i * 0.0026, 0.012, 20), 0, 0, -0.245 - i * 0.021, Math.PI / 2)
  ck.add(M.wire, new TubeGeometry(new CatmullRomCurve3([[0, 0, -0.25], [0, -0.01, -0.6], [0.05, -0.08, -1.1], [0.25, -0.2, -1.7], [0.3, -0.21, -2.6], [0.05, -0.21, -3.8], [-0.6, -0.21, -7], [-1.6, -0.21, -14], [-1.2, -0.21, -30]].map(([a, b, c]) => new Vector3(a, b, c))), 260, 0.03, 18))
  ck.done(cable); cable.position.set(0.55, -0.21, rz - 0.06); root.add(cable)

  const traces = makeTraces(env); parts[0].o.add(traces.g)
  /** Points the exploded view's labels hang from, in the server's own space. */
  const pin = (key: string): Vector3 => { const p = (k: string, x: number, y: number, z: number) => parts.find((q) => q.key === k)!.o.position.clone().add(new Vector3(x, y, z)); switch (key) { case 'lid': return lid.position.clone().add(new Vector3(-W / 2, 0, 0.6)); case 'ram': return p('ram', -0.16, 0.16, 0.4); case 'cpu': return p('cpu', -0.41, 0, 0.2); case 'drives': return drives[3].o.position.clone().add(new Vector3(-0.6, 0, D / 2)); case 'net': return p('net', 0.47, 0, 0.5); case 'cpu2': return p('cpu2', 0.41, 0, 0.1); default: return p('power', 2.15, 0, 0.7) } }
  return { root, shell, pin, traces, readout, die, hits, drives, lid, parts, rotors, lamps, powerLamp, ringMat, button, hit, cable, link, busy, materials: M }
}
export type Server = ReturnType<typeof makeServer>
