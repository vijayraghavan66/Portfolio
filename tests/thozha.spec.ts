import { expect, test, type Page } from '@playwright/test'

const open = async (page: Page) => { await page.goto('work/thozha.html?debug'); await page.locator('html.live:not(.loading, .opening)').waitFor({ timeout: 20000 }) }
/** Scrolls to a moment of the film and waits for it to arrive. */
const go = async (page: Page, t: number) => {
  await page.evaluate((t) => { document.documentElement.style.scrollBehavior = 'auto'; const m = (window as any).journey.marks; let i = 0; while (i < m.length - 2 && t > m[i + 1].t) i++; scrollTo(0, m[i].y + ((t - m[i].t) / (m[i + 1].t - m[i].t)) * (m[i + 1].y - m[i].y)) }, t)
  await expect.poll(() => page.evaluate((t) => Math.abs((window as any).journey.t - t) < 0.02, t), { timeout: 12000 }).toBe(true)
}

test('scrolling follows one request down into the chip and back', async ({ page }) => {
  const bad: string[] = []; page.on('pageerror', (e) => bad.push(e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && bad.push(m.text())); page.on('response', (r) => r.status() >= 400 && bad.push(r.url()))
  await open(page); const status = page.locator('.status'); await expect(status).toHaveText('')
  for (const [t, text, title] of [[1, '', 'Someone asks'], [3, '', 'It becomes a task'], [5, 'Created', 'The request arrives'], [6, 'Planning', 'They plan first'], [7, 'Waiting for approval', 'Then they wait for you'], [8, 'Running', 'Now they build'], [9, 'Check failed', 'The first check fails'], [10, 'Verifying', 'Fixed, and checked again'], [11, 'Completed', 'Done'], [12, 'Completed', 'And there it is']] as const) {
    await go(page, t); await expect(status).toHaveText(text); const h = page.getByRole('heading', { name: title, exact: true }); await expect(h).toBeInViewport(); expect(await h.evaluate((e) => Number(getComputedStyle(e.parentElement!).opacity))).toBeGreaterThan(0.9)
  }
  expect(bad).toEqual([])
})

test('the approval button lets the crew through', async ({ page }) => {
  await open(page); await go(page, 7); await page.getByRole('button', { name: 'Approve once' }).click(); await expect(page.locator('.status')).toHaveText('Running', { timeout: 9000 })
})

test('the finished game can be played with keys and with buttons', async ({ page }) => {
  await open(page); await go(page, 12); await page.locator('#take').click(); await expect(page.locator('#take')).toHaveText('Stop playing'); await expect(page.locator('.pad')).toBeVisible()
  const dir = () => page.evaluate(() => (window as any).journey.room.game.dir), y = await page.evaluate(() => scrollY)
  await page.keyboard.press('ArrowUp'); await expect.poll(dir).toEqual([0, -1]); await page.locator('[data-key="ArrowLeft"]').click(); await expect.poll(dir).toEqual([-1, 0])
  expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(3); await page.keyboard.press('Escape'); await expect(page.locator('.pad')).toBeHidden()
})

test('the story reads in full without WebGL', async ({ page }) => {
  await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, k: string, ...a: unknown[]) { return k.startsWith('webgl') ? null : (g as any).call(this, k, ...a) } as never })
  await page.goto('work/thozha.html'); await page.locator('html:is(.flat, .stills):not(.loading)').waitFor({ timeout: 15000 }); for (const h of await page.locator('.beat h2, .tale h2').all()) { await h.scrollIntoViewIfNeeded(); await expect(h).toBeVisible() } await expect(page.locator('#take')).toBeHidden()
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })
  test('the page is all there', async ({ page }) => { await page.goto('work/thozha.html'); await expect(page.locator('#load')).toBeHidden(); await expect(page.getByRole('heading', { name: 'Then they wait for you' })).toBeVisible(); await expect(page.locator('.onward')).toBeVisible(); await expect(page.getByRole('button')).toHaveCount(0) })
})

test('with motion turned off every part has one still picture', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page); await page.evaluate(() => document.querySelector('[data-t="8"]')!.scrollIntoView({ block: 'center' })); await expect.poll(() => page.evaluate(() => (window as any).journey.t)).toBe(8.1)
  const x = () => page.evaluate(() => (window as any).journey.city.crew.x[3]), a = await x(); await page.waitForTimeout(500); expect(await x()).toBe(a)
})

test('the project window on the home page leads inside', async ({ page }) => {
  await page.goto('#work/thozha'); await page.locator('html.live:not(.loading, .playing)').waitFor({ timeout: 20000 }); const a = page.locator('#case .enter'); await expect(a).toBeVisible(); await expect(a).toHaveAttribute('href', /work\/thozha\.html$/); await page.keyboard.press('ArrowRight'); await expect(a).toBeHidden()
})

