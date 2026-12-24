import type { Journey } from './journey'
import type { Line } from './stops'

/** The words and buttons of the walk through. The 3D stops hold the state; this shows it, and passes on what is pressed. */
export function walk(j: Journey) {
  const t = j.tour, $ = <T extends HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!, ids = ['walk', 'kural', 'routing', 'crew', 'pilot', 'inai', 'verify', 'teach', 'data', 'upcoming'], parts = ids.map((id) => document.getElementById(id)!)
  const btn = (d: string) => document.querySelector<HTMLButtonElement>(`[data-do="${d}"]`)!, off = (d: string, v: boolean) => { const b = btn(d); if (b.getAttribute('aria-disabled') !== String(v)) b.setAttribute('aria-disabled', String(v)) }
  const press = (d: string, on: boolean) => { const b = btn(d); if (b.getAttribute('aria-pressed') !== String(on)) b.setAttribute('aria-pressed', String(on)) }
  const sums = [[36, 24], [415, 9], [72, 18], [903, 6], [128, 7]]; let n = 0
  const run: Record<string, (v: number | string) => void> = {
    cut: () => t.kural.interrupt(), replay: () => t.kural.play(), voice: (v) => t.kural.pick(+v), route: (v) => t.router.send(+v), steer: () => t.team.nudge(), stop: () => t.team.stop(), crew: () => t.team.play(),
    sum: () => { const [a, b] = sums[n++ % sums.length]; t.pilot.sum(a, b) }, again: () => t.pilot.play(), say: (v) => t.inai.say(v as 'yes'), check: () => t.check.play(), local: () => { t.control.local = !t.control.local; t.control.halted = false }, halt: () => { t.control.halted = !t.control.halted }, next: (v) => { t.soon.pick = +v },
    begin: () => { if ($<HTMLInputElement>('.lesson input').checked) t.teach.begin() }, enough: () => t.teach.stop(), save: () => { t.teach.steps = [...document.querySelectorAll<HTMLInputElement>('.lesson li input')].map((i) => i.value.trim()).filter(Boolean); if (t.teach.steps.length) t.teach.save() }, restart: () => t.teach.again(),
  }
  document.querySelector('#main')!.addEventListener('click', (e) => { const el = e.target as HTMLElement, b = el.closest<HTMLElement>('[data-do]'); if (b) { if (b.getAttribute('aria-disabled') === 'true') return; const [d, v] = b.dataset.do!.split(':'); run[d](v); j.redraw(); tell(); return } if (el.closest('a, button, input, label') || !el.closest('.walk')) return; const m = e as MouseEvent, h = j.under(m.clientX, m.clientY); if (h) { h(); tell() } })
  let seen = 0; addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || e.timeStamp - seen < 60) return; seen = e.timeStamp; const on = !!(e.target as HTMLElement).closest?.('.walk') && !(e.target as HTMLElement).closest('button, a, input') && !!j.under(e.clientX, e.clientY); if (on) document.body.dataset.hand = 'point'; else if (document.body.dataset.hand) delete document.body.dataset.hand }, { passive: true })

  // Teach is the one stop whose controls change as it goes along.
  const box = $('.lesson'), lesson = () => {
    const p = t.teach.phase, had = box.contains(document.activeElement); box.textContent = ''; const add = (h: string) => box.insertAdjacentHTML('beforeend', h)
    if (p === 'ask') add('<label class="yes"><input type="checkbox"> I agree to one session being watched</label><div class="actions"><button type="button" class="btn main" data-do="begin" aria-disabled="true">Start teaching</button></div>')
    if (p === 'watch') add('<div class="actions"><button type="button" class="btn main" data-do="enough">Stop watching</button></div>')
    if (p === 'review') { add('<ol></ol><div class="actions"><button type="button" class="btn main" data-do="save">Save as a draft</button><button type="button" class="btn" data-do="restart">Throw it away</button></div>'); t.teach.steps.forEach((s, i) => { const l = document.createElement('li'); l.innerHTML = `<input type="text" aria-label="Step ${i + 1}"><button type="button" class="btn small" aria-label="Remove step ${i + 1}">Remove</button>`; l.querySelector('input')!.value = s; l.querySelector('button')!.addEventListener('click', () => { const near = (l.nextElementSibling ?? l.previousElementSibling)?.querySelector('button'); l.remove(); near?.focus() }); box.querySelector('ol')!.append(l) }) }
    if (p === 'saved') { add('<p class="kept"></p><div class="actions"><button type="button" class="btn" data-do="restart">Teach it again</button></div>'); $('.kept', box).textContent = `Your draft has ${t.teach.steps.length} ${t.teach.steps.length === 1 ? 'step' : 'steps'}. It can’t run until you look it over and switch it on.` }
    if (had) box.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true })
  }
  box.addEventListener('change', (e) => { const i = e.target as HTMLInputElement; if (i.type === 'checkbox') off('begin', !i.checked) }); t.teach.onphase = lesson; lesson()

  // Text is only touched when it has something new to say.
  const was = parts.map(() => ''), talk = (p: HTMLElement, l: Line[]) => { const e = p.querySelector<HTMLElement>('.talk'); if (!e) return; while (e.children.length > l.length) e.lastElementChild!.remove(); l.forEach((q, i) => { const c = (e.children[i] as HTMLElement) ?? e.appendChild(document.createElement('p')); if (c.className !== q.who) c.className = q.who; if (c.textContent !== q.text) c.textContent = q.text }) }
  function tell() {
    const i = t.at(j.t), s = t.stops[i], p = parts[i], l = s.lines(), key = s.state() + JSON.stringify(l) + (i === 1 ? t.kural.voice + String(t.kural.talking) : i === 3 ? String(t.team.canSteer) + String(t.team.busy) : i === 8 ? `${t.control.local}${t.control.halted}` : ''); if (key === was[i]) return; was[i] = key
    const now = p.querySelector('.now'); if (now && now.textContent !== s.state()) now.textContent = s.state(); talk(p, l)
    if (i === 1) { off('cut', !t.kural.talking); for (let v = 0; v < 5; v++) press(`voice:${v}`, v === t.kural.voice) }
    if (i === 2) for (let v = 0; v < 3; v++) press(`route:${v}`, v === t.router.to)
    if (i === 3) { off('steer', !t.team.canSteer); off('stop', !t.team.busy); off('crew', t.team.busy) }
    if (i === 5) for (const a of ['yes', 'no', 'halt', 'wait']) off(`say:${a}`, (t.inai.answer === 'wait') === (a === 'wait'))
    if (i === 8) { press('local', t.control.local); press('halt', t.control.halted) }
    if (i === 9) for (let v = 0; v < 5; v++) press(`next:${v}`, v === t.soon.pick)
  }
  setInterval(() => { if (j.t > 12.4 && j.t < 22.8 && !document.hidden) tell() }, 50)
}
