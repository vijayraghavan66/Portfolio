import { CanvasTexture, SRGBColorSpace } from 'three'

/** Everything the walk through shows on a screen is drawn here, at the size of the screen and only when it changes. */
export const DW = 1600, DH = 1000, PW = 760, PH = 1560
const INK = '#ebefea', DIM = '#98a49e', SAGE = '#9cb99a', BACK = '#0a0c0b', LINE = '#263029', CARD = '#161b18', EMBER = '#ff6a2b', FAIL = '#d28a80', WAIT = '#d6b77c'
type X = CanvasRenderingContext2D
export type Box = [x: number, y: number, w: number, h: number]
export const mid = (b: Box): [number, number] => [b[0] + b[2] / 2, b[1] + b[3] / 2]

export class Sheet {
  c = document.createElement('canvas'); x: X; map: CanvasTexture; private seen = ''
  constructor(w: number, h: number) { this.c.width = w; this.c.height = h; this.x = this.c.getContext('2d')!; this.map = new CanvasTexture(this.c); this.map.colorSpace = SRGBColorSpace; this.map.anisotropy = 8 }
  draw(key: string, f: (x: X) => void) { if (key === this.seen) return; this.seen = key; f(this.x); this.map.needsUpdate = true }
}
const font = (x: X, s: number, w = 440) => { x.font = `${w} ${s}px "Archivo Variable", sans-serif` }
const text = (x: X, t: string, a: number, b: number, s: number, c = INK, w = 440, al: CanvasTextAlign = 'left') => { font(x, s, w); x.fillStyle = c; x.textAlign = al; x.fillText(t, a, b); x.textAlign = 'left' }
const card = (x: X, b: Box, r: number, c: string, edge = '') => { x.beginPath(); x.roundRect(...b, r); x.fillStyle = c; x.fill(); if (edge) { x.strokeStyle = edge; x.lineWidth = 2; x.stroke() } }
/** The mark: a T, and a friend next to it. */
export const mark = (x: X, a: number, b: number, s: number, c = INK, dot = '#a7b5c7') => { const k = s / 40; x.fillStyle = c; x.beginPath(); x.roundRect(a + 4 * k, b + 8 * k, 21.5 * k, 7.5 * k, 3.75 * k); x.roundRect(a + 11 * k, b + 8 * k, 7.5 * k, 25 * k, 3.75 * k); x.fill(); x.fillStyle = dot; x.beginPath(); x.arc(a + 32.5 * k, b + 11.75 * k, 4 * k, 0, 7); x.fill() }

const wall = (x: X, app: string) => {
  const g = x.createLinearGradient(0, 0, DW, DH); g.addColorStop(0, '#1b2320'); g.addColorStop(0.55, '#121815'); g.addColorStop(1, '#2a1a12'); x.fillStyle = g; x.fillRect(0, 0, DW, DH)
  x.fillStyle = 'rgba(235,239,234,.05)'; for (let j = 0; j < 13; j++) for (let i = 0; i < 21; i++) { x.beginPath(); x.arc(40 + i * 76, 96 + j * 72, 3, 0, 7); x.fill() }
  x.fillStyle = 'rgba(6,8,7,.72)'; x.fillRect(0, 0, DW, 52); mark(x, 24, 8, 36); text(x, app, 84, 36, 25, INK, 600); text(x, 'File    Edit    View', 84 + x.measureText(app).width + 36, 36, 25, DIM)
}
export const DOCK: Box[] = [0, 1, 2, 3].map((i) => [DW / 2 - 226 + i * 116, 868, 96, 96])
const dock = (x: X, open: number[]) => {
  card(x, [DW / 2 - 248, 850, 492, 132], 34, 'rgba(20,25,22,.9)', LINE); const hue = ['#3c4a43', '#3a332c', '#2f3f49', '#26231f']
  DOCK.forEach((b, i) => { card(x, b, 24, hue[i]); const [a, c] = mid(b); x.strokeStyle = x.fillStyle = INK; x.lineWidth = 5; x.lineJoin = 'round'; x.beginPath()
    if (i === 0) { x.moveTo(a - 28, c + 20); x.lineTo(a - 28, c - 20); x.lineTo(a - 8, c - 20); x.lineTo(a, c - 10); x.lineTo(a + 28, c - 10); x.lineTo(a + 28, c + 20); x.closePath(); x.stroke() }
    if (i === 1) { x.roundRect(a - 22, c - 28, 44, 56, 8); x.stroke(); x.fillRect(a - 13, c - 19, 26, 10); for (let k = 0; k < 6; k++) x.fillRect(a - 13 + (k % 3) * 10, c + (k > 2 ? 11 : -1), 6, 6) }
    if (i === 2) { x.roundRect(a - 30, c - 21, 60, 42, 7); x.moveTo(a - 28, c - 17); x.lineTo(a, c + 5); x.lineTo(a + 28, c - 17); x.stroke() }
    if (i === 3) mark(x, a - 28, c - 28, 60)
    if (open.includes(i)) { x.fillStyle = INK; x.beginPath(); x.arc(a, 973, 4, 0, 7); x.fill() } })
}
const pane = (x: X, b: Box, title: string, body = '#101412') => { x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 50; x.shadowOffsetY = 22; card(x, b, 24, body); x.restore(); card(x, b, 24, body, '#2c3631'); for (let i = 0; i < 3; i++) { x.fillStyle = ['#d28a80', '#d6b77c', '#9cb99a'][i]; x.beginPath(); x.arc(b[0] + 32 + i * 28, b[1] + 32, 8, 0, 7); x.fill() } text(x, title, b[0] + b[2] / 2, b[1] + 41, 25, DIM, 500, 'center') }

