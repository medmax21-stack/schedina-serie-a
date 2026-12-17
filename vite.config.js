import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'TotoAmici Serie A',
        short_name: 'TotoAmici',
        description: 'Schedina Serie A tra amici',
        theme_color: '#0f172a',
        background_color: '#0f172a',
        display: 'standalone',
        icons: [
          {
            src: 'https://flaticon.com',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      }
    })
  ]
})
