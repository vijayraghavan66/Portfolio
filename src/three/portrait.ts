import { BufferAttribute, BufferGeometry, Color, Group, LineSegments, Mesh, Points, ShaderMaterial, Triangle, Vector2, Vector3, Vector4, type Object3D } from 'three'
import { dot, line, words } from './dots'
import mesh from '../../content/landmarks.json'

/** Where the portrait sits on screen, in CSS pixels. `size` is the width of the square it is framed in. */
export type Place = { x: number; y: number; size: number; /** 1 lets the chest dissolve, 0 shows all of it */ fade: number }
/** The frame's centre, between the eyes, and how far the middle of the picture comes forward. */
const CX = 0.5, CY = 0.3, DEEP = 0.07
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

async function pixels(url: string) {
  const i = new Image(); i.src = url; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight
  const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data, w = c.width, h = c.height
  return (u: number, v: number, ch = 0) => { // bilinear
    const a = Math.min(w - 1.001, Math.max(0, u * w - 0.5)), b = Math.min(h - 1.001, Math.max(0, v * h - 0.5)), i = a | 0, j = b | 0, f = a - i, g = b - j, p = (j * w + i) * 4 + ch, r = w * 4
    return ((d[p] * (1 - f) + d[p + 4] * f) * (1 - g) + (d[p + r] * (1 - f) + d[p + r + 4] * f) * g) / 255
  }
}

/** Random points on the outside of the closed server, in its own space, with how brightly each should sit. Four numbers a point. */
function skin(root: Object3D, shapes: Object3D[], n: number, half: Vector3) {
  root.updateMatrixWorld(true); const back = root.matrixWorld.clone().invert(), tri: Float32Array[] = [], sum: number[] = []; let all = 0
  const t = new Triangle(), c = new Vector3(), m = new Vector3()
  for (const s of shapes) s.traverse((o) => {
    const g = (o as Mesh).geometry; if (!(o as Mesh).isMesh || !g?.getAttribute('normal') || o.userData.what !== undefined) return
    const p = g.getAttribute('position'), idx = g.index, w = back.clone().multiply(o.matrixWorld), k = idx ? idx.count : p.count
    for (let i = 0; i < k; i += 3) {
      t.a.fromBufferAttribute(p, idx ? idx.getX(i) : i).applyMatrix4(w); t.b.fromBufferAttribute(p, idx ? idx.getX(i + 1) : i + 1).applyMatrix4(w); t.c.fromBufferAttribute(p, idx ? idx.getX(i + 2) : i + 2).applyMatrix4(w)
      t.getMidpoint(c); t.getNormal(m); const front = c.z > half.z - 0.09 && m.z > 0.2, top = c.y > half.y - 0.05 && m.y > 0.3, side = Math.abs(c.x) > half.x - 0.03 && Math.abs(m.x) > 0.5
      if (!front && !top && !side) continue
      // small triangles are detail, and detail is what makes a cloud of dots readable
      const a = Math.pow(t.getArea(), 0.72) * (front ? 3.2 : top ? 0.9 : 0.5); if (!(a > 0)) continue
      all += a; sum.push(all); tri.push(new Float32Array([t.a.x, t.a.y, t.a.z, t.b.x, t.b.y, t.b.z, t.c.x, t.c.y, t.c.z, front ? 0.5 + 0.4 * Math.max(0, m.y) : top ? 0.34 : 0.22]))
    }
  })
  const out = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) { const q = rnd() * all; let a = 0, b = sum.length - 1; while (a < b) { const k = (a + b) >> 1; if (sum[k] < q) a = k + 1; else b = k } const v = tri[a]; let u = rnd(), w = rnd(); if (u + w > 1) { u = 1 - u; w = 1 - w } const r = 1 - u - w; for (let k = 0; k < 3; k++) out[i * 4 + k] = v[k] * r + v[3 + k] * u + v[6 + k] * w; out[i * 4 + 3] = v[9] }
  return out
}

