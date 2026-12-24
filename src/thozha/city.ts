import { AdditiveBlending, BackSide, BoxGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, DirectionalLight, DoubleSide, FogExp2, Group, HemisphereLight, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, PointLight, Quaternion, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, TubeGeometry, Vector3, type Texture } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { floorplan } from '../three/die'
import { Kit } from '../three/server'
import { canvas, type as face } from '../three/textures'
import { CHEER, clamp, Crew, during, HUE, IDLE, lanes, loadCrew, seeded, smooth, WATCH, WORK, type Key, type Vat } from './kit'
import { COLS, ROWS, Snake } from './snake'

const S = 1.05, HW = (COLS * S) / 2, HD = (ROWS * S) / 2, cx = (i: number) => (i - (COLS - 1) / 2) * S, cz = (j: number) => (j - (ROWS - 1) / 2) * S, GATE = -14.5, ROAD = 4, DEPOT = -25
/** The states a task really goes through, and when each one happens in the film. */
export const STATES = [{ name: 'Created', t: 4.7 }, { name: 'Planning', t: 5.55 }, { name: 'Waiting for approval', t: 6.6 }, { name: 'Running', t: 7.35 }, { name: 'Verifying', t: 8.5 }, { name: 'Running', t: 9.12 }, { name: 'Verifying', t: 9.92 }, { name: 'Completed', t: 10.5 }]
export const FAIL = 8.86
export const stateAt = (t: number) => { let i = -1; while (i < STATES.length - 1 && t >= STATES[i + 1].t) i++; return i }

/** The world inside the chip, and the crew that does the work. */
export class City {
  scene = new Scene(); crew!: Crew; private env: Texture; private u = { time: { value: 0 }, gain: { value: 1 } }; private n: number
  private tiles: InstancedMesh; private walls: InstancedMesh; private body: InstancedMesh; private head: Group; private food: Group; private wallMat: MeshStandardMaterial; private bodyMat: MeshStandardMaterial; private headMat: MeshStandardMaterial
  private plan: ShaderMaterial; private arm = new Group(); private gate: MeshBasicMaterial; private gateLight = new PointLight('#d6b77c', 0, 12, 1.4); private gantry = new Group(); private trolley = new Group(); private scan: ShaderMaterial; private scanner: Mesh; private packet = new Group(); private beam: ShaderMaterial; private play = new Snake(); private wallAt: { x: number; z: number; rot: number; gap: boolean; post?: boolean }[] = []
  private sign: CanvasTexture; private sc = document.createElement('canvas'); private seen = ''; private signLight = new PointLight('#cfe0d2', 0, 26, 1.3); private leg: Uint8Array; private wait: Float32Array; private o = new Object3D(); private built = -1; private red = new PointLight('#ff5a48', 0, 16, 1.4)
  path: Key[] = [[4.44, 2, 74, 30, 0, 0, 0], [4.72, 27, 30, 40, 0, 3, -4, 1.1], [5, 24, 9.5, 29, -1, 4.6, -6, 1.3], [5.5, 9, 6, 22, 0, 4, -5, 1.35], [6, -6.5, 8.2, 14.5, 0.4, 0.6, -0.6, 1.8], [6.55, -9, 3.4, 14, -13, 1.6, 4, 1.3], [7, -7.6, 2.5, 8.6, -14.6, 2.0, 3.9, 1.5], [7.4, -12, 3.2, 13.4, -9.4, 0.8, 2.5, 1.3], [8, -3.4, 8.4, 17.4, 0.2, 0.6, -0.6, 1.45], [8.5, 13, 9, 15.5, 1, 0, 0, 1.45], [9, 18.4, 5, 10.4, 9, 0.5, 0.2, 1.5], [9.5, 14.8, 2.1, 6.8, 8.7, 0.9, 0.4, 1.4], [10, 1.5, 5.6, 14.6, 3.6, 0.6, -0.4, 1.5], [10.5, -8, 7, 17.5, 0, 2, -3, 1.45], [11, 0, 11.5, 29, 0, 5.2, -4, 1.4], [11.3, 0, 26, 18, 0, 2, 0, 1.2], [11.56, 0, 80, 6, 0, 0, -1]]

