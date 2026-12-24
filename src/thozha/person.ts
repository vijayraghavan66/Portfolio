import { BufferAttribute, BufferGeometry, Group, Mesh, Points, ShaderMaterial, Vector3, type IUniform } from 'three'

const clamp01 = (x: number) => Math.min(1, Math.max(0, x)), seeded = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

/** Light, shared by the body, its dots and its hair. `aLight` is baked: open sky, the lamp behind, the screen in front. */
const LIGHT = `
  uniform vec3 lamp, glow; uniform float gain;
  vec3 light(vec3 p, vec3 n, vec3 c, vec3 b, float kind) {
    vec3 e = normalize(cameraPosition - p), l = lamp - p, w = normalize(vec3(-3.6, 5.6, -1.6) - p); float d = length(l); l /= d;
    float ao = b.x * b.x, wrap = kind < 0.5 ? 0.28 : 0.1, f = clamp(dot(n, e), 0.0, 1.0);
    float s = max(0.0, (dot(n, l) + wrap) / (1.0 + wrap)) * mix(0.12, 1.0, b.z) / (0.35 + d * d * 0.62), k = max(0.0, (dot(n, w) + wrap * 0.6) / (1.0 + wrap * 0.6)) * b.y;
    vec3 cool = glow * gain * 1.05, warm = vec3(1.0, 0.62, 0.38) * 2.3, fill = vec3(0.30, 0.25, 0.23) * (0.55 + 0.45 * n.y);
    vec3 o = c * (cool * s + warm * k + fill * ao * 0.5);
    if (kind < 0.5) o += c * vec3(0.55, 0.10, 0.04) * (s * 0.35 + k * 0.4) * (1.0 - f) * ao; /* blood under the skin */
    float gloss = kind < 0.5 ? 26.0 : kind > 4.5 ? 260.0 : kind > 2.5 && kind < 3.5 ? 70.0 : 8.0, amount = kind < 0.5 ? 0.10 : kind > 4.5 ? 1.6 : kind > 2.5 && kind < 3.5 ? 0.9 : 0.02;
    o += amount * (cool * pow(max(0.0, dot(n, normalize(l + e))), gloss) * b.z / (0.4 + d * d) + warm * pow(max(0.0, dot(n, normalize(w + e))), gloss) * b.y);
    return o + vec3(1.0, 0.5, 0.26) * pow(1.0 - f, 4.0) * 0.10 * ao * (0.25 + b.y);
  }`
const MOVE = 'float k = smoothstep(0.0, 1.0, lean); vec3 p = mix(position, to, k) / 8000.0; p.y += sin(time * 1.5) * 0.006 * smoothstep(2.05, 2.7, p.y); p.z += sin(time * 1.5 + 0.5) * 0.004 * smoothstep(2.05, 2.8, p.y);'
/** What comes too close to the camera thins out instead of being cut open. */
const NEAR = 'if (vZ < 1.0 && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))) > smoothstep(0.5, 1.0, vZ)) discard;'

