<script setup lang="ts">
/**
 * Parte diario: lo que el encargado estima por lote (personas y jabas). Es su declaración,
 * independiente del escaneo: la administración la concilia contra las jabas escaneadas. Por
 * eso aquí no se muestra cuántas se escanearon.
 */
import { computed, ref } from 'vue'
import { CircleCheck, Save } from 'lucide-vue-next'
import PlBoton from '@/componentes/PlBoton.vue'
import { useJornada } from '@/stores/jornada'
import EstadoEnvio from './EstadoEnvio.vue'
import '@/estilos/campo.css'

const j = useJornada()
const borradores = ref<Record<string, { personas: string; jabas: string }>>({})
const guardado = ref<string | null>(null)

const deHoy = computed(() => j.jornada.partes.filter((p) => p.fecha === j.jornada.fecha))

const lotes = computed(() => {
  const ids = new Set<string>([
    ...j.jabasHoy.map((x) => x.loteId),
    ...deHoy.value.map((p) => p.loteId),
    ...(j.contexto ? [j.contexto.loteId] : []),
  ])
  const cat = j.catalogos
  return [...ids].map((id) => {
    const lote = cat?.lotes.find((l) => l.id === id)
    const fundo = cat?.fundos.find((f) => f.id === lote?.fundoId)
    const parte = deHoy.value.find((p) => p.loteId === id)
    const ccId =
      parte?.centroCostoId ??
      (j.contexto?.loteId === id ? j.contexto.centroCostoId : lote?.centroCostoIds[0]) ??
      ''
    const cc = cat?.centrosCosto.find((c) => c.id === ccId)
    return {
      id,
      nombre: lote?.nombre ?? id,
      fundo: fundo?.nombre ?? '',
      centroCostoId: ccId,
      centroCosto: cc?.codigo ?? ccId,
      parte,
    }
  })
})

const entero = (v: string) => (/^\d{1,5}$/.test(v.trim()) ? Number(v.trim()) : null)

function valor(id: string, campo: 'personas' | 'jabas'): string {
  const b = borradores.value[id]
  if (b) return b[campo]
  const p = deHoy.value.find((x) => x.loteId === id)
  if (!p) return ''
  return String(campo === 'personas' ? p.personas : p.jabasEstimadas)
}

function escribir(id: string, campo: 'personas' | 'jabas', v: string) {
  const actual = { personas: valor(id, 'personas'), jabas: valor(id, 'jabas') }
  borradores.value = { ...borradores.value, [id]: { ...actual, [campo]: v } }
  guardado.value = null
}

function guardar(l: (typeof lotes.value)[number]) {
  const personas = entero(valor(l.id, 'personas'))
  const jabas = entero(valor(l.id, 'jabas'))
  if (personas === null || jabas === null) return
  j.guardarParte({
    loteId: l.id,
    centroCostoId: l.centroCostoId,
    personas,
    jabasEstimadas: jabas,
  })
  const resto = { ...borradores.value }
  delete resto[l.id]
  borradores.value = resto
  guardado.value = l.id
}

const valido = (id: string) =>
  entero(valor(id, 'personas')) !== null && entero(valor(id, 'jabas')) !== null
</script>

<template>
  <div class="pantalla">
    <header class="pantalla-cabecera">
      <h1>Parte diario</h1>
      <p>Su estimado por lote. La oficina lo compara con lo escaneado.</p>
    </header>

    <p v-if="!lotes.length" class="vacio-campo">
      Elija dónde trabaja en «Marcar» para llenar el parte de ese lote.
    </p>

    <section
      v-for="l in lotes"
      :key="l.id"
      class="tarjeta-campo lote"
      :aria-labelledby="`lote-${l.id}`"
    >
      <div class="lote-cabecera">
        <div>
          <h2 :id="`lote-${l.id}`">{{ l.nombre }}</h2>
          <p class="nota-campo">
            {{ l.fundo }} · <span class="mono">{{ l.centroCosto }}</span>
          </p>
        </div>
        <EstadoEnvio v-if="l.parte && !borradores[l.id]" :envio="l.parte.envio" />
      </div>
      <div class="par">
        <label class="campo-control">
          Personas
          <input
            :value="valor(l.id, 'personas')"
            inputmode="numeric"
            autocomplete="off"
            @input="escribir(l.id, 'personas', ($event.target as HTMLInputElement).value)"
          />
        </label>
        <label class="campo-control">
          Jabas estimadas
          <input
            :value="valor(l.id, 'jabas')"
            inputmode="numeric"
            autocomplete="off"
            @input="escribir(l.id, 'jabas', ($event.target as HTMLInputElement).value)"
          />
        </label>
      </div>
      <PlBoton
        :variante="borradores[l.id] || !l.parte ? 'principal' : 'secundario'"
        ancho
        :desactivado="!valido(l.id) || (!borradores[l.id] && !!l.parte)"
        @click="guardar(l)"
      >
        <template #icono><Save aria-hidden="true" /></template>
        {{ l.parte ? 'Guardar cambios' : 'Guardar parte' }}
      </PlBoton>
      <p v-if="guardado === l.id" class="aviso-campo aviso-campo--ok" role="status">
        <CircleCheck aria-hidden="true" />
        <span>Parte guardado en el equipo. Se envía con lo demás.</span>
      </p>
    </section>
  </div>
</template>

<style scoped>
.lote {
  display: grid;
  gap: var(--e-3);
}

.lote-cabecera {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--e-3);
}

.par {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--e-3);
}
</style>
