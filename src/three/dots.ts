/** The loading screen is a thin line with the request under it, both made of dots. These are the places of those dots, in clip space, so the page can pick them up exactly where the loader left them. The third number is how far across each one is. */
const type = (w: number) => (w < 760 ? 25 : Math.min(38, Math.max(28, w * 0.022)))
/** The size of one dot, in pixels. */
export const dot = (w: number) => type(w) / 19
const bar = (w: number) => Math.min(w * 0.62, Math.max(190, w * 0.24)), high = 0.46
export function line(w: number, h: number) {
  const n = Math.round(bar(w) / (dot(w) * 1.7)), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; a.set([((w / 2 + (k - 0.5) * bar(w)) / w) * 2 - 1, 1 - high * 2, k], i * 3) } return a
}
export function words(text: string, w: number, h: number, big = 1) {
  const size = type(w) * big, up = 4, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true })!, font = `500 ${size * up}px "Archivo Variable"`; x.font = font; const wide = Math.ceil(x.measureText(text).width), tall = Math.ceil(size * up * 1.3); c.width = wide; c.height = tall
  x.font = font; x.fillText(text, 0, size * up); const d = x.getImageData(0, 0, wide, tall).data, step = (size / 14 / Math.pow(big, 0.72)) * up, out: number[] = [], left = w / 2 - wide / up / 2, top = big > 1 ? h * high - size * 1.62 : h * high + size * 0.75
  for (let j = step / 2; j < tall; j += step) for (let i = step / 2; i < wide; i += step) if (d[((j | 0) * wide + (i | 0)) * 4 + 3] > 110) out.push(((left + i / up) / w) * 2 - 1, 1 - ((top + j / up) / h) * 2, Math.min(1, Math.max(0, (left + i / up - (w - bar(w)) / 2) / bar(w))))
  return new Float32Array(out)
}