// --- Pilot: a sum, done in the real calculator
const CALC: Box = [190, 112, 500, 712], KEYS = ['C', '±', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '⌫', '=']
export const SHOWN: Box = [214, 176, 452, 130]
export const keyAt = (k: string): Box => { const i = KEYS.indexOf(k); return [214 + (i % 4) * 115, 326 + Math.floor(i / 4) * 97, 105, 87] }
export function pilot(x: X, o: { open: boolean; shown: string; hit: string; log: [string, boolean][]; read: boolean }) {
  wall(x, o.open ? 'Calculator' : 'Finder')
  if (o.open) {
    pane(x, CALC, 'Calculator'); text(x, o.shown, SHOWN[0] + SHOWN[2] - 14, 278, 104, INK, 400, 'right'); if (o.read) { x.strokeStyle = SAGE; x.lineWidth = 5; const [a, b, w, h] = SHOWN, l = 34; for (const [p, q, u, v] of [[a, b, 1, 1], [a + w, b, -1, 1], [a, b + h, 1, -1], [a + w, b + h, -1, -1]]) { x.beginPath(); x.moveTo(p + u * l, q); x.lineTo(p, q); x.lineTo(p, q + v * l); x.stroke() } }
    KEYS.forEach((k, i) => { const b = keyAt(k), op = i % 4 === 3; card(x, b, 20, o.hit === k ? INK : op ? '#4a2a19' : '#1d2421'); text(x, k, b[0] + b[2] / 2, b[1] + 59, 42, o.hit === k ? BACK : op ? '#ffb48f' : INK, 460, 'center') })
  }
  const L: Box = [810, 140, 620, 640]; pane(x, L, 'Thozha Pilot'); o.log.slice(-7).forEach(([t, ok], i) => { const y = 256 + i * 72; x.fillStyle = ok ? SAGE : '#47524c'; x.beginPath(); x.arc(856, y - 11, 8, 0, 7); x.fill(); text(x, t, 886, y, 34, ok ? SAGE : INK, ok ? 540 : 440) }); dock(x, o.open ? [1, 3] : [3])
}

// --- Teach: someone files an invoice, once
const MAIL: Box = [70, 90, 900, 640], FILES: Box = [860, 330, 660, 470]
export const FIND: Box = [96, 166, 330, 62], ROW = (i: number): Box => [96, 246 + i * 108, 330, 98], PDF: Box = [474, 520, 330, 76], DROP: Box = [900, 420, 580, 330]
export function teach(x: X, o: { mail: boolean; typed: string; pick: boolean; files: boolean; saved: boolean; rec: number }) {
  wall(x, o.saved ? 'Finder' : o.mail ? 'Mail' : 'Finder'); if (o.rec >= 0) { card(x, [DW - 330, 8, 306, 36], 18, '#3a1512'); x.fillStyle = '#ff5a4a'; x.beginPath(); x.arc(DW - 304, 26, 8, 0, 7); x.fill(); text(x, `Watching  0:${String(Math.floor(o.rec)).padStart(2, '0')}`, DW - 284, 35, 25, '#ffd8d2', 540) }
  if (o.mail) {
    pane(x, MAIL, 'Mail'); card(x, FIND, 14, '#1d2421', o.typed ? SAGE : LINE); text(x, o.typed || 'Search', FIND[0] + 20, FIND[1] + 42, 30, o.typed ? INK : DIM)
    ;[['Billing, Acme Cloud', 'Invoice for May'], ['Priya', 'Lunch on Friday?'], ['Billing, Fibrenet', 'Your invoice is ready'], ['Calendar', 'Weekly sync moved']].forEach(([a, b], i) => { const r = ROW(i), off = o.typed.length > 11 && i % 2 === 1; x.globalAlpha = off ? 0.25 : 1; if (o.pick && !i) card(x, r, 14, '#2c3a31'); text(x, a, r[0] + 18, r[1] + 40, 29, INK, 560); text(x, b, r[0] + 18, r[1] + 76, 26, DIM); x.globalAlpha = 1 })
    x.fillStyle = LINE; x.fillRect(444, 154, 2, 560); if (o.pick) { text(x, 'Invoice for May', 474, 226, 42, INK, 540); text(x, 'Acme Cloud', 474, 272, 28, DIM); x.fillStyle = '#232b27'; for (const [i, w] of [420, 380, 440, 260].entries()) x.fillRect(474, 318 + i * 40, w * 0.85, 12); card(x, PDF, 16, '#1d2421', LINE); file(x, PDF[0] + 20, PDF[1] + 14, 'invoice-may.pdf') } else text(x, 'Select a message', 700, 420, 30, DIM, 440, 'center')
  }
  if (o.files) { pane(x, FILES, 'Invoices', '#131816'); ['invoice-mar.pdf', 'invoice-apr.pdf', ...(o.saved ? ['invoice-may.pdf'] : [])].forEach((t, i) => { const y = 430 + i * 82; if (i === 2) card(x, [890, y - 12, 600, 74], 14, '#2c3a31'); file(x, 912, y, t) }) }
  dock(x, [...(o.mail ? [2] : []), ...(o.files ? [0] : []), 3])
}
const file = (x: X, a: number, b: number, t: string) => { card(x, [a, b, 38, 48], 6, '#e8e2d8'); x.fillStyle = EMBER; x.fillRect(a + 7, b + 28, 24, 10); text(x, t, a + 56, b + 35, 30) }