  constructor(env: Texture, small: boolean) {
    this.env = env; this.n = small ? 64 : 116; this.leg = new Uint8Array(this.n); this.wait = new Float32Array(this.n)
    const s = this.scene, r = seeded(23), haze = '#120c09'; s.background = new Color(haze); s.fog = new FogExp2(haze, 0.0135)
    const std = (o: ConstructorParameters<typeof MeshStandardMaterial>[0]) => new MeshStandardMaterial({ envMap: env, ...o })
    // the ground is the silicon itself
    const plan = floorplan(); plan.wrapS = plan.wrapT = RepeatWrapping; plan.repeat.set(5, 5); const ground = new Mesh(new PlaneGeometry(300, 300), std({ map: plan, metalness: 0.75, roughness: 0.44, envMapIntensity: 0.75, color: '#8b8580' })); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; s.add(ground)
    const sky = new Mesh(new SphereGeometry(190, 40, 20), new ShaderMaterial({ side: BackSide, depthWrite: false, fog: false, uniforms: { ...this.u }, vertexShader: 'varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 vP; void main() { float h = vP.y; vec3 c = mix(vec3(0.040, 0.020, 0.012), vec3(0.0045, 0.0045, 0.006), smoothstep(-0.02, 0.42, h)); float d = distance(normalize(vP.xz + 1e-4), normalize(vec2(-0.45, -1.0))); c += vec3(0.30, 0.105, 0.035) * exp(-d * d * 1.7) * exp(-max(h, 0.0) * 9.0); gl_FragColor = vec4(c, 1.0); }' })); s.add(sky)

    // ---- towers of memory and logic
    const box = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), list: { m: Matrix4; hot: number }[] = [], q = new Quaternion(), put = (x: number, y: number, z: number, w: number, h: number, d: number, hot: number) => list.push({ m: new Matrix4().compose(new Vector3(x, y, z), q, new Vector3(w, h, d)), hot })
    for (let i = -13; i <= 13; i++) for (let j = -13; j <= 11; j++) {
      const x = i * 7 + (r() - 0.5) * 1.6, z = j * 7 + (r() - 0.5) * 1.6 - 3, d = Math.hypot(x, z); if (Math.abs(x) < 17 && z > -17 && z < 58) continue; if (x < 0 && x > -37 && z > -8 && z < 20) continue; if (x > 0 && x < 34 && z > 0 && z < 46) continue; if (Math.abs(x) < 3.4 || r() < 0.1) continue
      const back = z < -14 ? 1 : 0.55, h = (3 + Math.pow(r(), 2.2) * 24 * back) * clamp(d / 30, 0.5, 1.25), w = 3 + r() * 2.2, e = 3 + r() * 2.2, hot = r() < 0.42 ? 0.35 + r() * 0.65 : r() * 0.18
      put(x, 0, z, w, h * 0.72, e, hot); put(x + (r() - 0.5) * 0.7, h * 0.72, z + (r() - 0.5) * 0.7, w * 0.72, h * 0.28, e * 0.72, hot * 0.7); if (r() > 0.45) put(x, h, z, w * 0.3, 0.5 + r() * 1.6, e * 0.3, 0); if (r() > 0.7) put(x + w * 0.62, 0, z, 0.6, h * 0.5, 0.9, 0)
    }
    const stone = std({ color: '#4a474a', metalness: 0.72, roughness: 0.38, envMapIntensity: 0.85 }), hot = new Float32Array(list.map((l) => l.hot)); stone.onBeforeCompile = (p) => {
      p.uniforms.time = this.u.time; p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\nattribute float hot; varying float vHot; varying vec3 vW, vNn;').replace('#include <project_vertex>', '#include <project_vertex>\nvHot = hot; vW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; vNn = normal;')
      p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nuniform float time; varying float vHot; varying vec3 vW, vNn; float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }').replace('#include <color_fragment>', `#include <color_fragment>
        vec2 wp = vec2(abs(vNn.x) > 0.5 ? vW.z : vW.x, vW.y); float side = 1.0 - step(0.5, abs(vNn.y)); vec2 g = wp * vec2(1.7, 4.6), id = floor(g), f = fract(g), wd = fwidth(g) + 0.0001; float detail = 1.0 - smoothstep(0.25, 0.9, max(wd.x, wd.y));
        float line = max(smoothstep(0.10, 0.04, f.y), smoothstep(0.08, 0.03, f.x)) * side * detail, layer = step(0.93, fract(vW.y * 0.4)) * side; diffuseColor.rgb *= 1.0 - 0.45 * line; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.23, 0.13), layer * 0.7); float pin = step(vW.y, 0.5) * side; diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.012), vec3(0.42, 0.29, 0.12), step(0.62, fract(wp.x * 2.6)) * detail), pin);`)
        .replace('#include <emissivemap_fragment>', `float on = step(1.0 - vHot * 0.42, h2(id + floor(time * 0.35 + h2(id.yx) * 6.0) * 0.13 * step(0.8, h2(id * 1.7)))) * side, win = smoothstep(0.08, 0.14, f.x) * smoothstep(0.92, 0.86, f.x) * smoothstep(0.34, 0.44, f.y) * smoothstep(0.76, 0.66, f.y);
        totalEmissiveRadiance += mix(mix(vec3(1.0, 0.36, 0.12), vec3(1.0, 0.76, 0.52), h2(id * 3.1)), vec3(0.50, 0.78, 0.55), step(0.86, h2(floor(vW.xz / 7.0) + 3.0))) * on * mix(0.34, win, detail) * (0.35 + 0.75 * h2(id + 7.0)) * step(1.1, vW.y);`) }
    const towers = new InstancedMesh(box, stone, list.length); box.setAttribute('hot', new InstancedBufferAttribute(hot, 1)); list.forEach((l, i) => towers.setMatrixAt(i, l.m)); towers.receiveShadow = true; towers.frustumCulled = false; s.add(towers)

    // copper avenues, and gold wires that cross the whole sky
    const roads: [[number, number][], number, string][] = [[[[0, 60], [0, 9]], 12, HUE.ember], [[[-60, 4], [-40, 4], [-30.5, 4]], 8, HUE.ember], [[[0, -16], [0, -60]], 14, HUE.ember], [[[20, -6], [30, -16], [30, -70]], 9, HUE.sage], [[[18, 4], [70, 4]], 9, HUE.ember], [[[-20, -10], [-32, -22], [-32, -70]], 9, HUE.sage]]
    for (const [p, n, hue] of roads) { const l = lanes(p, n, 0.32, 0.075, 0.012, this.u, hue, env); s.add(new Mesh(l.g, l.metal), new Mesh(l.g, l.light)) }
    const gold = std({ color: '#d7a951', metalness: 1, roughness: 0.26, envMapIntensity: 1.1 }), wires = new Kit(); for (let i = 0; i < 9; i++) { const x = -52 + i * 13, a = new CatmullRomCurve3([new Vector3(x, 0, -34), new Vector3(x * 1.02, 26 + (i % 3) * 3, -42), new Vector3(x * 1.12, 38 + (i % 2) * 5, -64), new Vector3(x * 1.3, 26, -100), new Vector3(x * 1.4, 0, -128)]); wires.add(gold, new TubeGeometry(a, 56, 0.34, 10)).add(gold, new SphereGeometry(1.15, 20, 10).scale(1, 0.55, 1), x, 0.2, -34) } s.add(wires.done())

    // ---- the plaza where the game is built
    const kit = new Kit(), steel = std({ color: '#6d7177', metalness: 1, roughness: 0.38 }), dark = std({ color: '#141518', metalness: 0.55, roughness: 0.5 }), paint = std({ color: '#e2571f', metalness: 0.15, roughness: 0.48 })
    kit.box(std({ color: '#1d1e22', metalness: 0.6, roughness: 0.42 }), COLS * S + 6.4, 0.12, ROWS * S + 6, 0, -0.045, 0, 0.05).box(dark, COLS * S + 0.5, 0.06, ROWS * S + 0.5, 0, 0.035, 0, 0.02).box(dark, 15.5, 0.08, 2.6, -19, -0.03, ROAD, 0.03).box(dark, 13, 0.08, 14, DEPOT - 3, -0.03, 4, 0.05)
    for (const z of [-HD - 1.7, HD + 1.7]) kit.box(steel, COLS * S + 3, 0.07, 0.09, 0, 0.05, z, 0.01).box(steel, COLS * S + 3, 0.07, 0.09, 0, 0.05, z + 0.28, 0.01)
    // stores: tiles and blocks, stacked and waiting
    const tile = std({ color: '#7d9a7c', metalness: 0.1, roughness: 0.45 }), pale = std({ color: '#2a322d', metalness: 0.2, roughness: 0.42 })
    for (let i = 0; i < 26; i++) { const x = DEPOT - 7.5 + (i % 7) * 1.5, z = i < 7 ? -1.6 : i < 14 ? -0.2 : i < 21 ? 9 : 10.4, h = 2 + Math.floor(r() * 5); for (let k = 0; k < h; k++) kit.box((i + k) % 5 ? pale : tile, 0.95, 0.2, 0.95, x + (r() - 0.5) * 0.06, 0.12 + k * 0.215, z + (r() - 0.5) * 0.06, 0.03) }
    for (let i = 0; i < 9; i++) kit.box(i % 3 ? pale : tile, 0.34, 0.26, 0.34, GATE - 1.2 - (i % 5) * 0.5, 0.14 + (i > 4 ? 0.27 : 0), ROAD - 1.75, 0.02)
    // shelves at the store
    for (const z of [1.4, 7.2]) { for (let k = 0; k < 4; k++) kit.box(steel, 8, 0.06, 0.8, DEPOT - 3, 0.5 + k * 0.85, z, 0.01); for (let k = 0; k < 5; k++) kit.box(steel, 0.08, 3.3, 0.8, DEPOT - 7 + k * 2, 1.65, z, 0.01); for (let k = 0; k < 36; k++) if (r() > 0.2) kit.box(k % 4 ? pale : tile, 0.62, 0.42, 0.55, DEPOT - 6.6 + (k % 9) * 0.9, 0.75 + Math.floor(k / 9) * 0.85, z, 0.03) }
    // the gate
    for (const e of [-1, 1]) kit.box(dark, 0.55, 3.5, 0.55, GATE, 1.75, ROAD + e * 1.75, 0.05).box(steel, 0.62, 0.1, 0.62, GATE, 3.5, ROAD + e * 1.75, 0.02); kit.box(dark, 0.6, 0.62, 4.1, GATE, 3.85, ROAD, 0.06); s.add(kit.done())
    this.gate = new MeshBasicMaterial({ color: '#000' }); for (const e of [-1, 1]) { const l = new Mesh(new RoundedBoxGeometry(0.03, 2.5, 0.07, 1, 0.01), this.gate); l.position.set(GATE + 0.29, 1.85, ROAD + e * 1.75); s.add(l); const b = l.clone(); b.position.x = GATE - 0.29; s.add(b) }
    const label = new Mesh(new PlaneGeometry(3.4, 0.5), new MeshBasicMaterial({ transparent: true, map: canvas(1360, 200, (x, w, h) => { x.fillStyle = '#f2ece3'; x.textAlign = 'center'; x.textBaseline = 'middle'; face(x, 130, 500); x.fillText('Approval', w / 2, h * 0.54) }, true) })); label.position.set(GATE + 0.31, 3.86, ROAD); label.rotation.y = Math.PI / 2; s.add(label)
    const bar = new Kit(); for (let i = 0; i < 9; i++) bar.box(i % 2 ? dark : paint, 0.1, 0.16, 0.345, 0, 0, 0.17 + i * 0.345, 0.01); bar.done(this.arm); this.arm.position.set(GATE, 1.12, ROAD - 1.5); s.add(this.arm, this.gateLight); this.gateLight.position.set(GATE + 1.2, 2.7, ROAD)

    // ---- the plan, drawn on the ground in light before anything is built
    this.plan = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...this.u, k: { value: 0 }, a: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `uniform float k, a, time; varying vec2 vUv; void main() { vec2 g = vUv * vec2(${COLS}.0, ${ROWS}.0), f = abs(fract(g - 0.5) - 0.5), w = fwidth(g); vec2 l = 1.0 - smoothstep(w * 0.7, w * 1.9, f); float edge = max(vUv.x, 1.0 - vUv.y) * 0.75 + vUv.x * 0.25, on = smoothstep(edge - 0.015, edge + 0.01, k * 1.05), tip = on * (1.0 - smoothstep(0.0, 0.07, k * 1.05 - edge)); vec2 c = floor(g); float body = step(abs(c.y - 5.0), 0.1) * step(1.5, c.x) * step(c.x, 5.5), box = max(abs(fract(g.x) - 0.5), abs(fract(g.y) - 0.5)); body *= smoothstep(0.42, 0.40, box) * (0.25 + 0.75 * smoothstep(0.30, 0.34, box)); float food = step(length(g - vec2(11.5, 6.5)), 0.32) * (0.4 + 0.6 * step(0.24, length(g - vec2(11.5, 6.5)))); float line = max(l.x, l.y); vec3 col = vec3(0.61, 0.73, 0.60) * line * 0.75 + vec3(0.75, 0.95, 0.72) * body * smoothstep(0.55, 0.8, k) + vec3(1.0, 0.40, 0.16) * food * 1.6 * smoothstep(0.8, 0.95, k) + vec3(1.0, 0.75, 0.5) * tip * (0.25 + line * 2.2); gl_FragColor = vec4(col * on * a, 1.0); }` })
    const draft = new Mesh(new PlaneGeometry(COLS * S, ROWS * S), this.plan); draft.rotation.x = -Math.PI / 2; draft.position.y = 0.085; s.add(draft)

    // ---- the game, full size
    const cell = new RoundedBoxGeometry(S * 0.94, 0.16, S * 0.94, 2, 0.05); this.tiles = new InstancedMesh(cell, std({ color: '#2b332e', metalness: 0.25, roughness: 0.36 }), COLS * ROWS); this.tiles.receiveShadow = this.tiles.castShadow = true; this.tiles.frustumCulled = false; s.add(this.tiles)
    for (let i = 0; i < COLS; i++) for (const e of [-1, 1]) this.wallAt.push({ x: cx(i), z: e * (HD + 0.3), rot: 0, gap: false }); for (let j = 0; j < ROWS; j++) for (const e of [-1, 1]) this.wallAt.push({ x: e * (HW + 0.3), z: cz(j), rot: 1, gap: e > 0 && j >= 4 && j <= 7 }); for (const a of [-1, 1]) for (const b of [-1, 1]) this.wallAt.push({ x: a * (HW + 0.3), z: b * (HD + 0.3), rot: 0, gap: false, post: true })
    this.wallMat = std({ color: '#aeb6ad', metalness: 0.2, roughness: 0.4 }); this.walls = new InstancedMesh(new RoundedBoxGeometry(S * 0.97, 0.85, 0.34, 2, 0.06), this.wallMat, this.wallAt.length); this.walls.castShadow = this.walls.receiveShadow = true; this.walls.frustumCulled = false; s.add(this.walls)
    this.bodyMat = std({ color: '#7fae7b', metalness: 0.05, roughness: 0.38, emissive: '#23371f', emissiveIntensity: 0.6 }); this.headMat = this.bodyMat.clone(); this.headMat.color.set('#c3e2bd')
    this.body = new InstancedMesh(new RoundedBoxGeometry(S * 0.86, S * 0.74, S * 0.86, 3, 0.16), this.bodyMat, 40); this.body.castShadow = this.body.receiveShadow = true; this.body.frustumCulled = false
    this.head = new Group(); const hk = new Kit(); hk.box(this.headMat, S * 0.92, S * 0.84, S * 0.92, 0, 0, 0, 0.2); for (const e of [-1, 1]) hk.add(std({ color: '#0a0c0b', roughness: 0.15 }), new SphereGeometry(0.1, 16, 12), e * 0.24, 0.2, 0.42); hk.done(this.head); this.food = new Group(); const fk = new Kit(); fk.add(std({ color: '#ff5a22', roughness: 0.3, emissive: '#ff4a14', emissiveIntensity: 0.9 }), new SphereGeometry(0.36, 28, 18)).add(steel, new CylinderGeometry(0.02, 0.03, 0.2, 8), 0, 0.42, 0); fk.done(this.food); s.add(this.body, this.head, this.food, this.red); this.red.position.set(HW + 2, 2.4, 0)

    // a gantry that sets the tiles
    const gk = new Kit(); for (const z of [-HD - 1.56, HD + 1.84]) gk.box(paint, 0.4, 4.3, 0.34, 0, 2.3, z, 0.04).box(dark, 1.5, 0.3, 0.5, 0, 0.24, z, 0.05); gk.box(paint, 0.5, 0.42, ROWS * S + 4.2, 0, 4.6, 0.14, 0.04).box(dark, 0.2, 0.1, ROWS * S + 3.6, 0, 4.34, 0.14, 0.02); gk.done(this.gantry); const tk = new Kit(); tk.box(steel, 0.8, 0.34, 0.8, 0, 4.2, 0, 0.05).box(dark, 0.05, 2, 0.05, 0.2, 3.1, 0, 0).box(dark, 0.05, 2, 0.05, -0.2, 3.1, 0, 0).box(steel, 0.8, 0.1, 0.8, 0, 2.1, 0, 0.03).box(tile, 0.9, 0.16, 0.9, 0, 1.96, 0, 0.04); tk.done(this.trolley); this.gantry.add(this.trolley); s.add(this.gantry)

    // the sweep of light that checks the work
    this.scan = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { hue: { value: new Color(HUE.sage) }, a: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 hue; uniform float a; varying vec2 vUv; void main() { gl_FragColor = vec4(hue * a * (pow(clamp(1.0 - vUv.y, 0.0, 1.0), 2.2) * 0.42 + smoothstep(0.03, 0.0, vUv.y) * 2.0) * smoothstep(0.0, 0.03, vUv.x) * smoothstep(1.0, 0.97, vUv.x), 1.0); }' }); this.scanner = new Mesh(new PlaneGeometry(ROWS * S + 0.6, 3), this.scan); this.scanner.rotation.y = Math.PI / 2; this.scanner.position.y = 1.65; s.add(this.scanner)

    // ---- the request arrives as light, and the answer leaves the same way
    const core = new Mesh(new RoundedBoxGeometry(0.9, 0.9, 0.9, 3, 0.16), new MeshBasicMaterial({ color: new Color('#ff8a4a').multiplyScalar(2.2) })); const pl = new PointLight('#ff8240', 60, 40, 1.5); this.packet.add(core, pl); s.add(this.packet)
    this.beam = new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { ...this.u, a: { value: 0 }, up: { value: -1 }, hue: { value: new Color(HUE.ember) } }, vertexShader: 'varying vec2 vUv; varying float vF; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vF = abs(normalize(normalMatrix * normal).z); gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform float time, a, up; uniform vec3 hue; varying vec2 vUv; varying float vF; void main() { float s = fract(vUv.y * 5.0 - time * 0.7 * up); gl_FragColor = vec4(hue * a * (0.10 + 0.5 * pow(s, 9.0)) * pow(vF, 2.0) * smoothstep(0.0, 0.02, vUv.y), 1.0); }' }); const shaft = new Mesh(new CylinderGeometry(1.5, 1.1, 90, 40, 1, true), this.beam); shaft.position.y = 45; s.add(shaft)

    // ---- the board everyone reads: the request, and the task's own timeline
    this.sc.width = small ? 1024 : 1536; this.sc.height = this.sc.width * 0.44; this.sign = new CanvasTexture(this.sc); this.sign.colorSpace = SRGBColorSpace; this.sign.anisotropy = 8
    const wall = new Kit(); wall.box(dark, 20.6, 9.2, 0.7, 0, 8.4, -14.6, 0.12); for (const x of [-7.5, 7.5]) wall.box(steel, 0.6, 5, 0.5, x, 2.2, -14.6, 0.05); s.add(wall.done()); const pic = new Mesh(new PlaneGeometry(20, 8.8), new MeshBasicMaterial({ map: this.sign, fog: false })); pic.position.set(0, 8.4, -14.23); s.add(pic, this.signLight); this.signLight.position.set(0, 7.5, -9)

    const key = new DirectionalLight('#ffe3c8', 2.3); key.position.set(-24, 30, 17); key.castShadow = true; key.shadow.mapSize.setScalar(small ? 1536 : 2560); Object.assign(key.shadow.camera, { left: -30, right: 24, top: 20, bottom: -20, near: 4, far: 80 }); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.04; key.shadow.radius = 3
    const rim = new DirectionalLight('#ff9a66', 0.5); rim.position.set(10, 9, -30); s.add(key, rim, new HemisphereLight('#aeb9c9', '#2a1710', 0.42)); this.box(-1)
  }
  vat!: Vat
  async load(url: string) {
    this.crew = new Crew((this.vat = await loadCrew(url)), this.n, new RoundedBoxGeometry(0.34, 0.26, 0.34, 2, 0.03), new MeshStandardMaterial({ color: '#7d9a7c', roughness: 0.45, envMap: this.env }), this.env); this.scene.add(this.crew.mesh, this.crew.loads); this.settle(4.6)
  }
  /** Which tiles are down, which walls are up. */
  private box(p: number, wall = 0, gap = 0) {
    const key = p + wall * 7 + gap * 31; if (key === this.built) return; this.built = key; const o = this.o; o.rotation.set(0, 0, 0)
    for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) { const n = i * ROWS + (i % 2 ? ROWS - 1 - j : j), a = clamp(p * (COLS * ROWS + 6) - n, 0, 6) / 6, e = 1 - Math.pow(1 - a, 3); o.position.set(cx(i), 0.1 + (1 - e) * 1.7, cz(j)); o.scale.setScalar(a > 0 ? 0.6 + 0.4 * e : 0.0001); o.updateMatrix(); this.tiles.setMatrixAt(n, o.matrix) } this.tiles.instanceMatrix.needsUpdate = true
    this.wallAt.forEach((w, i) => { const a = w.gap ? gap * 4 - ((i >> 1) % 4) : wall * 14 - Math.abs(w.x + w.z * 0.6) * 0.6, k = smooth(0, 1, a); o.position.set(w.x, -0.4 + k * 0.86, w.z); o.rotation.y = w.rot * Math.PI / 2; o.scale.setScalar(k > 0 ? 1 : 0.0001); if (w.post && k > 0) o.scale.set(0.42, 1.12, 1.3); o.updateMatrix(); this.walls.setMatrixAt(i, o.matrix) }); this.walls.instanceMatrix.needsUpdate = true; o.rotation.set(0, 0, 0)
  }
  /** Where each one should be at this moment of the story. */
  private job(i: number, t: number, dt: number) {
    const c = this.crew, n = this.n, k = i / n, h = (i * 0.618034) % 1, h2 = (i * 0.381966 + 0.13) % 1, row = i % 3
    // a place on the edge of the plaza, facing in
    const per = k * 2 * (2 * HW + 2 * HD), off = 1.1 + row * 0.62; let x = 0, z = 0; if (per < 2 * HW) { x = -HW + per; z = -HD - off } else if (per < 2 * HW + 2 * HD) { x = HW + off; z = -HD + per - 2 * HW } else if (per < 4 * HW + 2 * HD) { x = HW - (per - 2 * HW - 2 * HD); z = HD + off } else { x = -HW - off; z = HD - (per - 4 * HW - 2 * HD) } x += (h - 0.5) * 0.5; z += (h2 - 0.5) * 0.5
    const look = (tx: number, tz: number) => Math.atan2(tx - x, tz - z), go = (f: number, then: number, carry = false) => c.step(i, dt, x, z, f, then, carry, 0.02)
    if (t < 5.35) { if (t < 5.02 && h > 0.45) { const a = h2 * 6.28; x = Math.cos(a) * (13 + h * 7); z = Math.sin(a) * (9.5 + h * 5) + 2 } go(look(0, 0), t < 5.0 ? (h > 0.4 ? WATCH : IDLE) : WATCH); return }
    if (t < 6.5) { if (i % 4 === 0) { x = cx(h * 15); z = cz(h2 * 11); go(h * 6.28, WORK) } else go(look(0, 0), h > 0.5 ? IDLE : WATCH); return }
    const haul = i % 5 < 2
    if (t < 7.34) { if (haul) { const q = Math.floor(i / 5) * 2 + (i % 5); x = GATE - 1.3 - Math.floor(q / 2) * 0.72 - h * 0.1; z = ROAD + (q % 2 ? 0.55 : -0.55) + (h2 - 0.5) * 0.2; go(Math.PI / 2, h > 0.7 ? WATCH : IDLE) } else go(look(0, 0), h > 0.5 ? IDLE : WATCH); return }
    if (t < 8.24) {
      const front = Math.min(COLS - 1, smooth(7.45, 8.32, t) * COLS)
      if (haul) { const out = this.leg[i] === 1; if (out) { x = cx(Math.max(0, front - 1.5 - h * 3)); z = cz(1 + h2 * 9) } else { x = DEPOT + 1.5 + h * 1.6; z = 2.6 + h2 * 3 } const there = go(out ? 1.57 : -1.57, WORK, out); if (there) { this.wait[i] += dt; if (this.wait[i] > 0.5 + h) { this.wait[i] = 0; this.leg[i] = out ? 0 : 1 } } return }
      if (i % 5 < 4) { x = cx(clamp(front - 0.6 - h * 4.5, 0, 15)); z = clamp(z, -HD + 0.6, HD - 0.6) * (0.45 + 0.55 * h2); go(1.57 + (h - 0.5) * 2, WORK) } else go(look(cx(front), 0), WATCH); return
    }
    if (t > FAIL + 0.1 && t < 9.72 && i % 4 === 1) { const q = Math.floor(i / 4), m = this.n / 4; x = HW + 0.95 + (q % 2) * 0.8; z = cz(q % 4 < 2 ? 2.6 + (q / m) * 1.5 : 6.5 + (q / m) * 1.6); go(-Math.PI / 2, WORK); return }
    go(look(0, 0), t > 10.42 ? CHEER : WATCH)
  }
  private last = 0
  /** Put everyone where they belong at once: after a jump, or when nothing should move. */
  settle(t: number) { for (let i = 0; i < this.n; i++) { this.leg[i] = i % 2; this.crew.pace[i] *= 60; this.job(i, t, 1); this.crew.pace[i] /= 60; if (t > 7.34 && t < 8.5 && i % 5 < 2) { const h = (i * 0.318) % 1; this.crew.place(i, DEPOT + 2 + h * (this.crew.x[i] - DEPOT - 2), ROAD + (i % 2 ? 0.5 : -0.5), this.leg[i] ? 1.57 : -1.57) } this.job(i, t, 0.3) } this.crew.done(); this.last = t }
  private post(t: number) {
    const now = stateAt(t), bad = t > FAIL && t < 9.5, key = `${now}${bad}`; if (key === this.seen) return; this.seen = key
    const c = this.sc, x = c.getContext('2d')!, W = 1536, H = W * 0.44; x.setTransform(c.width / W, 0, 0, c.width / W, 0, 0); x.fillStyle = '#0a0c0b'; x.fillRect(0, 0, W, H); x.textBaseline = 'alphabetic'
    face(x, 34, 440); x.fillStyle = '#98a49e'; x.fillText('Request', 56, 76); face(x, 66, 480); x.fillStyle = '#ebefea'; ['Build me a', 'snake game.', 'Test it before', 'you show me.'].forEach((l, i) => x.fillText(l, 54, 160 + i * 80))
    if (bad) { face(x, 38, 480); x.fillStyle = '#d28a80'; x.fillText('Check failed: the wall', 56, H - 96); x.fillText('does not stop the snake', 56, H - 48) } else if (now === STATES.length - 1) { face(x, 38, 480); x.fillStyle = '#9cb99a'; x.fillText('All checks passed', 56, H - 48) }
    x.fillStyle = '#263029'; x.fillRect(736, 40, 2, H - 80); STATES.forEach((s, i) => { const y = 82 + i * 77, on = i <= now, cur = i === now, hue = s.name.startsWith('Waiting') ? HUE.wait : i === 4 && t > FAIL ? HUE.fail : HUE.sage; if (i) { x.fillStyle = on ? '#5d7060' : '#202722'; x.fillRect(799, y - 66, 2, 46) } x.fillStyle = on ? hue : '#263029'; x.beginPath(); x.arc(800, y - 11, cur ? 13 : 8, 0, 7); x.fill(); face(x, cur ? 48 : 40, cur ? 560 : 420); x.fillStyle = cur ? '#ebefea' : on ? '#98a49e' : '#48524c'; x.fillText(s.name, 846, y + 3); if (i === 4 && t > FAIL) { face(x, 32, 440); x.fillStyle = HUE.fail; x.textAlign = 'right'; x.fillText('failed', W - 60, y + 1); x.textAlign = 'left' } })
    this.sign.needsUpdate = true
  }
  /** The snake, along a path measured in cells. */
  private draw(cells: [number, number][], show: number) {
    const o = this.o, y = 0.56; cells.slice(1).forEach(([i, j], n) => { const k = smooth(0, 1, show * (cells.length + 1) - n); o.position.set(cx(i), y + (1 - k) * 2.2, cz(j)); o.scale.setScalar(k > 0 ? Math.max(0.001, k) * (1 - (n / cells.length) * 0.16) : 0.0001); o.updateMatrix(); this.body.setMatrixAt(n, o.matrix) }); this.body.count = Math.min(40, cells.length - 1); this.body.instanceMatrix.needsUpdate = true
    const [a, b] = cells, k = smooth(0.7, 1, show); this.head.visible = k > 0; this.head.position.set(cx(a[0]), y + 0.03 + (1 - k) * 2.2, cz(a[1])); this.head.rotation.y = Math.atan2(a[0] - b[0], a[1] - b[1])
  }
  private flow = 0; private prev: [number, number][] = []
  update(t: number, time: number, dt: number) {
    this.u.time.value = time
    if (Math.abs(t - this.last) > 1.1) this.settle(t); this.last = t; if (dt > 0) { this.crew.hurry = 1 + 1.7 * Math.max(during(8.2, 8.3, 8.8, 9, t), during(9.6, 9.72, 10, 10.2, t)); for (let i = 0; i < this.n; i++) this.job(i, t, dt); this.crew.done() }
    const p = smooth(7.45, 8.32, t); this.box(p, smooth(8.12, 8.42, t), smooth(9.2, 9.72, t)); this.post(t)
    this.plan.uniforms.k.value = smooth(5.62, 6.3, t); this.plan.uniforms.a.value = 1 - 0.8 * smooth(8.2, 8.5, t)
    // the gate opens once it is told yes
    const open = smooth(7.2, 7.4, t), g = during(6.4, 6.6, 7.7, 8, t); this.arm.rotation.x = -open * 1.4; this.gate.color.set(HUE.wait).lerp(new Color('#a9dba4'), open).multiplyScalar(0.12 + g * 2); this.gateLight.color.set(HUE.wait).lerp(new Color('#a9dba4'), open); this.gateLight.intensity = g * 14
    // gantry
    const at = p * COLS - 0.5; const idle = 1 - smooth(7.12, 7.46, t); this.gantry.position.x = -HW + p * COLS * S + smooth(8.32, 8.6, t) * 1.9 + idle * (2 * HW + 1.9); this.gantry.position.z = 0; const col = Math.floor(Math.max(0, at)), f = clamp(at + 0.5 - col); this.trolley.position.z = p > 0 && p < 1 ? cz((col % 2 ? 1 - f : f) * (ROWS - 1)) : 0; this.gantry.visible = t < 8.72; if (t > 8.55) this.gantry.position.y = -smooth(8.55, 8.72, t) * 6; else this.gantry.position.y = 0
    // the snake: built, then tested, then playing on its own
    const show = smooth(8.22, 8.5, t), hue = this.bodyMat, bad = during(FAIL, FAIL + 0.05, 9.3, 9.5, t), row = 5
    if (t < 10.45) {
      const run1 = smooth(8.56, 8.98, t) * 15.5, back = 1 - smooth(9.1, 9.5, t), run2 = smooth(9.88, 10.14, t) * 10.02, head = 5 + (t < 9.6 ? run1 * back : run2), cells: [number, number][] = []; for (let k = 0; k < 5; k++) cells.push([head - k, row]); this.draw(cells, show); this.play.reset(); this.play.body = [[15, 5], [14, 5], [13, 5], [12, 5], [11, 5]]; this.prev = []; this.flow = 0; this.food.position.set(cx(11), 0.62 + (1 - show) * 2, cz(7)); this.food.visible = show > 0
    } else {
      this.flow += dt; const was = this.play.body[0].join(); this.play.update(dt); if (!this.prev.length || this.play.body[0].join() !== was) { this.prev = this.prev.length && this.play.body.length > 4 ? this.next : this.play.body.map((b) => [...b] as [number, number]); this.next = this.play.body.map((b) => [...b] as [number, number]); this.flow = 0 } const k = clamp(this.flow / 0.13)
      this.draw(this.next.map((b, i) => { const a = this.prev[i] ?? b, far = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > 1.5; return far ? b : [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k] }), 1); this.food.position.set(cx(this.play.food[0]), 0.62 + Math.sin(time * 3) * 0.05, cz(this.play.food[1])); this.food.visible = true
    }
    hue.color.set('#7fae7b').lerp(new Color('#c8584a'), bad); this.headMat.color.set('#c3e2bd').lerp(new Color('#e07a6a'), bad); hue.emissive.set('#23371f').lerp(new Color('#5a160e'), bad); this.red.intensity = bad * 26 * (0.75 + 0.25 * Math.sin(time * 7))
    const win = during(10.12, 10.2, 10.6, 11, t); this.wallMat.emissive.set('#5f8f5a'); this.wallMat.emissiveIntensity = win * 0.55
    // checks
    const s1 = clamp((t - 8.5) / 0.4), s2 = clamp((t - 9.86) / 0.4), sc = s2 > 0 ? s2 : s1; this.scanner.position.x = -HW + sc * 2 * HW; this.scan.uniforms.a.value = Math.max(during(8.48, 8.54, 8.82, 8.9, t), during(9.84, 9.9, 10.18, 10.26, t)) * 0.8; (this.scan.uniforms.hue.value as Color).set(HUE.sage).lerp(new Color(HUE.fail), bad)
    // the request comes down, the answer goes up
    const down = smooth(4.55, 5.2, t), up = smooth(11.08, 11.5, t), end = t > 10; this.packet.visible = t < 5.7 || (t > 10.95 && t < 11.6); this.packet.position.set(0, end ? 1.5 + up * up * 80 : 2.2 + Math.pow(1 - down, 1.6) * 46 + Math.sin(time * 1.4) * 0.12, 0); this.packet.rotation.set(time * 0.5, time * 0.7, 0); this.packet.scale.setScalar(end ? smooth(10.95, 11.1, t) : 1 - smooth(5.45, 5.68, t) || 0.0001); (this.packet.children[1] as PointLight).intensity = 60 * this.packet.scale.x * (this.packet.visible ? 1 : 0)
    const b = this.beam.uniforms; b.a.value = Math.max(1 - smooth(5.1, 5.5, t), smooth(10.95, 11.15, t)) * 0.9; b.up.value = end ? 1 : -1; this.signLight.intensity = 7
  }
  private next: [number, number][] = []
}
