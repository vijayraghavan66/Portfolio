import { AdditiveBlending, Color, Mesh, MeshPhysicalMaterial, PlaneGeometry, ShaderMaterial, Vector2, type Texture } from 'three'
import { canvas } from './textures'

const COLS = 8, ROWS = 10
/** The bare silicon of the accelerator: a floorplan of repeated cores, memory blocks and a bus down the middle. */
export const floorplan = () => canvas(2048, 2048, (x, w, h, r) => {
  x.fillStyle = '#0b0c0f'; x.fillRect(0, 0, w, h)
  const m = 74, cw = (w - m * 2) / COLS, ch = (h - m * 2) / ROWS, tint = ['#3b3f4d', '#46424f', '#2f4348', '#54433b', '#3a4152']
  // edge: rows of interface blocks
  for (const [vert, at] of [[0, 14], [0, h - 60], [1, 14], [1, w - 60]] as const) for (let a = m; a < w - m; a += 34) { x.fillStyle = r() > 0.25 ? '#4e4a4a' : '#7b5f4a'; if (vert) x.fillRect(at, a, 46, 28); else x.fillRect(a, at, 28, 46); x.fillStyle = '#17181c'; for (let k = 0; k < 4; k++) if (vert) x.fillRect(at + 6 + k * 10, a + 4, 4, 20); else x.fillRect(a + 4, at + 6 + k * 10, 20, 4) }
  const memory = (a: number, b: number, c: number, d: number, col: string) => { x.fillStyle = col; x.fillRect(a, b, c, d); x.fillStyle = 'rgba(8,9,12,.62)'; for (let k = 3; k < c; k += 5) x.fillRect(a + k, b, 2, d); x.fillStyle = 'rgba(210,214,226,.16)'; x.fillRect(a, b + d / 2 - 1, c, 3); x.fillRect(a + c / 2 - 1, b, 3, d) }
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
    const a = m + i * cw + 5, b = m + j * ch + 5, c = cw - 10, d = ch - 10, flip = i >= COLS / 2
    x.fillStyle = '#1a1c22'; x.fillRect(a, b, c, d)
    const mx = flip ? a + c * 0.56 : a + 6, mw = c * 0.44 - 6; for (let k = 0; k < 4; k++) memory(mx, b + 6 + k * ((d - 8) / 4), mw, (d - 8) / 4 - 5, tint[k % 2 ? 0 : 4])
    const lx = flip ? a + 6 : a + c * 0.44 + 6, lw = c * 0.56 - 12; memory(lx, b + d - 34, lw, 28, tint[3])
    for (let k = 0; k < 260; k++) { x.fillStyle = tint[(r() * 5) | 0]; x.globalAlpha = 0.35 + r() * 0.5; const q = 2 + r() * 11; x.fillRect(lx + r() * (lw - q), b + 6 + r() * (d - 52), q, 1.5 + r() * 4) } x.globalAlpha = 1
    x.strokeStyle = 'rgba(214,218,230,.20)'; x.lineWidth = 2; x.strokeRect(a, b, c, d)
  }
  x.fillStyle = '#25272e'; x.fillRect(w / 2 - 9, m, 18, h - m * 2); x.fillRect(m, h / 2 - 9, w - m * 2, 18); x.fillStyle = '#8a6b52'; for (let k = m; k < h - m; k += 9) { x.fillRect(w / 2 - 6, k, 12, 3); x.fillRect(k, h / 2 - 6, 3, 12) }
  x.strokeStyle = '#6d6f78'; x.lineWidth = 5; x.strokeRect(5, 5, w - 10, h - 10)
}, true, 77)

/** The die, and the light its cores give off: a quiet background load, more under the pointer, and a wave when it is touched. */
export function makeDie(env: Texture, w: number, h: number) {
  const base = new Mesh(new PlaneGeometry(w, h), new MeshPhysicalMaterial({ map: floorplan(), envMap: env, metalness: 0.75, roughness: 0.3, iridescence: 0.75, iridescenceIOR: 1.7, iridescenceThicknessMinimum: 260, iridescenceThicknessMaximum: 260, clearcoat: 0.35, clearcoatRoughness: 0.15 }))
  const u = { time: { value: 0 }, gain: { value: 0 }, hot: { value: 0 }, wave: { value: 9 }, at: { value: new Vector2(0.5, 0.5) }, ember: { value: new Color('#ff5a1f') }, warm: { value: new Color('#ffd7ae') } }
  const load = new Mesh(new PlaneGeometry(w, h), new ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: AdditiveBlending, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `
    uniform float time, gain, hot, wave; uniform vec2 at; uniform vec3 ember, warm; varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
    void main() {
      const vec2 n = vec2(${COLS}.0, ${ROWS}.0); vec2 q = (vUv - 0.0361) / 0.9278; if (min(q.x, q.y) < 0.0 || max(q.x, q.y) > 1.0) discard;
      vec2 id = floor(q * n), c = (id + 0.5) / n, f = fract(q * n), sub = floor(f * vec2(9.0, 7.0)), g = fract(f * vec2(9.0, 7.0));
      float beat = floor(time * 5.0 + hash(id) * 5.0), a = hash(id + beat * 0.37), quiet = step(0.72, hash(id + floor(time * 0.7 + hash(id.yx) * 3.0))) * 0.5;
      float d = distance(c * vec2(1.0, 1.12), at * vec2(1.0, 1.12)), near = exp(-d * d / 0.022) * hot, front = distance(c, at) - wave * 1.1, ring = exp(-front * front / 0.006) * step(wave, 1.6);
      float on = (quiet + near * 1.5 + ring * 1.8), unit = step(0.38, hash(id * 7.0 + sub + beat)) * smoothstep(0.02, 0.2, g.x) * smoothstep(0.98, 0.8, g.x) * smoothstep(0.02, 0.25, g.y) * smoothstep(0.98, 0.75, g.y);
      float frame = smoothstep(0.035, 0.05, f.x) * smoothstep(0.965, 0.95, f.x) * smoothstep(0.035, 0.05, f.y) * smoothstep(0.965, 0.95, f.y);
      vec3 col = mix(ember, warm, clamp(on * 0.5 * a, 0.0, 1.0)) * on * (unit * (0.35 + 0.65 * a) * 0.95 + 0.09) * frame; gl_FragColor = vec4(col * gain, 1.0);
    }` })); load.position.z = 0.0008; base.add(load)
  return { mesh: base, u, touch: () => { u.wave.value = 0 }, update: (t: number, dt: number, gain: number, at: { x: number; y: number } | null) => {
    u.time.value = t; u.gain.value = gain; u.wave.value += dt; const k = 1 - Math.exp(-dt * 7); u.hot.value += ((at ? 1 : 0) - u.hot.value) * k; if (at) { u.at.value.x += (at.x - u.at.value.x) * k; u.at.value.y += (at.y - u.at.value.y) * k }
  } }
}
