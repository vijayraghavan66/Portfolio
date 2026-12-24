import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DataTexture, DoubleSide, FloatType, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshDepthMaterial, MeshStandardMaterial, NearestFilter, Points, Quaternion, RGBAFormat, ShaderMaterial, Vector2, Vector3, type Texture } from 'three'

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
/** 0 outside a..d, 1 between b and c. */
export const during = (a: number, b: number, c: number, d: number, v: number) => smooth(a, b, v) * (1 - smooth(c, d, v))
export const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
/** What the app itself uses for each state of a task. */
export const HUE = { ink: '#f2ece3', ember: '#ff6a2b', sage: '#9cb99a', wait: '#d6b77c', fail: '#d28a80' }

/** One place the camera has to be at one moment of the film: time, eye, target, then how much further back a phone stands. */
export type Key = [t: number, ex: number, ey: number, ez: number, tx: number, ty: number, tz: number, phone?: number]
/** A smooth path through every key. It passes each one at its moment and never overshoots in time. */
export function follow(keys: Key[], t: number, tall: number, eye: Vector3, at: Vector3) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++
  const a = keys[i], b = keys[i + 1], z = keys[Math.max(0, i - 1)], c = keys[Math.min(keys.length - 1, i + 2)], span = b[0] - a[0], k = clamp((t - a[0]) / span), k2 = k * k, k3 = k2 * k
  const v = (n: number) => {
    const p = (q: Key) => { if (n < 4) { const m = 1 + ((q[7] ?? 1) - 1) * tall; return (q[n + 3] as number) + ((q[n] as number) - (q[n + 3] as number)) * m } return q[n] as number }
    const m0 = z === a ? 0 : ((p(b) - p(z)) / (b[0] - z[0])) * span, m1 = c === b ? 0 : ((p(c) - p(a)) / (c[0] - a[0])) * span
    return (2 * k3 - 3 * k2 + 1) * p(a) + (k3 - 2 * k2 + k) * m0 + (3 * k2 - 2 * k3) * p(b) + (k3 - k2) * m1
  }
  eye.set(v(1), v(2), v(3)); at.set(v(4), v(5), v(6))
}

/** Dots that stream past when we fall from one scale into the next. */
export class Rush {
  points: Points; u = { time: { value: 0 }, gain: { value: 0 }, ratio: { value: 1 }, dir: { value: 1 }, hue: { value: new Color(HUE.ember) } }
  constructor(n: number) {
    const r = seeded(11), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([r() * 6.2832, 0.25 + Math.pow(r(), 0.7) * 1.9, r()], i * 3)
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(a, 3))
    this.points = new Points(g, new ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, vertexShader: `uniform float time, gain, ratio, dir; uniform vec3 hue; varying vec4 vC;
      void main() { float z = fract(position.z + dir * time * (0.35 + 0.5 * fract(position.x * 7.0))), k = 0.12 + z * 5.0; vec2 p = vec2(cos(position.x), sin(position.x)) * position.y / (0.18 + (1.0 - z) * 3.0);
        gl_Position = vec4(p * vec2(0.55, 0.9), 0.0, 1.0); gl_PointSize = gain < 0.01 ? 0.0 : (1.6 + z * z * 6.5) * ratio; vC = vec4(mix(hue, vec3(1.0, 0.93, 0.85), step(0.7, fract(position.x * 3.0))) * 1.9, gain * smoothstep(0.0, 0.25, z) * smoothstep(1.0, 0.9, z)); }`, fragmentShader: 'varying vec4 vC; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vC.rgb, vC.a * (1.0 - smoothstep(0.25, 0.5, d))); }' }))
    this.points.frustumCulled = false; this.points.renderOrder = 20
  }
}

