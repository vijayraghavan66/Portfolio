import { canvas, type as face } from '../three/textures'

/** The app's own colours and its tall poster type. */
export const INK = '#100f0d', PAPER = '#ece7dc', RED = '#e8351f', MUTED = '#9b948a'
export const tall = (x: CanvasRenderingContext2D, size: number, weight = 800) => face(x, size, weight, 'extra-condensed')
/** Writes a line as big as fits. */
export const fit = (x: CanvasRenderingContext2D, t: string, size: number, wide: number, weight = 800) => { tall(x, size, weight); const w = x.measureText(t).width; if (w > wide) tall(x, (size * wide) / w, weight) }

/** The film's poster: a black sun over a black city, on red. */
export function poster(x: CanvasRenderingContext2D, X: number, Y: number, w: number, h: number) {
  x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.fillStyle = RED; x.fillRect(X, Y, w, h); const r = w * 0.32, cx = X + w * 0.5, cy = Y + h * 0.4
  x.strokeStyle = PAPER; x.lineWidth = Math.max(2, w * 0.006); x.beginPath(); x.arc(cx + w * 0.03, cy - r * 0.05, r * 1.2, 0, 7); x.stroke(); x.fillStyle = INK; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill()
  const tops = [0.66, 0.6, 0.68, 0.54, 0.7, 0.62, 0.74, 0.58, 0.69, 0.52, 0.66, 0.61, 0.7]; tops.forEach((t, i) => x.fillRect(X + (i * w) / tops.length - 1, Y + h * t, w / tops.length + 2, h)); x.fillRect(X + w * 0.265, Y + h * 0.5, w * 0.02, h * 0.1); x.fillRect(X + w * 0.72, Y + h * 0.48, w * 0.02, h * 0.1); x.restore()
}
export const sheet = () => canvas(512, 768, (x, w, h) => { poster(x, 0, 0, w, h); x.fillStyle = PAPER; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; fit(x, 'DOOMSDAY', 200, w * 0.86); x.fillText('DOOMSDAY', w / 2, h * 0.86); fit(x, 'PROTOCOL', 200, w * 0.86); x.fillText('PROTOCOL', w / 2, h * 0.965) }, true)
/** What is on the screen when the curtain opens. */
export const title = () => canvas(1200, 700, (x, w, h) => { x.fillStyle = INK; x.fillRect(0, 0, w, h); poster(x, w * 0.64, 0, w * 0.36, h); x.fillStyle = PAPER; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; fit(x, 'DOOMSDAY', 400, w * 0.55); x.fillText('DOOMSDAY', w * 0.045, h * 0.5); fit(x, 'PROTOCOL', 400, w * 0.52); x.fillText('PROTOCOL', w * 0.045, h * 0.76) }, true)
