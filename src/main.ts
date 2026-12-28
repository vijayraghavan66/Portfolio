import '@fontsource-variable/archivo/wdth.css'
import './styles.css'
import projects from '../content/projects.json'

const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches
root.classList.add('js')

// Lines that must span the page exactly are measured, once the font is in.
const fits = [...document.querySelectorAll<HTMLElement>('.fit')], wide = matchMedia('(min-width: 761px)')
const fit = () => {
  for (const e of fits) {
    e.style.fontSize = ''; if (!wide.matches && e.classList.contains('name')) continue
    const p = e.closest<HTMLElement>('section, footer')!, c = getComputedStyle(p), room = p.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight), r = document.createRange(); r.selectNodeContents(e)
    for (let i = 0; i < 3; i++) e.style.fontSize = `${(parseFloat(getComputedStyle(e).fontSize) * room * 0.998) / r.getBoundingClientRect().width}px`
  }
}

// The name is a variable font. Letters widen under the pointer and their neighbours give way, so the line keeps its length.
const name = document.querySelector<HTMLElement>('h1.name')
if (name) {
  const text = name.textContent!, line = document.createElement('span'); line.setAttribute('aria-hidden', 'true')
  const said = Object.assign(document.createElement('span'), { className: 'sr', textContent: text })
  const letters = text.split(' ').flatMap((w, i) => { const word = document.createElement('span'); word.className = 'word'; if (i) line.append(' '); line.append(word); return [...w].map((c) => word.appendChild(Object.assign(document.createElement('i'), { textContent: c }))) })
  name.replaceChildren(said, line); fits.splice(fits.indexOf(name), 1, line); line.className = 'fit name'
  if (!still) {
    const now = letters.map(() => 0); let x = 0, near = 0, goal = 0, busy = false
    const step = () => {
      near += (goal - near) * 0.1; let moving = Math.abs(goal - near) > 0.004
      const w = letters.map((l) => { const r = l.getBoundingClientRect(), d = (r.left + r.width / 2 - x) / (innerWidth * 0.13); return Math.exp(-d * d) }), mean = w.reduce((a, b) => a + b, 0) / w.length
      letters.forEach((l, i) => { const to = (w[i] - mean) * near; if (Math.abs(to - now[i]) > 0.003) moving = true; now[i] += (to - now[i]) * 0.14; l.style.fontVariationSettings = `'wdth' ${(94 + Math.max(-32, now[i] * 44)).toFixed(1)}, 'wght' ${(560 + now[i] * 190).toFixed(0)}` })
      const words = line.querySelectorAll('.word'), full = words[words.length - 1] as HTMLElement; line.style.transform = wide.matches ? `scale(${(line.offsetWidth / (full.offsetLeft + full.offsetWidth)).toFixed(4)})` : ''
      busy = moving; if (moving) requestAnimationFrame(step)
    }
    addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || scrollY > innerHeight) return; const r = name.getBoundingClientRect(); x = e.clientX; goal = e.clientY > r.top - 60 ? 1 : 0; if (!busy) { busy = true; requestAnimationFrame(step) } }, { passive: true })
  }
}
import { stills } from './three/stills'
import { dot, line as rule, words } from './three/dots'
// The loading screen is a thin line and the request under it, both made of dots. It runs in its own thread, so it stays smooth while everything else is being prepared.
const load = document.querySelector<HTMLElement>('#load'), waiting = () => root.classList.contains('loading')
let dots: Worker | null = null, full = Promise.resolve()
if (load) try {
  const c = document.createElement('canvas'), ratio = Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 2.5 : 2); c.width = innerWidth * ratio; c.height = innerHeight * ratio
  const canvas = c.transferControlToOffscreen(), w = (dots = new Worker(new URL('./three/wait.ts', import.meta.url), { type: 'module' })); load.prepend(c); load.classList.add('dots')
  full = new Promise((r) => { w.onmessage = () => r(); w.onerror = () => r() }); w.postMessage({ canvas, ratio, still, size: dot(innerWidth), line: rule(innerWidth, innerHeight) }, [canvas])
} catch { /* the words alone will do */ }
const fill = (done: number, step?: string) => { dots?.postMessage({ done, last: done === 1, words: step ? words(step, innerWidth, innerHeight) : undefined }); if (step && load) load.querySelector('.step')!.textContent = step }
const gone = () => { dots?.terminate(); dots = null; load?.querySelector('canvas')?.remove() }
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))
const top = () => scrollY < 40 && !document.querySelector('#case[open]')
/** Ends the loading screen. `film` starts the opening, if there is one to play. */
async function reveal(film?: () => void) {
  if (!waiting()) return; fill(1, 'GET / 200 OK'); if (!still) await Promise.race([full, pause(2200)])
  if (!waiting()) return
  if (film && !still && top()) {
    const done = () => root.classList.remove('playing'); addEventListener('arrived', done, { once: true }); setTimeout(done, 9000); addEventListener('scroll', () => { if (scrollY > innerHeight * 0.1) done() }, { passive: true })
    root.classList.replace('loading', 'playing'); root.classList.add('live'); film(); setTimeout(gone, 700); return
  }
  root.classList.replace('loading', 'opening'); setTimeout(() => { root.classList.remove('opening'); gone() }, 800)
}
const font = document.fonts.load('560 100px "Archivo Variable"').then(() => { fit(); fill(0.08, 'GET /') }); addEventListener('resize', fit); fit()

