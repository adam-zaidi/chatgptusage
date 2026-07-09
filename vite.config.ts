import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages serves from /chatgptusage/ — keep "/" for local dev
  base: process.env.GITHUB_PAGES ? '/chatgptusage/' : '/',
  plugins: [react()],
  server: {
    fs: {
      // dev-only: allow serving files from the parent folder so local test
      // fixtures (a real ChatGPT export) can be loaded via /@fs/
      allow: ['..'],
    },
  },
})
