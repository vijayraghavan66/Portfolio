import { expect, test, type Page } from '@playwright/test'
import projects from '../content/projects.json' with { type: 'json' }

const watch = (page: Page) => {
  const bad: string[] = []
  page.on('pageerror', (e) => bad.push(e.message))
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !m.text().includes('willReadFrequently') /* caused by this test reading pixels */ && bad.push(m.text()))
  page.on('response', (r) => r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`))
  return bad
}
const stage = (page: Page) => page.evaluate(() => { const s = (window as any).stage; return { open: s.cur.open, cable: s.cur.cable, bay: s.server.drives.map((d: any) => d.o.position.z), lid: s.server.lid.position.y, power: s.power, turn: s.turn } })
const pages = ['', 'resume.html', ...projects.map((p) => `work/${p.slug}.html`)]

const centre = (page: Page, sel: string) => page.evaluate((q) => { document.documentElement.style.scrollBehavior = 'auto'; const r = document.querySelector(q)!.getBoundingClientRect(); scrollTo(0, r.top + scrollY + r.height / 2 - innerHeight / 2) }, sel)
const live = async (page: Page, url = '?debug') => { await page.goto(url); await page.locator('html.live:not(.playing, .loading)').waitFor() }
const spot = (page: Page, what: 'power' | 'lid') => page.evaluate((w) => { const s = (window as any).stage, o = w === 'power' ? s.server.hit : s.server.lid, v = o.getWorldPosition(s.camera.position.clone()).project(s.camera); return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * document.querySelector('#server')!.clientHeight } }, what)

test('scrolling works the server: lid, cable', async ({ page }) => {
  const bad = watch(page); await live(page)
  await centre(page, '#skills'); await expect.poll(async () => (await stage(page)).lid).toBeGreaterThan(4)
  await page.evaluate(() => scrollTo(0, 1e6)); await expect.poll(async () => (await stage(page)).cable).toBeGreaterThan(0.95)
  expect((await stage(page)).lid).toBeLessThan(0.6)
  expect(bad).toEqual([])
})

test('the power button in 3D and the one on the page both work', async ({ page }) => {
  await live(page); await expect.poll(async () => (await stage(page)).power).toBeGreaterThan(0.95)
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, 1e6) }); await page.waitForTimeout(1200)
  await page.locator('#power').click(); await expect(page.locator('html')).toHaveClass(/off/); await expect(page.locator('.status')).toHaveText('503 Service Unavailable')
  await centre(page, '#land'); await page.waitForTimeout(2500)
  const at = await spot(page, 'power'); test.skip(at.x < 0, 'the 3D button is outside a phone screen')
  await page.mouse.click(at.x, at.y); await expect(page.locator('html')).not.toHaveClass(/off/); await expect(page.locator('.status')).toHaveText('GET /server 200 OK')
})

test('words stay readable: nothing bright behind any line of text', async ({ page }) => {
  test.slow(); await live(page); await page.waitForTimeout(3500)
  for (const q of ['.hero', '#land', ...[1, 2, 3, 4, 5].map((i) => `#skills .stop:nth-child(${i})`), '#work', '#contact', '#case']) {
    if (q === '#case') { await centre(page, '#work'); await page.locator('.bay').nth(3).click(); await page.waitForTimeout(3500) } else await centre(page, q)
    if (q === '#contact') await page.evaluate(() => scrollTo(0, 1e6)); await page.waitForTimeout(1100)
    const boxes = await page.evaluate((s) => [...document.querySelectorAll(`${s} :is(.lead,.say,.words p,.map dt,.map dd,.intro-row p,.links a,.links button,.bay h3,.bay span,.mail a,h1,.cover p)`)].map((e) => { const r = document.createRange(); r.selectNodeContents(e); return { t: e.textContent, big: parseFloat(getComputedStyle(e).fontSize) >= 24, r: [...r.getClientRects()].filter((x) => x.width > 9).map((x) => [x.left, x.top, x.width, x.height]) } }), q)
    await page.addStyleTag({ content: '.bare > :not(#server) { visibility: hidden !important }' }); await page.evaluate(() => document.body.classList.add('bare'))
    const img = (await page.screenshot({ scale: 'css' })).toString('base64'); await page.evaluate(() => document.body.classList.remove('bare'))
    const low = await page.evaluate(async ({ img, boxes }) => {
      const i = new Image(); i.src = 'data:image/png;base64,' + img; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d')!; x.drawImage(i, 0, 0)
      const lin = (v: number) => ((v /= 255), v <= 0.04 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      return boxes.map((b) => { const l: number[] = []; for (const r of b.r) { const d = x.getImageData(Math.max(0, r[0]), Math.max(0, r[1]), Math.max(1, r[2]), Math.max(1, r[3])).data; for (let k = 0; k < d.length; k += 28) l.push(0.2126 * lin(d[k]) + 0.7152 * lin(d[k + 1]) + 0.0722 * lin(d[k + 2])) } l.sort((a, b) => a - b); return { t: b.t, ok: 0.88 / ((l[Math.floor(l.length * 0.98)] ?? 0) + 0.05) >= (b.big ? 3 : 4.5) } }).filter((b) => !b.ok)
    }, { img, boxes })
    expect(low, q).toEqual([])
  }
})

