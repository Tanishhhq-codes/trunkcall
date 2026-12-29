import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { parse } from 'postcss'
import { build, defineConfig, type Plugin, type Rolldown } from 'vite'

/** Astryx ships the styles of all its components, each as a small class such as .x1f4wvdr. A class that no script names can never be on the page, so its rules are left out.
 *  The scripts are built once beforehand to see what they name. The styles are cut before Vite names the file after what is in it: browsers keep it for a year. */
const trimAstryx = (): Plugin => ({
  name: 'trim-astryx', apply: 'build', enforce: 'pre',
  async transform(css, id) {
    if (!/\/src\/globals\.css$/.test(id)) return
    const noStyles: Plugin = { name: 'no-styles', enforce: 'pre', load: (file) => (/\.css$/.test(file) ? '' : undefined) }
    const { output } = (await build({ configFile: false, logLevel: 'error', plugins: [noStyles, react()], build: { write: false, rolldownOptions: { input: 'src/main.tsx' } } })) as Rolldown.RolldownOutput
    const classes = (text: string) => text.match(/\bx[0-9a-z]+/g) ?? []
    const named = new Set(output.flatMap((f) => (f.type === 'chunk' ? classes(f.code) : f.fileName.endsWith('.js') ? classes(String(f.source)) : [])))
    const unused = new Set(classes(readFileSync('node_modules/@astryxdesign/core/dist/astryx.css', 'utf8')).filter((c) => !named.has(c)))
    const sheet = parse(css)
    sheet.walkRules((rule) => void (rule.selectors.every((s) => classes(s).some((c) => unused.has(c))) && rule.remove()))
    return { code: sheet.toString(), map: null }
  },
})

export default defineConfig({
  plugins: [react(), tailwindcss(), trimAstryx()],
  // A few files, not dozens: the libraries the first screen needs, which seldom change and so stay cached, its own code, and what the other pages share.
  build: { rolldownOptions: { output: { codeSplitting: { groups: [
    { name: 'libraries', tags: ['$initial'], test: /node_modules/, priority: 3 },
    { name: 'start', tags: ['$initial'], priority: 2 },
    { name: 'more', minShareCount: 2, priority: 1 },
  ] } } } },
  server: { port: 5180, proxy: { '/api': 'http://localhost:8790', '/mcp': 'http://localhost:8790', '/oauth': 'http://localhost:8790', '/.well-known': 'http://localhost:8790' } },
})
