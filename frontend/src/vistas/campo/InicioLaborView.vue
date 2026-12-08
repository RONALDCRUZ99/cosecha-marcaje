<script setup lang="ts">
/**
 * Inicio de labor: dónde y en qué se trabaja hoy. Una pregunta por pantalla, con opciones
 * grandes para el dedo; cuando un paso tiene una sola opción se elige solo. Lo elegido queda
 * fijo en cada jaba hasta que se cambie.
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowLeft, Check, ChevronRight, ScanLine } from 'lucide-vue-next'
import PlBoton from '@/componentes/PlBoton.vue'
import { useJornada } from '@/stores/jornada'
import '@/estilos/campo.css'

type Paso = 'fundo' | 'lote' | 'centroCosto' | 'actividad' | 'labor'
interface Opcion {
  id: string
  nombre: string
  codigo?: string
}

const PASOS: { paso: Paso; pregunta: string; etiqueta: string }[] = [
  { paso: 'fundo', pregunta: '¿En qué fundo trabaja hoy?', etiqueta: 'Fundo' },
  { paso: 'lote', pregunta: '¿En qué lote?', etiqueta: 'Lote' },
  {
    paso: 'centroCosto',
    pregunta: '¿A qué centro de costo se carga?',
    etiqueta: 'C. costo',
  },
  { paso: 'actividad', pregunta: '¿Qué actividad?', etiqueta: 'Actividad' },
  { paso: 'labor', pregunta: '¿Qué labor?', etiqueta: 'Labor' },
]

const j = useJornada()
const router = useRouter()
const eleccion = ref<Partial<Record<Paso, string>>>({})
const indice = ref(0)

onMounted(async () => {
  if (!j.catalogos) await j.refrescar()
  const c = j.contexto
  if (c) {
    // Cambiar de lugar parte de lo elegido antes: basta con tocar el paso que cambia.
    eleccion.value = {
      fundo: c.fundoId,
      lote: c.loteId,
      centroCosto: c.centroCostoId,
      actividad: c.actividadId,
      labor: c.laborId,
    }
    indice.value = PASOS.length
  } else {
    avanzarSolos()
  }
})

function opcionesDe(paso: Paso): Opcion[] {
  const cat = j.catalogos
  if (!cat) return []
  const e = eleccion.value
  switch (paso) {
    case 'fundo':
      return cat.fundos
    case 'lote':
      return cat.lotes.filter((l) => l.fundoId === e.fundo)
    case 'centroCosto': {
      const lote = cat.lotes.find((l) => l.id === e.lote)
      return (lote?.centroCostoIds ?? [])
        .map((id) => cat.centrosCosto.find((c) => c.id === id))
        .filter((c): c is NonNullable<typeof c> => !!c)
        .map((c) => ({ id: c.id, nombre: c.nombre, codigo: c.codigo }))
    }
    case 'actividad':
      // La demo registra cosecha: las demás actividades se muestran pero no se eligen.
      return cat.actividades.filter((a) => a.habilitada)
    case 'labor':
      return cat.labores.filter((l) => l.actividadId === e.actividad)
  }
}

const actual = computed(() => PASOS[indice.value])
const opciones = computed(() => (actual.value ? opcionesDe(actual.value.paso) : []))

function nombreDe(paso: Paso): string {
  const id = eleccion.value[paso]
  const o = id ? opcionesDe(paso).find((x) => x.id === id) : undefined
  return o ? (o.codigo ?? o.nombre) : ''
}

/** Si el paso actual tiene una sola opción, se elige y se pasa al siguiente. */
function avanzarSolos() {
  while (indice.value < PASOS.length) {
    const paso = PASOS[indice.value]!.paso
    const lista = opcionesDe(paso)
    if (lista.length !== 1) break
    eleccion.value = { ...eleccion.value, [paso]: lista[0]!.id }
    indice.value++
  }
}

