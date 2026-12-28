import { expect, test, type Page } from '@playwright/test'

const open = async (page: Page) => { await page.goto('work/last-saved.html?debug'); await page.locator('html.live:not(.loading, .opening)').waitFor({ timeout: 20000 }) }
/** Scrolls to a moment of the film and waits for it to arrive. */
const go = async (page: Page, t: number) => {
  await page.evaluate((t) => { document.documentElement.style.scrollBehavior = 'auto'; const m = (window as any).journey.marks; let i = 0; while (i < m.length - 2 && t > m[i + 1].t) i++; scrollTo(0, m[i].y + ((t - m[i].t) / (m[i + 1].t - m[i].t)) * (m[i + 1].y - m[i].y)) }, t)
  await expect.poll(() => page.evaluate((t) => Math.abs((window as any).journey.t - t) < 0.02, t), { timeout: 12000 }).toBe(true)
}
const PARTS = [[1, '11 December, 00:05', 'Pier 9 burns'], [2, '18 December', 'Then the reporter is gone'], [3, '24 December, 23:12', 'Her laptop is still on'], [4, '19 December, 02:14', 'Someone was here first'], [5, '', 'A whole desktop, made by hand'], [6, '', 'Every window can hide something'], [7, '', 'Four questions'], [8, '', 'Now it’s your case']] as const

test('scrolling goes from the fire to the laptop, and into it', async ({ page }) => {
  const bad: string[] = []; page.on('pageerror', (e) => bad.push(e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && bad.push(m.text())); page.on('response', (r) => r.status() >= 400 && bad.push(r.url()))
  await open(page)
  for (const [t, when, title] of PARTS) {
    await go(page, t); await expect(page.locator('.status')).toHaveText(when); const h = page.getByRole('heading', { name: title, exact: true }); await expect(h).toBeInViewport(); expect(await h.evaluate((e) => Number(getComputedStyle(e.closest('.beat > div')!).opacity))).toBeGreaterThan(0.9)
    const [top, low, tall] = await h.evaluate((e) => { const r = e.closest('.in')!.getBoundingClientRect(); return [r.top, r.bottom, innerHeight] }); expect(top).toBeGreaterThan(50); expect(low).toBeLessThanOrEqual(tall)
  }
  expect(bad).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test('the four questions can be found with the buttons alone', async ({ page }) => {
  await open(page); await go(page, 7); const now = page.locator('#board .now'); await expect(now).toHaveText('0 of 4 found')
  for (const [i, name] of ['Who set the fire?', 'Who paid for it?', 'Who sold Mara out?', 'Where is she now?'].entries()) { await page.locator(`[data-ask="${i}"]`).press('Enter'); await expect(page.locator(`[data-ask="${i}"]`)).toHaveText(name) }
  await expect(now).toHaveText('All four found. The answers are in the game.')
})

test('the torch follows a pointer or a tap', async ({ page, isMobile }) => {
  await open(page); await go(page, 7); const aim = () => page.evaluate(() => (window as any).journey.flat.aim.x), { width: w, height: h } = page.viewportSize()!
  const at = async (x: number) => (isMobile ? page.touchscreen.tap(w * x, h * 0.3) : page.mouse.move(w * x, h * 0.3)); await at(0.4); await expect.poll(aim).toBeLessThan(-0.1); await at(0.9); await expect.poll(aim).toBeGreaterThan(0.5)
})

test('the desktop comes apart, and its windows can be moved', async ({ page, isMobile }) => {
  await open(page); await go(page, 5); await page.getByRole('button', { name: 'Put it back together' }).click(); await expect(page.getByRole('button', { name: 'Take it apart' })).toBeVisible(); await expect.poll(() => page.evaluate(() => (window as any).journey.screen.slabs[4].g.position.z)).toBeLessThan(0.12); await page.getByRole('button', { name: 'Take it apart' }).click()
  if (isMobile) return // windows are moved with a mouse
  await go(page, 6); await page.waitForTimeout(600); const to = () => page.evaluate(() => (window as any).journey.screen.slabs[6].to.x); await page.mouse.move(850, 130); await page.mouse.down(); await page.mouse.move(650, 330, { steps: 8 }); await page.mouse.up(); const x = await to(); expect(x).toBeLessThan(-1); await page.mouse.move(900, 300); expect(await to()).toBe(x)
})

test('it leads to the real game and gives no answer away', async ({ page }) => {
  await page.goto('work/last-saved.html'); await expect(page.locator('#play a')).toHaveAttribute('href', 'https://vijayraghavan66.github.io/DetectiveGame/'); await expect(page.locator('.links a')).toHaveAttribute('href', 'https://github.com/vijayraghavan66/DetectiveGame')
  expect(await page.locator('body').innerHTML()).not.toMatch(/hale|cole|okafor|skerry|gannet|23:47|LNT/i)
})

test('it reads in full without WebGL', async ({ page }) => {
  await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, k: string, ...a: unknown[]) { return k.startsWith('webgl') ? null : (g as any).call(this, k, ...a) } as never })
  await page.goto('work/last-saved.html'); await page.locator('html:is(.flat, .stills):not(.loading)').waitFor({ timeout: 15000 }); for (const h of await page.locator('.beat h2, .tale h2').all()) { await h.scrollIntoViewIfNeeded(); await expect(h).toBeVisible() } await page.locator('#board').evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); /* a part fades once it has scrolled past */ await expect(page.locator('.asked')).toBeVisible(); await expect(page.locator('#apart')).toBeHidden()
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })
  test('the page is all there', async ({ page }) => { await page.goto('work/last-saved.html'); await expect(page.locator('#load')).toBeHidden(); await expect(page.locator('.asked')).toBeVisible(); await expect(page.locator('.onward')).toBeVisible(); await expect(page.getByRole('button')).toHaveCount(0) })
})

test('with motion turned off every part has one still picture', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page); await page.evaluate(() => document.querySelector('[data-t="7"]')!.scrollIntoView({ block: 'center' })); await expect.poll(() => page.evaluate(() => (window as any).journey.t)).toBe(7.2); await page.locator('[data-ask="1"]').click(); await expect(page.locator('#board .now')).toHaveText('1 of 4 found')
})

test('the project window on the home page leads into the case', async ({ page }) => {
  await page.goto('#work/last-saved'); await page.locator('html.live:not(.loading, .playing)').waitFor({ timeout: 20000 }); const a = page.locator('#case .enter'); await expect(a).toBeVisible(); await expect(a).toHaveText('Open the case'); await expect(a).toHaveAttribute('href', /work\/last-saved\.html$/)
})
