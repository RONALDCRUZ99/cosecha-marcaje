import type { CapacitorConfig } from '@capacitor/cli'

/**
 * APK de campo: la misma web, empaquetada. Se compila con `npm run build:apk` (usa
 * `.env.apk`, que apunta al backend publicado) y luego `npx cap sync android`.
 * El build del APK corre en GitHub Actions (`.github/workflows/apk.yml`).
 */
const config: CapacitorConfig = {
  appId: 'com.rcruzh.picklog',
  appName: 'PickLog',
  webDir: 'dist',
  android: {
    // El backend de la demo es https; nada de tráfico sin cifrar.
    allowMixedContent: false,
  },
}

export default config
