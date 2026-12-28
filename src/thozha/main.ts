import '@fontsource-variable/archivo/wdth.css'
import '../styles.css'
import './thozha.css'
import { dot, line as rule, words } from '../three/dots'
import { stills } from '../three/stills'

const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches, pause = (ms: number) => new Promise((r) => setTimeout(r, ms)); root.classList.add('js')
const load = document.querySelector<HTMLElement>('#load')!, status = document.querySelector<HTMLElement>('.status')!

// The loading screen says the name the way it is written, what it means, and the name again.
let dots: Worker | null = null, full = Promise.resolve()
try {
  const c = document.createElement('canvas'), ratio = Math.min(devicePixelRatio, 2); c.width = innerWidth * ratio; c.height = innerHeight * ratio; const canvas = c.transferControlToOffscreen(), w = (dots = new Worker(new URL('../three/wait.ts', import.meta.url), { type: 'module' })); load.prepend(c); load.classList.add('dots')
  full = new Promise((r) => { w.onmessage = () => r(); w.onerror = () => r() }); w.postMessage({ canvas, ratio, still, size: dot(innerWidth), line: rule(innerWidth, innerHeight) }, [canvas])
} catch { /* the words alone will do */ }
const say = (t: string) => dots?.postMessage({ words: words(t, innerWidth, innerHeight, innerWidth < 760 ? 2.5 : 3.4) }), fill = (done: number) => dots?.postMessage({ done, last: done === 1 })
const gone = () => { dots?.terminate(); dots = null; load.querySelector('canvas')?.remove() }

async function film() {
  const canvas = document.querySelector<HTMLCanvasElement>('#server')!, font = Promise.all([document.fonts.load('560 100px "Archivo Variable"'), document.fonts.load('440 40px "Archivo Variable"')]), begun = performance.now()
  const spell = font.then(async () => { say('தோழா'); fill(0.08); if (still) return; await pause(1500); say('friend'); await pause(1300); say('Thozha'); await pause(900) })
  try {
    const [{ Journey }, { walk }] = await Promise.all([import('./journey'), import('./walk'), font]); fill(0.3); await pause(700)
    const j = new Journey(canvas, still); fill(0.45); await pause(30); await j.prepare(import.meta.env.BASE_URL, (k) => fill(0.45 + k * 0.5)); await spell; fill(1); if (!still) await Promise.race([full, pause(2600)])
    j.onstate = (name, bad) => { status.textContent = name ? (bad ? 'Check failed' : name) : ''; status.dataset.state = bad ? 'failed' : name.startsWith('Waiting') ? 'waiting' : '' }
    j.measure(); j.start(); root.classList.add('live'); play(j); walk(j); hops(j); if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { journey: j, took: performance.now() - begun })
  } catch (e) { console.warn('3D is off:', e); await stills() }
  root.classList.replace('loading', 'opening'); setTimeout(() => { root.classList.remove('opening'); gone() }, 900)
}

/** The finished game is a real one: arrow keys, or a swipe on the laptop's screen. */
function play(j: import('./journey').Journey) {
  const g = j.room.game, pad = document.querySelector<HTMLElement>('.pad')!, take = document.querySelector<HTMLButtonElement>('#take')!, here = () => j.t > 11.75 && j.t < 12.45
  const mine = (on: boolean) => { if (on === g.playing) return; g.playing = on; g.reset(); if (on) g.best = 0; pad.hidden = !on; take.textContent = on ? 'Stop playing' : 'Play it' }
  take.addEventListener('click', () => { mine(!g.playing); if (g.playing) document.querySelector('[data-t="12"]')!.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }) })
  const turn: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
  addEventListener('keydown', (e) => { if (!g.playing) return; if (e.key === 'Escape') { mine(false); return } const d = turn[e.key]; if (d && here() && !e.metaKey && !e.altKey) { e.preventDefault(); g.turn(...d) } })
  pad.addEventListener('click', (e) => { const d = turn[(e.target as HTMLElement).closest('button')?.dataset.key ?? '']; if (d) g.turn(...d) })
  addEventListener('scroll', () => { if (g.playing && (j.t < 11.6 || j.t > 12.6)) mine(false) }, { passive: true })
  // With motion turned off nothing moves until someone asks for it, and then only the game does.
  if (still) { let last = 0; const run = (n: number) => { if (g.playing) j.tick(Math.min(0.05, (n - (last || n)) / 1000)); last = n; requestAnimationFrame(run) }; requestAnimationFrame(run) }
}
/** Contents and the two ways in go straight there: far away places fade across, near ones scroll. */
let film3d: import('./journey').Journey | null = null
function hops(j: import('./journey').Journey) { film3d = j; const to = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (to) { land(to); j.hop() } }
const land = (e: HTMLElement) => { const at = e.classList.contains('beat') ? e.getBoundingClientRect().top + scrollY + (e.offsetHeight - innerHeight) / 2 : e.getBoundingClientRect().top + scrollY - innerHeight * 0.12; scrollTo({ top: at, behavior: 'instant' }) }
addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]'), menu = document.querySelector<HTMLDetailsElement>('.toc')!; if (menu.open && !(e.target as HTMLElement).closest('summary')) menu.open = false
  const to = a && a.hash !== '#main' ? document.getElementById(a.hash.slice(1)) : null; if (!to || !film3d || e.metaKey || e.ctrlKey) return; e.preventDefault(); history.pushState(null, '', a!.hash); const go = () => { land(to); film3d!.hop(); film3d!.redraw() }
  const head = to.querySelector('h2'); head?.setAttribute('tabindex', '-1'); if (still) { go(); head?.focus({ preventScroll: true }); return } root.classList.add('hop'); setTimeout(() => { go(); root.classList.remove('hop'); requestAnimationFrame(() => requestAnimationFrame(() => head?.focus({ preventScroll: true }))) /* it is hidden until the page has been drawn there */ }, 320)
})
addEventListener('popstate', () => { const to = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (film3d && to) { land(to); film3d.hop(); film3d.redraw() } })
addEventListener('keydown', (e) => { const m = document.querySelector<HTMLDetailsElement>('.toc')!; if (e.key === 'Escape' && m.open) { m.open = false; m.querySelector('summary')!.focus() } })
// Going on to the next part of the film is only ever a jump down the page.
document.querySelectorAll<HTMLElement>('[data-next]').forEach((b) => b.addEventListener('click', () => document.querySelector(`[data-t="${b.dataset.next}"]`)!.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' })))
void film()
