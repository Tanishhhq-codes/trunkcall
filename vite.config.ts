import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // A few files, not dozens: the libraries the first screen needs, which seldom change and so stay cached, its own code, and what the other pages share.
  build: { rolldownOptions: { output: { codeSplitting: { groups: [
    { name: 'libraries', tags: ['$initial'], test: /node_modules/, priority: 3 },
    { name: 'start', tags: ['$initial'], priority: 2 },
    { name: 'more', minShareCount: 2, priority: 1 },
  ] } } } },
  server: { port: 5180, proxy: { '/api': 'http://localhost:8790', '/mcp': 'http://localhost:8790', '/oauth': 'http://localhost:8790', '/.well-known': 'http://localhost:8790' } },
})
