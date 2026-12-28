import { expect, test, type Page } from '@playwright/test'

const open = async (page: Page) => { await page.goto('work/marquee.html?debug'); await page.locator('html.live:not(.loading, .opening)').waitFor({ timeout: 20000 }) }
/** Scrolls to a moment of the film and waits for it to arrive. */
const go = async (page: Page, t: number) => {
  await page.evaluate((t) => { document.documentElement.style.scrollBehavior = 'auto'; const m = (window as any).journey.marks; let i = 0; while (i < m.length - 2 && t > m[i + 1].t) i++; scrollTo(0, m[i].y + ((t - m[i].t) / (m[i + 1].t - m[i].t)) * (m[i + 1].y - m[i].y)) }, t)
  await expect.poll(() => page.evaluate((t) => Math.abs((window as any).journey.t - t) < 0.02, t), { timeout: 12000 }).toBe(true)
}
const PARTS = [[1, 'Opening night', 'Everyone wants the same seat'], [2, 'Hall 1', 'Eight rows, one good seat'], [3, 'Seat F7', '2,000 requests, one seat'], [4, 'Seat F7', 'Three layers guard it'], [5, 'Hall 1', 'Now book yours'], [6, 'Full house', 'Then the whole house, at once'], [7, '', 'And when something breaks']] as const

