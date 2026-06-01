import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const publicBase = process.env.VITE_PUBLIC_BASE_PATH || '/'
const base = publicBase.endsWith('/') ? publicBase : `${publicBase}/`

export default defineConfig({
  plugins: [react()],
  base,
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    watch: {
      ignored: ['**/System Volume Information/**', '**/$RECYCLE.BIN/**']
    },
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false
      },
      '/uploads': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false
      }
    }
  }
})
