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
  await page.goto('work/thozha.html'); await page.locator('html.flat:not(.loading)').waitFor({ timeout: 15000 }); for (const h of await page.locator('.beat h2, .tale h2').all()) { await h.scrollIntoViewIfNeeded(); await expect(h).toBeVisible() } await expect(page.locator('#take')).toBeHidden()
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