const seen = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target) } }, { rootMargin: '0px 0px -10% 0px' })
document.querySelectorAll('.portrait').forEach((e) => seen.observe(e))

// Mark the section being read, and answer for it in the bar.
const status = document.querySelector<HTMLElement>('.status'), links = [...document.querySelectorAll<HTMLAnchorElement>('#bar nav a[href^="#"]')]
let line = status?.textContent ?? '', hold = 0, on = true
const say = (text: string, ms = 0) => { if (!status) return; clearTimeout(hold); status.textContent = text; stage3d?.tell(text); if (ms) hold = window.setTimeout(() => say(on ? line : '503 Service Unavailable'), ms) }
const spy = new IntersectionObserver((es) => {
  for (const e of es) {
    if (e.target.id) links.find((l) => l.hash === `#${e.target.id}`)?.toggleAttribute('data-on', e.isIntersecting)
    if (e.isIntersecting) { line = (e.target as HTMLElement).dataset.line ?? line; if (on) say(line) }
  }
}, { rootMargin: '-45% 0px -50% 0px' })
document.querySelectorAll('[data-line]').forEach((s) => spy.observe(s))

const copy = document.getElementById('copy-mail') as HTMLButtonElement | null
copy?.addEventListener('click', async () => {
  let text = '200 OK, copied'
  try { await navigator.clipboard.writeText(copy.dataset.mail!) } catch { text = 'Select it above' }
  copy.textContent = text; setTimeout(() => (copy.textContent = 'Copy email'), 2200)
})

