// The loading screen's dots, in a thread of their own: the page can be as busy as it likes and they keep moving.
type Msg = { canvas?: OffscreenCanvas; w?: number; ratio?: number; size?: number; still?: boolean; line?: Float32Array; done?: number; words?: Float32Array; last?: boolean }
const N = 1400 // dots that spell the words; the line has its own
let gl: WebGL2RenderingContext | null = null, still = false, goal = 0, done = 0, form = 0, last = 0, ending = false, told = false, count = 0, wait: Float32Array | null = null, buf: WebGLBuffer | null = null
let data = new Float32Array(), spot: Record<string, WebGLUniformLocation | null> = {}
function begin(m: Msg) {
  gl = m.canvas!.getContext('webgl2', { alpha: false, antialias: false, depth: false }); if (!gl) return
  const p = gl.createProgram()!, add = (kind: number, src: string) => { const s = gl!.createShader(kind)!; gl!.shaderSource(s, src); gl!.compileShader(s); gl!.attachShader(p, s) }
  add(gl.VERTEX_SHADER, `#version 300 es
  precision highp float; layout(location = 0) in vec4 a; layout(location = 1) in vec4 b; uniform float done, form, size, tall; out vec4 vC;
  void main() { vec3 ink = vec3(0.957, 0.929, 0.894), hot = vec3(1.0, 0.416, 0.169);
    /* the line: b.x is how far along it a dot is */
    if (b.w > 0.5) { float lit = smoothstep(b.x - 0.03, b.x + 0.005, done * 1.03 - 0.02), tip = lit * (1.0 - smoothstep(0.0, 0.16, done - b.x)) * step(done, 0.995); gl_Position = vec4(a.xy, 0.0, 1.0); gl_PointSize = size * (1.0 + tip * 0.5) + 1.0; vC = vec4(mix(ink, hot, tip), mix(0.20, 1.0, lit)); return; }
    /* the words: every dot walks from its place in the last one to its place in the next */
    float e = clamp(form * 1.6 - b.z * 0.6, 0.0, 1.0); e = e * e * (3.0 - 2.0 * e); float air = sin(3.1416 * e), t = b.z * 40.0; vec2 p = mix(a.xy, b.xy, e) + vec2(cos(t), sin(t) * tall) * air * 0.022;
    gl_Position = vec4(p, 0.0, 1.0); gl_PointSize = size + 1.0; vC = vec4(mix(ink, hot, air * 0.7), a.z > 0.5 ? e : 1.0); }`)
  add(gl.FRAGMENT_SHADER, `#version 300 es
  precision mediump float; in vec4 vC; out vec4 o; void main() { float d = length(gl_PointCoord - 0.5); o = vec4(vC.rgb, vC.a * (1.0 - smoothstep(0.32, 0.5, d))); }`)
  gl.linkProgram(p); gl.useProgram(p); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0.0275, 0.0235, 0.0196, 1)
  for (const k of ['done', 'form', 'size', 'tall']) spot[k] = gl.getUniformLocation(p, k)
  const l = m.line!, n = l.length / 3; count = n; data = new Float32Array((n + N) * 8)
  for (let i = 0; i < n; i++) data.set([l[i * 3], l[i * 3 + 1], 0, 0, l[i * 3 + 2], 0, 0, 1], i * 8)
  for (let i = 0; i < N; i++) data.set([0, 0, 1, 0, 0, 0, (i * 0.618034) % 1, 0], (n + i) * 8)
  buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (const k of [0, 1]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 32, k * 16) }
  gl.uniform1f(spot.size!, m.size! * m.ratio!); gl.uniform1f(spot.tall!, m.canvas!.width / m.canvas!.height); gl.viewport(0, 0, m.canvas!.width, m.canvas!.height); form = 1; requestAnimationFrame(draw)
}
/** Take the next words up, once the last ones have formed. */
let first = true
function next(l: Float32Array) {
  const k = l.length / 3; for (let i = 0; i < N; i++) { const o = (count + i) * 8, s = (i % k) * 3; if (first) { const t = i * 2.4; data[o] = l[s] + Math.cos(t) * 0.1; data[o + 1] = l[s + 1] + Math.sin(t) * 0.1; data[o + 2] = 1 } else { data[o] = data[o + 4]; data[o + 1] = data[o + 5]; data[o + 2] = 0 } data[o + 4] = l[s]; data[o + 5] = l[s + 1] }
  first = false; form = still ? 1 : 0; gl!.bufferData(gl!.ARRAY_BUFFER, data, gl!.DYNAMIC_DRAW)
}
function draw(t: number) {
  if (!gl) return; const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t
  done = still ? goal : Math.min(goal, done + Math.max(0.15, (goal - done) * 3.6) * dt); form = Math.min(1, form + dt / 0.55); if (wait && form >= 1) { next(wait); wait = null }
  if (first) gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW)
  gl.uniform1f(spot.done!, done); gl.uniform1f(spot.form!, form); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.POINTS, 0, first ? count : count + N)
  if (ending && !told && done >= 0.999 && form >= 1 && !wait) { told = true; postMessage('full') } requestAnimationFrame(draw)
}
onmessage = (e: MessageEvent<Msg>) => { const m = e.data; if (m.canvas) { still = !!m.still; begin(m) } if (m.done !== undefined) goal = m.done; if (m.words) wait = m.words; if (m.last) ending = true }
