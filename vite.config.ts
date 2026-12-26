import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

type Project = { slug: string; world?: string; sample?: boolean; title: string; summary: string; year: string; tech: string[]; problem: string; contribution: string; points: string[]; links: { label: string; url: string }[]; image?: string; imageAlt?: string; fullTitle?: string; cardTech?: string[] }
const root = import.meta.dirname, at = (p: string) => resolve(root, p)
const projects: Project[] = JSON.parse(readFileSync(at('content/projects.json'), 'utf8'))
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
const tag = (p: Project) => (p.sample ? '<span class="tag">Sample</span>' : '')

const cards = projects.map((p, i) => `
          <li><a class="bay" data-bay="${i}" href="%BASE_URL%work/${p.slug}.html"><h3>${esc(p.title)}</h3><span>${tag(p)}${esc((p.cardTech ?? p.tech).join(', '))}</span></a></li>`).join('')
if (projects.length > 6) throw new Error('The server has six drive bays: list at most six projects in content/projects.json')
const resume = projects.map((p) => `<h3>${esc(p.fullTitle ?? p.title)} ${tag(p)}<span class="year">${esc(p.year)}</span></h3><p>${esc(p.summary)} ${esc(p.tech.join(', '))}.${p.links.map((l) => ` <a href="${esc(l.url)}">${esc(l.label)}</a>`).join('')}</p>`).join('\n')

// Project pages are written from content/projects.json every time Vite starts. Edit the JSON, not work/.
const shell = readFileSync(at('src/project.template.html'), 'utf8')
rmSync(at('work'), { recursive: true, force: true }); mkdirSync(at('work'), { recursive: true })
projects.forEach((p, i) => {
  const next = projects[(i + 1) % projects.length]
  const v: Record<string, string> = {
    slug: p.slug, title: esc(p.title), fullTitle: esc(p.fullTitle ?? p.title), summary: esc(p.summary), year: esc(p.year), index: String(i), tag: tag(p), problem: esc(p.problem), contribution: esc(p.contribution),
    tech: esc(p.tech.join(', ')), long: String(Math.max(5, p.title.length * 0.53)), points: p.points.map((t) => `<li>${esc(t)}</li>`).join(''),
    links: p.links.length ? `<p class="links">${p.links.map((l) => `<a href="${esc(l.url)}">${esc(l.label)}</a>`).join('')}</p>` : '',
    image: p.image ? `<img class="shot" src="/${p.image}" alt="${esc(p.imageAlt ?? '')}" loading="lazy" />` : '',
    nextSlug: next.slug, nextTitle: esc(next.title), robots: p.sample ? '<meta name="robots" content="noindex" />' : '',
  }
  const own = at(`src/${p.slug}/page.html`), page = existsSync(own) ? readFileSync(own, 'utf8') : shell /* a project can have a page of its own */
  writeFileSync(at(`work/${p.slug}.html`), page.replace(/\{\{(\w+)\}\}/g, (_, k) => v[k]))
})

// The site is served from a repository subpath on GitHub Pages.
export default defineConfig({
  base: '/Portfolio/',
  plugins: [{
    name: 'projects',
    configureServer(server) { const f = [at('content/projects.json'), at('src/project.template.html'), at('src/thozha/page.html'), at('src/last-saved/page.html'), at('src/marquee/page.html')]; server.watcher.add(f); server.watcher.on('change', (c) => { if (f.includes(c)) void server.restart() }) },
    transformIndexHtml: { order: 'pre', handler: (html) => html.replace('<!-- projects -->', cards.replaceAll('%BASE_URL%', '/Portfolio/')).replace('<!-- resume-projects -->', resume) },
  }, {
    // The 3D code is asked for with the page itself, not only once the first script has run.
    name: 'preload-3d',
    transformIndexHtml: { order: 'post', handler: (html, { bundle, filename }) => { const f = Object.values(bundle ?? {}).find((c) => c.type === 'chunk' && c.name === (html.match(/data-film="(\w+)"/)?.[1] ?? 'stage')); return f && !filename.endsWith('resume.html') ? html.replace('</title>', `</title>\n    <link rel="modulepreload" crossorigin href="/Portfolio/${f.fileName}" />`) : html } },
  }],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    rollupOptions: { input: { main: at('index.html'), resume: at('resume.html'), lost: at('404.html'), ...Object.fromEntries(projects.map((p) => [p.slug, at(`work/${p.slug}.html`)])) } },
  },
})
