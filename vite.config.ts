import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig, type HtmlTagDescriptor, type Plugin } from 'vite'

const API = 'https://api.deadlock-api.com'
const ASSETS = 'https://assets-bucket.deadlock-api.com'

// The page may only run its own code and only talk to the Deadlock API. Inline styles are how Svelte sets sizes.
const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  `img-src 'self' ${ASSETS}`,
  `connect-src 'self' ${API} ${ASSETS}`,
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

/** Adds what depends on where the site is hosted: SITE_URL enables search and share tags, REPO_URL the repository links. */
function hosting(): Plugin {
  const site = process.env.SITE_URL?.replace(/\/*$/, '/')
  const repo = process.env.REPO_URL
  const meta = (key: string, name: string, content: string): HtmlTagDescriptor => ({ tag: 'meta', attrs: { [key]: name, content }, injectTo: 'head' })
  return {
    name: 'hosting',
    apply: 'build',
    transformIndexHtml(html, { path }) {
      const page = path.replace(/^\/(index\.html)?/, '')
      return {
        html: html
          .replace('<!--contact-->', repo ? `Questions or removal requests: <a href="${repo}/issues">open an issue on GitHub</a>.` : '')
          .replace('<!--repo-->', repo ? `<a href="${repo}">Source code on GitHub</a> <a href="${repo}/issues">Report a problem</a>` : ''),
        tags: [
          { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
          ...(site
            ? [
                { tag: 'link', attrs: { rel: 'canonical', href: site + page }, injectTo: 'head' as const },
                meta('property', 'og:url', site + page),
                meta('property', 'og:image', site + 'share.png'),
                meta('name', 'twitter:card', 'summary_large_image'),
              ]
            : []),
        ],
      }
    },
    generateBundle() {
      if (!site) return
      const urls = ['', 'privacy.html'].map((p) => `<url><loc>${site}${p}</loc></url>`).join('')
      const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap })
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\n\nSitemap: ${site}sitemap.xml\n` })
    },
  }
}

// Relative base so the build works from any static host or sub-path (e.g. GitHub Pages).
export default defineConfig({
  base: './',
  plugins: [svelte(), hosting()],
  build: { rolldownOptions: { input: ['index.html', 'privacy.html'] } },
})
