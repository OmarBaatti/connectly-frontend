/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The dev and preview servers forward API calls to the Spring Boot backend, so the browser sees one origin.
// The Origin header is dropped on the way: the call is then plain server to server, which means the backend's
// strict CORS list (a protection for browsers) never blocks it, whatever port the page is served from.
const backend = process.env.VITE_BACKEND_URL ?? 'http://localhost:8080'

const forward = {
  target: backend,
  configure: (proxy: { on: (event: 'proxyReq', handler: (req: { removeHeader: (name: string) => void }) => void) => void }) =>
    proxy.on('proxyReq', (request) => request.removeHeader('origin')),
}

// The live socket is forwarded the same way: its upgrade request also loses the Origin header.
const socket = {
  target: backend,
  ws: true,
  configure: (proxy: { on: (event: 'proxyReqWs', handler: (req: { removeHeader: (name: string) => void }) => void) => void }) =>
    proxy.on('proxyReqWs', (request) => request.removeHeader('origin')),
}

const proxy = { '/api': forward, '/graphql': forward, '/uploads': forward, '/ws': socket }

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // MapLibre loads its worker from a file next to the main module; pre-bundling would break that path.
  optimizeDeps: { exclude: ['maplibre-gl'] },
  server: { proxy },
  preview: { proxy },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    globals: true,
  },
})
