import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Keep generated cache owned by the Windows account running Vite.
// Workspace caches can belong to the sandbox account and deny deletion locally.
const checkoutKey = createHash('sha256').update(import.meta.dirname).digest('hex').slice(0, 12)

// https://vite.dev/config/
export default defineConfig({
  cacheDir: join(tmpdir(), 'coldtrack-vite', checkoutKey),
  server: {
    allowedHosts: ['.ngrok-free.dev', '.ngrok-free.app', '.ngrok.io'],
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true,
      },
      '/auth': {
        target: 'http://127.0.0.1:54321',
        changeOrigin: true,
      },
      '/rest': {
        target: 'http://127.0.0.1:54321',
        changeOrigin: true,
      },
      '/realtime': {
        target: 'http://127.0.0.1:54321',
        changeOrigin: true,
        ws: true,
      },
      '/storage': {
        target: 'http://127.0.0.1:54321',
        changeOrigin: true,
      },
    },
  },
  plugins: [
    tailwindcss(),
    react(),
  ],
})
