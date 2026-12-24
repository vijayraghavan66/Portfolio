/** The game that gets built. The same rules drive the laptop at the end, where it can be played. */
export const COLS = 16, ROWS = 12
type Cell = [number, number]
export class Snake {
  body: Cell[] = []; food: Cell = [11, 5]; score = 0; best = 0; over = false; playing = false; private dir: Cell = [1, 0]; private next: Cell[] = []; private clock = 0; private rest = 0; changed = true
  constructor() { this.reset() }
  reset() { this.body = [[5, 6], [4, 6], [3, 6], [2, 6]]; this.dir = [1, 0]; this.next = []; this.score = 0; this.over = false; this.rest = 0; this.drop(); this.changed = true }
  private hits(c: Cell, skip = 0) { return this.body.some((b, i) => i < this.body.length - skip && b[0] === c[0] && b[1] === c[1]) }
  private drop() { do this.food = [Math.floor(Math.random() * COLS), Math.floor(Math.random() * ROWS)]; while (this.hits(this.food)) }
  turn(x: number, y: number) { if (this.over) { this.reset(); return } const d = this.next.at(-1) ?? this.dir; if ((d[0] === -x && d[1] === -y) || (d[0] === x && d[1] === y) || this.next.length > 2) return; this.next.push([x, y]) }
  private free(c: Cell) { return c[0] >= 0 && c[1] >= 0 && c[0] < COLS && c[1] < ROWS && !this.hits(c, 1) }
  /** Until someone takes over, it plays itself: towards the food, never into a wall. */
  private self() { const h = this.body[0], go = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as Cell[]).filter((d) => this.free([h[0] + d[0], h[1] + d[1]])).sort((a, b) => Math.abs(h[0] + a[0] - this.food[0]) + Math.abs(h[1] + a[1] - this.food[1]) - Math.abs(h[0] + b[0] - this.food[0]) - Math.abs(h[1] + b[1] - this.food[1])); if (go[0]) this.dir = go[0] }
  update(dt: number) {
    if (this.over) { this.rest += dt; if (!this.playing && this.rest > 1.6) this.reset(); return }
    this.clock += dt; const beat = this.playing ? Math.max(0.085, 0.15 - this.score * 0.003) : 0.13; if (this.clock < beat) return; this.clock %= beat; this.changed = true
    if (this.playing) this.dir = this.next.shift() ?? this.dir; else this.self()
    const h: Cell = [this.body[0][0] + this.dir[0], this.body[0][1] + this.dir[1]]; if (!this.free(h)) { this.over = true; this.best = Math.max(this.best, this.score); return }
    this.body.unshift(h); if (h[0] === this.food[0] && h[1] === this.food[1]) { this.score++; if (this.body.length < COLS * ROWS) this.drop() } else this.body.pop()
  }
}

