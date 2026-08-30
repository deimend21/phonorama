import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { defineConfig } from 'vite'
import { phonoramaLanPlugin } from './vite/phonoramaLanPlugin.ts'

export default defineConfig({
  plugins: [react(), basicSsl(), phonoramaLanPlugin()],
  server: {
    host: '0.0.0.0',
    port: 43127,
    strictPort: true,
    // basicSsl enables HTTPS so iPhone Safari is a secure context for gyro
  },
  preview: {
    host: '0.0.0.0',
    port: 43127,
    strictPort: true,
  },
})
