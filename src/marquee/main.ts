import '@fontsource-variable/archivo/wdth.css'
import '../styles.css'
import '../thozha/thozha.css'
import './marquee.css'
import { dot, line as rule, words } from '../three/dots'
import { stills } from '../three/stills'
import type { Show } from './show'

const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches, pause = (ms: number) => new Promise((r) => setTimeout(r, ms)), $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!; root.classList.add('js')
const load = $('#load'), status = $('.status')

// The loading screen is the whole story: two thousand people, then one seat.
let dots: Worker | null = null, full = Promise.resolve()
try {
  const c = document.createElement('canvas'), ratio = Math.min(devicePixelRatio, 2); c.width = innerWidth * ratio; c.height = innerHeight * ratio; const canvas = c.transferControlToOffscreen(), w = (dots = new Worker(new URL('../three/wait.ts', import.meta.url), { type: 'module' })); load.prepend(c); load.classList.add('dots')
  full = new Promise((r) => { w.onmessage = () => r(); w.onerror = () => r() }); w.postMessage({ canvas, ratio, still, size: dot(innerWidth), line: rule(innerWidth, innerHeight) }, [canvas])
} catch { /* the words alone will do */ }
const say = (t: string) => dots?.postMessage({ words: words(t, innerWidth, innerHeight, innerWidth < 760 ? 2.5 : 3.4) }), fill = (done: number) => dots?.postMessage({ done, last: done === 1 })
const gone = () => { dots?.terminate(); dots = null; load.querySelector('canvas')?.remove() }

async function film() {
  const canvas = $<HTMLCanvasElement>('#server'), font = Promise.all([document.fonts.load('560 100px "Archivo Variable"'), document.fonts.load('800 100px "Archivo Variable"')]), begun = performance.now()
  const count = font.then(async () => { say(still ? 'Seat F7' : '2,000'); fill(0.08); if (still) return; await pause(1400); say('Seat F7'); await pause(900) })
  try {
    const [{ Show }] = await Promise.all([import('./show'), font]); fill(0.3); await pause(500)
    const j = new Show(canvas, still); fill(0.4); await pause(30); await j.prepare((k) => fill(0.4 + k * 0.55)); await count; fill(1); if (!still) await Promise.race([full, pause(2600)])
    j.onwhere = (t) => (status.textContent = t); j.measure(); j.start(); root.classList.add('live'); battle(j); booth(j); jumps(j); if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { journey: j, took: performance.now() - begun })
  } catch (e) { console.warn('3D is off:', e); await stills() }
  root.classList.replace('loading', 'opening'); setTimeout(() => { root.classList.remove('opening'); gone() }, 900)
}

/** The rush on seat F7, and the three guards that can be switched off. */
function battle(j: Show) {
  $('#again').addEventListener('click', () => j.again()); const tally = $('#storm .now'); j.onrefused = (n) => (tally.textContent = `${n || j.hall.run > 1.15 ? 1 : 0} booked, ${n.toLocaleString('en-US')} refused`); const now = $('#layers .now'), walls = [...document.querySelectorAll<HTMLButtonElement>('[data-wall]')]
  const tell = () => { const n = j.hall.walls.filter(Boolean).length; now.textContent = !n ? 'Nothing is checking. Seat F7 can be sold twice.' : n === 3 ? 'Three layers up. Seat F7 has one owner.' : `${n === 1 ? 'One layer' : 'Two layers'} left. Seat F7 still has one owner.` }
  walls.forEach((b, i) => b.addEventListener('click', () => { j.hall.walls[i] = !j.hall.walls[i]; b.setAttribute('aria-pressed', String(j.hall.walls[i])); tell(); j.redraw() })); tell()
}
/** Booking: click the seats themselves, or use the list. */
function booth(j: Show) {
  const b = j.booth, now = $('#book .now'), pay = $<HTMLButtonElement>('#pay'), free = $<HTMLButtonElement>('#free'), list = $<HTMLSelectElement>('#seat'), here = () => j.t > 4.72 && j.t < 5.38, page = (e: Event) => !(e.target as HTMLElement).closest('a, button, select, label, .in, #bar')
  const rows = 'ABCDEFGH'; for (const r of rows) { const g = Object.assign(document.createElement('optgroup'), { label: `Row ${r}` }); for (let n = 1; n <= 12; n++) g.append(Object.assign(document.createElement('option'), { value: String(rows.indexOf(r) * 12 + n - 1), textContent: r + n })); list.append(g) }
  const show = () => { const n = b.seats.length; now.textContent = !n ? 'No seats held' : b.again ? `Already paid. Same ticket, ${b.names}.` : b.paid ? `Paid. Your ticket: ${b.names}` : `Holding ${b.names}`; pay.disabled = !n; pay.textContent = b.paid ? 'Pay again' : 'Confirm and pay'; free.disabled = !n; free.textContent = b.paid ? 'Start over' : 'Release'; j.redraw() }
  b.onchange = show; show(); pay.addEventListener('click', () => b.pay()); free.addEventListener('click', () => { b.clear(); list.focus({ preventScroll: true }) }); list.addEventListener('change', () => { if (list.value) b.toggle(Number(list.value)); list.value = '' })
  addEventListener('pointermove', (e) => { const i = here() && e.pointerType === 'mouse' && page(e) ? j.under(e.clientX, e.clientY) : -1; if (i !== j.hall.hover) { j.hall.hover = i; root.classList.toggle('over', i >= 0); j.redraw() } }, { passive: true })
  let down = { x: 0, y: 0 }; addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY })); addEventListener('click', (e) => { if (here() && page(e) && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10) b.toggle(j.under(e.clientX, e.clientY)) })
}
/** Links inside the page go straight there. */
function jumps(j: Show) {
  const land = (e: HTMLElement) => scrollTo({ top: e.getBoundingClientRect().top + scrollY + (e.classList.contains('beat') ? (e.offsetHeight - innerHeight) / 2 : -innerHeight * 0.12), behavior: 'instant' }), here = () => { const to = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (to && to.id !== 'main') { land(to); j.hop() } }; here(); addEventListener('popstate', here)
  document.querySelectorAll<HTMLAnchorElement>('.begin a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); const to = $(a.hash), head = to.querySelector('h2')!; head.tabIndex = -1; history.pushState(null, '', a.hash); if (still) { land(to); j.hop() } else scrollTo({ top: to.offsetTop + (to.offsetHeight - innerHeight) / 2, behavior: 'smooth' }); setTimeout(() => head.focus({ preventScroll: true }), still ? 0 : 1200) }))
}
void film()