/** Seconds of the opening: the loading line opens into the face, and the words under it become the name. */
export const OPENING = 3.4
const crumble = `
  uniform vec4 rule; uniform float birth, speck; float ez(float t) { t = clamp(t, 0.0, 1.0); return t * t * t * (t * (6.0 * t - 15.0) + 10.0); }`

const shared = `
  uniform vec2 view, ptr, turn, ring; uniform vec4 place; uniform float time, form, force, go, age;
  vec2 swirl(vec2 p, float t) { return vec2(sin(p.y * 9.0 + t) + 0.5 * sin(p.y * 21.0 - t * 1.7 + p.x * 6.0), cos(p.x * 8.0 - t * 0.9) + 0.5 * cos(p.x * 19.0 + t * 1.3 + p.y * 7.0)); }
  /* the picture sways very slightly, seen through a portrait lens */
  vec2 seat(vec3 p) {
    p.z -= 0.06; float a = cos(turn.x), b = sin(turn.x), c = cos(turn.y), d = sin(turn.y);
    p.xz = vec2(p.x * a + p.z * b, p.z * a - p.x * b); p.yz = vec2(p.y * c - p.z * d, p.z * c + p.y * d);
    return p.xy * 1.9 / (1.9 - p.z);
  }
  vec2 ndc(vec2 q) { return (vec2(place.x, view.y - place.y) + q * place.z) / view * 2.0 - 1.0; }`