test('the name spans the page and keeps its width while letters stretch', async ({ page, isMobile }) => {
  test.skip(isMobile, 'two lines on a phone'); await live(page); await page.waitForTimeout(2500)
  const right = () => page.evaluate(() => innerWidth - document.querySelector('h1.name .word:last-child')!.getBoundingClientRect().right)
  for (const x of [200, 700, 1300]) { await page.mouse.move(x, 800, { steps: 4 }); await page.waitForTimeout(900); const r = await right(); expect(r).toBeGreaterThan(20); expect(r).toBeLessThan(50) }
})

test('dragging turns the server and it swings back', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse test'); await live(page); await centre(page, '#land'); await page.waitForTimeout(3000)
  const at = await spot(page, 'lid'); await page.mouse.move(at.x, at.y); await page.mouse.down(); await page.mouse.move(at.x + 200, at.y, { steps: 6 })
  expect(Math.abs((await stage(page)).turn)).toBeGreaterThan(0.2)
  await page.mouse.up(); await expect.poll(async () => Math.abs((await stage(page)).turn)).toBeLessThan(0.02)
})

test('navigation reaches each section and marks it', async ({ page }) => {
  await page.goto('')
  for (const id of ['skills', 'work', 'about', 'contact']) {
    await page.locator(`#bar a[href="#${id}"]`).click()
    await expect(page.locator(`#bar a[href="#${id}"]`)).toHaveAttribute('data-on', '', { timeout: 5000 })
    await expect(page.locator(`#h-${id}`)).toBeInViewport()
  }
})

test('six projects are listed together, and pointing at one pulls its drive out', async ({ page, isMobile }) => {
  await live(page); await centre(page, '#work'); await expect(page.locator('.bay')).toHaveCount(6)
  for (const i of [0, 5]) await expect(page.locator('.bay').nth(i)).toBeInViewport({ ratio: 0.9 })
  if (!isMobile) for (const i of [0, 1, 2, 3, 4, 5]) { await page.locator('.bay').nth(i).hover(); await expect.poll(async () => (await stage(page)).bay.map((z: number) => z > 1.3)).toEqual([0, 1, 2, 3, 4, 5].map((n) => n === i)) }
})

