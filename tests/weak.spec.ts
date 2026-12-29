import { expect, test, type Page } from '@playwright/test'

// What a visitor gets on a machine that is not up to the 3D. Every page has its own way of loading, so every page is tried.
const PAGES = ['', 'work/thozha.html', 'work/last-saved.html', 'work/marquee.html', 'work/papertrade.html']
const pictured = async (page: Page) => {
  await page.locator('html.stills:not(.loading, .opening)').waitFor({ timeout: 12000 }); await expect(page.locator('h1')).toBeVisible(); await expect(page.locator('#server')).toBeHidden()
  const on = page.locator('#stills img.on'); await expect(on).toHaveCount(1); await expect.poll(() => on.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(300); return (await on.getAttribute('src'))!
}
const noGL = () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, k: string, ...a: unknown[]) { return k.startsWith('webgl') ? null : (g as any).call(this, k, ...a) } as never }

for (const at of PAGES) test(`without 3D ${at || 'the home page'} opens with pictures of every scene`, async ({ page }) => {
  const lost: string[] = []; page.on('response', (r) => r.status() >= 400 && lost.push(r.url())); await page.addInitScript(noGL); await page.goto(at); const first = await pictured(page)
  const parts = page.locator('[data-pose], [data-t]'), n = await parts.count(); for (let i = 0; i < n; i++) { await parts.nth(i).evaluate((e) => { document.documentElement.style.scrollBehavior = 'auto'; const r = e.getBoundingClientRect(); scrollTo(0, r.top + scrollY + (r.height - innerHeight) / 2) }); await page.waitForTimeout(60) }
  expect(lost).toEqual([]); if (n > 1) expect(await pictured(page)).not.toBe(first)
})

test('a machine that draws with its processor does not wait for the 3D', async ({ page }) => {
  await page.addInitScript(() => { const g = WebGL2RenderingContext.prototype.getParameter; WebGL2RenderingContext.prototype.getParameter = function (k) { return k === 0x9246 ? 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)' : g.call(this, k) } })
  for (const at of ['', 'work/thozha.html', 'work/marquee.html']) { await page.goto(at); await pictured(page) }
})

test('a machine that is far too slow is noticed before the long preparation', async ({ page }) => {
  await page.addInitScript(() => { const g = WebGL2RenderingContext.prototype.readPixels; WebGL2RenderingContext.prototype.readPixels = function (this: WebGL2RenderingContext, ...a: any[]) { const s = performance.now(); while (performance.now() - s < 400); return (g as any).apply(this, a) } as never })
  for (const at of ['', 'work/last-saved.html']) { await page.goto(at); await pictured(page) }
})

test('when the graphics card goes away, the pictures take over', async ({ page }) => {
  for (const at of ['', 'work/marquee.html']) {
    await page.goto(at); await page.locator('html.live:not(.loading, .opening, .playing)').waitFor({ timeout: 25000 })
    await page.evaluate(() => (document.querySelector('#server') as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext()); await pictured(page)
  }
})

test('without 3D and without the pictures the words are still there', async ({ page }) => {
  await page.addInitScript(noGL); await page.route('**/still/**', (r) => r.abort()); for (const at of ['', 'work/marquee.html']) { await page.goto(at); await page.locator('html.flat:not(.loading, .opening)').waitFor(); await expect(page.locator('h1')).toBeVisible(); await expect(page.locator('#stills')).toHaveCount(0) }
})

test('the loading screen leaves even if the code never arrives', async ({ page }) => {
  await page.clock.install(); await page.route('**/assets/*.js', (r) => r.abort()); for (const at of ['', 'work/thozha.html', 'work/last-saved.html', 'work/marquee.html']) { await page.goto(at, { waitUntil: 'domcontentloaded' }); await page.clock.runFor(21_000); await expect(page.locator('#load')).toBeHidden(); await expect(page.locator('h1')).toBeVisible() }
})

test('a phone that rejects a shader gets the pictures, not a black screen', async ({ page }) => {
  await page.addInitScript(() => { const P = WebGL2RenderingContext.prototype, g = P.shaderSource; P.shaderSource = function (s, code) { g.call(this, s, code + '\nbroken') } })
  for (const at of ['', 'work/thozha.html', 'work/last-saved.html', 'work/marquee.html']) { await page.goto(at); await pictured(page) }
})

test('a slow load shows a picture until the 3D arrives', async ({ page }) => {
  test.setTimeout(90_000)
  await page.route(/\/assets\/(stage|journey)-.*\.js$/, async (r) => { await new Promise((z) => setTimeout(z, 22000)); await r.continue() })
  for (const at of ['', 'work/thozha.html']) {
    await page.goto(at, { waitUntil: 'domcontentloaded' }); await expect(page.locator('#meanwhile')).toBeVisible({ timeout: 12000 })
    await expect.poll(() => page.locator('#meanwhile').evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(300)
    await page.locator('html.live').waitFor({ timeout: 40000 }); await expect(page.locator('#meanwhile')).toBeHidden()
  }
})