const dots = `${shared}${crumble}
  attribute vec4 face, more; attribute float shade, loose; uniform float ratio, step1; uniform vec3 ink, ember, steel; varying vec4 vC;
  void main() {
    vec3 p = face.xyz; float tone = face.w, r1 = more.z, r2 = more.w;
    // the living surface: a slow drift, a scan that passes now and then
    p.xy += swirl(p.xy, time * 0.5 + r1 * 1.5) * 0.00025 + swirl(p.xy * 0.8 + r1, time * 0.22 + r2 * 6.283) * 0.0075 * loose;
    // the hand: dots part around it, lift, and turn with it
    vec2 d = p.xy - ptr; float r = length(d), f = exp(-r * r / 0.0021) * force * (1.0 - smoothstep(0.0, 0.12, go)); vec2 n = d / max(r, 0.0005);
    p.xy += (n * (0.6 + r2 * 0.8) + vec2(-n.y, n.x) * 0.55) * f * 0.0042;
    // a touch sends a wave through
    float w = length(p.xy - ring) - age * 0.62, wave = exp(-w * w / 0.0009) * exp(-age * 1.9) * step(0.0, age); p.z += wave * 0.10; p.xy += normalize(p.xy - ring + 0.0001) * wave * 0.012;
    // arriving: out of the dark, into place
    float k = clamp(form * 1.7 - r1 * 0.45 - (0.4 - p.y) * 0.3, 0.0, 1.0); k = 1.0 - pow(1.0 - k, 3.0); vec2 far = vec2(cos(r2 * 6.283), sin(r2 * 6.283)) * (0.10 + 0.55 * r1);
    p.xy += (far + swirl(p.xy + far, 2.0) * 0.09) * (1.0 - k); p.z += (1.0 - k) * (r1 - 0.5) * 0.7;
    vec2 a = ndc(seat(p)); float land = 1.0, rush = 0.0;
    if (birth < ${OPENING.toFixed(1)}) {
      /* a dot stands on the line in the same order it will stand across the picture, so nothing has to cross. First the line stretches, then it opens up and down */
      float u = (floor((0.5 + 0.5 * tanh(a.x / rule.w)) * rule.z) + 0.5) / rule.z, reach = ez((birth - 0.35 - r1 * 0.22) / 1.15); land = ez((birth - 0.62 - abs(a.y - rule.y) * 1.20 - r1 * 0.24) / 0.80); rush = 4.0 * land * (1.0 - land);
      a = vec2(mix((u * 2.0 - 1.0) * rule.x, a.x, reach), mix(rule.y, a.y, land)) + rush * vec2((r2 - 0.5) * 0.05, (0.022 * sin(a.x * 7.0 + birth * 2.6) + 0.010 * sin(a.x * 19.0 - birth * 3.4) + (fract(r1 * 57.0) - 0.5) * 0.055)); }
    // leaving: from the chest up, each dot falls into the stream and lands on the machine
    float late = clamp((p.y + 0.46) / 0.74, 0.0, 1.0) * 0.52 + r1 * 0.13, t = clamp((go * 1.06 - late) / 0.35, 0.0, 1.0), e = t * t * (3.0 - 2.0 * t);
    vec4 b = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vec3 to = b.xyz / b.w;
    vec2 mid = vec2(mix(a.x, to.x, 0.3) * 0.42, mix(a.y, to.y, 0.62)) + swirl(face.xy * 2.0, time * 0.35) * vec2(0.035, 0.05);
    vec2 q = mix(mix(a, mid, e), mix(mid, to.xy, e), e); q += swirl(q * 0.7, time * 0.8 + r2) * 0.016 * sin(3.1416 * e);
    gl_Position = vec4(q, mix(-0.95, to.z - 0.0008, e), 1.0);
    // light: the photo's own, with a thin warm edge from the right
    float rim = more.x;
    vec3 c = ink * pow(tone, 1.35) * 1.16 + ember * rim * tone * 0.16; c += ember * (wave * 1.1 + f * 0.20 * r1) * (0.25 + tone);
    float air = sin(3.1416 * e); c = mix(c, steel * shade, e); c += ember * air * (0.10 + 0.55 * r2 * r2);
    float chest = mix(1.0, mix(smoothstep(-0.60, -0.28, p.y + (r2 - 0.5) * 0.16), 0.8, step(0.999, loose) * step(p.y, 0.9)), place.w), al = mix(chest, 1.0, e) * smoothstep(0.0, 0.25, k) * (1.0 - smoothstep(0.93, 1.0, go));
    if (land < 1.0) { c = mix(mix(vec3(2.477, 1.642, 1.142), c, smoothstep(0.0, 0.05, land)), ember * 1.2, rush * 0.38 * r2 * r2); al = mix(1.0 - 0.94 * smoothstep(0.95, 1.6, birth), al * mix(0.10, 1.0, land * land), smoothstep(0.0, 0.03, land)); }
    float px = mix(step1 * more.y * place.z * (1.16 + 0.32 * tone) * (1.0 + f * 0.5 + wave), 1.35 + 0.5 * r2, e) * ratio;
    if (land < 1.0) px = mix(speck * ratio, px, smoothstep(0.0, 0.06, land));
    gl_PointSize = al < 0.004 ? 0.0 : max(1.6, px) + 1.0; vC = vec4(c, al * min(1.0, px / 1.6)); if (al < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`

