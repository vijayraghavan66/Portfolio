import { AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshPhysicalMaterial, PointLight, ShaderMaterial, Vector2, Vector3, type Texture } from 'three'

type P = [number, number]
/** Data runs from the network card to the processors, into memory, and forward to the drives. Coordinates are on the board. */
const routes: { at: P[]; lanes: number; live: boolean }[] = [
  { at: [[0.5, -1.35], [0.5, -1.12], [0.68, -0.94], [1.08, -0.94], [1.3, -0.72], [1.3, -0.5]], lanes: 24, live: true },
  { at: [[0.1, -1.35], [0.1, -1.12], [-0.08, -0.94], [-0.9, -0.94], [-1.12, -0.72], [-1.12, -0.5]], lanes: 27, live: true },
  { at: [[-0.7, -0.3], [-0.5, -0.3], [-0.42, -0.22], [-0.05, -0.22]], lanes: 14, live: true },
  { at: [[-0.7, 0.1], [-0.52, 0.1], [-0.42, 0.2], [-0.05, 0.2]], lanes: 14, live: true },
  { at: [[0.7, -0.3], [0.5, -0.3], [0.42, -0.22], [0.05, -0.22]], lanes: 14, live: true },
  { at: [[-1.3, 0.35], [-1.3, 0.62], [-1.62, 0.94], [-1.62, 1.36]], lanes: 17, live: true },
  { at: [[-1.0, 0.35], [-1.0, 0.7], [-0.72, 0.98], [-0.2, 0.98], [0, 1.18], [0, 1.36]], lanes: 20, live: true },
  { at: [[1.2, 0.35], [1.2, 0.7], [1.45, 0.95], [1.45, 1.36]], lanes: 19, live: true },
  { at: [[0, 0.62], [0, 0.72], [0.22, 0.94], [0.75, 0.94], [0.95, 1.14], [0.95, 1.36]], lanes: 14, live: true },
  { at: [[-2.05, -1.2], [-1.75, -1.2], [-1.62, -1.07], [-1.62, -0.35], [-1.85, -0.12], [-1.85, 0.8]], lanes: 24, live: false },
  { at: [[2.05, 0.05], [1.85, 0.25], [1.85, 0.75], [1.7, 0.9], [1.7, 1.36]], lanes: 15, live: false },
  { at: [[0.62, 0.72], [0.3, 0.72], [0.12, 0.54]], lanes: 10, live: false }, { at: [[-0.35, 1.3], [-0.35, 1.18], [-0.55, 1.12], [-1.4, 1.12]], lanes: 10, live: false },
]
/** Shift a path sideways, keeping the 45 degree corners parallel. */
function shift(at: P[], by: number): Vector2[] {
  const n = at.slice(1).map((p, i) => new Vector2(-(p[1] - at[i][1]), p[0] - at[i][0]).normalize())
  return at.map((p, i) => { const a = n[Math.max(0, i - 1)], b = n[Math.min(n.length - 1, i)], m = a.clone().add(b).normalize(); return new Vector2(p[0], p[1]).addScaledVector(m, by / m.dot(a)) })
}
function ribbons(half: number, pick: (live: boolean) => boolean, pitch = 0.0138) {
  const pos: number[] = [], nor: number[] = [], run: number[] = [], idx: number[] = []; let seed = 0.13
  for (const r of routes) if (pick(r.live)) for (let l = 0; l < r.lanes; l++) {
    seed = (seed * 9.731 + 0.317) % 1; const c = (l - (r.lanes - 1) / 2) * pitch, a = shift(r.at, c - half), b = shift(r.at, c + half); let d = 0
    a.forEach((p, i) => { if (i) d += p.distanceTo(a[i - 1]); const k = pos.length / 3; pos.push(p.x, 0, p.y, b[i].x, 0, b[i].y); nor.push(0, 1, 0, 0, 1, 0); run.push(d, -1, seed, d, 1, seed); if (i) idx.push(k - 2, k - 1, k, k, k - 1, k + 1) })
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('run', new Float32BufferAttribute(run, 3)); g.setIndex(idx); return g
}
const flow = (k: string) => `
  float ph = fract(vRun.x / 1.5 - time * (0.32 + 0.3 * vRun.z) + vRun.z * 9.0);
  float on = pow(ph, 16.0) * smoothstep(1.0, 0.985, ph);
  vec3 c = mix(ember, hot, on * on) * on * ${k};`

export function makeTraces(env: Texture) {
  const g = new Group(), uniforms = { time: { value: 0 }, gain: { value: 0 }, ember: { value: new Color('#ff5a1f') }, hot: { value: new Color('#ffd9b0') } }
  const metal = new Mesh(ribbons(0.0036, () => true), new MeshPhysicalMaterial({ color: '#a0643f', metalness: 1, roughness: 0.38, envMap: env, side: DoubleSide })); metal.position.y = 0.0172; metal.receiveShadow = true
  const vertexShader = 'attribute vec3 run; varying vec3 vRun; void main(){ vRun = run; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'
  const head = 'uniform float time, gain; uniform vec3 ember, hot; varying vec3 vRun; void main(){'
  const add = { uniforms, vertexShader, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }
  const core = new Mesh(ribbons(0.0036, (l) => l), new ShaderMaterial({ ...add, fragmentShader: `${head}${flow('5.0')} gl_FragColor = vec4(c * gain, 1.0); }` })); core.position.y = 0.0185
  const spill = new Mesh(ribbons(0.045, (l) => l), new ShaderMaterial({ ...add, fragmentShader: `${head}${flow('0.16')} gl_FragColor = vec4(ember * c.r * exp(-vRun.y * vRun.y * 4.5) * gain, 1.0); }` })); spill.position.y = 0.0195
  g.add(metal, core, spill)
  // A few real lights ride along, so chips and metal catch the traffic.
  const riders = [0, 1, 6, 7].map((r, i) => { const l = new PointLight('#ff7a35', 0, 1.3, 1.6); g.add(l); return { l, at: routes[r].at.map((p) => new Vector3(p[0], 0.085, p[1])), v: 0.55 + i * 0.07, o: i * 0.27 } })
  const update = (t: number, gain: number) => {
    uniforms.time.value = t; uniforms.gain.value = gain
    for (const r of riders) {
      const len = r.at.slice(1).map((p, i) => p.distanceTo(r.at[i])), all = len.reduce((a, b) => a + b, 0), q = (t * r.v * 0.5 + r.o) % 1; let d = q * all, i = 0
      while (i < len.length - 1 && d > len[i]) d -= len[i++]
      r.l.position.lerpVectors(r.at[i], r.at[i + 1], Math.min(1, d / len[i])); r.l.intensity = gain * 0.035 * Math.sin(q * Math.PI)
    }
  }
  return { g, update }
}
