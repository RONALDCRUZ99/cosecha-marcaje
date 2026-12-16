import './estilos/base.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'
import { configurarIntent } from './lector/intentNativo'

const app = createApp(App)

app.use(createPinia())
app.use(router)

// Se monta cuando la primera ruta está lista: hasta entonces se ve la pantalla de arranque
// de index.html, nunca una página vacía (importa con señal débil en el campo).
router.isReady().then(() => app.mount('#app'))

// En el APK: escuchar las lecturas por intent de la PDA, si el equipo lo tiene activado.
void configurarIntent()
