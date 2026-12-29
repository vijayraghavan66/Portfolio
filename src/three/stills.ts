/** For a machine that cannot draw the 3D: the same scenes as pictures, one for each part of the page. Made by `npm run stills`. */
let begun = false
export async function stills() {
  if (begun) return; begun = true
  const root = document.documentElement, page = location.pathname.match(/work\/([\w-]+)/)?.[1] ?? 'home', end = innerWidth < 760 ? '-m.webp' : '.webp', box = Object.assign(document.createElement('div'), { id: 'stills' }); box.setAttribute('aria-hidden', 'true')
  const parts = [...document.querySelectorAll<HTMLElement>('[data-pose], [data-t]')].map((e) => ({ e, img: Object.assign(new Image(), { alt: '' }), src: `${import.meta.env.BASE_URL}still/${page}-${e.dataset.pose ?? e.dataset.t}${end}` }))
  const need = (i: number) => { const p = parts[i]; if (p && !p.img.isConnected) { p.img.src = p.src; box.append(p.img) } }
  let on = -1; const pick = () => {
    let i = 0; for (const [k, p] of parts.entries()) if (p.e.getBoundingClientRect().top < innerHeight * 0.55) i = k
    if (i === on) return; on = i; need(i); need(i + 1); parts.forEach((p, k) => p.img.classList.toggle('on', k === i))
  }
  root.classList.add('flat'); if (!parts.length) return
  pick(); try { await parts[on].img.decode() } catch { return } // without its pictures the page is words alone
  document.querySelector('#server')!.after(box); root.classList.replace('flat', 'stills'); root.classList.remove('live', 'playing'); pick(); addEventListener('scroll', pick, { passive: true }); addEventListener('resize', pick)
}
addEventListener('dark', () => void stills())
// A slow phone or line can take long to build the 3D: show the first picture until it arrives.
setTimeout(() => {
  const root = document.documentElement, first = document.querySelector<HTMLElement>('[data-pose], [data-t]')
  if (begun || !first || root.classList.contains('live')) return
  const page = location.pathname.match(/work\/([\w-]+)/)?.[1] ?? 'home', end = innerWidth < 760 ? '-m.webp' : '.webp'
  document.querySelector('#server')?.after(Object.assign(new Image(), { id: 'meanwhile', alt: '', src: `${import.meta.env.BASE_URL}still/${page}-${first.dataset.pose ?? first.dataset.t}${end}` }))
}, 8000)
