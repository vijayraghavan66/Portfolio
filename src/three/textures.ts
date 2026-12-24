import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

type Draw = (x: CanvasRenderingContext2D, w: number, h: number, r: () => number) => void
export function canvas(w: number, h: number, draw: Draw, color = false, seed = 7) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  draw(c.getContext('2d')!, w, h, r)
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 16
  if (color) t.colorSpace = SRGBColorSpace
  return t
}
export const type = (x: CanvasRenderingContext2D, size: number, weight = 600, stretch = 'normal') => {
  x.font = `${weight} ${size}px "Archivo Variable", sans-serif`
  try { (x as unknown as { fontStretch: string }).fontStretch = stretch } catch { /* default width is fine */ }
}

/** Brushed metal: long fine streaks. Used for roughness, so light breaks up along the grain. */
export const brushed = () => canvas(1024, 512, (x, w, h, r) => {
  x.fillStyle = '#9a9a9a'; x.fillRect(0, 0, w, h)
  for (let i = 0; i < 9000; i++) { const l = 40 + r() * 260, g = Math.floor(90 + r() * 130); x.fillStyle = `rgba(${g},${g},${g},${0.02 + r() * 0.05})`; x.fillRect(r() * (w + 300) - 300, r() * h, l, 0.6 + r()) }
  for (let i = 0; i < 8; i++) { x.fillStyle = `rgba(230,230,230,${r() * 0.04})`; x.beginPath(); x.ellipse(r() * w, r() * h, 20 + r() * 70, 6 + r() * 20, r() * 3, 0, 7); x.fill() }
})
/** Powder coat: fine even orange-peel. */
export const powder = () => canvas(512, 512, (x, w, h, r) => {
  x.fillStyle = '#808080'; x.fillRect(0, 0, w, h)
  for (let i = 0; i < 26000; i++) { const g = Math.floor(70 + r() * 120); x.fillStyle = `rgba(${g},${g},${g},.35)`; x.fillRect(r() * w, r() * h, 1.6, 1.6) }
})
/** Honeycomb perforation. White is metal, black is hole. */
export const comb = (cols: number, rows: number, w = 1024) => {
  const p = w / cols, ph = p * 0.866, h = Math.round(rows * ph)
  return canvas(w, h, (x) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#000'
    for (let j = -1; j <= rows; j++) for (let i = -1; i <= cols; i++) {
      const cx = (i + 0.5 + (j % 2 ? 0.5 : 0)) * p, cy = (j + 0.5) * ph
      x.beginPath(); for (let k = 0; k < 6; k++) x.lineTo(cx + Math.cos((k + 0.5) * 1.0472) * p * 0.44, cy + Math.sin((k + 0.5) * 1.0472) * p * 0.44); x.closePath(); x.fill()
    }
  })
}
/** Circuit board: copper runs under a dark mask, pads, silkscreen. `metal` returns the pad and trace mask. */
export const board = (metal: boolean) => canvas(4096, 4096, (x, w, h, r) => {
  x.scale(2, 2); w /= 2; h /= 2
  x.fillStyle = metal ? '#000' : '#08090a'; x.fillRect(0, 0, w, h)
  x.lineCap = 'round'; x.lineJoin = 'round'
  for (let b = 0; b < 110; b++) {
    const n = 6 + Math.floor(r() * 16), g = 4.6; let px = r() * w, py = r() * h, d = Math.floor(r() * 4) * 2
    const path: [number, number][] = [[px, py]]
    for (let k = 0; k < 5; k++) { const l = 80 + r() * 420; px += Math.cos((d * Math.PI) / 4) * l; py += Math.sin((d * Math.PI) / 4) * l; path.push([px, py]); d += r() > 0.5 ? 1 : -1 }
    for (let i = 0; i < n; i++) { x.strokeStyle = metal ? '#1c1c1c' : '#14171a'; x.lineWidth = 1.7; x.beginPath(); path.forEach(([a, c]) => x.lineTo(a + i * g, c + i * g * (b % 2 ? 1 : -1))); x.stroke() }
  }
  for (let i = 0; i < 3600; i++) { const a = r() * w, c = r() * h; x.fillStyle = metal ? '#fff' : '#a5683f'; x.beginPath(); x.arc(a, c, 2, 0, 7); x.fill(); x.fillStyle = metal ? '#000' : '#000'; x.beginPath(); x.arc(a, c, 0.9, 0, 7); x.fill() }
  for (let i = 0; i < 420; i++) {
    const a = r() * w, c = r() * h, n = 3 + Math.floor(r() * 9), v = r() > 0.5
    for (let k = 0; k < n; k++) for (const s of [0, 15]) { x.fillStyle = metal ? '#fff' : '#a9a79c'; x.fillRect(a + (v ? s : k * 7.4), c + (v ? k * 7.4 : s), v ? 9 : 4, v ? 4 : 9) }
    if (!metal) { x.strokeStyle = 'rgba(230,224,214,.4)'; x.lineWidth = 1.1; x.strokeRect(a - 3.5, c - 3.5, v ? 31 : n * 7.4 + 3.5, v ? n * 7.4 + 3.5 : 31); type(x, 9.5, 500); x.fillStyle = 'rgba(230,224,214,.55)'; x.fillText(`${'RCUQL'[i % 5]}${100 + i}`, a, c - 6) }
  }
}, !metal, 31)
