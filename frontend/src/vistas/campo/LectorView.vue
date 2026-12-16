<script setup lang="ts">
/**
 * Lector de este equipo: qué fuentes de lectura usa (escáner tipo teclado, cámara, intent de
 * Android), sonido y vibración. Se guarda en el equipo. Incluye una prueba en vivo para
 * comprobar el escáner de una PDA o un lector USB/Bluetooth sin registrar nada.
 */
import { ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowLeft, CircleCheck, ScanLine } from 'lucide-vue-next'
import { avisar } from '@/lector/aviso'
import { camaraDisponible } from '@/lector/camara'
import { configurarIntent, enApk } from '@/lector/intentNativo'
import {
  guardarConfigLector,
  leerConfigLector,
  useLectorCodigos,
  type FuenteLectura,
} from '@/lector/lectorCodigos'
import '@/estilos/campo.css'

const config = ref(leerConfigLector())
const prueba = ref<{ texto: string; fuente: FuenteLectura } | null>(null)

const intentActivo = ref(false)
watch(
  config,
  async (c) => {
    guardarConfigLector(c)
    // En el APK, el receptor del intent se vuelve a registrar con la acción y la clave nuevas.
    intentActivo.value = await configurarIntent(c)
  },
  { deep: true, immediate: true },
)

useLectorCodigos(
  (texto, fuente) => {
    prueba.value = { texto, fuente }
    avisar('jaba', config.value)
  },
  () => config.value,
)

const FUENTE: Record<FuenteLectura, string> = {
  teclado: 'escáner tipo teclado',
  intent: 'intent de Android',
  camara: 'cámara',
  manual: 'a mano',
  simulador: 'simulador',
}
</script>

<template>
  <div class="pantalla">
    <header class="pantalla-cabecera cabecera-con-volver">
      <RouterLink :to="{ name: 'resumen' }" class="volver" aria-label="Volver al resumen">
        <ArrowLeft aria-hidden="true" />
      </RouterLink>
      <div>
        <h1>Lector de este equipo</h1>
        <p>Celular, PDA o escáner de cualquier marca. Se guarda solo en este equipo.</p>
      </div>
    </header>

    <section class="tarjeta-campo probar" aria-labelledby="probar-titulo">
      <h2 id="probar-titulo">Probar el escáner</h2>
      <p class="nota-campo">
        Lea cualquier código con el gatillo de la PDA o el lector USB/Bluetooth. Aquí no se registra
        nada.
      </p>
      <p v-if="prueba" class="aviso-campo aviso-campo--ok" role="status">
        <CircleCheck aria-hidden="true" />
        <span>
          Leído por {{ FUENTE[prueba.fuente] }}: <span class="mono">{{ prueba.texto }}</span>
        </span>
      </p>
      <p v-else class="aviso-campo aviso-campo--info">
        <ScanLine aria-hidden="true" />
        <span>Esperando una lectura…</span>
      </p>
    </section>

    <section class="tarjeta-campo opciones" aria-labelledby="fuentes-titulo">
      <h2 id="fuentes-titulo">Fuentes de lectura</h2>
      <label class="interruptor">
        <span>
          <strong>Escáner tipo teclado</strong>
          <span class="nota-campo">
            PDAs y lectores USB/Bluetooth que escriben el código y Enter. Se reconoce por la
            velocidad, así que no se confunde con alguien escribiendo.
          </span>
        </span>
        <input v-model="config.teclado" type="checkbox" role="switch" />
      </label>
      <label class="interruptor">
        <span>
          <strong>Cámara</strong>
          <span class="nota-campo">
            {{
              camaraDisponible()
                ? 'Lee QR y códigos de barras con la cámara trasera.'
                : 'Este navegador no da acceso a la cámara.'
            }}
          </span>
        </span>
        <input v-model="config.camara" type="checkbox" role="switch" />
      </label>
      <label class="interruptor">
        <span>
          <strong>Intent de Android (APK)</strong>
          <span class="nota-campo">
            PDAs con escáner integrado que envían la lectura como intent. Acción y clave se
            configuran según el equipo; no dependen de la marca.
          </span>
        </span>
        <input v-model="config.intent.activo" type="checkbox" role="switch" />
      </label>
      <div v-if="config.intent.activo" class="intent">
        <label class="campo-control">
          Acción del intent
          <input v-model.trim="config.intent.accion" class="mono" autocomplete="off" />
        </label>
        <label class="campo-control">
          Clave del dato
          <input v-model.trim="config.intent.extra" class="mono" autocomplete="off" />
        </label>
        <p class="nota-campo">
          {{
            !enApk()
              ? 'Solo en el APK: el navegador no recibe intents.'
              : intentActivo
                ? 'Escuchando este intent en el equipo.'
                : 'Escriba la acción del intent para empezar a escuchar.'
          }}
        </p>
      </div>
    </section>

    <section class="tarjeta-campo opciones" aria-labelledby="avisos-titulo">
      <h2 id="avisos-titulo">Aviso de cada lectura</h2>
      <label class="interruptor">
        <span>
          <strong>Sonido</strong>
          <span class="nota-campo">Un tono distinto para sumó, repetida y rechazada.</span>
        </span>
        <input v-model="config.sonido" type="checkbox" role="switch" />
      </label>
      <label class="interruptor">
        <span>
          <strong>Vibración</strong>
          <span class="nota-campo">Se siente con guantes o con el equipo en el bolsillo.</span>
        </span>
        <input v-model="config.vibracion" type="checkbox" role="switch" />
      </label>
    </section>
  </div>
</template>

<style scoped>
.cabecera-con-volver {
  display: flex;
  align-items: flex-start;
  gap: var(--e-3);
}

.volver {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--toque-min);
  height: var(--toque-min);
  border: 1px solid var(--borde-campo);
  border-radius: var(--radio-pildora);
  background: var(--superficie);
  color: var(--texto);
}

.volver svg {
  width: 22px;
  height: 22px;
}

.volver:focus-visible {
  outline: 3px solid var(--accion);
  outline-offset: 2px;
}

.probar,
.opciones {
  display: grid;
  gap: var(--e-3);
}

.interruptor {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--e-4);
  min-height: var(--toque);
  padding-top: var(--e-3);
  border-top: 1px solid var(--borde);
  cursor: pointer;
}

.interruptor > span {
  display: grid;
  gap: 2px;
}

/* Interruptor dibujado: pista de 52 × 32 px, verde de acción cuando está activo. */
.interruptor input {
  position: relative;
  flex: none;
  width: 52px;
  height: 32px;
  margin: 0;
  border-radius: var(--radio-pildora);
  background: var(--fondo-hundido);
  box-shadow: inset 0 0 0 1px var(--borde-campo);
  appearance: none;
  cursor: pointer;
  transition: background-color var(--paso) ease-out;
}

.interruptor input::after {
  content: '';
  position: absolute;
  top: 4px;
  left: 4px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--superficie);
  box-shadow: 0 0 0 1px var(--borde-campo);
  transition: transform var(--paso) var(--resorte);
}

.interruptor input:checked {
  background: var(--accion);
  box-shadow: none;
}

.interruptor input:checked::after {
  box-shadow: none;
  transform: translateX(20px);
}

.interruptor input:focus-visible {
  outline: 3px solid var(--accion);
  outline-offset: 2px;
}

.intent {
  display: grid;
  gap: var(--e-3);
  padding-left: var(--e-4);
}

@media (prefers-reduced-motion: reduce) {
  .interruptor input,
  .interruptor input::after {
    transition: none;
  }
}
</style>
