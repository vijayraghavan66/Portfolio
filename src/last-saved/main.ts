import '@fontsource-variable/archivo/wdth.css'
import '../styles.css'
import '../thozha/thozha.css'
import './case.css'
import { dot, line as rule, words } from '../three/dots'
import { stills } from '../three/stills'
import type { Case } from './film'

const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches, pause = (ms: number) => new Promise((r) => setTimeout(r, ms)); root.classList.add('js')
const load = document.querySelector<HTMLElement>('#load')!, status = document.querySelector<HTMLElement>('.status')!

// The loading screen counts to the minute the laptop was last saved.
let dots: Worker | null = null, full = Promise.resolve()
try {
  const c = document.createElement('canvas'), ratio = Math.min(devicePixelRatio, 2); c.width = innerWidth * ratio; c.height = innerHeight * ratio; const canvas = c.transferControlToOffscreen(), w = (dots = new Worker(new URL('../three/wait.ts', import.meta.url), { type: 'module' })); load.prepend(c); load.classList.add('dots')
  full = new Promise((r) => { w.onmessage = () => r(); w.onerror = () => r() }); w.postMessage({ canvas, ratio, still, size: dot(innerWidth), line: rule(innerWidth, innerHeight) }, [canvas])
} catch { /* the words alone will do */ }
const say = (t: string) => dots?.postMessage({ words: words(t, innerWidth, innerHeight, innerWidth < 760 ? 2.5 : 3.4) }), fill = (done: number) => dots?.postMessage({ done, last: done === 1 })
const gone = () => { dots?.terminate(); dots = null; load.querySelector('canvas')?.remove() }

async function film() {
  const canvas = document.querySelector<HTMLCanvasElement>('#server')!, font = Promise.all([document.fonts.load('560 100px "Archivo Variable"'), document.fonts.load('700 40px "Archivo Variable"')]), begun = performance.now()
  const count = font.then(async () => { say(still ? '02:14' : '00:05'); fill(0.08); if (still) return; await pause(1500); say('02:14'); await pause(1000) })
  try {
    const [{ Case }] = await Promise.all([import('./film'), font]); fill(0.3); await pause(500)
    const j = new Case(canvas, still); fill(0.4); await pause(30); await j.prepare(import.meta.env.BASE_URL, (k) => fill(0.4 + k * 0.55)); await count; fill(1); if (!still) await Promise.race([full, pause(2600)])
    j.onwhen = (t) => (status.textContent = t); j.measure(); j.start(); root.classList.add('live'); hands(j); jumps(j); if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { journey: j, took: performance.now() - begun })
  } catch (e) { console.warn('3D is off:', e); await stills() }
  root.classList.replace('loading', 'opening'); setTimeout(() => { root.classList.remove('opening'); gone() }, 900)
}

/** The torch, the windows and the button that takes the desktop apart. */
function hands(j: Case) {
  const board = () => j.t > 6.75 && j.t < 7.75, desk = () => j.t > 4.75 && j.t < 6.4, page = (e: Event) => !(e.target as HTMLElement).closest('a, button, .in, #bar'), now = document.querySelector<HTMLElement>('#board .now')!
  addEventListener('pointermove', (e) => { const at = j.clip(e.clientX, e.clientY); if (board()) { if (page(e)) j.flat.point(...at, j.camera) } else if (desk() && e.pointerType === 'mouse') { j.screen.move(...at, j.camera); root.classList.toggle('grab', page(e) && j.screen.over(...at, j.camera)) } else root.classList.remove('grab') }, { passive: true })
  addEventListener('pointerdown', (e) => { const at = j.clip(e.clientX, e.clientY); if (!page(e)) return; if (board()) { j.flat.point(...at, j.camera); j.redraw() } else if (desk() && e.pointerType === 'mouse' && e.button === 0 && j.screen.grab(...at, j.camera)) e.preventDefault() })
  for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => j.screen.drop())
  document.querySelectorAll<HTMLElement>('[data-ask]').forEach((b) => b.addEventListener('click', () => { j.flat.ask(Number(b.dataset.ask)); j.redraw() }))
  j.flat.onfound = (n) => { now.textContent = n === 4 ? 'All four found. The answers are in the game.' : `${n} of 4 found`; document.querySelectorAll<HTMLElement>('[data-ask]').forEach((b) => { const i = Number(b.dataset.ask); if (j.flat.found[i]) b.textContent = document.querySelectorAll('.asked li')[i].textContent }) }
  const apart = document.querySelector<HTMLButtonElement>('#apart')!; apart.addEventListener('click', () => { j.screen.whole = !j.screen.whole; j.screen.tidy(); apart.textContent = j.screen.whole ? 'Take it apart' : 'Put it back together'; j.redraw() })
}
/** Links inside the page go straight there. */
function jumps(j: Case) {
  const land = (e: HTMLElement) => scrollTo({ top: e.getBoundingClientRect().top + scrollY + (e.classList.contains('beat') ? (e.offsetHeight - innerHeight) / 2 : -innerHeight * 0.12), behavior: 'instant' }), here = () => { const to = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (to && to.id !== 'main') { land(to); j.hop() } }; here(); addEventListener('popstate', here)
  document.querySelectorAll<HTMLAnchorElement>('.begin a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); const to = document.querySelector<HTMLElement>(a.hash)!, head = to.querySelector('h2')!; head.tabIndex = -1; history.pushState(null, '', a.hash); if (still) { land(to); j.hop() } else scrollTo({ top: to.offsetTop + (to.offsetHeight - innerHeight) / 2, behavior: 'smooth' }); setTimeout(() => head.focus({ preventScroll: true }), still ? 0 : 1200) }))
}
void film()
