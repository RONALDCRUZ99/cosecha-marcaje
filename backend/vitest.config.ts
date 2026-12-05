import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@compartido': fileURLToPath(new URL('../compartido/src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
  },
})
