import { BufferAttribute, BufferGeometry, Color, Matrix4, Points, ShaderMaterial, Vector2, Vector4 } from 'three'

/** Shapes a project's world can take. Set `world` in content/projects.json. */
export const KINDS = ['voice', 'candles', 'lanes', 'web', 'stack', 'loop', 'harbour', 'theatre'] as const
const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10), clamp = (v: number) => Math.min(1, Math.max(0, v))

/** Every project opens into a place of its own, made of the dots its drive breaks into. One cloud plays all of them, so moving to the next project reshapes the same dots. */
export class World {
  points: Points; u; dive = 0; private goal = 0; private morph = 1; private tell = 0; private want = 0; private wave = 9; private lean = new Vector2(); private body; private norm; private open
  constructor(small: boolean) {
    const n = small ? 60_000 : 110_000, a = new Float32Array(n * 4), v = (x: unknown) => ({ value: x }) as { value: any }; let s = 7; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
    for (let i = 0; i < a.length; i++) a[i] = r()
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('seed', new BufferAttribute(a, 4)); g.setAttribute('body', this.body = new BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('norm', this.norm = new BufferAttribute(new Int8Array(n * 4), 4, true)); g.setAttribute('open', this.open = new BufferAttribute(new Uint8Array(n), 1, true))
    this.u = { words: v(new Vector4(-2, -2, -2, 0)), view: v(new Vector2(1, 1)), time: v(0), dive: v(0), was: v(0), now: v(0), morph: v(1), tell: v(0), wave: v(9), lean: v(this.lean), at: v(new Vector2(9, 9)), touch: v(new Vector2()), ratio: v(1), phone: v(0), drive: v(new Matrix4()), ink: v(new Color('#f4ede4')), ember: v(new Color('#ff6a2b')), steel: v(new Color('#8d99a8')) }
    this.points = new Points(g, new ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, depthTest: false, vertexShader, fragmentShader: 'varying vec4 vC; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vC.rgb, vC.a * (1.0 - smoothstep(0.32, 0.5, d))); }' }))
    this.points.frustumCulled = false; this.points.renderOrder = 9; this.points.layers.set(1); this.points.visible = false
  }
  /** Reads the figure that stands in Thozha's world. */
  async load(url: string) {
    const d = new DataView(await (await fetch(url)).arrayBuffer()), m = Math.floor(d.byteLength / 10); if (!m) return
    for (let i = 0; i < this.body.count; i++) { const o = (i % m) * 10; this.body.setXYZ(i, d.getInt16(o, true) / 20000, d.getInt16(o + 2, true) / 20000, d.getInt16(o + 4, true) / 20000); for (let k = 0; k < 3; k++) (this.norm.array as Int8Array)[i * 4 + k] = d.getInt8(o + 6 + k); (this.open.array as Uint8Array)[i] = d.getUint8(o + 9) }
    this.body.needsUpdate = this.norm.needsUpdate = this.open.needsUpdate = true
  }
  /** Enter a project, or change from one to another while inside. */
  enter(kind: number, still: boolean) {
    if (this.dive > 0.3 && !still) { if (this.u.now.value !== kind) { this.u.was.value = this.u.now.value; this.morph = 0 } } else { this.u.was.value = kind; this.morph = 1 }
    this.u.now.value = kind; this.goal = 1; this.want = 0; this.wave = 9; if (still) { this.dive = 1; this.morph = 1 }
  }
  leave(still: boolean) { this.goal = 0; if (still) this.dive = 0 }
  /** How far the reader is through the story, 0 to 1. */
  read(p: number, still: boolean) { this.want = p; if (still) this.tell = p }
  /** Where the title and the lines under it stand, so the dots can keep clear. In pixels. */
  clear(title: DOMRect, under: DOMRect, w: number, h: number) { this.u.words.value.set((title.right / w) * 2 - 1, 1 - (title.top / h) * 2, 1 - (under.top / h) * 2, 0) }
  /** Sends a wave out from a point on screen, in clip space. */
  touch(x: number, y: number) { this.u.touch.value.set(x, y); this.wave = 0 }
  update(o: { t: number; dt: number; w: number; h: number; ratio: number; x: number; y: number; drive: Matrix4 | null; settled: boolean; hand: boolean }) {
    const { dt } = o, u = this.u, k = 1 - Math.exp(-dt * 4)
    if (this.goal > this.dive) { if (o.settled || this.dive > 0) this.dive = Math.min(1, this.dive + dt / 1.9) } else if (this.goal < this.dive) this.dive = Math.max(0, this.dive - dt / 1.1)
    this.morph = Math.min(1, this.morph + dt / 1.9); this.tell += (this.want - this.tell) * k; this.wave += dt; this.lean.set(this.lean.x + (o.x - this.lean.x) * k, this.lean.y + (o.y - this.lean.y) * k)
    this.points.visible = this.dive > 0.001; if (o.drive) u.drive.value.copy(o.drive)
    u.view.value.set(o.w, o.h); u.time.value = o.t; u.dive.value = this.dive; u.morph.value = this.morph; u.tell.value = this.tell; u.wave.value = this.wave; u.ratio.value = o.ratio; u.phone.value = +(o.w < 760); if (o.hand) u.at.value.set(o.x, -o.y); else u.at.value.set(9, 9)
  }
  get reading() { return this.tell }
  /** How much of the machine is left to see: it goes dark as its drive comes apart. */
  get dark() { return ease(clamp((this.dive - 0.06) / 0.34)) }
}

