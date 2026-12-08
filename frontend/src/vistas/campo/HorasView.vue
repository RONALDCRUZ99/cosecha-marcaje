<script setup lang="ts">
/**
 * Horas: ingreso y salida de cada trabajador de la cuadrilla; el total se calcula solo.
 * Aparecen los que marcaron jabas hoy y los que se agreguen (p. ej. personal a jornal que no
 * cosecha). Cada cambio se guarda en el equipo y se envía con lo demás.
 */
import { computed, ref } from 'vue'
import { Clock3, Plus, Search, UserPlus } from 'lucide-vue-next'
import { formatearDuracion, minutosTrabajados } from '@compartido/horas'
import PlBoton from '@/componentes/PlBoton.vue'
import PlEstado from '@/componentes/PlEstado.vue'
import { useJornada } from '@/stores/jornada'
import { nombreLegible } from '@/utilidades/nombres'
import EstadoEnvio from './EstadoEnvio.vue'
import '@/estilos/campo.css'

const j = useJornada()
const ingresoComun = ref('06:00')
const salidaComun = ref('14:00')
const agregados = ref<string[]>([])
const buscando = ref(false)
const busqueda = ref('')
const borradores = ref<Record<string, { ingreso: string; salida: string }>>({})

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/

const deHoy = computed(() => j.jornada.horas.filter((h) => h.fecha === j.jornada.fecha))

const ids = computed(() => {
  const lista = [
    ...new Set([
      ...j.jabasHoy.map((x) => x.trabajadorId),
      ...deHoy.value.map((h) => h.trabajadorId),
      ...agregados.value,
    ]),
  ]
  return lista.filter((id) => j.porId.has(id))
})

const filas = computed(() =>
  ids.value
    .map((id) => {
      const t = j.porId.get(id)!
      const guardadas = deHoy.value.find((h) => h.trabajadorId === id)
      const borrador = borradores.value[id]
      return {
        t,
        jabas: j.jabasHoy.filter((x) => x.trabajadorId === id).length,
        ingreso: borrador?.ingreso ?? guardadas?.ingreso ?? '',
        salida: borrador?.salida ?? guardadas?.salida ?? '',
        guardadas,
      }
    })
    .sort((a, b) => a.t.nombre.localeCompare(b.t.nombre)),
)

const faltan = computed(() => filas.value.filter((f) => !f.guardadas).length)

function total(ingreso: string, salida: string): number | null {
  return HORA.test(ingreso) && HORA.test(salida) ? minutosTrabajados(ingreso, salida) : null
}

function cambiar(id: string, campo: 'ingreso' | 'salida', valor: string) {
  const fila = filas.value.find((f) => f.t.id === id)
  if (!fila) return
  const nuevo = { ingreso: fila.ingreso, salida: fila.salida, [campo]: valor }
  borradores.value = { ...borradores.value, [id]: nuevo }
  const minutos = total(nuevo.ingreso, nuevo.salida)
  if (minutos !== null) j.guardarHoras({ trabajadorId: id, ...nuevo, minutos })
}

function aplicarATodos() {
  const minutos = total(ingresoComun.value, salidaComun.value)
  if (minutos === null) return
  for (const f of filas.value) {
    if (f.guardadas) continue
    j.guardarHoras({
      trabajadorId: f.t.id,
      ingreso: ingresoComun.value,
      salida: salidaComun.value,
      minutos,
    })
  }
}

const resultados = computed(() => {
  const q = busqueda.value.trim().toLowerCase()
  if (q.length < 2) return []
  return j.trabajadores
    .filter((t) => t.estado === 'activo' && !ids.value.includes(t.id))
    .filter((t) => t.identificador.includes(q) || t.nombre.toLowerCase().includes(q))
    .slice(0, 6)
})

function agregar(id: string) {
  agregados.value = [...agregados.value, id]
  busqueda.value = ''
  buscando.value = false
}
</script>