type Uniforms = Record<string, IUniform>
/** The person who asks: a body that light falls on, drawn in fine dots, with hair grown from its roots. */
export async function person(url: string, u: Uniforms, small: boolean) {
  const b = await (await fetch(url)).arrayBuffer(), [v, f, h] = new Uint32Array(b, 0, 3), M = new Float32Array(b, 16, 24); let o = 112
  const i16 = (n: number) => { const a = new Int16Array(b, o, n); o += n * 2; return a }, a = i16(v * 3), c = i16(v * 3), root = i16(h * 3), tri = new Uint16Array(b, o, f * 3); o += f * 6
  const i8 = (n: number) => { const q = new Int8Array(b, o, n); o += n; return q }, u8 = (n: number) => { const q = new Uint8Array(b, o, n); o += n; return q }
  const na = i8(v * 3), nc = i8(v * 3), col = u8(v * 3), kind = u8(v), lit = u8(v * 3), rn = i8(h * 3), rk = u8(h), r = seeded(11), group = new Group()

  const g = new BufferGeometry(), set = (g: BufferGeometry, n: string, d: Int16Array | Int8Array | Uint8Array, s: number, one = false) => g.setAttribute(n, new BufferAttribute(d, s, one))
  set(g, 'position', a, 3); set(g, 'to', c, 3); set(g, 'normal', na, 3, true); set(g, 'turn', nc, 3, true); set(g, 'aColor', col, 3, true); set(g, 'aLight', lit, 3, true); set(g, 'aKind', kind, 1); g.setIndex(new BufferAttribute(tri, 1))
  const body = new Mesh(g, new ShaderMaterial({ uniforms: u, vertexShader: `attribute vec3 to, turn, aColor, aLight; attribute float aKind; uniform float time, lean; varying vec3 vP, vN, vC, vL; varying float vK, vZ;
    void main() { ${MOVE} vP = p; vN = mix(normal, turn, k); vC = aColor * aColor; vL = aLight; vK = aKind; vec4 q = modelViewMatrix * vec4(p, 1.0); vZ = -q.z; gl_Position = projectionMatrix * q; }`,
    fragmentShader: `varying vec3 vP, vN, vC, vL; varying float vK, vZ; ${LIGHT} void main() { ${NEAR} float whole = step(2.5, vK) * step(vK, 3.5) + step(4.5, vK); gl_FragColor = vec4(light(vP, normalize(vN), vC, vL, floor(vK + 0.5)) * mix(0.80, 1.0, whole), 1.0); }` })); body.frustumCulled = false; group.add(body)

  // Dots, spread over the surface by area: finest on the face and the hands, few where the desk hides him.
  const want = small ? 170000 : 380000, area = new Float32Array(f); let sum = 0
  for (let i = 0; i < f; i++) {
    const [A, B, C] = [tri[i * 3] * 3, tri[i * 3 + 1] * 3, tri[i * 3 + 2] * 3], K = kind[A / 3], x1 = a[B] - a[A], y1 = a[B + 1] - a[A + 1], z1 = a[B + 2] - a[A + 2], x2 = a[C] - a[A], y2 = a[C + 1] - a[A + 1], z2 = a[C + 2] - a[A + 2]
    sum += Math.hypot(y1 * z2 - z1 * y2, z1 * x2 - x1 * z2, x1 * y2 - y1 * x2) * (K === 3 || K === 5 || K === 2 ? 0 : a[A + 1] < 15200 ? 0.12 : K === 0 ? 3 : 1); area[i] = sum
  }
  const dp = new Int16Array(want * 3), dt = new Int16Array(want * 3), dn = new Int8Array(want * 3), dm = new Int8Array(want * 3), dc = new Uint8Array(want * 3), dl = new Uint8Array(want * 3), dk = new Uint8Array(want)
  for (let i = 0, j = 0; i < want; i++) { // one dot in every equal share of the area, so there are no clumps and no holes
    const at = ((i + 0.5) / want) * sum; while (j < f - 1 && area[j] < at) j++
    const A = tri[j * 3], B = tri[j * 3 + 1], C = tri[j * 3 + 2], q = Math.sqrt((i * 0.7548776662) % 1), s = (i * 0.5698402909) % 1, wa = 1 - q, wb = q * (1 - s), wc = q * s, mix = (d: ArrayLike<number>, m: number) => d[A * 3 + m] * wa + d[B * 3 + m] * wb + d[C * 3 + m] * wc
    for (let m = 0; m < 3; m++) { const n = mix(na, m), t = mix(nc, m), e = i * 3 + m; dp[e] = mix(a, m) + n * 0.13; dt[e] = mix(c, m) + t * 0.13; dn[e] = n; dm[e] = t; dc[e] = mix(col, m); dl[e] = mix(lit, m) } dk[i] = kind[A]
  }
  const d = new BufferGeometry(); set(d, 'position', dp, 3); set(d, 'to', dt, 3); set(d, 'normal', dn, 3, true); set(d, 'turn', dm, 3, true); set(d, 'aColor', dc, 3, true); set(d, 'aLight', dl, 3, true); set(d, 'aKind', dk, 1)
  const dots = new Points(d, new ShaderMaterial({ uniforms: u, vertexShader: `attribute vec3 to, turn, aColor, aLight; attribute float aKind; uniform float time, lean, ratio; varying vec3 vC; varying float vZ; ${LIGHT}
    float rnd(float i) { return fract(sin(i * 12.9898) * 43758.5453); }
    void main() { ${MOVE} vec3 n = normalize(mix(normal, turn, k)); float r = rnd(float(gl_VertexID % 8191)); vec4 q = modelViewMatrix * vec4(p, 1.0); vZ = -q.z; gl_Position = projectionMatrix * q;
      vC = light(p, n, aColor * aColor, aLight, aKind) * (0.90 + 0.24 * r); gl_PointSize = dot(n, cameraPosition - p) < 0.0 ? 0.0 : clamp((aKind < 0.5 ? 0.0034 : 0.0048) * (0.85 + 0.3 * r) * ratio / vZ, 1.2, 5.0); }`,
    fragmentShader: `varying vec3 vC; varying float vZ; void main() { ${NEAR} if (length(gl_PointCoord - 0.5) > 0.5) discard; gl_FragColor = vec4(vC, 1.0); }` })); dots.frustumCulled = false; group.add(dots)

  // Hair: short, loose curls. Every root grows a small lock; each strand is a row of dots that catches light along its length.
  const each = small ? 4 : 7, long = 15; let total = 0; for (let i = 0; i < h; i++) total += rk[i] ? 6 : each * long
  const hp = new Int16Array(total * 3), ht = new Int16Array(total * 3), hw = new Int8Array(total * 3), hs = new Uint8Array(total * 3), P = new Vector3(), N = new Vector3(), D = new Vector3(), T = new Vector3(), S = new Vector3(); let w = 0
  const head = (m: number, p: Vector3, out: Int16Array, at: number) => { for (let i = 0; i < 3; i++) out[at + i] = (M[m + i * 3] * p.x + M[m + i * 3 + 1] * p.y + M[m + i * 3 + 2] * p.z + M[m + 9 + i]) * 8000 }
  for (let i = 0; i < h; i++) {
    const brow = rk[i], n = brow ? 1 : each, steps = brow ? 6 : long, rx = root[i * 3] / 8000, ry = root[i * 3 + 1] / 8000, rz = root[i * 3 + 2] / 8000, side = Math.sign(rx) || 1
    N.set(rn[i * 3], rn[i * 3 + 1], rn[i * 3 + 2]).normalize(); const top = clamp01((ry - 3.72) / 0.24), size = brow ? 0.022 : 0.030 + 0.062 * top, cell = Math.sin(rx * 31 + 1) * 2 + Math.sin(ry * 27) * 2 + Math.sin(rz * 29 + 2) * 2
    for (let e = 0; e < n; e++) {
      P.set(rx + (r() - 0.5) * (brow ? 0 : 0.022), ry + (r() - 0.5) * (brow ? 0 : 0.022), rz + (r() - 0.5) * (brow ? 0 : 0.022)); if (!brow) P.addScaledVector(N, 0.012)
      if (brow) D.set(side * 0.9, 0.35, -0.1).addScaledVector(N, 0.25); else D.copy(N).multiplyScalar(0.75).add(T.set(rx * 1.6 + Math.sin(cell) * 0.45, -0.25 + top * 0.25, 0.30 * top + Math.cos(cell) * 0.35 - (1 - top) * 0.3))
      D.normalize(); const turn = brow ? 0 : (0.16 + 0.12 * top) * (Math.sin(cell * 1.7) > 0 ? 1 : -1) * (0.8 + r() * 0.4), len = (size * (0.75 + r() * 0.5)) / steps * (brow ? 1 : 1.5), shade = r(); S.crossVectors(D, N).normalize(); if (!Number.isFinite(S.x) || S.lengthSq() < 0.1) S.set(1, 0, 0)
      for (let j = 0; j < steps; j++, w++) {
        const t = j / (steps - 1); if (!brow) { D.applyAxisAngle(S, turn).addScaledVector(N, -0.05 * t); D.y -= 0.035 * t; D.normalize() } P.addScaledVector(D, len)
        head(0, P, hp, w * 3); head(12, P, ht, w * 3); for (let m = 0; m < 3; m++) hw[w * 3 + m] = (M[m * 3] * D.x + M[m * 3 + 1] * D.y + M[m * 3 + 2] * D.z) * 127; hs[w * 3] = t * 255; hs[w * 3 + 1] = shade * 255; hs[w * 3 + 2] = brow * 255
      }
    }
  }
  const q = new BufferGeometry(); set(q, 'position', hp, 3); set(q, 'to', ht, 3); set(q, 'way', hw, 3, true); set(q, 'aHair', hs, 3, true)
  const hair = new Points(q, new ShaderMaterial({ uniforms: { ...u, core: { value: new Vector3() } }, vertexShader: `attribute vec3 to, way, aHair; uniform float time, lean, ratio, gain; uniform vec3 lamp, glow, core; varying vec3 vC; varying float vZ;
    void main() { ${MOVE} vec3 t = normalize(way), e = normalize(cameraPosition - p), l = lamp - p, w = normalize(vec3(-3.6, 5.6, -1.6) - p), o = normalize(p - core); float d = length(l); l /= d;
      float in_ = mix(0.22, 1.0, aHair.x), sl = sqrt(max(0.0, 1.0 - pow(dot(t, l), 2.0))), sw = sqrt(max(0.0, 1.0 - pow(dot(t, w), 2.0))), hl = pow(max(0.0, sqrt(max(0.0, 1.0 - pow(dot(t, normalize(l + e)), 2.0)))), 40.0), hk = pow(max(0.0, sqrt(max(0.0, 1.0 - pow(dot(t, normalize(w + e)), 2.0)))), 40.0);
      float fs = smoothstep(-0.25, 0.6, dot(o, l)) / (0.4 + d * d * 0.62), fw = smoothstep(-0.15, 0.6, dot(o, w)); vec3 c = mix(vec3(0.030, 0.020, 0.015), vec3(0.075, 0.046, 0.031), aHair.y);
      vC = (c * (glow * gain * 1.5 * sl * fs + vec3(1.0, 0.62, 0.38) * 2.3 * sw * fw + 0.10) + vec3(0.10, 0.075, 0.06) * (glow * gain * hl * fs * 1.2 + vec3(1.0, 0.62, 0.38) * hk * fw * 1.9)) * in_;
      if (aHair.z > 0.5) vC = c * 1.5 * (0.25 + glow * gain * fs * 1.2); vec4 q = modelViewMatrix * vec4(p, 1.0); vZ = -q.z; gl_Position = projectionMatrix * q; gl_PointSize = clamp((aHair.z > 0.5 ? 0.0022 : mix(0.0052, 0.0030, aHair.x)) * ratio / vZ, 1.1, 5.0); }`,
    fragmentShader: `varying vec3 vC; varying float vZ; void main() { ${NEAR} if (length(gl_PointCoord - 0.5) > 0.5) discard; gl_FragColor = vec4(vC, 1.0); }` })); P.set(0, 3.76, 0.08); const mid = new Int16Array(3); head(0, P, mid, 0); (hair.material as ShaderMaterial).uniforms.core.value.set(mid[0], mid[1], mid[2]).divideScalar(8000); hair.frustumCulled = false; group.add(hair)
  return group
}
