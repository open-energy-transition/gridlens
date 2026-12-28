import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'
import fs from 'fs'
import path from 'path'
import crypto from 'crypto'

const TOOLS: { name: string }[] = JSON.parse(fs.readFileSync('src/data/tools.json', 'utf-8'))
const slug = (n: string) => n.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const PAGE_NAMES: Record<string, string> = {
  '/': "GridLens — which tools model the grid, who uses them, and for which decisions",
  '/organizations': 'Organizations · GridLens',
  '/projects': 'Projects & data · GridLens',
  '/about': 'About & methodology · GridLens',
  '/about/cite': 'Cite & media · GridLens',
  // Old address of the page above (router.ts MOVED_PAGES), still served with status 200.
  '/about/brand': 'Cite & media · GridLens',
  '/about/changelog': 'Changelog · GridLens',
  '/about/support': 'Support GridLens · GridLens',
  // Old address of the support page (router.ts MOVED_PAGES), still served with status 200.
  '/about/fund': 'Support GridLens · GridLens',
  '/about/contact': 'Contact · GridLens',
  '/about/legal': 'Legal & privacy · GridLens',
  ...Object.fromEntries(TOOLS.map((t) => [`/tools/${slug(t.name)}`, `${t.name} · GridLens`])),
  // Old address of a renamed tool (router.ts RENAMED_SLUGS), still served with status 200.
  '/tools/digsilent-powerfactory': 'PowerFactory · GridLens',
}


/**
 * The catalogue is not bundled into the JavaScript (it was 27 MB of it). It is split into two JSON files that the app
 * fetches: an index with every field the charts read, and the long texts (sources, quotes, notes, summaries…) that
 * only the project lists, Ask and the downloads need, fetched later. `virtual:catalogue` gives their URLs; in a build
 * they are content-hashed assets (cached for good), in dev they are served from memory.
 * Keep DETAIL_FIELDS in step with `src/lib/catalogueData.ts` (defaults for records without their details yet).
 */
const DETAIL_FIELDS = ['sources', 'notes', 'use_case', 'exact_snippet_or_quote', 'why_it_supports_the_claim', 'summary', 'source_link', 'official_website', 'dataset_origin', 'source_title', 'source_type', 'source_date', 'llm_search', 'llm_review']

function catalogueSplitPlugin(): Plugin {
  const ID = 'virtual:catalogue'
  const RESOLVED = '\0' + ID
  const file = path.resolve('src/data/catalogue.json')
  let split: { index: string; details: string; count: number } | null = null
  const make = () => {
    if (split) return split
    const all: Record<string, unknown>[] = JSON.parse(fs.readFileSync(file, 'utf-8'))
    const index = all.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !DETAIL_FIELDS.includes(k))))
    const details = all.map((r) => Object.fromEntries(DETAIL_FIELDS.filter((k) => k in r).map((k) => [k, r[k]])))
    split = { index: JSON.stringify(index), details: JSON.stringify(details), count: all.length }
    return split
  }
  const hash = (s: string) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 10)
  let serve = false
  return {
    name: 'catalogue-split',
    configResolved(c) { serve = c.command === 'serve' },
    resolveId(id) { return id === ID ? RESOLVED : null },
    load(id) {
      if (id !== RESOLVED) return null
      this.addWatchFile(file)
      const s = make()
      let indexUrl = '/__data/catalogue-index.json'
      let detailsUrl = '/__data/catalogue-details.json'
      if (!serve) {
        indexUrl = `/assets/catalogue-index-${hash(s.index)}.json`
        detailsUrl = `/assets/catalogue-details-${hash(s.details)}.json`
        this.emitFile({ type: 'asset', fileName: indexUrl.slice(1), source: s.index })
        this.emitFile({ type: 'asset', fileName: detailsUrl.slice(1), source: s.details })
      }
      return `export const INDEX_URL = ${JSON.stringify(indexUrl)};\nexport const DETAILS_URL = ${JSON.stringify(detailsUrl)};\nexport const COUNT = ${s.count};\n`
    },
    handleHotUpdate(ctx) { if (ctx.file === file) split = null },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = req.url?.match(/^\/__data\/catalogue-(index|details)\.json/)
        if (!m) return next()
        const s = make()
        res.setHeader('Content-Type', 'application/json')
        res.end(m[1] === 'index' ? s.index : s.details)
      })
    },
  }
}

