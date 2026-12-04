import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// In development the browser only talks to Vite; /api is forwarded to the ASP.NET API, so no CORS is needed.
// In Docker, nginx does the same forwarding (see nginx.conf).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: process.env.API_URL ?? 'http://localhost:5080', changeOrigin: true },
    },
  },
})