<template>
  <div class="pantalla">
    <header class="pantalla-cabecera">
      <h1>Horas de la cuadrilla</h1>
      <p>Ingreso y salida de cada trabajador; el total del día se calcula solo.</p>
    </header>

    <section class="tarjeta-campo comun" aria-labelledby="comun-titulo">
      <h2 id="comun-titulo">Horario de la cuadrilla</h2>
      <div class="par">
        <label class="campo-control">
          Ingreso
          <input v-model="ingresoComun" type="time" />
        </label>
        <label class="campo-control">
          Salida
          <input v-model="salidaComun" type="time" />
        </label>
      </div>
      <PlBoton
        variante="secundario"
        ancho
        :desactivado="!faltan || total(ingresoComun, salidaComun) === null"
        @click="aplicarATodos"
      >
        Aplicar a {{ faltan }} {{ faltan === 1 ? 'trabajador' : 'trabajadores' }} sin horas
      </PlBoton>
    </section>

    <p v-if="!filas.length" class="vacio-campo">
      Aún no hay trabajadores hoy. Aparecen aquí al escanear su fotocheck y sus jabas, o agréguelos
      abajo.
    </p>

    <ul v-else class="lista" aria-label="Horas por trabajador">
      <li v-for="f in filas" :key="f.t.id" class="tarjeta-campo fila">
        <div class="quien">
          <span class="nombre">{{ nombreLegible(f.t.nombre) }}</span>
          <span class="nota-campo">
            <span class="mono">{{ f.t.identificador }}</span> · {{ f.jabas }}
            {{ f.jabas === 1 ? 'jaba' : 'jabas' }}
          </span>
        </div>
        <div class="par">
          <label class="campo-control">
            Ingreso
            <input
              :value="f.ingreso"
              type="time"
              @change="cambiar(f.t.id, 'ingreso', ($event.target as HTMLInputElement).value)"
            />
          </label>
          <label class="campo-control">
            Salida
            <input
              :value="f.salida"
              type="time"
              @change="cambiar(f.t.id, 'salida', ($event.target as HTMLInputElement).value)"
            />
          </label>
        </div>
        <div class="pie">
          <PlEstado
            v-if="total(f.ingreso, f.salida) === null"
            tipo="cola"
            texto="Sin horas"
            :icono="Clock3"
          />
          <span v-else class="total"> {{ formatearDuracion(total(f.ingreso, f.salida)!) }} h </span>
          <EstadoEnvio v-if="f.guardadas" :envio="f.guardadas.envio" />
        </div>
      </li>
    </ul>

    <section class="agregar" aria-labelledby="agregar-titulo">
      <h2 id="agregar-titulo" class="solo-lector">Agregar trabajador</h2>
      <PlBoton v-if="!buscando" variante="texto" @click="buscando = true">
        <template #icono><UserPlus aria-hidden="true" /></template>
        Agregar un trabajador sin jabas (p. ej. a jornal)
      </PlBoton>
      <div v-else class="tarjeta-campo buscador">
        <label class="campo-control">
          DNI o nombre
          <span class="con-icono">
            <Search aria-hidden="true" />
            <input v-model="busqueda" type="search" autocomplete="off" placeholder="47118711" />
          </span>
        </label>
        <ul v-if="resultados.length" class="resultados">
          <li v-for="t in resultados" :key="t.id">
            <button type="button" @click="agregar(t.id)">
              <span>
                <span class="nombre">{{ nombreLegible(t.nombre) }}</span>
                <span class="nota-campo mono">{{ t.identificador }}</span>
              </span>
              <Plus aria-hidden="true" />
            </button>
          </li>
        </ul>
        <p v-else-if="busqueda.trim().length >= 2" class="nota-campo">
          Nadie activo con ese DNI o nombre.
        </p>
        <PlBoton variante="texto" @click="buscando = false">Cancelar</PlBoton>
      </div>
    </section>
  </div>
</template>

<style scoped>
.comun {
  display: grid;
  gap: var(--e-3);
}

.par {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--e-3);
}

.lista {
  display: grid;
  gap: var(--e-3);
  margin: 0;
  padding: 0;
  list-style: none;
}

.fila {
  display: grid;
  gap: var(--e-3);
}

.quien {
  display: grid;
}

.nombre {
  font-weight: 800;
}

.pie {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--e-3);
}

.total {
  font-size: var(--t-l);
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.agregar {
  display: grid;
  justify-items: center;
}

.buscador {
  display: grid;
  gap: var(--e-3);
  width: 100%;
}

.con-icono {
  position: relative;
  display: block;
}

.con-icono svg {
  position: absolute;
  top: 50%;
  left: var(--e-3);
  width: 20px;
  height: 20px;
  color: var(--texto-2);
  transform: translateY(-50%);
}

.con-icono input {
  padding-left: 2.5rem;
}

.resultados {
  margin: 0;
  padding: 0;
  list-style: none;
}

.resultados button {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--e-3);
  width: 100%;
  min-height: var(--toque);
  padding: var(--e-2) 0;
  border: 0;
  border-bottom: 1px solid var(--borde);
  background: none;
  color: var(--texto);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.resultados button > span {
  display: grid;
}

.resultados svg {
  width: 22px;
  height: 22px;
  color: var(--accion);
}

.resultados button:focus-visible {
  outline: 3px solid var(--accion);
  outline-offset: 2px;
}
</style>
