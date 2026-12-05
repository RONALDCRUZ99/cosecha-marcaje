import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

const compartido = fileURLToPath(new URL('../compartido/src', import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), vueDevTools()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@compartido': compartido,
    },
  },
  server: {
    // El dominio compartido vive fuera de frontend/: permitir servirlo en desarrollo.
    fs: { allow: ['.', compartido] },
  },
})