/** A sheet of parallel copper lines along a path on the ground, with traffic running through them. */
export function lanes(path: [number, number][], n: number, pitch: number, half: number, y: number, u: { time: { value: number }; gain: { value: number } }, hue = HUE.ember, env?: Texture) {
  const pos: number[] = [], run: number[] = [], nor: number[] = [], idx: number[] = [], r = seeded(97), at = path.map((p) => new Vector2(...p))
  const shift = (by: number) => { const m = at.slice(1).map((p, i) => new Vector2(-(p.y - at[i].y), p.x - at[i].x).normalize()); return at.map((p, i) => { const a = m[Math.max(0, i - 1)], b = m[Math.min(m.length - 1, i)], k = a.clone().add(b).normalize(); return p.clone().addScaledVector(k, by / k.dot(a)) }) }
  for (let l = 0; l < n; l++) { const c = (l - (n - 1) / 2) * pitch, a = shift(c - half), b = shift(c + half), s = r(); let d = 0; a.forEach((p, i) => { if (i) d += p.distanceTo(a[i - 1]); const k = pos.length / 3; pos.push(p.x, y, p.y, b[i].x, y, b[i].y); nor.push(0, 1, 0, 0, 1, 0); run.push(d, -1, s, d, 1, s); if (i) idx.push(k - 2, k - 1, k, k, k - 1, k + 1) }) }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('run', new BufferAttribute(new Float32Array(run), 3)); g.setIndex(idx)
  return { g, metal: new MeshStandardMaterial({ color: '#a0643f', metalness: 1, roughness: 0.36, envMap: env, side: DoubleSide }), light: new ShaderMaterial({ side: DoubleSide, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...u, hue: { value: new Color(hue) }, len: { value: pitch * 110 } }, vertexShader: 'attribute vec3 run; varying vec3 vR; varying float vZ; void main() { vR = run; vec4 p = modelViewMatrix * vec4(position + vec3(0.0, 0.002, 0.0), 1.0); vZ = -p.z; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform float time, gain, len; uniform vec3 hue; varying vec3 vR; void main() { float p = fract(vR.x / len - time * (0.35 + 0.35 * vR.z) + vR.z * 9.0), on = pow(p, 14.0) * smoothstep(1.0, 0.98, p); gl_FragColor = vec4(mix(hue, vec3(1.0, 0.86, 0.7), on * on) * on * 4.5 * gain, 1.0); }' }) }
}

