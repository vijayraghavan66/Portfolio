import { WebGLRenderer } from 'three'

/** Drawing done by the processor: real, but seconds a frame at this size. */
const SOFT = /swiftshader|llvmpipe|softpipe|software|basic render/i
const broken = new WeakSet<WebGLRenderer>()
/** Every 3D page starts here. It refuses a machine that has no graphics card to draw with, and speaks up if the card goes away later. */
export function begin(canvas: HTMLCanvasElement) {
  const r = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }), gl = r.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info')
  const dark = () => { r.setAnimationLoop(null); dispatchEvent(new Event('dark')) }
  canvas.addEventListener('webglcontextlost', dark)
  // Some phones reject a shader and then draw nothing, without throwing anything.
  r.debug.onShaderError = (g, program) => { console.warn('A shader would not build:', g.getProgramInfoLog(program)); broken.add(r); dark() }
  if (SOFT.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)))) throw new Error('No graphics card')
  return r
}
/** How large a picture this machine can keep up with, given what a frame costs at the best size. Throws when even a small one would crawl. */
export function settle(best: number, worst: number, budget: number, floor: number) {
  if (worst <= budget) return best
  const least = worst * floor * floor > 25 ? Math.min(best * floor, 0.9) : best * floor, ratio = Math.max(least, best * Math.sqrt(budget / worst))
  if (worst * (ratio / best) ** 2 > 45) throw new Error(`Too slow for 3D: ${worst.toFixed(0)} ms a frame`)
  return ratio
}
/** Three quick frames before the long preparation, so a slow machine is told apart in a moment and not in a minute. */
export function probe(best: number, floor: number, frame: () => void) {
  frame(); let ms = Infinity; for (let i = 0; i < 2; i++) { const a = performance.now(); frame(); ms = Math.min(ms, performance.now() - a) }
  settle(best, ms, 0, floor)
}
/** The card can go away, or refuse a shader, in the middle of the preparation too. */
export function sure(r: WebGLRenderer) { if (r.getContext().isContextLost()) throw new Error('The graphics card went away'); if (broken.has(r)) throw new Error('A shader would not build') }