const tell = (page: Page, id: string) => page.locator(`#${id} .now`)
test('the walk through visits every part of the app', async ({ page }) => {
  test.setTimeout(60000); const bad: string[] = []; page.on('pageerror', (e) => bad.push(e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && bad.push(m.text()))
  await open(page)
  for (const [t, id, name] of [[13, 'walk', 'The walk through'], [14, 'kural', 'Kural'], [15, 'routing', 'Routing'], [16, 'crew', 'Crew'], [17, 'pilot', 'Pilot'], [18, 'inai', 'Inai'], [19, 'verify', 'Verify'], [20, 'teach', 'Teach'], [21, 'data', 'Your data'], [22, 'upcoming', 'Upcoming']] as const) {
    await go(page, t); await expect(page.locator('.status')).toHaveText(name); const h = page.locator(`#${id} h2`); await expect(h).toBeInViewport(); expect(await h.evaluate((e) => Number(getComputedStyle(e.closest('.beat > div')!).opacity))).toBeGreaterThan(0.9)
    const [top, low, tall] = await page.locator(`#${id} .in`).evaluate((e) => [e.getBoundingClientRect().top, e.getBoundingClientRect().bottom, innerHeight]); expect(top).toBeGreaterThan(50); expect(low).toBeLessThanOrEqual(tall)
  }
  expect(bad).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test('voice, routing and crew answer to their buttons', async ({ page }) => {
  await open(page); await go(page, 14); const cut = page.getByRole('button', { name: 'Interrupt' }); await expect(cut).not.toHaveAttribute('aria-disabled', 'true', { timeout: 9000 }); await cut.click(); await expect(page.locator('#kural .talk')).toContainText('Actually, make it 4.', { timeout: 9000 })
  await go(page, 15); await page.getByRole('button', { name: 'Summarise this offline' }).click(); await expect(tell(page, 'routing')).toHaveText('Goes to a local model')
  await go(page, 16); await page.getByRole('button', { name: 'Change something' }).click(); await expect(page.locator('#crew .talk')).toContainText('Keep the old function name.'); await page.locator('#crew [data-do="stop"]').click(); await expect(tell(page, 'crew')).toHaveText('Stopped')
})

test('the pilot does the sum and the check reports its gap', async ({ page }) => {
  await open(page); await go(page, 17); await page.getByRole('button', { name: 'Another sum' }).click(); await expect(page.locator('#pilot .talk')).toContainText('It’s 864.', { timeout: 15000 }); await go(page, 19); await expect(tell(page, 'verify')).toHaveText('48 passed, with one gap reported', { timeout: 15000 })
})

test('an approval can be given on the page or on the phone in the picture', async ({ page }) => {
  await open(page); await go(page, 18); await page.locator('[data-do="say:no"]').click(); await expect(tell(page, 'inai')).toHaveText('Rejected'); await page.getByRole('button', { name: 'Ask again' }).click(); await expect(tell(page, 'inai')).toHaveText('Waiting for you'); await page.waitForTimeout(400)
  const at = await page.evaluate(() => { const j = (window as any).journey, m = j.tour.inai.hits[0].on, c = document.querySelector('canvas#server')!, v = m.position.clone().set(0, m.geometry.parameters.height * (0.5 - (980 + 56) / 1560), 0); m.localToWorld(v); v.project(j.camera); return [((v.x + 1) / 2) * c.clientWidth, ((1 - v.y) / 2) * c.clientHeight] }); await page.mouse.click(at[0], at[1]); await expect(tell(page, 'inai')).toHaveText('Approved once')
})

test('teaching needs a yes, and what it learns is saved switched off', async ({ page }) => {
  await open(page); await go(page, 20); const box = page.locator('.lesson'), start = page.getByRole('button', { name: 'Start teaching' }); await expect(start).toHaveAttribute('aria-disabled', 'true'); await page.getByLabel('I agree to one session being watched').check(); await start.click(); await expect(tell(page, 'teach')).toHaveText('Watching'); await expect(box.locator('li')).toHaveCount(4, { timeout: 15000 })
  await box.getByRole('button', { name: 'Remove step 4' }).click(); await box.getByLabel('Step 1', { exact: true }).fill('Open my mail'); await page.getByRole('button', { name: 'Save as a draft' }).click(); await expect(box).toContainText('3 steps'); await expect(tell(page, 'teach')).toHaveText('Saved, and switched off')
})

test('data can be kept in or stopped, and upcoming parts are explained', async ({ page }) => {
  await open(page); await go(page, 21); const local = page.getByRole('button', { name: 'Keep it on this Mac' }); await expect(local).toHaveAttribute('aria-pressed', 'true'); await local.click(); await expect(tell(page, 'data')).toHaveText('Uses an online model'); await page.getByRole('button', { name: 'Stop everything' }).click(); await expect(tell(page, 'data')).toHaveText('Stopped')
  await go(page, 22); await page.getByRole('button', { name: 'Windows and Linux' }).click(); await expect(page.locator('#upcoming .talk')).toContainText('only been tried on a Mac')
})

test('contents goes straight to a part, and a link to one opens there', async ({ page }) => {
  await open(page); await page.locator('.toc summary').click(); await page.locator('.toc').getByRole('link', { name: 'Inai, on your phone' }).click(); await expect(page.locator('.status')).toHaveText('Inai'); await expect(page.locator('#inai h2')).toBeInViewport(); await expect(page.locator('#inai h2')).toBeFocused(); await expect(page.locator('.toc')).not.toHaveAttribute('open', '')
  await page.goto('work/papertrade.html'); await page.goto('work/thozha.html?debug#teach'); await page.locator('html.live:not(.loading, .opening)').waitFor({ timeout: 20000 }); await expect(page.locator('.status')).toHaveText('Teach')
})

test('the walk through works with motion turned off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page); await page.locator('.cover').getByRole('link', { name: 'Walk through the app' }).click(); await expect(page.locator('.status')).toHaveText('The walk through')
  await page.evaluate(() => document.querySelector('#kural')!.scrollIntoView({ block: 'center' })); await page.getByRole('button', { name: 'Interrupt' }).click(); await expect(page.locator('#kural .talk')).toContainText('4 o’clock tomorrow'); await page.evaluate(() => document.querySelector('#pilot')!.scrollIntoView({ block: 'center' })); await expect(page.locator('#pilot .talk')).toContainText('It’s 896.')
})