// --- Inai: the question, on the phone
export const YES: Box = [60, 980, 640, 112], NO: Box = [60, 1112, 640, 112], HALT: Box = [60, 1262, 640, 96]
export function phone(x: X, s: 'wait' | 'yes' | 'no' | 'halt') {
  x.fillStyle = BACK; x.fillRect(0, 0, PW, PH); text(x, '9:41', 64, 78, 34, INK, 600); card(x, [PW / 2 - 92, 36, 184, 52], 26, '#000'); card(x, [PW - 118, 50, 54, 28], 8, BACK, DIM); x.fillStyle = INK; x.fillRect(PW - 112, 56, 34, 16)
  mark(x, 48, 150, 74); text(x, 'Inai', 144, 206, 52, INK, 520); text(x, 'இணை', 250, 206, 38, DIM)
  const [label, hue, h] = s === 'wait' ? ['1 request is waiting for you', WAIT, 'Needs your approval'] : s === 'yes' ? ['Nothing is waiting', SAGE, 'Approved once'] : s === 'no' ? ['Nothing is waiting', FAIL, 'Rejected'] : ['Nothing is running', FAIL, 'Everything stopped']
  text(x, label, 60, 296, 35, DIM); card(x, [40, 350, 680, 560], 40, CARD, LINE); x.fillStyle = hue; x.beginPath(); x.arc(92, 424, 11, 0, 7); x.fill(); text(x, h, 120, 436, 35, hue, 560)
  text(x, 'Push the date fix', 80, 528, 60, INK, 480); text(x, 'to the main branch?', 80, 596, 60, INK, 480); x.fillStyle = LINE; x.fillRect(80, 650, 600, 2)
  ;[['From', 'Coder'], ['Changes', '2 files'], ['Tests', 'Passing']].forEach(([a, b], i) => { text(x, a, 80, 714 + i * 62, 35, DIM); text(x, b, 680, 714 + i * 62, 35, i === 2 ? SAGE : INK, 500, 'right') })
  if (s === 'wait') { card(x, YES, 56, SAGE); text(x, 'Approve once', PW / 2, YES[1] + 71, 42, BACK, 600, 'center'); card(x, NO, 56, '#232b27'); text(x, 'Reject', PW / 2, NO[1] + 71, 42, INK, 540, 'center'); text(x, 'Stop all tasks', PW / 2, HALT[1] + 60, 38, FAIL, 500, 'center') }
  else { const t = s === 'yes' ? ['This one push goes ahead.', 'The next one will ask again.'] : s === 'no' ? ['The change stays where it is.', 'Nothing was pushed.'] : ['Every task has been told to stop.', 'Nothing was pushed.']; t.forEach((l, i) => text(x, l, PW / 2, 1040 + i * 56, 39, i ? DIM : INK, 460, 'center')) }
  card(x, [PW / 2 - 120, PH - 34, 240, 8], 4, INK)
}
/** A label on a machined part. */
export function plate(x: X, w: number, h: number, a: string, b: string, big = 0.36) { x.clearRect(0, 0, w, h); x.textBaseline = 'alphabetic'; text(x, a, h * 0.2, h * 0.5, h * big, '#f2ece3', 480); text(x, b, h * 0.2, h * 0.8, h * 0.19, '#aba39a') }