export type Vat = { verts: number; frames: number; clips: number; g: BufferGeometry; pos: DataTexture; nor: DataTexture }
export async function loadCrew(url: string): Promise<Vat> {
  const b = await (await fetch(url)).arrayBuffer(), [verts, faces, frames, clips] = new Uint32Array(b, 0, 4); let o = 16
  const index = new Uint16Array(b.slice(o, o + faces * 6)); o += faces * 6 + ((faces * 3) % 2 ? 2 : 0); const n = verts * frames * clips, p = new Int16Array(b.slice(o, o + n * 6)); o += n * 6; const m = new Int8Array(b, o, n * 3); o += n * 3; const part = new Uint8Array(b, o, verts)
  const tex = (from: ArrayLike<number>, k: number) => { const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) a[i * 4 + c] = from[i * 3 + c] / k; const t = new DataTexture(a, verts, frames * clips, RGBAFormat, FloatType); t.minFilter = t.magFilter = NearestFilter; t.needsUpdate = true; return t }
  const g = new BufferGeometry(); g.setIndex(new BufferAttribute(index, 1)); g.setAttribute('position', new BufferAttribute(Float32Array.from(p.subarray(0, verts * 3), (v) => v / 20000), 3)); g.setAttribute('normal', new BufferAttribute(Float32Array.from(m.subarray(0, verts * 3), (v) => v / 127), 3)); g.setAttribute('part', new BufferAttribute(Float32Array.from(part), 1))
  return { verts, frames, clips, g, pos: tex(p, 20000), nor: tex(m, 127) }
}
export const IDLE = 0, WALK = 1, CARRY = 2, WORK = 3, WATCH = 4, CHEER = 5
/** Everyone who works down here. Each one walks to wherever the story needs them; the graphics card moves the limbs. */
export class Crew {
  mesh: InstancedMesh; loads: InstancedMesh; act: InstancedBufferAttribute; x: Float32Array; z: Float32Array; private yaw: Float32Array; private clip: Uint8Array; private was: Uint8Array; private mix: Float32Array; private ph: Float32Array; pace: Float32Array
  constructor(v: Vat, public n: number, box: BufferGeometry, boxes: MeshStandardMaterial, env: Texture) {
    const u = { tPos: { value: v.pos }, tNor: { value: v.nor } }, r = seeded(5), look = 1
    const head = `attribute vec4 act; attribute float part; uniform sampler2D tPos, tNor; varying vec3 vPart;
      vec3 limb(sampler2D t, float clip) { float f = act.w * ${v.frames}.0, a = floor(f), b = mod(a + 1.0, ${v.frames}.0); return mix(texelFetch(t, ivec2(gl_VertexID, int(clip) * ${v.frames} + int(mod(a, ${v.frames}.0))), 0).xyz, texelFetch(t, ivec2(gl_VertexID, int(clip) * ${v.frames} + int(b)), 0).xyz, f - a); }`
    const hook = (m: MeshStandardMaterial | MeshDepthMaterial, colour: boolean) => { m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${head}`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mix(limb(tNor, act.x), limb(tNor, act.y), act.z));').replace('#include <begin_vertex>', `vec3 transformed = mix(limb(tPos, act.x), limb(tPos, act.y), act.z);
        float tone = fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5453); vPart = part < 0.5 ? mix(vec3(0.42, 0.24, 0.15), vec3(0.16, 0.08, 0.05), tone) : part < 1.5 ? vec3(0.035, 0.038, 0.044) : part < 2.5 ? mix(vec3(0.10, 0.105, 0.11), vec3(0.20, 0.19, 0.17), step(0.5, tone)) : part < 3.5 ? vec3(0.06) : part < 4.5 ? vec3(0.95, 0.27, 0.06) : vec3(0.02);
        if (part > 1.5 && part < 2.5) { float h = position.y; vPart = mix(vPart, vec3(0.95, 0.30, 0.07), smoothstep(0.665, 0.67, h) * smoothstep(0.735, 0.73, h)); }`)
        if (colour) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPart;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vPart;') } ; return m }
    this.mesh = new InstancedMesh(v.g.clone(), hook(new MeshStandardMaterial({ roughness: 0.62, metalness: 0.05, envMap: env, envMapIntensity: 0.5 * look }), true), n); this.mesh.customDepthMaterial = hook(new MeshDepthMaterial(), false); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false
    this.act = new InstancedBufferAttribute(new Float32Array(n * 4), 4); this.mesh.geometry.setAttribute('act', this.act)
    this.loads = new InstancedMesh(box, boxes, n); this.loads.castShadow = true; this.loads.frustumCulled = false
    this.x = new Float32Array(n); this.z = new Float32Array(n); this.yaw = new Float32Array(n); this.clip = new Uint8Array(n); this.was = new Uint8Array(n); this.mix = new Float32Array(n).fill(1); this.ph = Float32Array.from({ length: n }, r); this.pace = Float32Array.from({ length: n }, () => 0.85 + r() * 0.35)
  }
  /** How much faster than a walk everyone moves right now. */
  hurry = 1
  private m = new Matrix4(); private q = new Quaternion(); private p = new Vector3(); private s = new Vector3(); private up = new Vector3(0, 1, 0)
  place(i: number, x: number, z: number, yaw: number) { this.x[i] = x; this.z[i] = z; this.yaw[i] = yaw }
  /** Walk one of them a step closer. True once there. */
  step(i: number, dt: number, tx: number, tz: number, face: number, then: number, carry: boolean, ground: number) {
    const dx = tx - this.x[i], dz = tz - this.z[i], d = Math.hypot(dx, dz), there = d < 0.12, far = d > 4 ? 1 + (d - 4) * 0.4 : 1, v = Math.min(d, 1.75 * this.pace[i] * far * this.hurry * dt), want = there ? face : Math.atan2(dx, dz)
    if (!there) { this.x[i] += (dx / d) * v; this.z[i] += (dz / d) * v }
    let turn = ((want - this.yaw[i] + Math.PI * 3) % (Math.PI * 2)) - Math.PI; if (turn < -Math.PI) turn += Math.PI * 2; this.yaw[i] += turn * (1 - Math.exp(-dt * 7))
    const c = there ? then : carry ? CARRY : WALK; if (c !== this.clip[i]) { this.was[i] = this.clip[i]; this.clip[i] = c; this.mix[i] = 0 } this.mix[i] = Math.min(1, this.mix[i] + dt * 5)
    this.ph[i] = (this.ph[i] + dt * (there ? (then === WORK ? 1.5 : then === CHEER ? 0.62 : 0.24) * this.pace[i] : 1.02 * this.pace[i] * Math.min(far * this.hurry, 2.4))) % 1
    this.act.setXYZW(i, this.was[i], this.clip[i], this.mix[i], this.ph[i]); const size = 0.93 + ((i * 0.618) % 1) * 0.14
    this.m.compose(this.p.set(this.x[i], ground, this.z[i]), this.q.setFromAxisAngle(this.up, this.yaw[i]), this.s.setScalar(size)); this.mesh.setMatrixAt(i, this.m)
    const held = carry && !there ? 1 : 0; this.m.compose(this.p.set(this.x[i] + Math.sin(this.yaw[i]) * 0.36, ground + 0.60 + 0.012 * Math.sin(this.ph[i] * 12.57), this.z[i] + Math.cos(this.yaw[i]) * 0.36), this.q, this.s.setScalar(held || 0.0001)); this.loads.setMatrixAt(i, this.m)
    return there
  }
  done() { this.mesh.instanceMatrix.needsUpdate = this.loads.instanceMatrix.needsUpdate = this.act.needsUpdate = true }
}