function elegir(id: string) {
  const paso = actual.value?.paso
  if (!paso) return
  const desde = PASOS.findIndex((p) => p.paso === paso)
  // Cambiar un paso borra lo que dependía de él.
  const nueva: Partial<Record<Paso, string>> = {}
  for (const p of PASOS.slice(0, desde)) nueva[p.paso] = eleccion.value[p.paso]
  nueva[paso] = id
  eleccion.value = nueva
  indice.value = desde + 1
  avanzarSolos()
}

function volverA(i: number) {
  indice.value = i
}

const completo = computed(() => PASOS.every((p) => eleccion.value[p.paso]))

async function empezar() {
  const e = eleccion.value
  if (!completo.value) return
  j.fijarContexto({
    fundoId: e.fundo!,
    loteId: e.lote!,
    centroCostoId: e.centroCosto!,
    actividadId: e.actividad!,
    laborId: e.labor!,
    nombres: {
      fundo: nombreDe('fundo'),
      lote: nombreDe('lote'),
      centroCosto: nombreDe('centroCosto'),
      actividad: nombreDe('actividad'),
      labor: nombreDe('labor'),
    },
  })
  await router.push({ name: 'marcar' })
}
</script>

<template>
  <div class="inicio">
    <header class="cabecera">
      <h1>Inicio de labor</h1>
      <p>Dónde y en qué trabaja la cuadrilla hoy. Queda en cada jaba que se escanee.</p>
    </header>

    <ol class="ruta" aria-label="Lo elegido">
      <li v-for="(p, i) in PASOS" :key="p.paso">
        <button
          type="button"
          class="paso"
          :class="{ 'paso--actual': i === indice, 'paso--hecho': eleccion[p.paso] }"
          :disabled="i > indice"
          :aria-current="i === indice ? 'step' : undefined"
          @click="volverA(i)"
        >
          <span class="paso-etiqueta">{{ p.etiqueta }}</span>
          <span class="paso-valor" :class="{ mono: p.paso === 'centroCosto' }">
            {{ eleccion[p.paso] ? nombreDe(p.paso) : '—' }}
          </span>
        </button>
      </li>
    </ol>

    <p v-if="j.errorDatos" class="aviso-campo aviso-campo--error" role="alert">
      {{ j.errorDatos }}
    </p>
    <p v-else-if="!j.catalogos" class="cargando">Cargando fundos y lotes…</p>

    <section v-else-if="actual" class="pregunta" aria-labelledby="pregunta-titulo">
      <div class="pregunta-cabecera">
        <button
          v-if="indice > 0"
          type="button"
          class="atras"
          aria-label="Paso anterior"
          @click="volverA(indice - 1)"
        >
          <ArrowLeft aria-hidden="true" />
        </button>
        <h2 id="pregunta-titulo">{{ actual.pregunta }}</h2>
      </div>
      <ul class="opciones">
        <li v-for="o in opciones" :key="o.id">
          <button
            type="button"
            class="opcion"
            :aria-pressed="eleccion[actual.paso] === o.id"
            @click="elegir(o.id)"
          >
            <span class="opcion-texto">
              <span class="opcion-nombre">{{ o.nombre }}</span>
              <span v-if="o.codigo" class="opcion-codigo mono">{{ o.codigo }}</span>
            </span>
            <Check v-if="eleccion[actual.paso] === o.id" aria-hidden="true" />
            <ChevronRight v-else aria-hidden="true" />
          </button>
        </li>
      </ul>
      <p v-if="!opciones.length" class="vacio">
        No hay opciones para este paso. Revise el paso anterior.
      </p>
    </section>

    <section v-else class="listo" aria-labelledby="listo-titulo">
      <h2 id="listo-titulo">Todo listo</h2>
      <dl>
        <div v-for="p in PASOS" :key="p.paso">
          <dt>{{ p.etiqueta }}</dt>
          <dd :class="{ mono: p.paso === 'centroCosto' }">{{ nombreDe(p.paso) }}</dd>
        </div>
      </dl>
      <PlBoton tamano="campo" ancho :desactivado="!completo" @click="empezar">
        <template #icono><ScanLine aria-hidden="true" /></template>
        Empezar a marcar
      </PlBoton>
      <p class="nota">Para cambiar algo, toque el paso arriba.</p>
    </section>
  </div>
</template>

