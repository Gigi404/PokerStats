import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Developer preview of the puzzle answer from fixtures (preview/index.html),
// built apart from the app: no PWA, relative base, its own output folder
// (dist-preview, gitignored). The root stays the project so Tailwind scans
// src/ as it does for the app. Never deployed: the Pages workflow builds the
// default config only. Open dist-preview/preview/index.html?case=<fixture>.
export default defineConfig({
  root: 'preview',
  base: './',
  define: { __APP_VERSION__: JSON.stringify('preview') },
  plugins: [react(), tailwindcss()],
  build: { outDir: '../dist-preview', emptyOutDir: true },
})