// Projects open in place. The links still lead to full pages, so they work without this and in a new tab.
type View = Pick<import('./three/stage').Stage, 'reach' | 'show' | 'tell' | 'read' | 'world'>
let stage3d: View | null = null
const box = document.querySelector<HTMLDialogElement>('#case'), rows = [...document.querySelectorAll<HTMLAnchorElement>('.bay')]
const reach = (i: number) => { stage3d?.reach(i); rows.forEach((r, n) => r.toggleAttribute('data-on', n === i)) }
const page = box?.querySelector<HTMLElement>('.page')
page?.addEventListener('scroll', () => stage3d?.read(Math.min(1, page.scrollTop / (innerHeight * 0.8))), { passive: true })
/** Tells the 3D where the words of the cover are. */
const clear = () => { const c = document.querySelector('#case[open] .cover, .project .cover'); if (!c) return; const range = document.createRange(); range.selectNodeContents(c.querySelector('.say')!); stage3d?.world.clear(range.getBoundingClientRect(), c.querySelector('.facts')!.getBoundingClientRect(), innerWidth, innerHeight) }
addEventListener('resize', clear)
const open = (i: number, how: 'push' | 'replace' | '' = 'push') => {
  if (!box) return
  if (!projects[i]) { if (box.open && i < 0) shut(); else if (i >= 0) say(`Bay ${i + 1}: 204 No Content`, 2600); return }
  const p = projects[i], set = (q: string, t: string) => (box.querySelector(q)!.textContent = t)
  const next = projects[(i + 1) % projects.length]; box.classList.remove('in'); box.style.setProperty('--n', String(Math.max(5, p.title.length * 0.53)))
  set('.where', `Bay ${i + 1} of ${projects.length}${p.sample ? ', sample' : ''}`); set('.onward b', next.title); box.querySelector('.points')!.replaceChildren(...p.points.map((t) => Object.assign(document.createElement('li'), { textContent: t })))
  box.querySelector('.out')!.replaceChildren(...(p.links as { label: string; url: string }[]).map((l) => Object.assign(document.createElement('a'), { href: l.url, textContent: l.label, target: '_blank', rel: 'noopener' })))
  set('.sheet .with', p.tech.join(', ')); set('#case-title', p.title); set('.lead', p.summary); set('.problem', p.problem); set('.did', p.contribution)
  box.querySelector<HTMLAnchorElement>('#case-page')!.href = rows[i].href; const film = (p as { film?: string }).film, way = box.querySelector<HTMLAnchorElement>('.enter')!; way.hidden = !film; way.href = rows[i].href; way.textContent = film ?? ''; box.classList.toggle('swap', box.open)
  box.dataset.bay = String(i); reach(-1); stage3d?.show(i); root.classList.add('reading'); say(`GET /work/${p.slug} 200 OK`)
  if (how) history[how === 'push' && !box.open ? 'pushState' : 'replaceState']({ bay: i }, '', `#work/${p.slug}`)
  if (!box.open) box.showModal(); page!.scrollTop = 0; stage3d?.read(0); clear(); page!.focus({ preventScroll: true }); void box.offsetWidth; box.classList.add('in')
}
const hide = () => { if (!box?.open) return; const i = Number(box.dataset.bay); box.close(); root.classList.remove('reading'); stage3d?.show(-1); say(line); rows[i]?.focus({ preventScroll: true }) }
/** Closing steps back in history, so the browser's own Back button closes a project too. */
const shut = () => { if (history.state?.bay !== undefined) history.back(); else { history.replaceState(null, '', location.pathname + location.search); hide() } }
rows.forEach((r, i) => {
  r.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); open(i) })
  r.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') reach(i) }); r.addEventListener('pointerleave', () => reach(-1))
  r.addEventListener('focus', () => reach(i)); r.addEventListener('blur', () => reach(-1))
})
if (box) {
  const step = (d: number) => open((Number(box.dataset.bay) + d + projects.length) % projects.length, 'replace')
  box.addEventListener('click', (e) => { const go = (e.target as Element).closest<HTMLElement>('[data-go]')?.dataset.go; if (go === 'close') shut(); else if (go) step(Number(go)); else if (e.target === box && !stage3d) shut() })
  box.addEventListener('cancel', (e) => { e.preventDefault(); shut() })
  box.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1) })
  const sync = () => { const i = projects.findIndex((p) => location.hash === `#work/${p.slug}`); if (i >= 0) open(i, ''); else hide() }
  addEventListener('popstate', sync); sync()
}