<style scoped>
.inicio {
  display: grid;
  gap: var(--e-4);
}

.cabecera h1 {
  font-size: var(--t-l);
  font-weight: 800;
}

.cabecera p {
  margin-top: 2px;
  color: var(--texto-2);
  font-size: var(--t-s);
  font-weight: 600;
}

/* Lo elegido, en una franja que se puede tocar para volver a un paso. */
.ruta {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 2px;
  margin: 0;
  padding: 3px;
  list-style: none;
  border-radius: var(--radio-m);
  background: var(--fondo-hundido);
}

.paso {
  display: grid;
  gap: 1px;
  width: 100%;
  min-height: 52px;
  /* Poco relleno lateral: «Actividad» entra entera en un quinto de 390 px. */
  padding: var(--e-1) 5px;
  border: 0;
  border-radius: 13px;
  background: transparent;
  /* Carbón también en los pasos inactivos: 7:1 sobre la arcilla hundida (campo, sol directo). */
  color: var(--texto);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.paso:disabled {
  cursor: default;
}

.paso--hecho {
  color: var(--texto);
}

.paso--actual {
  background: var(--superficie);
  box-shadow: 0 0 0 1px var(--borde-campo);
  color: var(--texto);
}

.paso:focus-visible {
  outline: 3px solid var(--accion);
  outline-offset: 1px;
}

.paso-etiqueta {
  overflow: hidden;
  font-size: 0.75rem;
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.paso-valor {
  overflow: hidden;
  font-size: var(--t-xs);
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pregunta {
  display: grid;
  gap: var(--e-3);
}

.pregunta-cabecera {
  display: flex;
  align-items: center;
  gap: var(--e-2);
}

.pregunta h2,
.listo h2 {
  font-size: var(--t-l);
  font-weight: 800;
  line-height: 1.2;
}

.atras {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--toque-min);
  height: var(--toque-min);
  border: 1px solid var(--borde-campo);
  border-radius: var(--radio-pildora);
  background: var(--superficie);
  color: var(--texto);
  cursor: pointer;
}

.atras svg {
  width: 22px;
  height: 22px;
}

.atras:focus-visible,
.opcion:focus-visible {
  outline: 3px solid var(--accion);
  outline-offset: 2px;
}

.opciones {
  display: grid;
  gap: var(--e-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.opcion {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--e-3);
  width: 100%;
  min-height: var(--toque);
  padding: var(--e-3) var(--e-4) var(--e-3) var(--e-5);
  border: 1px solid var(--borde);
  border-radius: var(--radio-l);
  background: var(--superficie);
  color: var(--texto);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: transform var(--paso) var(--resorte);
}

.opcion:active {
  transform: scale(0.98);
}

.opcion[aria-pressed='true'] {
  border-color: var(--accion);
  box-shadow: inset 0 0 0 1px var(--accion);
}

.opcion svg {
  width: 22px;
  height: 22px;
  flex: none;
  color: var(--texto-2);
}

.opcion[aria-pressed='true'] svg {
  color: var(--accion);
}

.opcion-texto {
  display: grid;
}

.opcion-nombre {
  font-size: var(--t-m);
  font-weight: 800;
}

.opcion-codigo {
  color: var(--texto-2);
  font-size: var(--t-xs);
}

.listo {
  display: grid;
  gap: var(--e-4);
  padding: var(--e-5);
  border: 1px solid var(--borde);
  border-radius: var(--radio-l);
  background: var(--superficie);
}

.listo dl {
  margin: 0;
}

.listo dl div {
  display: flex;
  justify-content: space-between;
  gap: var(--e-3);
  padding: var(--e-2) 0;
  border-bottom: 1px solid var(--borde);
}

.listo dt {
  color: var(--texto-2);
  font-weight: 700;
}

.listo dd {
  margin: 0;
  font-weight: 800;
  text-align: right;
}

.nota,
.vacio,
.cargando {
  color: var(--texto-2);
  font-size: var(--t-s);
  font-weight: 600;
  text-align: center;
}

@media (prefers-reduced-motion: reduce) {
  .opcion {
    transition: none;
  }
}
</style>
