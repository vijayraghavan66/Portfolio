import { BufferAttribute, BufferGeometry, Color, Matrix4, Points, ShaderMaterial, Vector2, Vector4 } from 'three'

/** Shapes a project's world can take. Set `world` in content/projects.json. */
export const KINDS = ['voice', 'candles', 'lanes', 'web', 'stack', 'loop'] as const
const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10), clamp = (v: number) => Math.min(1, Math.max(0, v))

/** Every project opens into a place of its own, made of the dots its drive breaks into. One cloud plays all of them, so moving to the next project reshapes the same dots. */
export class World {
  points: Points; u; dive = 0; private goal = 0; private morph = 1; private tell = 0; private want = 0; private wave = 9; private lean = new Vector2()
  constructor(small: boolean) {
    const n = small ? 42_000 : 95_000, a = new Float32Array(n * 4), v = (x: unknown) => ({ value: x }) as { value: any }; let s = 7; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
    for (let i = 0; i < a.length; i++) a[i] = r()
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('seed', new BufferAttribute(a, 4))
    this.u = { words: v(new Vector4(-2, -2, -2, 0)), view: v(new Vector2(1, 1)), time: v(0), dive: v(0), was: v(0), now: v(0), morph: v(1), tell: v(0), wave: v(9), lean: v(this.lean), at: v(new Vector2(9, 9)), touch: v(new Vector2()), ratio: v(1), phone: v(0), drive: v(new Matrix4()), ink: v(new Color('#f4ede4')), ember: v(new Color('#ff6a2b')), steel: v(new Color('#8d99a8')) }
    this.points = new Points(g, new ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, depthTest: false, vertexShader, fragmentShader: 'varying vec4 vC; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vC.rgb, vC.a * (1.0 - smoothstep(0.32, 0.5, d))); }' }))
    this.points.frustumCulled = false; this.points.renderOrder = 9; this.points.layers.set(1); this.points.visible = false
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
  attribute vec4 seed; uniform vec2 view, lean, at, touch; uniform vec4 words; uniform float time, dive, was, now, morph, tell, wave, ratio, phone; uniform mat4 drive; uniform vec3 ink, ember, steel; varying vec4 vC;
  float ez(float t) { t = clamp(t, 0.0, 1.0); return t * t * t * (t * (6.0 * t - 15.0) + 10.0); }
  float wob(vec3 d, float t) { return sin(d.x * 4.0 + t * 1.7) * sin(d.y * 5.0 - t * 1.3) * sin(d.z * 4.0 + t); }
  float price(float i) { return 0.42 * sin(i * 0.31) + 0.24 * sin(i * 0.83 + 1.3) + 0.13 * sin(i * 2.17 + 0.4); }
  /* w is heat: 0 is quiet, 1 is ember, below 0 is steel */
  vec4 voice(vec4 r) {
    float a = r.x * 6.28318, y = r.y * 2.0 - 1.0, q = sqrt(1.0 - y * y); vec3 d = vec3(cos(a) * q, y, sin(a) * q);
    if (r.z < 0.66) { float loud = 0.55 + 0.45 * sin(time * 1.1) * sin(time * 0.47 + 1.0), s = wob(d, time) * 0.34 * loud + 0.03 * sin(d.y * 26.0 - time * 5.0) * loud; return vec4(d * (0.72 + s) * (r.w < 0.12 ? r.w * 5.0 + 0.4 : 1.0), clamp(s * 4.0, 0.0, 1.0)); }
    /* the voice itself, a ring that carries the sound */
    float k = floor(r.y * 5.0), amp = (0.05 + 0.17 * pow(abs(sin(a * 3.0 + time * 0.8 + k)), 3.0)) * sin(a * (22.0 + k * 5.0) - time * 6.0) * (0.5 + 0.5 * sin(time * 0.9 + a)); return vec4(cos(a) * (1.22 + k * 0.035), amp, sin(a) * (1.22 + k * 0.035), 0.25 + abs(amp) * 5.0);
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
  vec4 shape(float k, vec4 r) { if (k < 0.5) return voice(r); if (k < 1.5) return candles(r); if (k < 2.5) return lanes(r); if (k < 3.5) return web(r); if (k < 4.5) return stack(r); return loop(r); }
  void main() {
    vec4 s = shape(now, seed); float air = 0.0;
    if (morph < 1.0) { float m = ez(morph * 1.5 - seed.w * 0.5); air = sin(3.1416 * m); vec4 o = shape(was, seed); s = mix(o, s, m); float c = cos(air * 1.6), d = sin(air * 1.6); s.xz = mat2(c, d, -d, c) * s.xz; s.xyz *= 1.0 + air * (seed.z - 0.2) * 1.3; }
    /* the camera: a slow walk around it, led by the hand and by the reading */
    float a = time * (now > 0.5 && now < 1.5 ? 0.0 : 0.13) + lean.x * 0.4 + tell * 1.1 + (now > 0.5 && now < 1.5 ? -0.5 + 0.10 * sin(time * 0.2) - tell * 0.8 : 0.0), b = (now > 0.5 && now < 1.5 ? 0.13 : 0.30) + lean.y * 0.16 + tell * 0.22, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b);
    vec3 p = s.xyz; p.xz = vec2(p.x * ca + p.z * sa, p.z * ca - p.x * sa); p.yz = vec2(p.y * cb - p.z * sb, p.z * cb + p.y * sb);
    float near = 3.6 / (3.6 - p.z), unit = (phone > 0.5 ? view.x * 0.40 : min(view.x * 0.24, view.y * 0.36)) * (1.0 + tell * 0.35);
    vec2 mid = phone > 0.5 ? vec2(0.0, 0.26) : vec2(mix(0.24, 0.46, tell), mix(0.14, 0.0, tell)), q = mid + p.xy * near * unit * 2.0 / view;
    /* the hand parts the dots; a touch rings through them */
    vec2 asp = vec2(view.x / view.y, 1.0), d = (q - at) * asp; float l = length(d); q += d / max(l, 0.001) / asp * exp(-l * l / 0.02) * 0.045;
    float f = length((q - touch) * asp) - wave * 1.5, ring = exp(-f * f / 0.012) * exp(-wave * 1.4) * step(wave, 4.0); q += normalize((q - touch) * asp + 0.0001) / asp * ring * 0.05;
    /* coming out of the drive: its label lifts off as dots, hangs, and is drawn into the new shape */
    float e = ez((dive - 0.10 - seed.w * 0.22) / 0.62), lift = ez(dive * 3.2 - seed.z); vec4 w = projectionMatrix * viewMatrix * drive * vec4((seed.x - 0.5) * 1.06, 0.154 + lift * (0.12 + seed.w * 0.5), seed.y * 1.12 + 1.28, 1.0); vec2 from = w.xy / w.w;
    float fly = sin(3.1416 * e); vec2 mv = mix(from, q, e); mv += vec2(sin(mv.y * 5.0 + seed.x * 6.28), cos(mv.x * 5.0 + seed.y * 6.28)) * fly * (0.10 + 0.22 * seed.z);
    float heat = max(s.w, max(ring * 1.2, max(fly * 0.75 * seed.y, air * 0.8 * seed.y))); vec3 c = heat < 0.0 ? mix(ink * 0.75, steel, -heat) : mix(ink * 0.75, ember * 1.35, clamp(heat, 0.0, 1.0));
    float deep = clamp(0.35 + (near - 0.72) * 1.05, 0.22, 1.0), al = mix(0.75, deep * mix(1.0, phone > 0.5 ? 0.05 : 0.85, tell), e) * smoothstep(0.0, 0.10, dive - seed.z * 0.08);
    /* nothing bright stands behind words: the title, the lines under it, then the column being read */
    float under = 1.0 - smoothstep(words.y - 0.02, words.y + 0.12, mv.y), left = 1.0 - smoothstep(words.x - 0.02, words.x + 0.14, mv.x), low = 1.0 - smoothstep(words.z - 0.04, words.z + 0.08, mv.y), col = phone > 0.5 ? 0.0 : 1.0 - smoothstep(-0.10, 0.12, mv.x);
    al *= 1.0 - 0.93 * smoothstep(0.35, 0.95, dive) * mix(max(under * left, low), col, smoothstep(0.1, 0.8, tell));
    gl_Position = vec4(mv, 0.0, 1.0); gl_PointSize = al < 0.01 ? 0.0 : max(1.7, mix(1.5, (0.95 + 0.9 * seed.z) * near * (1.0 + 0.35 * clamp(heat, 0.0, 1.0)), e) * ratio) + 1.0; vC = vec4(c, al);
  }`
