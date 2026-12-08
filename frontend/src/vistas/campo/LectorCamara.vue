<script setup lang="ts">
/**
 * Cámara del celular como lector: se abre en la misma pantalla (sin ventana emergente), lee
 * de forma continua y cada código pasa al mismo motor que el escáner.
 */
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { CameraOff, X } from 'lucide-vue-next'
import { iniciarCamara } from '@/lector/camara'

const emit = defineEmits<{ leer: [texto: string]; cerrar: [] }>()

const video = ref<HTMLVideoElement | null>(null)
const estado = ref<'iniciando' | 'leyendo' | 'error'>('iniciando')
const error = ref('')
let detener: (() => void) | undefined

onMounted(async () => {
  if (!video.value) return
  try {
    detener = await iniciarCamara(video.value, (texto) => emit('leer', texto))
    estado.value = 'leyendo'
  } catch (e) {
    estado.value = 'error'
    const nombre = (e as { name?: string }).name
    error.value =
      nombre === 'NotAllowedError'
        ? 'No hay permiso para usar la cámara. Actívelo en el navegador o use el escáner del equipo.'
        : nombre === 'NotFoundError'
          ? 'Este equipo no tiene cámara. Use el escáner o ingrese el código a mano.'
          : 'No se pudo abrir la cámara. Use el escáner o ingrese el código a mano.'
  }
})

onBeforeUnmount(() => detener?.())
</script>

<template>
  <section class="camara" aria-label="Lector con cámara">
    <div class="visor">
      <video ref="video" muted playsinline aria-hidden="true" />
      <span v-if="estado === 'leyendo'" class="mira" aria-hidden="true" />
      <p v-if="estado === 'iniciando'" class="estado">Abriendo la cámara…</p>
      <p v-else-if="estado === 'error'" class="estado estado--error" role="alert">
        <CameraOff aria-hidden="true" />
        <span>{{ error }}</span>
      </p>
    </div>
    <div class="pie">
      <p>
        {{
          estado === 'leyendo'
            ? 'Apunte al código: cada lectura se confirma abajo.'
            : 'La cámara lee códigos QR y de barras.'
        }}
      </p>
      <button type="button" class="cerrar" @click="emit('cerrar')">
        <X aria-hidden="true" />
        <span>Cerrar cámara</span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.camara {
  overflow: hidden;
  border: 1px solid var(--borde);
  border-radius: var(--radio-l);
  background: var(--superficie);
}

.visor {
  position: relative;
  aspect-ratio: 4 / 3;
  background: var(--texto);
}

video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* Marco de apuntado: solo el contorno, sin oscurecer la imagen. */
.mira {
  position: absolute;
  inset: 18% 22%;
  border: 3px solid var(--texto-inverso);
  border-radius: var(--radio-m);
}

.estado {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--e-2);
  padding: var(--e-5);
  color: var(--texto-inverso);
  font-weight: 700;
  text-align: center;
}

.estado--error {
  background: var(--rechazo-fondo);
  color: var(--rechazo);
}

.estado svg {
  width: 24px;
  height: 24px;
  flex: none;
}

.pie {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--e-2) var(--e-3);
  padding: var(--e-3) var(--e-4);
}

.pie p {
  flex: 1 1 12rem;
  color: var(--texto-2);
  font-size: var(--t-s);
  font-weight: 700;
}

.cerrar {
  display: inline-flex;
  align-items: center;
  gap: var(--e-2);
  min-height: var(--toque-min);
  padding: 0 var(--e-4);
  border: 1px solid var(--borde-campo);
  border-radius: var(--radio-pildora);
  background: var(--superficie);
  color: var(--texto);
  font: inherit;
  font-weight: 800;
  cursor: pointer;
}

.cerrar:focus-visible {
  outline: 2px solid var(--accion);
  outline-offset: 2px;
}

.cerrar svg {
  width: 20px;
  height: 20px;
}
</style>