// Each page gets its own index.html, so it is served with status 200.
const STATIC_ROUTES = Object.keys(PAGE_NAMES)

/**
 * The home page's first screen, rendered at build time (src/prerender.tsx through a throw-away Vite SSR server):
 * the headline, intro, Ask box and stats as HTML, plus the summary the hero reads before the index is in.
 * Browser globals the modules touch on import are stubbed for the render. Returns null if anything fails (the page
 * then simply renders on the client as before).
 */
async function prerenderHome(): Promise<{ html: string; summary: string } | null> {
  const g = globalThis as Record<string, unknown>
  const saved = { window: g.window, document: g.document }
  const noop = () => {}
  const storage = { getItem: () => null, setItem: noop, removeItem: noop }
  g.window = {
    location: { pathname: '/', search: '', hash: '', href: 'https://gridlens.org/', origin: 'https://gridlens.org' },
    sessionStorage: storage, localStorage: storage, history: { state: null, replaceState: noop, pushState: noop },
    addEventListener: noop, removeEventListener: noop, dispatchEvent: noop, matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop }),
    devicePixelRatio: 1, innerWidth: 390, innerHeight: 844, scrollY: 0,
  }
  g.document = {
    documentElement: { dataset: { theme: 'dark' }, style: { setProperty: noop } },
    addEventListener: noop, removeEventListener: noop, getElementById: () => null, querySelector: () => null,
  }
  const { createServer } = await import('vite')
  const server = await createServer({
    configFile: false, root: process.cwd(), logLevel: 'error', appType: 'custom',
    plugins: [react(), catalogueSplitPlugin()], server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  try {
    const mod = await server.ssrLoadModule('/src/prerender.tsx')
    const catalogue = JSON.parse(fs.readFileSync('src/data/catalogue.json', 'utf-8'))
    const summary = mod.summarize(catalogue)
    // React hoists image preload hints into the markup (the footer logo too): not wanted ahead of the data.
    const html = (mod.renderHome(summary) as string).replace(/<link rel="preload" as="image"[^>]*\/>/g, '')
    return { html, summary: JSON.stringify(summary).replace(/</g, '\\u003c') }
  } catch (e) {
    console.warn('prerender: skipped,', (e as Error).message)
    return null
  } finally {
    await server.close()
    g.window = saved.window
    g.document = saved.document
  }
}

function spaRoutesPlugin() {
  return {
    name: 'spa-routes',
    apply: 'build',
    async closeBundle() {
      const dist = path.resolve('dist')
      const indexSrc = path.join(dist, 'index.html')
      if (!fs.existsSync(indexSrc)) return

      const baseHtml = fs.readFileSync(indexSrc, 'utf-8')
      const home = await prerenderHome()

      for (const route of STATIC_ROUTES) {
        const routeDir = path.join(dist, route.replace(/^\//, '') || '')
        fs.mkdirSync(routeDir, { recursive: true })

        // Asset URLs are already absolute ("/assets/..."), so the copy works from nested paths.
        let html = baseHtml
        if (PAGE_NAMES[route]) {
          html = html.replace(
            /<title>.*?<\/title>/,
            `<title>${PAGE_NAMES[route]}</title>`
          ).replace(
            /<meta property="og:title" content=".*?" \/>/,
            `<meta property="og:title" content="${PAGE_NAMES[route]}" />`
          )
        }
        html = html.replace(
          /<meta property="og:url" content=".*?" \/>/,
          `<meta property="og:url" content="https://gridlens.org${route === '/' ? '/' : route}" />`
        )

        if (route === '/' && home) {
          // The summary and the first screen inline. No preload for the index: measured at 390 px on a slow link, it
          // took the bandwidth the JavaScript needs and drew the dot field 1.2 s later for charts 0.6 s earlier.
          html = html
            .replace('</head>', `  <script type="application/json" id="gl-summary">${home.summary}</script>\n  </head>`)
            .replace('<div id="root"></div>', `<div id="root">${home.html}</div>`)
        }
        fs.writeFileSync(path.join(routeDir, 'index.html'), html)
      }

      // GitHub Pages serves 404.html for any other path; the app then shows the overview.
      fs.writeFileSync(path.join(dist, '404.html'), baseHtml)
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), catalogueSplitPlugin(), spaRoutesPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
  base: '/',
})