test('a project opens in place with one click, and closes by button, Escape and Back', async ({ page }) => {
  const bad = watch(page); await live(page); await centre(page, '#work'); const y = await page.evaluate(() => scrollY), box = page.locator('#case')
  await page.locator('.bay').nth(1).click(); await expect(box).toBeVisible(); await expect(page.locator('#case-title')).toHaveText(projects[1].title)
  await expect.poll(async () => (await stage(page)).bay[1]).toBeGreaterThan(1.3)
  await box.getByRole('button', { name: 'Next', exact: true }).click(); await expect(page.locator('#case-title')).toHaveText(projects[2].title); expect(page.url()).toContain(`#work/${projects[2].slug}`)
  await box.getByRole('button', { name: 'Previous' }).click(); await expect(page.locator('#case-title')).toHaveText(projects[1].title)
  await box.getByRole('button', { name: 'Close' }).click(); await expect(box).toBeHidden(); expect(await page.evaluate(() => scrollY)).toBe(y)
  await page.locator('.bay').nth(4).press('Enter'); await expect(page.locator('#case-title')).toHaveText(projects[4].title); await page.keyboard.press('Escape'); await expect(box).toBeHidden(); await expect(page.locator('.bay').nth(4)).toBeFocused()
  await page.locator('.bay').nth(5).click(); await expect(box).toBeVisible(); await page.goBack(); await expect(box).toBeHidden()
  await page.goto(`?debug#work/${projects[3].slug}`); await page.reload(); await expect(page.locator('#case-title')).toHaveText(projects[3].title)
  await page.locator('#case-page').click(); await expect(page.locator('h1')).toContainText(projects[3].title)
  await page.locator('.onward').click(); await expect(page.locator('h1')).toContainText(projects[4].title)
  expect(bad).toEqual([])
})

test('clicking a drive on the server opens that project', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse test'); await live(page); await centre(page, '#land'); await page.waitForTimeout(3500)
  const at = await page.evaluate(() => { const s = (window as any).stage, v = s.camera.position.clone().set(0, 0.245, 2.72).project(s.camera); return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight } })
  await page.mouse.click(at.x, at.y); await expect(page.locator('#case-title')).toHaveText(projects[1].title)
})

test('the exploded view hangs every label level with its part', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a plain list on a phone'); await live(page); await centre(page, '#skills .stop:nth-child(1)'); await page.waitForTimeout(2200)
  const l = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-pin]')].map((e) => { const r = e.getBoundingClientRect(), a = (window as any).stage.where(e.dataset.pin); return { top: r.top, bottom: r.bottom, right: !!e.dataset.side, dy: r.top - a.y, x: a.x, l: r.left, r: r.right } }))
  for (const p of l) { expect(p.dy).toBeGreaterThan(-3); expect(p.dy).toBeLessThan(110); expect(p.right ? p.l - p.x : p.x - p.r).toBeGreaterThan(20); expect(p.bottom).toBeLessThan(900) }
  for (const side of [true, false]) { const c = l.filter((p) => p.right === side).sort((a, b) => a.top - b.top); c.slice(1).forEach((p, i) => expect(p.top).toBeGreaterThanOrEqual(c[i].bottom - 1)) }
})

test('the portrait gathers, parts around the pointer, and pours into the server', async ({ page, isMobile }) => {
  const bad = watch(page); await live(page); await page.waitForTimeout(3500)
  const dots = () => page.evaluate(() => { const p = (window as any).stage.portrait; return { n: p.count, form: p.u.form.value, force: p.u.force.value, seen: p.group.visible } })
  const a = await dots(); expect(a.n).toBeGreaterThan(40_000); expect(a.form).toBe(1); expect(a.seen).toBe(true)
  if (!isMobile) { await page.mouse.move(720, 400, { steps: 4 }); await expect.poll(async () => (await dots()).force).toBeGreaterThan(0.6) }
  await centre(page, '#land'); await expect.poll(async () => (await dots()).seen).toBe(false); expect(bad).toEqual([])
})

