// Photographs every scene of the 3D for machines that cannot draw it. Run `npm run build` and `npm run preview` first, on a machine with a graphics card and Python with Pillow.
// node scripts/stills.mjs [page page ...] : home, or the slug of a project
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync } from 'node:fs'
import { chromium } from '@playwright/test'
const slugs = JSON.parse(readFileSync('content/projects.json', 'utf8')).map((p) => p.slug), pages = process.argv.length > 2 ? process.argv.slice(2) : ['home', ...slugs]
mkdirSync('public/still', { recursive: true })
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
await Promise.all([[1600, 900, 1, ''], [390, 844, 2, '-m']].map(async ([width, height, deviceScaleFactor, end]) => {
  const phone = !!end, c = await b.newContext({ viewport: { width, height }, deviceScaleFactor, isMobile: phone, hasTouch: phone })
  for (const name of pages) {
    const p = await c.newPage(); await p.goto(`http://localhost:4174/Portfolio/${name === 'home' ? '' : `work/${name}.html`}?debug`); await p.locator('html.live:not(.loading, .opening, .playing)').waitFor({ timeout: 60000 }); await p.waitForTimeout(1500)
    await p.addStyleTag({ content: 'html { scroll-behavior: auto !important; } body > *:not(#server) { visibility: hidden !important; } body > *:not(#server) * { visibility: hidden !important; }' })
    const keys = await p.evaluate(() => [...document.querySelectorAll('[data-pose], [data-t]')].map((e) => e.dataset.pose ?? e.dataset.t))
    for (const [i, key] of keys.entries()) {
      await p.evaluate((i) => { const r = document.querySelectorAll('[data-pose], [data-t]')[i].getBoundingClientRect(); scrollTo(0, i ? r.top + scrollY + (r.height - innerHeight) / 2 : 0) }, i); await p.waitForTimeout(2300)
      const png = `public/still/${name}-${key}${end}.png`; await p.screenshot({ path: png }); execFileSync('python3', ['-c', 'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").save(sys.argv[1][:-3] + "webp", quality=80, method=6)', png]); rmSync(png)
    }
    await p.close()
  }
}))
await b.close()