/** A photograph as a cloud of fine dots with real depth. It can pour itself onto the server and gather again. */
export class Portrait {
  group = new Group(); count = 0; u; private pick = (_x: number, _y: number) => 0
  private now = new Vector2(9, 9); private lean = new Vector2(); private hot = 0; private t0 = -1; private told = false
  private constructor(public ratio: number) {
    const v = (x: unknown) => ({ value: x }) as { value: any }
    this.u = { view: v(new Vector2(1, 1)), ptr: v(this.now), turn: v(this.lean), ring: v(new Vector2(9, 9)), place: v(new Vector4()), time: v(0), form: v(0), force: v(0), go: v(0), age: v(-1), ratio: v(ratio), step1: v(0.002), ink: v(new Color('#f4ede4')), birth: v(OPENING), speck: v(1), rule: v(new Vector4(0.24, 0.08, 100, 0.3)), ember: v(new Color('#ff6a2b')), steel: v(new Color('#cfd6de')) }
  }
  static async load(base: string, ratio: number, small: boolean, root: Object3D, shapes: Object3D[], half: Vector3) {
    const [tone, edge] = await Promise.all([pixels(`${base}portrait-tone.webp`), pixels(`${base}portrait-edge.webp`)]), me = new Portrait(ratio); me.pick = (x, y) => (x < 0 || x > 1 || y < 0 || y > 1 ? 0 : edge(x, y))
    const face: number[] = [], more: number[] = [], z = (x: number, y: number) => edge(x, y, 2) * DEEP
    // An even scatter: every dot keeps its distance from the others but there are no rows, so nothing can band or shimmer. Dots shrink gradually towards the eyes.
    const s = small ? 0.0017 : 0.00118, fine = 0.80; me.u.step1.value = s
    const [l, q] = mesh.eyes, ex = (l[0] + q[0]) / 2, ey = (l[1] + q[1]) / 2, wide = (q[0] - l[0]) / 2, gap = (x: number, y: number) => { const d = Math.hypot((x - ex) / (wide * 2.1), (y - ey) / (wide * 1.35)), t = Math.min(1, Math.max(0, (d - 0.55) / 1.25)); return s * (fine + (1 - fine) * t * t * (3 - 2 * t)) }
    const cell = (s * fine) / Math.SQRT2, N = Math.ceil(1 / cell), grid = new Int32Array(N * N).fill(-1), X: number[] = [], Y: number[] = [], S: number[] = [], live: number[] = []
    const add = (x: number, y: number, r: number) => { grid[((y / cell) | 0) * N + ((x / cell) | 0)] = X.length; live.push(X.length); X.push(x); Y.push(y); S.push(r) }
    const free = (x: number, y: number, r: number) => { const cx = (x / cell) | 0, cy = (y / cell) | 0, m = Math.ceil(r / cell); for (let j = Math.max(0, cy - m); j <= Math.min(N - 1, cy + m); j++) for (let i = Math.max(0, cx - m); i <= Math.min(N - 1, cx + m); i++) { const k = grid[j * N + i]; if (k >= 0 && (X[k] - x) ** 2 + (Y[k] - y) ** 2 < r * r * 0.9999) return false } return true }
    add(ex, ey, gap(ex, ey))
    while (live.length) {
      const at = (rnd() * live.length) | 0, i = live[at], from = rnd() * 6.283; let grew = false
      for (let k = 0; k < 9; k++) { const w = from + (k / 9) * 6.283, x = X[i] + Math.cos(w) * S[i] * 1.0001, y = Y[i] + Math.sin(w) * S[i] * 1.0001; if (x < 0 || x >= 1 || y < 0 || y > 0.94 || edge(x, y) < 0.35) continue; const r = gap(x, y); if (!free(x, y, Math.min(r, S[i]))) continue; add(x, y, r); grew = true; break }
      if (!grew) { live[at] = live[live.length - 1]; live.pop() }
    }
    // Towards the outline the dots come loose and drift outward, most from the hair and shoulders, least from the ears and jaw. Nobody is cut out: he is made of the same dust as the page.
    const loose: number[] = [], soft = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
    for (let i = 0; i < X.length; i++) {
      const u = X[i], v = Y[i], t = tone(u, v), out = 1 - soft(0.28, 0.80, edge(u, v, 2)), calm = soft(0.22, 0.28, v) * (1 - soft(0.42, 0.52, v)), k = out * (1 - 0.86 * calm), low = soft(0.60, 0.86, v)
      const free = rnd() < k * k * 0.62 + low * 0.55; if (!free && rnd() < k * 0.35) continue
      let x = u, y = v, far = 0
      if (free) {
        const e = 0.012, gx = edge(u - e, v, 2) - edge(u + e, v, 2), gy = edge(u, v - e, 2) - edge(u, v + e, 2), l = Math.hypot(gx, gy) || 1; far = -Math.log(1 - rnd() * 0.985) * (0.010 + 0.034 * k + 0.030 * low); const w = (rnd() - 0.5) * 1.9, c = Math.cos(w), q = Math.sin(w), dx = gx / l, dy = gy / l
        x += (dx * c - dy * q) * far; y += (dx * q + dy * c) * far + low * far * 0.6
      }
      const lit = free ? Math.max(t, (0.10 + 0.16 * rnd()) * (1 - 0.45 * soft(0.46, 0.56, v))) * Math.exp(-far * 18) + 0.04 : t; if (lit < 0.035) continue
      face.push(x - CX, CY - y, z(u, v), lit); more.push(edge(u, v, 1), (S[i] / s) * (free ? 0.75 + 0.4 * rnd() : 1), rnd(), rnd()); loose.push(free ? Math.min(1, 0.25 + far * 14) : 0)
    }
    // A little of it hangs in the air across the whole screen.
    for (let i = 0; i < (small ? 900 : 2600); i++) { const w = rnd() * 6.283, q = 0.16 + 0.95 * Math.sqrt(rnd()), x = Math.cos(w) * q * 1.25, y = Math.sin(w) * q * 0.72 - 0.12; face.push(x, y, (rnd() - 0.5) * 0.5, 0.10 + 0.22 * rnd() * rnd() + 0.10 * Math.exp(-q * 3)); more.push(0.4 * rnd(), 0.8 + 0.7 * rnd(), rnd(), rnd()); loose.push(1) }
    const n = (me.count = face.length / 4), to = skin(root, shapes, n, half), pos = new Float32Array(n * 3), shade = new Float32Array(n), sorted = (key: (i: number) => number) => { const k = new Float32Array(n), o = new Uint32Array(n); for (let i = 0; i < n; i++) { k[i] = key(i); o[i] = i } return o.sort((a, b) => k[a] - k[b]) }
    // Left of the face lands left on the server, so the stream fans out and never tangles.
    const from = sorted((i) => face[i * 4] + (more[i * 4 + 2] - 0.5) * 0.05), dest = sorted((i) => to[i * 4]); for (let k = 0; k < n; k++) { const i = from[k], d = dest[k] * 4; pos[i * 3] = to[d]; pos[i * 3 + 1] = to[d + 1]; pos[i * 3 + 2] = to[d + 2]; shade[i] = to[d + 3] }
    const g = new BufferGeometry(); g.setAttribute('loose', new BufferAttribute(new Float32Array(loose), 1)); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('shade', new BufferAttribute(shade, 1)); g.setAttribute('face', new BufferAttribute(new Float32Array(face), 4)); g.setAttribute('more', new BufferAttribute(new Float32Array(more), 4))
    const cloud = new Points(g, new ShaderMaterial({ uniforms: me.u, transparent: true, depthWrite: false, vertexShader: dots, fragmentShader: 'varying vec4 vC; void main() { vec2 q = gl_PointCoord - 0.5; float d = length(q); float a = 1.0 - smoothstep(0.5 - fwidth(d) * 1.6, 0.5, d); gl_FragColor = vec4(vC.rgb, vC.a * a); }' }))
    // What a face model sees: the landmarks it found in the photo, joined up. Only drawn near the pointer.
    const at = mesh.at.map(([x, y]) => [x - CX, CY - y, z(x, y) + 0.006]), line = new BufferGeometry(), node = new BufferGeometry()
    line.setAttribute('position', new BufferAttribute(new Float32Array(mesh.edges.flatMap(([a, b]) => [...at[a], ...at[b]])), 3)); node.setAttribute('position', new BufferAttribute(new Float32Array(at.flat()), 3))
    const wire = (size: string) => new ShaderMaterial({ uniforms: me.u, transparent: true, depthWrite: false, depthTest: false, vertexShader: `${shared} uniform float ratio; varying float vA;
      void main() { vec3 p = position; float r = length(p.xy - ptr); vA = (exp(-r * r / 0.0045) * force * 0.42) * (1.0 - smoothstep(0.0, 0.06, go)) * smoothstep(0.85, 1.0, form); gl_Position = vec4(ndc(seat(p)), -0.96, 1.0); gl_PointSize = ${size} * ratio; }`, fragmentShader: `uniform vec3 ember, ink; varying float vA; void main() { gl_FragColor = vec4(${size === '1.0' ? 'mix(ember, ink, 0.35)' : 'ember * 1.2'}, vA${size === '1.0' ? ' * 0.6' : ''}); }` })
    const lines = new LineSegments(line, wire('1.0')), nodes = new Points(node, wire('3.4'))
    cloud.renderOrder = 5; lines.renderOrder = 6; nodes.renderOrder = 7
    for (const o of [cloud, lines, nodes]) { o.frustumCulled = false; o.layers.set(1); me.group.add(o) } // layer 1 keeps the dots out of the floor's mirror
    return me
  }
  /** Scatter the dots again, so they gather when the page opens. */
  reset() { this.t0 = -1; this.u.form.value = 1; this.u.birth.value = OPENING; this.pace = 0; if (this.title) this.title.visible = false }
  private pace = 0; private title: Points | null = null
  /** Dots that will become the name, sampled from the real letters on the page, exactly where they stand. */
  write(letters: HTMLElement[], w: number, h: number, ratio: number) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true })!; x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'
    for (const l of letters) {
      const s = getComputedStyle(l), r = l.getBoundingClientRect(), size = parseFloat(s.fontSize); x.font = `560 ${size}px "Archivo Variable"`; const m = x.measureText(l.textContent!), up = m.fontBoundingBoxAscent, full = up + m.fontBoundingBoxDescent, k = (r.width - parseFloat(s.letterSpacing || '0')) / m.width
      x.setTransform(k, 0, 0, r.height / full, r.left, r.top + scrollY + (up * r.height) / full); x.fillText(l.textContent!, 0, 0)
    }
    const d = x.getImageData(0, 0, w, h).data, step = w < 760 ? 1.25 : 1.5, at: number[] = [], sd: number[] = []
    for (let b = 0; b < h; b += step) for (let a = 0; a < w; a += step) { const px = a + rnd() * step, py = b + rnd() * step; if (d[((py | 0) * w + (px | 0)) * 4 + 3] > 110) { at.push(px, py, 0); sd.push(rnd(), rnd(), rnd()) } }
    if (!at.length) return
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setAttribute('seed', new BufferAttribute(new Float32Array(sd), 3)); g.setAttribute('word', this.spell(at, w, h))
    const l = line(w, h), n = l.length / 3; this.u.rule.value.set(-l[0] * n / (n - 1), l[1], n, w < 760 ? 0.62 : 0.30); this.u.speck.value = dot(w)
    this.title = new Points(g, new ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, depthTest: false, vertexShader: `uniform vec2 view; uniform float ratio; uniform vec3 ink, ember; attribute vec3 seed; attribute vec2 word; varying vec4 vC; ${crumble}
      void main() {
        vec2 a = vec2(position.x / view.x, 1.0 - position.y / view.y) * 2.0 - 1.0; float land = ez((birth - 0.50 - position.x / view.x * 0.18 - seed.x * 0.26) / 1.75), side = ez((birth - 0.40 - position.x / view.x * 0.12 - seed.x * 0.16) / 1.60), rush = 4.0 * land * (1.0 - land);
        gl_Position = vec4(mix(word.x, a.x, side) + rush * (seed.z - 0.5) * 0.018, mix(word.y, a.y, land) + rush * (0.022 * sin(a.x * 6.0 + birth * 2.6) + (seed.y - 0.5) * 0.05), 0.0, 1.0);
        vec3 c = mix(mix(vec3(2.477, 1.642, 1.142), vec3(3.600, 2.747, 1.569), land), ember * 1.6, rush * 0.5 * seed.y); gl_PointSize = mix(speck, ${(step * 1.35).toFixed(2)}, land) * ratio + 1.0; vC = vec4(c, mix(1.0, mix(0.30, 1.0, land), smoothstep(0.0, 0.05, land)) * (1.0 - smoothstep(2.95, 3.3, birth)));
      }`, fragmentShader: 'varying vec4 vC; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vC.rgb, vC.a * (1.0 - smoothstep(0.32, 0.5, d))); }' }))
    this.title.frustumCulled = false; this.title.renderOrder = 8; this.title.layers.set(1); this.group.add(this.title); this.u.birth.value = 0; void ratio
  }
  /** Every dot of the name starts in the words under the line, in the same order from left to right. */
  private spell(at: number[], w: number, h: number) {
    const q = words('GET / 200 OK', w, h), l = Array.from({ length: q.length / 3 }, (_, i) => [q[i * 3], q[i * 3 + 1]]).sort((a, b) => a[0] - b[0]), a = new Float32Array((at.length / 3) * 2); let lo = w, hi = 0
    for (let i = 0; i < at.length; i += 3) { lo = Math.min(lo, at[i]); hi = Math.max(hi, at[i]) }
    for (let i = 0; i < at.length / 3; i++) { const k = Math.min(l.length - 1, Math.max(0, Math.floor(((at[i * 3] - lo) / (hi - lo)) * l.length + (rnd() - 0.5) * 24))); a.set(l[k], i * 2) }
    return new BufferAttribute(a, 2)
  }
  /** Plays the opening. */
  play() { this.u.birth.value = 0; this.pace = 1; if (this.title) this.title.visible = true }
  hurry() { if (this.pace) this.pace = 3 }
  get playing() { return this.pace > 0 }
  /** Is this point of the screen on the portrait? */
  over(x: number, y: number) { const p = this.u.place.value as Vector4; return this.pick((x - p.x) / p.z + CX, (y - p.y) / p.z + CY) > 0.5 }
  /** Sends a wave out from a point on screen. */
  touch(x: number, y: number) { const p = this.u.place.value as Vector4; (this.u.ring.value as Vector2).set((x - p.x) / p.z, (p.y - y) / p.z); this.u.age.value = 0 }
  update(o: { t: number; dt: number; w: number; h: number; place: Place; go: number; ratio: number; hand: { x: number; y: number; on: boolean }; still: boolean }) {
    const u = this.u, { place: p, dt } = o; u.view.value.set(o.w, o.h); u.place.value.set(p.x, p.y, p.size, p.fade); u.go.value = o.go; u.ratio.value = o.ratio; this.group.visible = o.go < 0.998
    if (o.still) { u.form.value = 1; u.time.value = 9; return }
    if (this.t0 < 0) this.t0 = o.t; u.time.value = o.t - this.t0; 
    if (this.pace) { const b = (u.birth.value = Math.min(OPENING, u.birth.value + dt * this.pace)); if (b >= 2.85 && !this.told) { this.told = true; dispatchEvent(new Event('arrived')) } if (b >= OPENING) { this.pace = 0; if (this.title) { this.title.visible = false; this.title.geometry.dispose() } } }
    const hx = (o.hand.x - p.x) / p.size, hy = (p.y - o.hand.y) / p.size, k = 1 - Math.exp(-dt * 9), near = o.hand.on && this.over(o.hand.x, o.hand.y)
    if (this.hot < 0.02) this.now.set(hx, hy); else this.now.set(this.now.x + (hx - this.now.x) * k, this.now.y + (hy - this.now.y) * k)
    this.hot += ((near ? 1 : 0) - this.hot) * (1 - Math.exp(-dt * 4)); u.force.value = this.hot
    this.lean.set(Math.sin(o.t * 0.43) * 0.05 + Math.sin(o.t * 0.29 + 2) * 0.03, Math.sin(o.t * 0.37 + 1) * 0.018)
    if (u.age.value >= 0) { u.age.value += dt; if (u.age.value > 3) u.age.value = -1 }
  }
}