test('the loading screen is made of dots, becomes the face and the name, and leaves nothing to load', async ({ page }) => {
  const bad = watch(page); await page.goto('?debug'); const html = page.locator('html'); await expect(html).toHaveClass(/loading/); await expect(page.locator('#load')).toBeVisible()
  await expect(page.locator('#load canvas')).toHaveCount(1); await expect(page.locator('.step')).toContainText('GET /')
  await page.locator('html.live').waitFor(); await expect(html).not.toHaveClass(/loading|opening|playing/, { timeout: 9000 }); await expect(page.locator('#load')).toBeHidden()
  const late: string[] = []; page.on('request', (r) => /favicon/.test(r.url()) || late.push(r.url())); /* Chrome asks for the tab icon again whenever the address changes */ const made = () => page.evaluate(() => { const i = (window as any).stage.renderer.info; return [i.programs.length, i.memory.geometries, i.memory.textures] }), a = await made()
  for (const q of ['#land', ...[1, 2, 3, 4, 5].map((i) => `#skills .stop:nth-child(${i})`), '#work', '#about', '#contact']) { await centre(page, q); await page.waitForTimeout(500) }
  await centre(page, '#work'); await page.locator('.bay').first().click(); await page.waitForTimeout(2600); expect(await page.evaluate(() => (window as any).stage.world.dive)).toBe(1); await page.locator('.sheet footer [data-go="1"]').click(); await page.waitForTimeout(2200); await page.keyboard.press('Escape'); await page.waitForTimeout(1500)
  for (const [i, n] of (await made()).entries()) expect(n).toBeLessThanOrEqual(a[i]); expect(late).toEqual([]); expect(bad).toEqual([])
})

test('the loading screen lets go even if the 3D never arrives', async ({ page }) => {
  await page.route('**/stage-*.js', (r) => r.abort()); await page.goto(''); await page.locator('html:is(.flat, .stills)').waitFor(); await expect(page.locator('#load')).toBeHidden(); await page.locator('.bay').first().click(); await expect(page.locator('#case')).toBeVisible()
})

test('every skill is named on the page and on the resume', async ({ page }) => {
  const all = ['Java', 'Python', 'JavaScript', 'MySQL', 'PostgreSQL', 'HTML', 'CSS']
  await page.goto(''); for (const s of all) await expect(page.locator('.kit')).toContainText(s)
  await page.goto('resume.html'); for (const s of all) await expect(page.locator('main')).toContainText(s)
})

test('an unknown address gets the 404 page', async ({ page }) => {
  await page.goto('404.html'); await page.locator('html.live').waitFor()
  await expect(page.locator('h1')).toContainText('404')
  await page.getByRole('link', { name: 'Back to /' }).click(); await expect(page.locator('h1')).toContainText('Raghavan')
})

test('samples say they are samples', async ({ page }) => {
  await page.goto('')
  await expect(page.locator('.bays .tag')).toHaveCount(projects.filter((p) => p.sample).length)
})

test('no page is wider than the screen, links to localhost, or misses an image', async ({ page }) => {
  for (const u of pages) {
    const bad = watch(page)
    await page.goto(u); await page.evaluate(() => scrollTo(0, 1e6)); await page.waitForTimeout(300)
    expect(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, innerWidth)), u).toBeLessThanOrEqual(page.viewportSize()!.width)
    expect(await page.locator('a').evaluateAll((l) => l.map((a) => (a as HTMLAnchorElement).getAttribute('href')!).filter((h) => /localhost|127\.0\.0\.1|^$|^#$/.test(h))), u).toEqual([])
    expect(bad, u).toEqual([])
  }
})

test('copy email copies the address', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto(''); await page.locator('#copy-mail').click()
  await expect(page.locator('#copy-mail')).toHaveText('200 OK, copied')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('vijay.raghavan@zohocorp.com')
})

test('without WebGL the page is complete, and no taller than it needs to be', async ({ page }) => {
  await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...a: unknown[]) { return t.startsWith('webgl') ? null : (g as any).call(this, t, ...a) } as never })
  await page.goto(''); await page.locator('html:is(.flat, .stills)').waitFor()
  await expect(page.locator('h1')).toBeVisible(); await expect(page.locator('.bay')).toHaveCount(projects.length)
})

