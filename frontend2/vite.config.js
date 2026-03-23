import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3001,
    host: true,
    proxy: {
      '/api': {
        target: 'http://172.18.7.24:8989',
        changeOrigin: true,
        secure: false
      }
    }
  }
})