// The exploded view: each label hangs level with its part, joined by a hairline.
function map(stage: import('./three/stage').Stage) {
  const box = document.querySelector<HTMLElement>('.map'); if (!box) return
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'); svg.setAttribute('aria-hidden', 'true'); box.append(svg)
  const pins = [...box.querySelectorAll<HTMLElement>('[data-pin]')].map((e) => ({ e, key: e.dataset.pin!, right: e.dataset.side === 'right', line: svg.appendChild(document.createElementNS(ns, 'path')), dot: svg.appendChild(document.createElementNS(ns, 'circle')) }))
  pins.forEach((p) => p.dot.setAttribute('r', '2.5'))
  stage.onframe = (s) => {
    const show = still ? s.cur.cap : Math.min(1, Math.max(0, (s.cur.cap - 0.86) / 0.13)); box.style.setProperty('--show', show.toFixed(3)); if (!show || !wide.matches) return
    const o = box.getBoundingClientRect(), w = o.width, gut = parseFloat(getComputedStyle(box).paddingLeft)
    for (const side of [false, true]) {
      const col = pins.filter((p) => p.right === side).map((p) => { const a = s.where(p.key); return { ...p, ax: a.x - o.left, ay: a.y - o.top, y: 0 } }).sort((a, b) => a.ay - b.ay); let floor = o.height * 0.2
      for (const p of col) {
        p.y = Math.max(floor, p.ay); floor = p.y + 92; p.e.style.transform = `translateY(${p.y.toFixed(1)}px)`
        const edge = side ? w - gut - p.e.offsetWidth : gut + p.e.offsetWidth, bend = p.ax + (edge - p.ax) * 0.3 , y = p.y + 0.5
        p.line.setAttribute('d', `M${edge} ${y}H${(edge + (bend - edge) * show).toFixed(1)}${show === 1 ? `L${p.ax.toFixed(1)} ${p.ay.toFixed(1)}` : ''}`); p.dot.setAttribute('cx', p.ax.toFixed(1)); p.dot.setAttribute('cy', p.ay.toFixed(1))
      }
    }
  }
}

// The page is complete without 3D. The server arrives after it, and is simply absent if WebGL is missing.
async function server() {
  const canvas = document.querySelector<HTMLCanvasElement>('#server'), power = document.getElementById('power')
  if (!canvas) return
  try {
    const code = import('./three/stage'), photos = [...document.querySelectorAll<HTMLImageElement>('.portrait')].map((i) => i.decode().catch(() => {}))
    const [{ Stage, KINDS }] = await Promise.all([code, font, document.fonts.load('700 40px "Archivo Variable"')]); fill(0.3, 'GET /server'); await pause(30)
    const stage = new Stage(canvas, projects.map((p) => p.title), still, projects.map((p) => Math.max(0, KINDS.indexOf(p.world as (typeof KINDS)[number]))))
    addEventListener('power', (e) => { on = (e as CustomEvent<boolean>).detail; say(on ? line : '503 Service Unavailable'); if (power) power.textContent = on ? 'Shut the server down' : 'Bring it back' })
    addEventListener('bay', (e) => open((e as CustomEvent<number>).detail)); addEventListener('reach', (e) => reach((e as CustomEvent<number>).detail))
    stage3d = stage; if (box?.open) { clear(); stage.show(Number(box.dataset.bay)) }
    // A project's own page is the same place, with the page itself to scroll.
    const own = document.querySelector<HTMLElement>('main[data-bay]'); if (own) { clear(); stage.show(Number(own.dataset.bay)); const read = () => stage.read(Math.min(1, scrollY / (innerHeight * 0.8))); addEventListener('scroll', read, { passive: true }); read() }
    power?.addEventListener('click', () => stage.setPower(!stage.on))
    copy?.addEventListener('click', () => stage.request()); map(stage)
    fill(0.5, 'GET /portrait'); await pause(30)
    await stage.prepare(import.meta.env.BASE_URL, (d) => fill(0.5 + d * 0.45, d < 0.4 ? undefined : d < 0.65 ? 'GET /skills' : 'GET /work')); if (waiting()) await Promise.race([Promise.all(photos), pause(3000)])
    fit(); 
    await reveal(() => { stage.play(); stage.start() }); if (!root.classList.contains('playing')) stage.start(); root.classList.add('live'); if (box?.open) page!.focus({ preventScroll: true }) // it could not take focus behind the loading screen
    if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { stage })
  } catch (e) { console.warn('3D is off:', e); void stills().finally(() => font.finally(reveal)) }
}
void server()