test('scrolling goes from the street, through the doors, to a full house', async ({ page }) => {
  const bad: string[] = []; page.on('pageerror', (e) => bad.push(e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && bad.push(m.text())); page.on('response', (r) => r.status() >= 400 && bad.push(r.url()))
  await open(page)
  for (const [t, when, title] of PARTS) {
    await go(page, t); await expect(page.locator('.status')).toHaveText(when); const h = page.getByRole('heading', { name: title, exact: true }); await expect(h).toBeInViewport(); expect(await h.evaluate((e) => Number(getComputedStyle(e.closest('.beat > div')!).opacity))).toBeGreaterThan(0.9)
    const [top, low, tall] = await h.evaluate((e) => { const r = e.closest('.in')!.getBoundingClientRect(); return [r.top, r.bottom, innerHeight] }); expect(top).toBeGreaterThan(50); expect(low).toBeLessThanOrEqual(tall)
  }
  expect(bad).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test('one request wins and 1,999 are refused, every time', async ({ page }) => {
  await open(page); await go(page, 3); const now = page.locator('#storm .now'); await expect(now).toHaveText('1 booked, 1,999 refused', { timeout: 9000 }); await page.getByRole('button', { name: 'Send them again' }).click(); await expect(now).not.toHaveText('1 booked, 1,999 refused'); await expect(now).toHaveText('1 booked, 1,999 refused', { timeout: 9000 })
})

test('the seat has one owner while any layer is left', async ({ page }) => {
  await open(page); await go(page, 4); const now = page.locator('#layers .now'), wall = (n: string) => page.getByRole('button', { name: n }); await expect(now).toContainText('one owner')
  await wall('Redis lock').press('Enter'); await expect(wall('Redis lock')).toHaveAttribute('aria-pressed', 'false'); await expect(now).toHaveText('Two layers left. Seat F7 still has one owner.'); await wall('Optimistic locking').press('Enter'); await expect(now).toHaveText('One layer left. Seat F7 still has one owner.'); await wall('Unique constraint').press('Enter'); await expect(now).toContainText('can be sold twice'); await wall('Unique constraint').press('Enter'); await expect(now).toContainText('one owner')
})

test('seats can be booked from the list, and paying again changes nothing', async ({ page }) => {
  await open(page); await go(page, 5); const now = page.locator('#book .now'), pay = page.locator('#pay'); await expect(pay).toBeDisabled(); await page.getByLabel('Choose a seat from a list').selectOption('F7'); await page.getByLabel('Choose a seat from a list').selectOption('F8'); await expect(now).toHaveText('Holding F7, F8')
  await pay.press('Enter'); await expect(now).toHaveText('Paid. Your ticket: F7, F8'); await expect(pay).toHaveText('Pay again'); await pay.press('Enter'); await expect(now).toHaveText('Already paid. Same ticket, F7, F8.'); await page.getByRole('button', { name: 'Start over' }).click(); await expect(now).toHaveText('No seats held')
})

test('seats can be picked in the hall itself', async ({ page, isMobile }) => {
  await open(page); await go(page, 5); await page.waitForTimeout(400)
  for (const i of [88, 16]) {
    const [x, y] = await page.evaluate((i) => { const j = (window as any).journey, w = innerWidth, h = innerHeight; let n = 0, a = 0, b = 0; for (let y = 60; y < h * 0.8; y += 4) for (let x = 4; x < w; x += 4) if (j.under(x, y) === i) { n++; a += x; b += y } return [a / n, b / n] }, i)
    if (isMobile) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y)
  }
  await expect(page.locator('#book .now')).toHaveText('Holding B5, H5')
})

test('a hold that is not paid runs out after five minutes', async ({ page }) => {
  await open(page); await go(page, 5); await page.getByLabel('Choose a seat from a list').selectOption('A1'); await expect(page.locator('#book .now')).toHaveText('Holding A1'); expect(await page.evaluate(() => (window as any).journey.booth.left)).toBeGreaterThan(290)
  await page.evaluate(() => { const now = Date.now; Date.now = () => now() + 301_000 }); await expect(page.locator('#book .now')).toHaveText('No seats held')
})

test('it links to the code and the project page, and never calls it a live demo', async ({ page }) => {
  await page.goto('work/marquee.html'); for (const a of await page.getByRole('link', { name: 'Project page' }).all()) await expect(a).toHaveAttribute('href', 'https://vijayraghavan66.github.io/Ticketbooking-Engine/'); for (const a of await page.getByRole('link', { name: 'Code', exact: true }).all()) await expect(a).toHaveAttribute('href', 'https://github.com/vijayraghavan66/Ticketbooking-Engine')
  const t = await page.locator('main').textContent(); expect(t).not.toMatch(/live demo|production-ready/i); expect(t).toContain('The app itself is not hosted'); await expect(page.locator('main img')).toHaveCount(0)
})

test('it reads in full without WebGL', async ({ page }) => {
  await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, k: string, ...a: unknown[]) { return k.startsWith('webgl') ? null : (g as any).call(this, k, ...a) } as never })
  await page.goto('work/marquee.html'); await page.locator('html:is(.flat, .stills):not(.loading)').waitFor({ timeout: 15000 }); for (const h of await page.locator('.beat h2, .tale h2').all()) { await h.scrollIntoViewIfNeeded(); await expect(h).toBeVisible() } await expect(page.locator('main button:visible, main select:visible')).toHaveCount(0)
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })
  test('the page is all there', async ({ page }) => { await page.goto('work/marquee.html'); await expect(page.locator('#load')).toBeHidden(); await expect(page.locator('.points li')).toHaveCount(5); await expect(page.locator('.onward')).toBeVisible(); await expect(page.locator('main button:visible, main select:visible')).toHaveCount(0) })
})

test('with motion turned off every part has one still picture', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page); await page.evaluate(() => document.querySelector('[data-t="5"]')!.scrollIntoView({ block: 'center' })); await expect.poll(() => page.evaluate(() => (window as any).journey.t)).toBe(5); await page.getByLabel('Choose a seat from a list').selectOption('F7'); await expect(page.locator('#book .now')).toHaveText('Holding F7')
})

test('the project window on the home page leads into the theatre', async ({ page }) => {
  await page.goto('#work/marquee'); await page.locator('html.live:not(.loading, .playing)').waitFor({ timeout: 20000 }); const a = page.locator('#case .enter'); await expect(a).toBeVisible(); await expect(a).toHaveText('Enter the theatre'); await expect(a).toHaveAttribute('href', /work\/marquee\.html$/)
})
