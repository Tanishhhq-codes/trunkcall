/** Turns the finished build into the folder Vercel serves: the pages as plain files, and the Express API as one function. Run by npm run build:vercel. */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { build } from 'vite'

const out = '.vercel/output', fn = `${out}/functions/api.func`
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
const site = (process.env.PUBLIC_URL?.trim() || (host ? `https://${host}` : 'http://localhost')).replace(/\/+$/, '')
rmSync(out, { recursive: true, force: true })
mkdirSync(fn, { recursive: true })
cpSync('dist', `${out}/static`, { recursive: true })
writeFileSync(`${out}/static/index.html`, readFileSync('dist/index.html', 'utf8').replaceAll('__SITE__', site))
writeFileSync(`${out}/static/robots.txt`, `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${site}/sitemap.xml\n`)
writeFileSync(`${out}/static/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${site}/</loc></url></urlset>\n`)

await build({ configFile: false, publicDir: false, logLevel: 'warn', ssr: { noExternal: true, target: 'node' }, build: { ssr: 'server/index.ts', outDir: fn, emptyOutDir: true, target: 'node22', rollupOptions: { output: { entryFileNames: 'index.mjs', format: 'es' } } } })
writeFileSync(`${fn}/.vc-config.json`, JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, supportsResponseStreaming: true, maxDuration: 60 }))
// The same headers server/index.ts sends when it serves the pages itself.
const headers = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'DENY', 'Permissions-Policy': 'microphone=(self), camera=(), geolocation=(self)',
  'Content-Security-Policy': "default-src 'self'; media-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
}
writeFileSync(`${out}/config.json`, JSON.stringify({ version: 3, routes: [
  { src: '/(.*)', headers, continue: true },
  { src: '/assets/(.*)', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
  { src: '/(?:api|mcp|oauth)(?:/.*)?', dest: '/api' },
  { src: '/\\.well-known/oauth-.*', dest: '/api' },
  { handle: 'filesystem' },
] }, null, 2))
console.log(`Ready for Vercel at ${site}`)