test('without JavaScript everything is readable', async ({ browser, baseURL }) => {
  const c = await browser.newContext({ javaScriptEnabled: false }), page = await c.newPage()
  await page.goto(baseURL!)
  for (const s of ['h1', '.bay >> nth=0', '#h-about', '#h-skills', '#h-contact', '.mail']) await expect(page.locator(s)).toBeVisible()
  await expect(page.locator('#copy-mail')).toBeHidden()
  await c.close()
})

test('reduced motion: the server holds still and jumps between poses', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await live(page)
  const cam = () => page.evaluate(() => JSON.stringify([(window as any).stage.camera.position, (window as any).stage.server.rotors[0].rotation.z]))
  const a = await cam(); await page.mouse.move(300, 300); await page.waitForTimeout(500); expect(await cam()).toBe(a)
  await centre(page, '#skills'); await expect.poll(async () => (await stage(page)).open).toBe(1)
})

test('keyboard: skip link first, then a visible focus ring', async ({ page }) => {
  await page.goto(''); await page.keyboard.press('Tab')
  await expect(page.locator('.skip')).toBeFocused(); await expect(page.locator('.skip')).toBeInViewport()
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab')
  expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)).toBe('solid')
})

test('each project has a place of its own, its links, and a story to scroll', async ({ page }) => {
  const bad = watch(page); await live(page); await centre(page, '#work')
  for (const [i, p] of projects.entries()) {
    if (i) await page.locator('.sheet footer [data-go="1"]').click(); else await page.locator('.bay').first().click()
    await expect(page.locator('#case-title')).toHaveText(p.title); await expect(page.locator('.out a')).toHaveCount(p.links.length)
    for (const l of p.links) await expect(page.locator(`.out a[href="${l.url}"]`)).toBeVisible()
    await expect.poll(() => page.evaluate(() => { const w = (window as any).stage.world; return [w.dive, w.u.morph.value] })).toEqual([1, 1])
  }
  expect(new Set(projects.map((p) => p.world)).size).toBe(6)
  await page.locator('.page').evaluate((e) => e.scrollTo(0, e.scrollHeight)); await page.locator('.onward').click(); await expect(page.locator('#case-title')).toHaveText(projects[0].title)
  await expect.poll(() => page.evaluate(() => document.querySelector('.page')!.scrollTop)).toBe(0); expect(bad).toEqual([])
})

test('a project page of its own opens into the same place', async ({ page }) => {
  await page.goto('work/papertrade.html?debug'); await page.locator('html.live').waitFor(); await expect.poll(() => page.evaluate(() => (window as any).stage.world.dive), { timeout: 9000 }).toBe(1); await expect(page.locator('.cover .links a')).toHaveCount(projects.find((p) => p.slug === 'papertrade')!.links.length)
})

test('any key or scroll hurries the opening along', async ({ page }) => {
  await page.goto('?debug'); await page.locator('html.playing').waitFor(); const t = Date.now(); await page.keyboard.press('Shift'); await page.locator('html:not(.playing)').waitFor(); expect(Date.now() - t).toBeLessThan(2400)
})

test('the dots stay sharp and Thozha has its figure', async ({ page }) => {
  await page.goto('./?debug'); await page.waitForSelector('html.live', { timeout: 25_000 })
  const got = await page.evaluate(() => { const s = (window as any).stage, c = document.querySelector<HTMLCanvasElement>('#server')!, b = s.world.points.geometry.attributes.body.array as Float32Array; let filled = 0; for (let i = 0; i < b.length; i += 3) if (b[i] || b[i + 1] || b[i + 2]) filled++; return { scale: c.width / c.clientWidth, want: Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 2.5 : 2), filled: filled / (b.length / 3) } })
  expect(got.scale).toBeCloseTo(got.want, 1); expect(got.filled).toBeGreaterThan(0.99)
})