export const LINE = 'Build me a snake game. Test it before you show me.'
/** Everything the laptop shows, drawn like the app: the conversation, then the finished game. */
export class Screen {
  c = document.createElement('canvas'); private x: CanvasRenderingContext2D; private seen = ''
  constructor(private W = 1280, private H = 800) { this.c.width = W; this.c.height = H; this.x = this.c.getContext('2d')! }
  /** Returns true when the picture has changed. */
  draw(typed: number, sent: boolean, done: number, game: Snake, blink: boolean) {
    const key = done > 0 ? `d${game.changed}${done.toFixed(2)}${game.over}${game.playing}` : `${typed}${sent}${blink}`; if (key === this.seen && !(done > 0 && game.changed)) return false; this.seen = key; game.changed = false
    const { x, W, H } = this, font = (s: number, w = 440) => (x.font = `${w} ${s}px "Archivo Variable", sans-serif`); x.textBaseline = 'alphabetic'; x.textAlign = 'left'
    x.fillStyle = '#0a0c0b'; x.fillRect(0, 0, W, H); font(30, 560); x.fillStyle = '#9cb99a'; x.fillText('Thozha', 48, 66); font(26); x.fillStyle = '#98a49e'; x.fillText('தோழா', 168, 66); x.textAlign = 'right'; x.fillText(done ? 'Completed' : sent ? 'Sending' : 'Ready', W - 48, 66); x.textAlign = 'left'; x.fillStyle = '#263029'; x.fillRect(0, 98, W, 2)
    const bubble = (t: string[], right: boolean, y: number, a: number) => { x.globalAlpha = a; font(38); const w = Math.max(...t.map((l) => x.measureText(l).width)) + 72, h = t.length * 52 + 44, bx = right ? W - 48 - w : 48; x.fillStyle = right ? '#9cb99a' : '#1a201d'; x.beginPath(); x.roundRect(bx, y, w, h, 26); x.fill(); x.fillStyle = right ? '#0a0c0b' : '#ebefea'; t.forEach((l, i) => x.fillText(l, bx + 36, y + 62 + i * 52)); x.globalAlpha = 1 }
    if (done > 0) {
      const s = 47, bw = COLS * s, bh = ROWS * s, bx = W - bw - 48, by = 100 + (H - 100 - bh) / 2; font(36, 500); x.fillStyle = '#ebefea'; ['Done. Your', 'snake game is', 'ready, and the', 'tests pass.'].forEach((l, i) => x.fillText(l, 48, 190 + i * 47)); font(28); x.fillStyle = '#98a49e'; x.fillText(`Score ${game.score}`, 48, by + bh - 48); x.fillText(`Best ${Math.max(game.best, game.score)}`, 48, by + bh - 8)
      x.fillStyle = '#121614'; x.beginPath(); x.roundRect(bx - 10, by - 10, bw + 20, bh + 20, 16); x.fill(); x.strokeStyle = game.over ? '#d28a80' : '#3a463e'; x.lineWidth = 4; x.stroke(); x.fillStyle = '#1a201d'; for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { x.beginPath(); x.roundRect(bx + i * s + 2, by + j * s + 2, s - 4, s - 4, 5); x.fill() }
      x.fillStyle = '#ff6a2b'; x.beginPath(); x.arc(bx + (game.food[0] + 0.5) * s, by + (game.food[1] + 0.5) * s, s * 0.32, 0, 7); x.fill()
      game.body.forEach(([i, j], n) => { x.fillStyle = game.over ? '#d28a80' : n ? '#9cb99a' : '#d5e6d3'; x.beginPath(); x.roundRect(bx + i * s + 3, by + j * s + 3, s - 6, s - 6, n ? 8 : 14); x.fill() })
      if (game.over && game.playing) { x.fillStyle = 'rgba(10,12,11,.78)'; x.fillRect(bx, by, bw, bh); x.fillStyle = '#ebefea'; font(46, 500); x.textAlign = 'center'; x.fillText(`Score ${game.score}`, bx + bw / 2, by + bh / 2 - 6); font(30); x.fillStyle = '#98a49e'; x.fillText('Any direction starts again', bx + bw / 2, by + bh / 2 + 46) }
      return true
    }
    bubble(['Hello. What are we making today?'], false, 160, 1); const t = LINE.slice(0, typed); if (sent) bubble(['Build me a snake game.', 'Test it before you show me.'], true, 330, 1)
    x.fillStyle = '#121614'; x.beginPath(); x.roundRect(48, H - 150, W - 96, 98, 28); x.fill(); x.strokeStyle = '#263029'; x.lineWidth = 2; x.stroke(); font(38); x.fillStyle = typed && !sent ? '#ebefea' : '#98a49e'; const s = sent ? '' : t || 'Ask Thozha'; x.fillText(s, 84, H - 88); if (blink && !sent) { x.fillStyle = '#9cb99a'; x.fillRect(84 + (typed ? x.measureText(t).width + 4 : -8), H - 122, 3, 42) }
    return true
  }
}
