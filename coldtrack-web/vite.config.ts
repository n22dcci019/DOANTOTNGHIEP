import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv, type ProxyOptions } from 'vite'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Keep generated cache owned by the Windows account running Vite.
// Workspace caches can belong to the sandbox account and deny deletion locally.
const checkoutKey = createHash('sha256').update(import.meta.dirname).digest('hex').slice(0, 12)

function tunnelProxy(mode: string): Record<string, ProxyOptions> {
  const env = loadEnv(mode, import.meta.dirname)
  const proxies: Record<string, ProxyOptions> = {}
  const services = [
    { paths: 'api', url: env.VITE_API_URL, ws: false },
    { paths: '(auth|rest|storage|realtime|functions)', url: env.VITE_SUPABASE_URL, ws: true },
  ]
  for (const { paths, url, ws } of services) {
    const target = url?.trim().replace(/\/+$/, '')
    if (!target || !/^https:\/\/[a-z0-9-]+\.ngrok-free\.(dev|app)$/i.test(target)) continue
    proxies['^/coldtrack-proxy/' + paths + '/'] = {
      target,
      ws,
      changeOrigin: true,
      headers: { 'ngrok-skip-browser-warning': 'true' },
      rewrite: path => path.replace(/^\/coldtrack-proxy/, ''),
    }
  }
  return proxies
}

export default defineConfig(({ mode }) => ({
  cacheDir: join(tmpdir(), 'coldtrack-vite', checkoutKey),
  server: {
    allowedHosts: ['.ngrok-free.dev', '.ngrok-free.app', '.ngrok.io'],
    proxy: {
      ...tunnelProxy(mode),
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
}))