const vertexShader = `
  attribute vec4 seed; attribute vec3 body, norm; attribute float open; uniform vec2 view, lean, at, touch; uniform vec4 words; uniform float time, dive, was, now, morph, tell, wave, ratio, phone; uniform mat4 drive; uniform vec3 ink, ember, steel; varying vec4 vC;
  float ez(float t) { t = clamp(t, 0.0, 1.0); return t * t * t * (t * (6.0 * t - 15.0) + 10.0); }
  float wob(vec3 d, float t) { return sin(d.x * 4.0 + t * 1.7) * sin(d.y * 5.0 - t * 1.3) * sin(d.z * 4.0 + t); }
  float price(float i) { return 0.42 * sin(i * 0.31) + 0.24 * sin(i * 0.83 + 1.3) + 0.13 * sin(i * 2.17 + 0.4); }
  /* w is heat: 0 is quiet, 1 is ember, below 0 is steel */
  /* how lit a dot is, and how big, for the shapes that care */
  float shade = 1.0, grain = 1.0;
  vec2 box(float t, vec2 h) { t = fract(t) * 4.0; float k = fract(t) * 2.0 - 1.0; return t < 1.0 ? vec2(k * h.x, h.y) : t < 2.0 ? vec2(h.x, -k * h.y) : t < 3.0 ? vec2(-k * h.x, -h.y) : vec2(-h.x, k * h.y); }
  /* Thozha means friend. The figure from its own film stands between a phone and a Mac: what is said on one travels through it and becomes work on the other */
  vec4 voice(vec4 r) {
    /* on a wide screen the title stands low on the left, so the phone is held up beside the face */
    bool slim = phone > 0.5; float kit = slim ? 0.70 : 0.9; vec3 ear = slim ? vec3(-0.90, -0.34, 0.34) : vec3(-1.04, 0.20, 0.30), desk = slim ? vec3(0.69, -0.40, 0.34) : vec3(0.96, -0.30, 0.30), heart = vec3(0.0, -0.52, 0.30); float turn = 0.42 * sin(time * 0.42);
    if (r.z < 0.80) {
      vec3 p = body, m = norm; float up = smoothstep(-0.14, 0.06, p.y), a = up * (turn + lean.x * 0.35), c = cos(a), s = sin(a), b = up * (0.05 * sin(time * 0.6) + lean.y * 0.10), cb = cos(b), sb = sin(b);
      p.y -= up * 0.05; p.yz = vec2(p.y * cb - p.z * sb, p.z * cb + p.y * sb); m.yz = vec2(m.y * cb - m.z * sb, m.z * cb + m.y * sb); p.y += up * 0.05; p.xz = vec2(p.x * c + p.z * s, p.z * c - p.x * s); m.xz = vec2(m.x * c + m.z * s, m.z * c - m.x * s);
      p.y += 0.010 * sin(time * 1.1) * (1.0 - up); p += (r.xyw - 0.5) * 0.004; p = p * 1.62 + vec3(0.0, 0.02, 0.0);
      float key = pow(max(0.0, dot(m, normalize(vec3(-0.50, 0.55, 0.65)))), 1.25), rim = pow(max(0.0, dot(m, normalize(vec3(0.85, 0.15, -0.30)))), 1.4) * smoothstep(0.05, 0.22, body.x), d = distance(p, heart), beat = exp(-pow((d - fract(time * 0.36) * 1.7) * 9.0, 2.0)) * (1.0 - fract(time * 0.36));
      shade = (0.07 + 0.95 * key + 0.75 * rim + beat * 0.5) * (0.30 + 0.70 * open) * smoothstep(-0.02, 0.10, m.z) * smoothstep(-0.96, -0.55, p.y) * (1.0 - 0.9 * smoothstep(0.62, 1.12, abs(p.x))); grain = 0.78; return vec4(p, max(rim * 1.1, beat * 0.9));
    }
    shade = slim ? 1.0 - 0.9 * tell : 1.0; /* on a phone the story is read over it, so its lines step back */
    if (r.z < 0.87) { /* the phone, listening */
      vec2 q; float hot = 0.0; if (r.w < 0.62) q = box(r.x, vec2(0.165, 0.345)) * (r.y < 0.7 ? 1.0 : 0.93); else { float n = floor(r.x * 11.0), hgt = 0.02 + 0.13 * abs(sin(n * 1.7 + time * 2.6) * sin(n * 0.6 - time * 1.4)); q = vec2((n - 5.0) * 0.024, (r.y * 2.0 - 1.0) * hgt); hot = 0.95; }
      grain = 0.85; return vec4(ear + kit * vec3(q.x * 0.90, q.y, q.x * -0.42), hot);
    }
    if (r.z < 0.945) { /* the Mac, working */
      vec3 q; float hot = 0.0; if (r.w < 0.42) q = vec3(box(r.x, vec2(0.36, 0.23)) + vec2(0.0, 0.20), -0.06); else if (r.w < 0.66) { vec2 k = box(r.x, vec2(0.40, 0.15)); q = vec3(k.x, -0.05, k.y + 0.11); } else { float n = floor(r.x * 6.0), go = fract(time * 0.11 + n * 0.163), len = (0.24 + 0.32 * fract(n * 0.618 + floor(time * 0.11 + n * 0.163) * 0.37)) * smoothstep(0.0, 0.55, go); q = vec3(-0.29 + r.y * len, 0.36 - n * 0.062, -0.06); hot = r.y > 0.90 && go < 0.55 ? 1.0 : 0.0; }
      grain = 0.85; return vec4(desk + kit * vec3(q.x * 0.92 + q.z * 0.30, q.y, q.z * 0.95 + q.x * 0.38), hot);
    }
    /* the voice going in as a wave, the work going out in steps */
    float t = r.x, side = step(0.5, t), k = fract(t * 2.0); vec3 from = side < 0.5 ? ear + kit * vec3(0.16, 0.0, 0.0) : heart, to = side < 0.5 ? heart : desk + kit * vec3(-0.34, 0.12, 0.0); vec3 p = mix(from, to, k) + vec3(0.0, -0.10 * sin(3.1416 * k), 0.16 * sin(3.1416 * k)); float line = floor(r.y * 3.0) - 1.0;
    if (side < 0.5) p.y += sin(k * 34.0 - time * 7.0 + line * 0.7) * 0.055 * sin(3.1416 * k) * (0.6 + 0.4 * sin(time * 1.3)) + line * 0.012; else p.y += line * 0.030 * sin(3.1416 * k);
    float run = side < 0.5 ? 0.55 + 0.45 * sin(k * 12.0 - time * 7.0) : pow(fract(k * 2.0 - time * 0.9 + line * 0.3), 5.0); shade *= 0.30 + 0.70 * run; grain = 0.9; return vec4(p, 0.35 + 0.65 * run);
  }
  vec4 candles(vec4 r) {
    const float n = 26.0; float run = time * 0.4, i = floor(r.x * n), id = i + floor(run), x = (i - fract(run) + 0.5) / n, o = price(id), c = price(id + 1.0) + 0.04 * sin(time * 2.0) * step(n - 1.5, i), lo = min(o, c), hi = max(o, c); bool up = c >= o;
    /* the floor it stands on, ruled like chart paper */
    if (r.z > 0.86) { vec2 g = vec2(r.y, r.w) * 2.0 - 1.0; if (fract(r.z * 313.0) < 0.5) g.x = floor(g.x * 13.0 + 0.5) / 13.0; else g.y = floor(g.y * 4.0 + 0.5) / 4.0; return vec4(g.x * 1.85, -1.0, g.y * 0.55, -0.9); }
    vec3 p; if (r.z < 0.12) p = vec3(0.0, mix(lo - 0.08 - 0.05 * sin(id * 3.1), hi + 0.08 + 0.05 * sin(id * 5.3), r.y), 0.0);
    else { vec2 f = vec2(fract(r.w * 37.0), fract(r.z * 91.0)) - 0.5; float e = fract(r.z * 17.0); if (e < 0.5) f.x = sign(f.x) * 0.5; else f.y = sign(f.y) * 0.5; p = vec3(f.x * 0.088, mix(lo, max(hi, lo + 0.03), r.y), f.y * 0.088); }
    return vec4(p.x + (x - 0.5) * 3.5, p.y * 0.92 + 0.12, p.z, up ? 0.9 : -0.55);
  }
  vec4 lanes(vec4 r) {
    float l = floor(r.y * 22.0), h = fract(l * 0.618), x = fract(r.x + time * (0.05 + 0.06 * h)) * 2.0 - 1.0, w = pow(abs(x), 1.6), a = l * 2.399, q = 0.95 * sqrt(h + 0.05);
    vec3 p = vec3(x * 1.9, sin(a) * q * w, cos(a) * q * w) + (r.zww - 0.5) * vec3(0.0, 0.035, 0.035) * (0.4 + w); float pulse = pow(fract(x * 1.5 - time * 0.5 + h * 7.0), 14.0); return vec4(p, max(pulse, exp(-x * x * 60.0)));
  }
  vec4 web(vec4 r) {
    vec2 g = r.xy * 2.0 - 1.0; if (r.z < 0.7) { if (r.w < 0.5) g.x = floor(g.x * 17.0 + 0.5) / 17.0; else g.y = floor(g.y * 17.0 + 0.5) / 17.0; } float d = length(g), y = 0.22 * sin(d * 8.0 - time * 1.6) * exp(-d * 0.9) + 0.09 * sin(g.x * 5.0 + time);
    return vec4(g.x * 1.6, y - 0.05, g.y * 1.6, clamp(y * 3.6, 0.0, 1.0));
  }
  vec4 stack(vec4 r) {
    float k = floor(r.x * 4.0), a = r.y * 6.28318 + time * (0.12 + 0.05 * k), top = step(0.45, r.z), q = top > 0.5 ? sqrt(r.w) : 1.0, track = floor(q * 9.0) / 9.0, y = top > 0.5 ? 0.13 : (r.w - 0.5) * 0.26; q = top > 0.5 ? track + 0.02 : 1.0;
    float head = pow(max(0.0, cos(a * 0.5 - time * (0.9 + 0.2 * k) - track * 5.0)), 60.0); return vec4(cos(a) * q * 0.86, y + (k - 1.5) * 0.46 + 0.03 * sin(time * 1.2 + k), sin(a) * q * 0.86, head * top);
  }
  vec4 loop(vec4 r) {
    float a = r.x * 6.28318, b = r.y * 6.28318, t = 0.13 + 0.03 * sin(a * 6.0 - time * 2.0); vec3 p = vec3((0.72 + t * cos(b)) * cos(a), (0.72 + t * cos(b)) * sin(a), t * sin(b)); float run = pow(fract(r.x * 2.0 - time * 0.22), 10.0);
    if (r.z < 0.5) return vec4(p.x - 0.42, p.y, p.z, run); return vec4(p.x + 0.42, p.z, p.y, run);
  }
  /* Last Saved 02:14: a warehouse burns across the water while the lighthouse keeps turning */
  vec4 harbour(vec4 r) {
    vec3 lamp = vec3(-1.02, 0.66, -0.30); float th = time * 0.5, sea = -0.52;
    if (r.z < 0.36) { /* the water, and the fire running down it */
      vec2 g = vec2(r.x * 2.0 - 1.0, r.y); float z = mix(-0.75, 1.05, g.y); if (r.w < 0.8) z = (floor(z * 26.0) + 0.5) / 26.0; float x = g.x * 2.05, y = sea + 0.016 * sin(x * 7.0 + time * 1.1 + z * 5.0) + 0.012 * sin(z * 15.0 - time * 1.6 + x * 3.0); float glow = exp(-pow((x - 0.88) / 0.42, 2.0)) * smoothstep(-0.5, -0.2, z) * (0.35 + 0.65 * step(0.0, sin(z * 40.0 + sin(x * 9.0 + time) * 2.0 - time * 2.2)));
      shade = 0.26 + glow * 0.9; grain = 0.85; return vec4(x, y, z, glow > 0.18 ? glow : -0.9); }
    if (r.z < 0.47) { /* the lighthouse */
      float a = r.x * 6.28318, k = r.y, q = mix(0.135, 0.078, k), y = mix(sea, 0.58, k); if (r.w < 0.12) { q = 0.10 * sqrt(r.y); y = 0.75 - r.y * 0.05; } else if (r.w < 0.22) { q = 0.105; y = 0.585; } float band = step(0.5, fract(k * 2.5)); shade = (r.w < 0.22 ? 0.9 : mix(1.0, 0.32, band)) * (0.35 + 0.65 * max(0.0, dot(vec2(cos(a), sin(a)), normalize(vec2(0.75, 0.65))))); grain = 0.85; return vec4(lamp.x + cos(a) * q, y, lamp.z + sin(a) * q, -0.25); }
    if (r.z < 0.485) { vec3 d = normalize(vec3(r.xyw) - 0.5) * 0.035; return vec4(lamp + d, 0.35); }
    if (r.z < 0.62) { /* its beam */
      float side = fract(r.z * 700.0) < 0.5 ? 1.0 : -1.0, d = pow(r.x, 0.7) * 2.3, w = 0.018 + d * 0.085, a = r.y * 6.28318, q = sqrt(r.w) * w; vec3 f = vec3(cos(th), 0.0, sin(th)) * side, u = vec3(-f.z, 0.0, f.x); shade = 0.62 * (1.0 - r.x) + 0.05; grain = 0.8; return vec4(lamp + f * d + u * cos(a) * q + vec3(0.0, sin(a) * q, 0.0), 0.0); }
    if (r.z < 0.80) { /* the warehouse, with its windows blown out */
      float x = r.x, top = 0.40 - 0.20 * exp(-pow((x - 0.55) / 0.13, 2.0)) + 0.03 * sin(x * 23.0), y = r.y * top; bool front = r.w < 0.72; float hot = 0.0; if (front) { vec2 c = vec2(fract(x * 8.0) - 0.5, y); float hole = step(abs(c.x), 0.24) * max(step(0.06, y) * step(y, 0.16), step(0.23, y) * step(y, 0.32)); hot = hole; shade = mix(0.42, 1.0, hole); } else shade = 0.30;
      grain = 0.85; float flick = 0.75 + 0.25 * sin(time * 9.0 + floor(x * 8.0) * 2.0); return vec4(0.30 + x * 1.16, sea + 0.07 + y, front ? -0.10 : -0.10 - fract(r.w * 41.0) * 0.36, hot > 0.5 ? flick : 0.22); }
    if (r.z < 0.83) { shade = 0.45; float n = floor(r.x * 15.0); return r.w < 0.5 ? vec4(0.24 + n * 0.091, sea + 0.06 * r.y, 0.02, -0.5) : vec4(0.20 + r.x * 1.36, sea + 0.065, 0.04 - r.y * 0.6, -0.5); }
    /* fire, and what it throws up */
    float k = fract(r.y + time * (0.22 + 0.24 * r.w)), x = r.x, tall = r.z > 0.98 ? 1.25 : (0.30 + 0.34 * fract(sin(floor(x * 17.0) * 91.7) * 43.7)) * (0.55 + 0.45 * sin(3.1416 * x)); shade = pow(1.0 - k, 1.3) * 0.95; grain = r.z > 0.98 ? 0.9 : 1.25 - 0.5 * k;
    return vec4(0.36 + x * 1.04 + sin(time * 2.1 + k * 6.0 + x * 20.0) * 0.035 * k + k * k * 0.16, sea + 0.24 + k * tall, -0.28 + (r.w - 0.5) * 0.22, 1.0 - 0.35 * k);
  }
  vec4 theatre(vec4 r) {
    float i = floor(r.x * 96.0), row = floor(i / 12.0), n = mod(i, 12.0); vec3 hot = vec3(0.0785 + 0.05, -0.60 + 5.0 * 0.042, -0.42 + 5.0 * 0.175);
    if (r.z < 0.21) { /* the screen, with the poster on it */
      vec2 g = vec2(r.x * 2.0 - 1.0, r.y); float x = g.x * 0.94, y = 0.04 + g.y * 0.70, k = length(vec2(x - 0.56, y - 0.46)); bool art = x > 0.28; float city = 0.17 + 0.07 * fract(sin(floor(x * 17.0) * 41.3) * 43.7); shade = art ? (k < 0.17 || y < city ? 0.03 : 0.95) : 0.16; if (art && abs(k - 0.205) < 0.006) shade = 1.2;
      if (!art) { vec2 t = vec2((x + 0.80) / 0.92, (y - 0.20) / 0.40); if (t.x > 0.0 && t.x < 1.0 && t.y > 0.0 && t.y < 1.0) { float line = fract(t.y * 2.0), c = fract(t.x * 8.0); if (line > 0.18 && line < 0.88 && c > 0.16 && t.x < (t.y > 0.5 ? 1.0 : 0.95)) shade = 0.9; } }
      grain = 0.85; return vec4(x, y, -0.95 - 0.05 * cos(x * 1.5), art ? 0.85 : -0.15); }
    if (r.z < 0.35) { /* velvet */
      float e = fract(r.w * 57.0) < 0.5 ? -1.0 : 1.0, sway = sin(time * 0.6) * 0.006; if (r.w < 0.24) { float x = r.x * 2.0 - 1.0, f = sin(x * 52.0); shade = 0.35 + 0.45 * f; return vec4(x * 1.42, 0.76 + r.y * 0.13 + 0.012 * f, -0.86 + f * 0.02, 0.8); }
      float f = sin(r.x * 44.0); shade = max(0.06, 0.42 + 0.48 * f); grain = 0.9; return vec4(e * (0.98 + r.x * 0.44 + sway), -0.10 + r.y * 0.88, -0.88 + f * 0.025, 0.8); }
    if (r.z < 0.85) { /* ninety-six seats, and one of them taken */
      vec3 at = vec3((n - 5.5) * 0.157 + (n < 6.0 ? -0.05 : 0.05), -0.60 + row * 0.042, -0.42 + row * 0.175); bool won = i == 66.0; vec2 q = vec2(r.y * 2.0 - 1.0, fract(r.w * 13.0)); float part = r.w; vec3 o;
      if (part < 0.66) { float round1 = 1.0 - 0.22 * smoothstep(0.7, 1.0, q.y); o = vec3(q.x * 0.058 * round1, 0.05 + q.y * 0.135, 0.02 + q.y * 0.014); shade = 0.10 + 0.50 * smoothstep(0.70, 1.0, max(abs(q.x), q.y)); } else if (part < 0.9) { o = vec3(q.x * 0.058, 0.055, -0.095 + q.y * 0.11); shade = 0.2; } else { o = vec3((q.x < 0.0 ? -1.0 : 1.0) * 0.069, 0.085, -0.09 + q.y * 0.11); shade = 0.4; }
      grain = won ? 1.05 : 0.8; if (won) shade = 1.25; return vec4(at + o, won ? 1.0 : -0.35); }
    if (r.z < 0.90) { /* the projector's beam */
      float k = pow(r.x, 0.8); vec3 from = vec3(0.0, 0.92, 1.05), to = vec3((r.y * 2.0 - 1.0) * 0.94, 0.04 + r.w * 0.70, -0.95); shade = 0.05 + 0.14 * k; grain = 0.8; return vec4(mix(from, to, k), -0.1); }
    if (r.z < 0.92) { float e = r.w < 0.5 ? -1.0 : 1.0; shade = 0.55; grain = 0.8; float k = floor(r.x * 8.0); return vec4(e * (0.012 + r.y * 0.035), -0.60 + k * 0.042, -0.50 + k * 0.175, 0.6); }
    /* everyone else, after the same seat */
    float k = fract(r.y + time * (0.10 + 0.08 * r.w)), th = r.x * 6.28318; vec3 away = vec3(cos(th), 0.35 + 0.5 * r.w, sin(th)), from = vec3(cos(th) * 1.25, 0.30 + r.w * 0.4, 0.2 + sin(th) * 0.8), aim = hot + vec3(0.0, 0.11, 0.0), skin = aim + normalize(away) * 0.13; shade = 0.6; grain = 1.1; if (k < 0.72) { float e = k / 0.72; shade *= smoothstep(0.0, 0.2, e); return vec4(mix(from, skin, e * e) + vec3(0.0, sin(3.1416 * e) * 0.12, 0.0), 0.15); }
    float o = (k - 0.72) / 0.28; shade *= 1.0 - o; return vec4(skin + away * o * 0.35 - vec3(0.0, o * o * 0.30, 0.0), 0.9 - o); }
  vec4 shape(float k, vec4 r) { if (k < 0.5) return voice(r); if (k < 1.5) return candles(r); if (k < 2.5) return lanes(r); if (k < 3.5) return web(r); if (k < 4.5) return stack(r); if (k < 5.5) return loop(r); if (k < 6.5) return harbour(r); return theatre(r); }
  void main() {
    vec4 s = shape(now, seed); float lit = shade, size = grain; shade = grain = 1.0; float air = 0.0;
    if (morph < 1.0) { float m = ez(morph * 1.5 - seed.w * 0.5); air = sin(3.1416 * m); vec4 o = shape(was, seed); s = mix(o, s, m); lit = mix(shade, lit, m); size = mix(grain, size, m); float c = cos(air * 1.6), d = sin(air * 1.6); s.xz = mat2(c, d, -d, c) * s.xz; s.xyz *= 1.0 + air * (seed.z - 0.2) * 1.3; }
    /* the camera: a slow walk around it, led by the hand and by the reading */
    bool him = now < 0.5, sea = now > 5.5; float a = sea ? 0.16 * sin(time * 0.17) + lean.x * 0.22 - tell * 0.35 : him ? 0.10 * sin(time * 0.23) + lean.x * 0.18 + tell * 0.35 : time * (now < 1.5 ? 0.0 : 0.13) + lean.x * 0.4 + tell * 1.1 + (now > 0.5 && now < 1.5 ? -0.5 + 0.10 * sin(time * 0.2) - tell * 0.8 : 0.0), b = (him ? 0.02 : now > 6.5 ? 0.34 : sea ? 0.13 : now < 1.5 ? 0.13 : 0.30) + lean.y * (him ? 0.06 : 0.16) + tell * (him ? 0.05 : 0.22), ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b);
    vec3 p = s.xyz; p.xz = vec2(p.x * ca + p.z * sa, p.z * ca - p.x * sa); p.yz = vec2(p.y * cb - p.z * sb, p.z * cb + p.y * sb);
    /* on a phone it stands in the room between the top bar and the title, however much there is */
    float roof = 1.0 - 128.0 / view.y, room = words.y > -1.5 ? roof - words.y : 1.1; float near = 3.6 / (3.6 - p.z), unit = (phone > 0.5 ? min(view.x * 0.40, room * view.y * 0.24) : min(view.x * 0.24, view.y * 0.36)) * (1.0 + tell * 0.35) * (now > 6.5 ? (phone > 0.5 ? 0.76 : 0.84) : sea && phone > 0.5 ? 0.80 : 1.0);
    vec2 mid = phone > 0.5 ? vec2(0.0, clamp(roof - room * 0.5, 0.1, 0.6)) : vec2(mix(now > 6.5 ? 0.40 : 0.24, 0.46, tell), mix(now > 6.5 ? 0.24 : sea ? 0.22 : 0.14, 0.0, tell)), q = mid + p.xy * near * unit * 2.0 / view;
    /* the hand parts the dots; a touch rings through them */
    vec2 asp = vec2(view.x / view.y, 1.0), d = (q - at) * asp; float l = length(d); q += d / max(l, 0.001) / asp * exp(-l * l / 0.02) * 0.045;
    float f = length((q - touch) * asp) - wave * 1.5, ring = exp(-f * f / 0.012) * exp(-wave * 1.4) * step(wave, 4.0); q += normalize((q - touch) * asp + 0.0001) / asp * ring * 0.05;
    /* coming out of the drive: its label lifts off as dots, hangs, and is drawn into the new shape */
    float e = ez((dive - 0.10 - seed.w * 0.22) / 0.62), lift = ez(dive * 3.2 - seed.z); vec4 w = projectionMatrix * viewMatrix * drive * vec4((seed.x - 0.5) * 1.06, 0.154 + lift * (0.12 + seed.w * 0.5), seed.y * 1.12 + 1.28, 1.0); vec2 from = w.xy / w.w;
    float fly = sin(3.1416 * e); vec2 mv = mix(from, q, e); mv += vec2(sin(mv.y * 5.0 + seed.x * 6.28), cos(mv.x * 5.0 + seed.y * 6.28)) * fly * (0.10 + 0.22 * seed.z);
    float heat = max(s.w, max(ring * 1.2, max(fly * 0.75 * seed.y, air * 0.8 * seed.y))); vec3 c = heat < 0.0 ? mix(ink * 0.75, steel, -heat) : mix(ink * 0.75, ember * 1.35, clamp(heat, 0.0, 1.0));
    float deep = clamp(0.35 + (near - 0.72) * 1.05, 0.22, 1.0), al = mix(0.75, deep * mix(1.0, phone > 0.5 ? 0.02 : 0.85, tell), e) * smoothstep(0.0, 0.10, dive - seed.z * 0.08);
    /* nothing bright stands behind words: the title, the lines under it, then the column being read */
    float under = 1.0 - smoothstep(words.y - 0.02, words.y + 0.12, mv.y), left = 1.0 - smoothstep(words.x - 0.02, words.x + 0.14, mv.x), low = 1.0 - smoothstep(words.z - 0.04, words.z + 0.08, mv.y), col = phone > 0.5 ? 0.0 : 1.0 - smoothstep(-0.10, 0.12, mv.x);
    al *= 1.0 - 0.93 * smoothstep(0.35, 0.95, dive) * mix(max(under * left, low), col, smoothstep(0.1, 0.8, tell));
    al *= mix(1.0, lit, e);
    gl_Position = vec4(mv, 0.0, 1.0); gl_PointSize = al < 0.01 ? 0.0 : max(1.7, mix(1.5, (0.95 + 0.9 * seed.z) * size * near * (1.0 + 0.35 * clamp(heat, 0.0, 1.0)), e) * ratio) + 1.0; vC = vec4(c, al);
  }`
